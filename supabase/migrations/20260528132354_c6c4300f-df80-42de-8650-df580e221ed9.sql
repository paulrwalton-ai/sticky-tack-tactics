-- Subscriptions
create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  paddle_subscription_id text not null unique,
  paddle_customer_id text not null,
  product_id text not null,
  price_id text not null,
  status text not null default 'active',
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean default false,
  environment text not null default 'sandbox',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index idx_subscriptions_user_id on public.subscriptions(user_id);
create index idx_subscriptions_paddle_id on public.subscriptions(paddle_subscription_id);

grant select on public.subscriptions to authenticated;
grant all on public.subscriptions to service_role;

alter table public.subscriptions enable row level security;

create policy "Users can view own subscription"
  on public.subscriptions for select
  using (auth.uid() = user_id);

create policy "Service role can manage subscriptions"
  on public.subscriptions for all
  using (auth.role() = 'service_role');

-- Active subscription helper
create or replace function public.has_active_subscription(
  user_uuid uuid,
  check_env text default 'live'
)
returns boolean language sql security definer set search_path = public as $$
  select exists (
    select 1 from public.subscriptions
    where user_id = user_uuid
    and environment = check_env
    and (
      (status in ('active', 'trialing') and (current_period_end is null or current_period_end > now()))
      or (status = 'canceled' and current_period_end > now())
    )
  );
$$;

-- Current tier helper: 'starter' | 'pro' | 'club'
create or replace function public.current_tier(
  user_uuid uuid,
  check_env text default 'live'
)
returns text language sql stable security definer set search_path = public as $$
  select coalesce(
    (
      select product_id from public.subscriptions
      where user_id = user_uuid
      and environment = check_env
      and (
        (status in ('active', 'trialing') and (current_period_end is null or current_period_end > now()))
        or (status = 'canceled' and current_period_end > now())
      )
      order by case product_id when 'club_plan' then 2 when 'pro_plan' then 1 else 0 end desc,
               created_at desc
      limit 1
    ),
    'starter_plan'
  )::text;
$$;

-- Update the individual player cap: Starter=1, Pro=4, Club=unlimited (paid).
-- Replace any prior trigger logic.
create or replace function public.enforce_individual_player_cap()
returns trigger language plpgsql security definer set search_path = public as $$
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
    return NEW; -- Club teams: limit enforced by club subscription separately
  end if;

  -- Determine env from any subscription row for this user (default live)
  select environment into v_env from public.subscriptions
    where user_id = v_owner
    order by created_at desc limit 1;
  v_env := coalesce(v_env, 'live');

  v_tier := public.current_tier(v_owner, v_env);
  v_limit := case v_tier
    when 'club_plan' then 999999
    when 'pro_plan' then 4
    else 1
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
$$;

drop trigger if exists trg_enforce_individual_player_cap on public.players;
create trigger trg_enforce_individual_player_cap
  before insert on public.players
  for each row execute function public.enforce_individual_player_cap();

-- Restrict team scoring updates on individual matches to Pro/Club
create or replace function public.enforce_team_scoring_tier()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_owner uuid;
  v_club uuid;
  v_tier text;
  v_env text;
begin
  select owner_id, club_id into v_owner, v_club from public.teams where id = NEW.team_id;
  if v_club is not null then return NEW; end if;

  -- Only check when scoring fields changed
  if NEW.team_score_goals is distinct from OLD.team_score_goals
     or NEW.team_score_behinds is distinct from OLD.team_score_behinds
     or NEW.opp_score_goals is distinct from OLD.opp_score_goals
     or NEW.opp_score_behinds is distinct from OLD.opp_score_behinds then
    select environment into v_env from public.subscriptions
      where user_id = v_owner order by created_at desc limit 1;
    v_env := coalesce(v_env, 'live');
    v_tier := public.current_tier(v_owner, v_env);
    if v_tier = 'starter_plan' then
      raise exception 'Team scoring requires Pro or Club plan.'
        using errcode = 'check_violation';
    end if;
  end if;
  return NEW;
end;
$$;

drop trigger if exists trg_enforce_team_scoring_tier on public.matches;
create trigger trg_enforce_team_scoring_tier
  before update on public.matches
  for each row execute function public.enforce_team_scoring_tier();
