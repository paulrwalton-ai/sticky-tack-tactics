CREATE TABLE public.payment_grants (
  paddle_transaction_id text PRIMARY KEY,
  owner_id uuid NOT NULL,
  tier public.plan_tier NOT NULL,
  kind text NOT NULL CHECK (kind IN ('match', 'season')),
  quantity integer NOT NULL DEFAULT 1,
  environment text NOT NULL DEFAULT 'sandbox',
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.payment_grants TO authenticated;
GRANT ALL ON public.payment_grants TO service_role;
ALTER TABLE public.payment_grants ENABLE ROW LEVEL SECURITY;

CREATE POLICY "payment grants read own"
  ON public.payment_grants FOR SELECT TO authenticated
  USING (owner_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "payment grants service manage"
  ON public.payment_grants FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- Grant matches for a completed payment. Safe to call repeatedly.
CREATE OR REPLACE FUNCTION public.grant_match_purchase(
  _transaction_id text,
  _owner uuid,
  _tier public.plan_tier,
  _kind text,
  _quantity integer,
  _env text,
  _season_start date DEFAULT NULL
)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_start date;
BEGIN
  IF EXISTS (SELECT 1 FROM public.payment_grants WHERE paddle_transaction_id = _transaction_id) THEN
    RETURN 'already_granted';
  END IF;

  INSERT INTO public.payment_grants (paddle_transaction_id, owner_id, tier, kind, quantity, environment)
    VALUES (_transaction_id, _owner, _tier, _kind, _quantity, _env);

  IF _kind = 'season' THEN
    v_start := coalesce(_season_start, current_date);
    INSERT INTO public.season_passes (owner_id, tier, starts_at, ends_at, matches_allowed, paddle_transaction_id, environment)
      VALUES (_owner, _tier, v_start, v_start + interval '1 year', 20, _transaction_id, _env);
    RETURN 'season_pass';
  END IF;

  INSERT INTO public.match_credits (owner_id, tier, balance, environment)
    VALUES (_owner, _tier, _quantity, _env)
    ON CONFLICT (owner_id, tier, environment)
    DO UPDATE SET balance = public.match_credits.balance + EXCLUDED.balance, updated_at = now();
  RETURN 'credits';
END;
$$;

REVOKE EXECUTE ON FUNCTION public.grant_match_purchase(text, uuid, public.plan_tier, text, integer, text, date) FROM PUBLIC, anon, authenticated;