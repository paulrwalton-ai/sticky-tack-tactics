-- 1. Rewrite personal team limit to grant coaches/team_managers at least 1 personal team
CREATE OR REPLACE FUNCTION public.enforce_individual_team_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
declare
  v_count int;
  v_tier text;
  v_limit int;
  v_env text;
  v_is_club_staff boolean;
begin
  if new.club_id is null then
    select environment into v_env from public.subscriptions
      where user_id = new.owner_id
      order by created_at desc limit 1;
    v_env := coalesce(v_env, 'live');
    v_tier := public.current_tier(new.owner_id, v_env);

    v_limit := case v_tier
      when 'club_plan' then 999999
      when 'pro_plan' then 1
      else 2
    end;

    -- Coaches / team managers in any club get at least 1 personal team
    select exists (
      select 1 from public.club_members
      where user_id = new.owner_id
        and role in ('coach','team_manager')
    ) into v_is_club_staff;

    if v_is_club_staff and v_limit < 1 then
      v_limit := 1;
    end if;

    select count(*) into v_count from public.teams
      where owner_id = new.owner_id and club_id is null and id <> new.id;
    if v_count >= v_limit then
      raise exception 'Team limit reached for your plan (% allowed). Upgrade to add more.', v_limit;
    end if;
  end if;
  return new;
end;
$function$;

-- 2. New trigger: cap club teams (20 per club for admins, 1 per club for coach/team_manager)
CREATE OR REPLACE FUNCTION public.enforce_club_team_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
declare
  v_total int;
  v_owned int;
  v_is_admin boolean;
begin
  if new.club_id is null then
    return new;
  end if;

  v_is_admin := public.is_club_admin(new.club_id, new.owner_id);

  if v_is_admin then
    select count(*) into v_total from public.teams
      where club_id = new.club_id and id <> new.id;
    if v_total >= 20 then
      raise exception 'This club has reached the 20-team limit.';
    end if;
  else
    select count(*) into v_owned from public.teams
      where club_id = new.club_id
        and owner_id = new.owner_id
        and id <> new.id;
    if v_owned >= 1 then
      raise exception 'Coaches and team managers can create at most 1 team per club.';
    end if;
  end if;
  return new;
end;
$function$;

DROP TRIGGER IF EXISTS trg_enforce_club_team_limit ON public.teams;
CREATE TRIGGER trg_enforce_club_team_limit
  BEFORE INSERT ON public.teams
  FOR EACH ROW EXECUTE FUNCTION public.enforce_club_team_limit();

REVOKE EXECUTE ON FUNCTION public.enforce_club_team_limit() FROM PUBLIC, anon, authenticated;