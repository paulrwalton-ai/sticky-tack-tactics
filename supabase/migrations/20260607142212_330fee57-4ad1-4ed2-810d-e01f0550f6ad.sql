-- 1) Teams: allow non-owners with can_access_team to read team rows
DROP POLICY IF EXISTS "teams read access" ON public.teams;
CREATE POLICY "teams read access" ON public.teams
  FOR SELECT
  USING (public.can_access_team(id));

-- 2) player_parents: replace permissive self-insert with code-validated RPC
DROP POLICY IF EXISTS "parents self insert" ON public.player_parents;

-- Admins (global) can still insert directly; regular users must use the RPC
CREATE POLICY "parents admin insert" ON public.player_parents
  FOR INSERT
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.link_parent_by_codes(
  _club_player_code text,
  _player_code text
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_club_id uuid;
  v_player_id uuid;
  v_player_club uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT id INTO v_club_id
    FROM public.clubs
    WHERE player_code = upper(trim(_club_player_code));
  IF v_club_id IS NULL THEN
    RAISE EXCEPTION 'Invalid club player code';
  END IF;

  SELECT p.id, t.club_id
    INTO v_player_id, v_player_club
    FROM public.players p
    JOIN public.teams t ON t.id = p.team_id
    WHERE p.player_code = upper(trim(_player_code));
  IF v_player_id IS NULL OR v_player_club IS DISTINCT FROM v_club_id THEN
    RAISE EXCEPTION 'Player code does not match this club';
  END IF;

  INSERT INTO public.player_parents (player_id, user_id)
    VALUES (v_player_id, v_uid)
    ON CONFLICT DO NOTHING;

  RETURN v_player_id;
END;
$$;

REVOKE ALL ON FUNCTION public.link_parent_by_codes(text, text) FROM public;
GRANT EXECUTE ON FUNCTION public.link_parent_by_codes(text, text) TO authenticated;

-- 3) clubs: hide invite codes from non-admin members via column-level grants
REVOKE SELECT (code, player_code) ON public.clubs FROM authenticated;
REVOKE SELECT (code, player_code) ON public.clubs FROM anon;
GRANT SELECT (code, player_code) ON public.clubs TO service_role;

-- RPC to fetch codes for club admins / owners only
CREATE OR REPLACE FUNCTION public.get_club_codes(_club_id uuid)
RETURNS TABLE(code text, player_code text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT (public.is_club_admin(_club_id, auth.uid()) OR public.has_role(auth.uid(), 'admin')) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  RETURN QUERY
    SELECT c.code, c.player_code FROM public.clubs c WHERE c.id = _club_id;
END;
$$;

REVOKE ALL ON FUNCTION public.get_club_codes(uuid) FROM public;
GRANT EXECUTE ON FUNCTION public.get_club_codes(uuid) TO authenticated;

-- Helper: check whether a club staff code is already taken (for onboarding)
CREATE OR REPLACE FUNCTION public.club_code_taken(_code text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.clubs WHERE code = upper(trim(_code)));
$$;

REVOKE ALL ON FUNCTION public.club_code_taken(text) FROM public;
GRANT EXECUTE ON FUNCTION public.club_code_taken(text) TO authenticated;

-- Helper: resolve a club by player_code (used by parent onboarding lookups)
CREATE OR REPLACE FUNCTION public.find_club_by_player_code(_code text)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id FROM public.clubs WHERE player_code = upper(trim(_code));
$$;

REVOKE ALL ON FUNCTION public.find_club_by_player_code(text) FROM public;
GRANT EXECUTE ON FUNCTION public.find_club_by_player_code(text) TO authenticated;
