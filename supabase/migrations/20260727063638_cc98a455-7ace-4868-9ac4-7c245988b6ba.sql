create or replace function public.enforce_parent_link_cap()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
DECLARE v_count int;
BEGIN
  SELECT count(*) INTO v_count FROM public.player_parents WHERE user_id = NEW.user_id;
  IF v_count >= 24 THEN
    RAISE EXCEPTION 'You can link at most 24 players to an individual account.';
  END IF;
  RETURN NEW;
END;
$$;

create or replace function public.can_manage_team(_team_id uuid)
returns boolean
language sql
stable
security definer
set search_path to 'public'
as $$
  SELECT
    public.has_role(auth.uid(), 'admin')
    OR EXISTS (SELECT 1 FROM public.teams t WHERE t.id = _team_id AND t.owner_id = auth.uid())
    OR public.is_team_member(_team_id, auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.teams t
      WHERE t.id = _team_id AND t.club_id IS NOT NULL
        AND public.is_club_member(t.club_id, auth.uid())
    );
$$;

revoke execute on function public.enforce_parent_link_cap() from public, anon, authenticated;

drop policy if exists "matches via team" on public.matches;
create policy "matches select via team" on public.matches
  for select to authenticated using (public.can_access_team(team_id));
create policy "matches manage via staff" on public.matches
  for insert to authenticated with check (public.can_manage_team(team_id));
create policy "matches update via staff" on public.matches
  for update to authenticated using (public.can_manage_team(team_id)) with check (public.can_manage_team(team_id));
create policy "matches delete via staff" on public.matches
  for delete to authenticated using (public.can_manage_team(team_id));

drop policy if exists "match_players via match" on public.match_players;
create policy "match_players select via match" on public.match_players
  for select to authenticated using (
    exists (select 1 from public.matches m where m.id = match_players.match_id and public.can_access_team(m.team_id))
  );
create policy "match_players manage via staff" on public.match_players
  for all to authenticated using (
    exists (select 1 from public.matches m where m.id = match_players.match_id and public.can_manage_team(m.team_id))
  ) with check (
    exists (select 1 from public.matches m where m.id = match_players.match_id and public.can_manage_team(m.team_id))
  );