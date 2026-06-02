-- 1. Add player_code + parents_enabled to clubs
ALTER TABLE public.clubs
  ADD COLUMN IF NOT EXISTS player_code TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS parents_enabled BOOLEAN NOT NULL DEFAULT true;

-- 2. Add player_code + parents_enabled to players
ALTER TABLE public.players
  ADD COLUMN IF NOT EXISTS player_code TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS parents_enabled BOOLEAN;

-- 3. Code generator helper
CREATE OR REPLACE FUNCTION public.gen_short_code(_len int DEFAULT 8)
RETURNS text
LANGUAGE plpgsql
AS $$
DECLARE
  chars text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  out text := '';
  i int;
BEGIN
  FOR i IN 1.._len LOOP
    out := out || substr(chars, 1 + floor(random() * length(chars))::int, 1);
  END LOOP;
  RETURN out;
END;
$$;

-- 4. Trigger: auto-generate clubs.player_code on insert
CREATE OR REPLACE FUNCTION public.clubs_set_player_code()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_code text;
  i int := 0;
BEGIN
  IF NEW.player_code IS NULL THEN
    LOOP
      v_code := public.gen_short_code(8);
      EXIT WHEN NOT EXISTS (SELECT 1 FROM public.clubs WHERE player_code = v_code);
      i := i + 1;
      IF i > 10 THEN EXIT; END IF;
    END LOOP;
    NEW.player_code := v_code;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS clubs_set_player_code_trg ON public.clubs;
CREATE TRIGGER clubs_set_player_code_trg
  BEFORE INSERT ON public.clubs
  FOR EACH ROW EXECUTE FUNCTION public.clubs_set_player_code();

-- Backfill existing clubs missing player_code
UPDATE public.clubs SET player_code = public.gen_short_code(8) WHERE player_code IS NULL;

-- 5. Trigger: auto-generate players.player_code
CREATE OR REPLACE FUNCTION public.players_set_player_code()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_code text;
  i int := 0;
BEGIN
  IF NEW.player_code IS NULL THEN
    LOOP
      v_code := public.gen_short_code(8);
      EXIT WHEN NOT EXISTS (SELECT 1 FROM public.players WHERE player_code = v_code);
      i := i + 1;
      IF i > 10 THEN EXIT; END IF;
    END LOOP;
    NEW.player_code := v_code;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS players_set_player_code_trg ON public.players;
CREATE TRIGGER players_set_player_code_trg
  BEFORE INSERT ON public.players
  FOR EACH ROW EXECUTE FUNCTION public.players_set_player_code();

-- Backfill existing players
UPDATE public.players SET player_code = public.gen_short_code(8) WHERE player_code IS NULL;

-- 6. player_parents table (links individual users to club players)
CREATE TABLE IF NOT EXISTS public.player_parents (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  player_id uuid NOT NULL,
  user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (player_id, user_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.player_parents TO authenticated;
GRANT ALL ON public.player_parents TO service_role;

ALTER TABLE public.player_parents ENABLE ROW LEVEL SECURITY;

-- security-definer helper
CREATE OR REPLACE FUNCTION public.is_player_parent(_player_id uuid, _user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.player_parents
    WHERE player_id = _player_id AND user_id = _user_id
  );
$$;

CREATE OR REPLACE FUNCTION public.user_parent_player_ids(_user_id uuid)
RETURNS SETOF uuid
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT player_id FROM public.player_parents WHERE user_id = _user_id;
$$;

CREATE OR REPLACE FUNCTION public.is_parent_account(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.player_parents WHERE user_id = _user_id);
$$;

-- Trigger: cap player_parents at 3 per user
CREATE OR REPLACE FUNCTION public.enforce_parent_link_cap()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_count int;
BEGIN
  SELECT count(*) INTO v_count FROM public.player_parents WHERE user_id = NEW.user_id;
  IF v_count >= 3 THEN
    RAISE EXCEPTION 'You can link at most 3 players to an individual account.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enforce_parent_link_cap_trg ON public.player_parents;
CREATE TRIGGER enforce_parent_link_cap_trg
  BEFORE INSERT ON public.player_parents
  FOR EACH ROW EXECUTE FUNCTION public.enforce_parent_link_cap();

-- RLS for player_parents
CREATE POLICY "parents read own links"
  ON public.player_parents FOR SELECT
  USING (user_id = auth.uid()
         OR EXISTS (
           SELECT 1 FROM public.players p
           JOIN public.teams t ON t.id = p.team_id
           WHERE p.id = player_parents.player_id
             AND t.club_id IS NOT NULL
             AND public.is_club_admin(t.club_id, auth.uid())
         ));

CREATE POLICY "parents self insert"
  ON public.player_parents FOR INSERT
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "parents self delete"
  ON public.player_parents FOR DELETE
  USING (user_id = auth.uid()
         OR EXISTS (
           SELECT 1 FROM public.players p
           JOIN public.teams t ON t.id = p.team_id
           WHERE p.id = player_parents.player_id
             AND t.club_id IS NOT NULL
             AND public.is_club_admin(t.club_id, auth.uid())
         ));

-- 7. Add `source` to stat_events
ALTER TABLE public.stat_events
  ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'club';

-- 8. parent_match_scores: individual-only scoreboards
CREATE TABLE IF NOT EXISTS public.parent_match_scores (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  match_id uuid NOT NULL,
  user_id uuid NOT NULL,
  team_score_goals int NOT NULL DEFAULT 0,
  team_score_behinds int NOT NULL DEFAULT 0,
  opp_score_goals int NOT NULL DEFAULT 0,
  opp_score_behinds int NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (match_id, user_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.parent_match_scores TO authenticated;
GRANT ALL ON public.parent_match_scores TO service_role;

ALTER TABLE public.parent_match_scores ENABLE ROW LEVEL SECURITY;

CREATE POLICY "parent scores self"
  ON public.parent_match_scores FOR ALL
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- 9. Extend can_access_team to recognize parents
CREATE OR REPLACE FUNCTION public.can_access_team(_team_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    public.has_role(auth.uid(), 'admin')
    OR EXISTS (SELECT 1 FROM public.teams t WHERE t.id = _team_id AND t.owner_id = auth.uid())
    OR public.is_team_member(_team_id, auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.teams t
      WHERE t.id = _team_id AND t.club_id IS NOT NULL
        AND public.is_club_member(t.club_id, auth.uid())
    )
    OR EXISTS (
      SELECT 1 FROM public.players p
      WHERE p.team_id = _team_id
        AND public.is_player_parent(p.id, auth.uid())
    );
$$;

-- 10. Enforce parents_enabled + parent-only source on stat_events
CREATE OR REPLACE FUNCTION public.enforce_parent_stat_rules()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_is_parent boolean;
  v_player_enabled boolean;
  v_club_id uuid;
  v_club_enabled boolean;
BEGIN
  -- Only check INSERTs by parents; staff/owner inserts pass through.
  SELECT public.is_player_parent(NEW.player_id, auth.uid()) INTO v_is_parent;
  IF v_is_parent THEN
    -- Force source = parent
    NEW.source := 'parent';
    SELECT p.parents_enabled, t.club_id INTO v_player_enabled, v_club_id
      FROM public.players p
      JOIN public.teams t ON t.id = p.team_id
      WHERE p.id = NEW.player_id;
    IF v_club_id IS NOT NULL THEN
      SELECT parents_enabled INTO v_club_enabled FROM public.clubs WHERE id = v_club_id;
      IF v_club_enabled IS FALSE THEN
        RAISE EXCEPTION 'Parent stat entry is disabled by the club.';
      END IF;
    END IF;
    IF v_player_enabled IS FALSE THEN
      RAISE EXCEPTION 'Parent stat entry is disabled for this player.';
    END IF;
  ELSE
    -- Non-parents are forced to 'club'
    NEW.source := 'club';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enforce_parent_stat_rules_trg ON public.stat_events;
CREATE TRIGGER enforce_parent_stat_rules_trg
  BEFORE INSERT ON public.stat_events
  FOR EACH ROW EXECUTE FUNCTION public.enforce_parent_stat_rules();

-- 11. Update current_tier so parents are treated as paid (parent_plan)
CREATE OR REPLACE FUNCTION public.current_tier(user_uuid uuid, check_env text DEFAULT 'live'::text)
RETURNS text
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN public.is_parent_account(user_uuid) THEN 'parent_plan'
    ELSE coalesce(
      (
        SELECT product_id FROM public.subscriptions
        WHERE user_id = user_uuid
          AND environment = check_env
          AND (
            (status IN ('active','trialing') AND (current_period_end IS NULL OR current_period_end > now()))
            OR (status = 'canceled' AND current_period_end > now())
          )
        ORDER BY CASE product_id WHEN 'club_plan' THEN 2 WHEN 'pro_plan' THEN 1 ELSE 0 END DESC,
                 created_at DESC
        LIMIT 1
      ),
      'starter_plan'
    )
  END::text;
$$;