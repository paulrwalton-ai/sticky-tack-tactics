
-- Roles enum and table
create type public.app_role as enum ('admin','coach','manager');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
create policy "profiles self read" on public.profiles for select using (auth.uid() = id);
create policy "profiles self update" on public.profiles for update using (auth.uid() = id);
create policy "profiles self insert" on public.profiles for insert with check (auth.uid() = id);

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique(user_id, role)
);
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role);
$$;

create policy "roles read self" on public.user_roles for select using (user_id = auth.uid() or public.has_role(auth.uid(),'admin'));
create policy "roles admin manage" on public.user_roles for all using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

-- Auto profile + first-user-as-admin trigger
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_count int;
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email,'@',1)));

  select count(*) into v_count from public.user_roles;
  if v_count = 0 then
    insert into public.user_roles(user_id, role) values (new.id, 'admin');
    insert into public.user_roles(user_id, role) values (new.id, 'coach');
  else
    insert into public.user_roles(user_id, role) values (new.id, 'coach');
  end if;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Teams
create table public.teams (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now()
);
alter table public.teams enable row level security;
create policy "teams owner all" on public.teams for all
  using (owner_id = auth.uid() or public.has_role(auth.uid(),'admin'))
  with check (owner_id = auth.uid() or public.has_role(auth.uid(),'admin'));

-- Helper: can the current user access (read/write) a team
create or replace function public.can_access_team(_team_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists(
    select 1 from public.teams t
    where t.id = _team_id
      and (t.owner_id = auth.uid() or public.has_role(auth.uid(),'admin'))
  );
$$;

-- Players
create table public.players (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  name text not null,
  jumper_number int not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (team_id, jumper_number)
);
alter table public.players enable row level security;
create policy "players via team" on public.players for all
  using (public.can_access_team(team_id))
  with check (public.can_access_team(team_id));

-- Matches
create type public.match_status as enum ('setup','in_progress','completed');

create table public.matches (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  opponent text not null default '',
  venue text default '',
  played_at timestamptz not null default now(),
  players_on_field int not null default 18,
  players_on_bench int not null default 4,
  quarter_length_seconds int not null default 1200,
  current_quarter int not null default 1,
  status public.match_status not null default 'setup',
  timer_running boolean not null default false,
  quarter_started_at timestamptz,
  quarter_elapsed_seconds int not null default 0,
  team_score_goals int not null default 0,
  team_score_behinds int not null default 0,
  opp_score_goals int not null default 0,
  opp_score_behinds int not null default 0,
  created_at timestamptz not null default now()
);
alter table public.matches enable row level security;
create policy "matches via team" on public.matches for all
  using (public.can_access_team(team_id))
  with check (public.can_access_team(team_id));

-- Match players (per-match snapshot of placement and time-on-ground)
create type public.player_location as enum ('field','bench','out');

create table public.match_players (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  location public.player_location not null default 'bench',
  position_key text,
  pos_x real,
  pos_y real,
  time_on_seconds int not null default 0,
  on_field_since timestamptz,
  unique(match_id, player_id)
);
alter table public.match_players enable row level security;
create policy "match_players via match" on public.match_players for all
  using (exists(select 1 from public.matches m where m.id = match_id and public.can_access_team(m.team_id)))
  with check (exists(select 1 from public.matches m where m.id = match_id and public.can_access_team(m.team_id)));

-- Stat events
create type public.stat_type as enum ('kick','handball','mark','tackle','goal','behind','possession');

create table public.stat_events (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  stat public.stat_type not null,
  delta int not null default 1,
  quarter int not null default 1,
  game_clock_seconds int not null default 0,
  created_at timestamptz not null default now()
);
alter table public.stat_events enable row level security;
create policy "stat_events via match" on public.stat_events for all
  using (exists(select 1 from public.matches m where m.id = match_id and public.can_access_team(m.team_id)))
  with check (exists(select 1 from public.matches m where m.id = match_id and public.can_access_team(m.team_id)));

-- Rotations log
create table public.rotations (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  from_location public.player_location,
  to_location public.player_location not null,
  from_position text,
  to_position text,
  quarter int not null default 1,
  game_clock_seconds int not null default 0,
  created_at timestamptz not null default now()
);
alter table public.rotations enable row level security;
create policy "rotations via match" on public.rotations for all
  using (exists(select 1 from public.matches m where m.id = match_id and public.can_access_team(m.team_id)))
  with check (exists(select 1 from public.matches m where m.id = match_id and public.can_access_team(m.team_id)));

create index on public.players(team_id);
create index on public.matches(team_id);
create index on public.match_players(match_id);
create index on public.stat_events(match_id, player_id);
create index on public.rotations(match_id);
