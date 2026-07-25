-- Plan tiers for the one-off purchase model
CREATE TYPE public.plan_tier AS ENUM ('pro', 'club_small', 'club_medium', 'club_large');

-- ---------------------------------------------------------------- season passes
CREATE TABLE public.season_passes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tier public.plan_tier NOT NULL,
  starts_at date NOT NULL,
  ends_at date NOT NULL,
  matches_allowed integer NOT NULL DEFAULT 20,
  matches_used integer NOT NULL DEFAULT 0,
  paddle_transaction_id text UNIQUE,
  environment text NOT NULL DEFAULT 'sandbox',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_season_passes_owner ON public.season_passes(owner_id, environment);

GRANT SELECT ON public.season_passes TO authenticated;
GRANT ALL ON public.season_passes TO service_role;
ALTER TABLE public.season_passes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "season passes read own"
  ON public.season_passes FOR SELECT TO authenticated
  USING (owner_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "season passes service manage"
  ON public.season_passes FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- ---------------------------------------------------------------- match credits
CREATE TABLE public.match_credits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tier public.plan_tier NOT NULL,
  balance integer NOT NULL DEFAULT 0,
  environment text NOT NULL DEFAULT 'sandbox',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner_id, tier, environment)
);

GRANT SELECT ON public.match_credits TO authenticated;
GRANT ALL ON public.match_credits TO service_role;
ALTER TABLE public.match_credits ENABLE ROW LEVEL SECURITY;

CREATE POLICY "match credits read own"
  ON public.match_credits FOR SELECT TO authenticated
  USING (owner_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "match credits service manage"
  ON public.match_credits FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- --------------------------------------------------- per-match usage (idempotency)
CREATE TABLE public.match_entitlement_usage (
  match_id uuid PRIMARY KEY REFERENCES public.matches(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL,
  tier public.plan_tier NOT NULL,
  source text NOT NULL CHECK (source IN ('season_pass', 'credit')),
  season_pass_id uuid REFERENCES public.season_passes(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_match_usage_owner ON public.match_entitlement_usage(owner_id);

GRANT SELECT ON public.match_entitlement_usage TO authenticated;
GRANT ALL ON public.match_entitlement_usage TO service_role;
ALTER TABLE public.match_entitlement_usage ENABLE ROW LEVEL SECURITY;

CREATE POLICY "match usage read own"
  ON public.match_entitlement_usage FOR SELECT TO authenticated
  USING (owner_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "match usage service manage"
  ON public.match_entitlement_usage FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- ------------------------------------------------------------------- helpers
-- The strongest tier the user currently holds (season pass with matches left,
-- or a positive match-credit balance). NULL means free tier.
CREATE OR REPLACE FUNCTION public.current_plan_tier(_user uuid, _env text DEFAULT 'live')
RETURNS public.plan_tier
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT tier FROM (
    SELECT tier FROM public.season_passes
      WHERE owner_id = _user AND environment = _env
        AND matches_used < matches_allowed
        AND ends_at >= current_date
    UNION ALL
    SELECT tier FROM public.match_credits
      WHERE owner_id = _user AND environment = _env AND balance > 0
  ) t
  ORDER BY CASE tier
    WHEN 'club_large' THEN 4
    WHEN 'club_medium' THEN 3
    WHEN 'club_small' THEN 2
    ELSE 1 END DESC
  LIMIT 1;
$$;

-- Remaining matches available to the user for a given tier or better.
CREATE OR REPLACE FUNCTION public.matches_remaining(_user uuid, _env text DEFAULT 'live')
RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce((
    SELECT sum(matches_allowed - matches_used) FROM public.season_passes
      WHERE owner_id = _user AND environment = _env
        AND matches_used < matches_allowed AND ends_at >= current_date
  ), 0) + coalesce((
    SELECT sum(balance) FROM public.match_credits
      WHERE owner_id = _user AND environment = _env
  ), 0);
$$;

-- Consume one match for the team owner. Idempotent per match.
CREATE OR REPLACE FUNCTION public.consume_match_entitlement(_match_id uuid, _env text DEFAULT 'live')
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_owner uuid;
  v_pass public.season_passes%ROWTYPE;
  v_credit public.match_credits%ROWTYPE;
BEGIN
  IF EXISTS (SELECT 1 FROM public.match_entitlement_usage WHERE match_id = _match_id) THEN
    RETURN 'already_paid';
  END IF;

  SELECT t.owner_id INTO v_owner
    FROM public.matches m JOIN public.teams t ON t.id = m.team_id
    WHERE m.id = _match_id;
  IF v_owner IS NULL THEN
    RAISE EXCEPTION 'Match not found';
  END IF;

  -- Prefer the strongest active season pass.
  SELECT * INTO v_pass FROM public.season_passes
    WHERE owner_id = v_owner AND environment = _env
      AND matches_used < matches_allowed AND ends_at >= current_date
    ORDER BY CASE tier
      WHEN 'club_large' THEN 4 WHEN 'club_medium' THEN 3
      WHEN 'club_small' THEN 2 ELSE 1 END DESC, starts_at ASC
    LIMIT 1
    FOR UPDATE;

  IF v_pass.id IS NOT NULL THEN
    UPDATE public.season_passes
      SET matches_used = matches_used + 1, updated_at = now()
      WHERE id = v_pass.id;
    INSERT INTO public.match_entitlement_usage (match_id, owner_id, tier, source, season_pass_id)
      VALUES (_match_id, v_owner, v_pass.tier, 'season_pass', v_pass.id);
    RETURN 'season_pass';
  END IF;

  SELECT * INTO v_credit FROM public.match_credits
    WHERE owner_id = v_owner AND environment = _env AND balance > 0
    ORDER BY CASE tier
      WHEN 'club_large' THEN 4 WHEN 'club_medium' THEN 3
      WHEN 'club_small' THEN 2 ELSE 1 END DESC
    LIMIT 1
    FOR UPDATE;

  IF v_credit.id IS NOT NULL THEN
    UPDATE public.match_credits
      SET balance = balance - 1, updated_at = now()
      WHERE id = v_credit.id;
    INSERT INTO public.match_entitlement_usage (match_id, owner_id, tier, source)
      VALUES (_match_id, v_owner, v_credit.tier, 'credit');
    RETURN 'credit';
  END IF;

  RETURN 'none';
END;
$$;

REVOKE EXECUTE ON FUNCTION public.consume_match_entitlement(uuid, text) FROM PUBLIC, anon, authenticated;