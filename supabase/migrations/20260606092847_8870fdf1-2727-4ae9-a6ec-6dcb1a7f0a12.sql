
-- 1. CLUB MEMBERS: stop direct self-join; require RPC with club code
DROP POLICY IF EXISTS "club_members self join" ON public.club_members;

CREATE POLICY "club_members admin insert"
  ON public.club_members FOR INSERT
  WITH CHECK (
    public.is_club_admin(club_id, auth.uid())
    OR public.has_role(auth.uid(), 'admin')
  );

CREATE OR REPLACE FUNCTION public.join_club_by_code(_code text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_club_id uuid;
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  SELECT id INTO v_club_id FROM public.clubs WHERE code = upper(trim(_code));
  IF v_club_id IS NULL THEN
    RAISE EXCEPTION 'Invalid club code';
  END IF;
  INSERT INTO public.club_members (club_id, user_id, role)
    VALUES (v_club_id, v_uid, 'member')
    ON CONFLICT DO NOTHING;
  RETURN v_club_id;
END;
$$;

REVOKE ALL ON FUNCTION public.join_club_by_code(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.join_club_by_code(text) TO authenticated;

-- 2. TEAM ASSIGNMENTS: restrict INSERT/DELETE to team owner or admins
CREATE POLICY "assignments owner insert"
  ON public.team_assignments FOR INSERT
  WITH CHECK (
    public.has_role(auth.uid(), 'admin')
    OR EXISTS (SELECT 1 FROM public.teams t WHERE t.id = team_id AND t.owner_id = auth.uid())
    OR EXISTS (SELECT 1 FROM public.teams t
               WHERE t.id = team_id AND t.club_id IS NOT NULL
                 AND public.is_club_admin(t.club_id, auth.uid()))
  );

CREATE POLICY "assignments owner delete"
  ON public.team_assignments FOR DELETE
  USING (
    public.has_role(auth.uid(), 'admin')
    OR EXISTS (SELECT 1 FROM public.teams t WHERE t.id = team_id AND t.owner_id = auth.uid())
    OR EXISTS (SELECT 1 FROM public.teams t
               WHERE t.id = team_id AND t.club_id IS NOT NULL
                 AND public.is_club_admin(t.club_id, auth.uid()))
  );

-- 3. PARENT MATCH SCORES: require parent linkage to a player in the match
DROP POLICY IF EXISTS "parent scores self" ON public.parent_match_scores;

CREATE POLICY "parent scores read self"
  ON public.parent_match_scores FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "parent scores insert self"
  ON public.parent_match_scores FOR INSERT
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.matches m
      JOIN public.players p ON p.team_id = m.team_id
      JOIN public.player_parents pp ON pp.player_id = p.id
      WHERE m.id = match_id AND pp.user_id = auth.uid()
    )
  );

CREATE POLICY "parent scores update self"
  ON public.parent_match_scores FOR UPDATE
  USING (user_id = auth.uid())
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.matches m
      JOIN public.players p ON p.team_id = m.team_id
      JOIN public.player_parents pp ON pp.player_id = p.id
      WHERE m.id = match_id AND pp.user_id = auth.uid()
    )
  );

CREATE POLICY "parent scores delete self"
  ON public.parent_match_scores FOR DELETE
  USING (user_id = auth.uid());

-- 4. Fix mutable search_path on gen_short_code
CREATE OR REPLACE FUNCTION public.gen_short_code(_len integer DEFAULT 8)
RETURNS text
LANGUAGE plpgsql
SET search_path TO 'public'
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
