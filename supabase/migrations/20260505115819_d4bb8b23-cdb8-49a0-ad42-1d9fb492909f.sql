revoke execute on function public.is_team_member(uuid, uuid) from public, anon;
revoke execute on function public.can_access_team(uuid) from public, anon;
revoke execute on function public.has_role(uuid, app_role) from public, anon;
grant execute on function public.is_team_member(uuid, uuid) to authenticated;
grant execute on function public.can_access_team(uuid) to authenticated;
grant execute on function public.has_role(uuid, app_role) to authenticated;