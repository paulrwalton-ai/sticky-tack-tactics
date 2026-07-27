DROP POLICY IF EXISTS "players via team" ON public.players;

CREATE POLICY "players readable by team access"
ON public.players FOR SELECT
USING (public.can_access_team(team_id));

CREATE POLICY "players insert by team staff"
ON public.players FOR INSERT
WITH CHECK (public.can_manage_team(team_id));

CREATE POLICY "players update by team staff"
ON public.players FOR UPDATE
USING (public.can_manage_team(team_id))
WITH CHECK (public.can_manage_team(team_id));

CREATE POLICY "players delete by team staff"
ON public.players FOR DELETE
USING (public.can_manage_team(team_id));