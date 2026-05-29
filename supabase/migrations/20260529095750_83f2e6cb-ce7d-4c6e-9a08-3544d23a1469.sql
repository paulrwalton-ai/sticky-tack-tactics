
-- Update player cap per tier
CREATE OR REPLACE FUNCTION public.enforce_individual_player_cap()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
declare
  v_owner uuid;
  v_club uuid;
  v_count int;
  v_tier text;
  v_limit int;
  v_env text;
begin
  select owner_id, club_id into v_owner, v_club from public.teams where id = NEW.team_id;
  if v_club is not null then
    return NEW;
  end if;

  select environment into v_env from public.subscriptions
    where user_id = v_owner
    order by created_at desc limit 1;
  v_env := coalesce(v_env, 'live');

  v_tier := public.current_tier(v_owner, v_env);
  v_limit := case v_tier
    when 'club_plan' then 999999
    when 'pro_plan' then 24
    else 2
  end;

  select count(*) into v_count
  from public.players p
  join public.teams t on t.id = p.team_id
  where t.owner_id = v_owner and t.club_id is null;

  if v_count >= v_limit then
    raise exception 'Player limit reached for your plan (% allowed). Upgrade to add more.', v_limit
      using errcode = 'check_violation';
  end if;
  return NEW;
end;
$function$;

-- Update team limit per tier: starter=2, pro=1, club=unlimited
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

    select count(*) into v_count from public.teams
      where owner_id = new.owner_id and club_id is null and id <> new.id;
    if v_count >= v_limit then
      raise exception 'Team limit reached for your plan (% allowed). Upgrade to add more.', v_limit;
    end if;
  end if;
  return new;
end;
$function$;
