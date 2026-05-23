
-- Enums
do $$ begin
  create type public.account_type as enum ('individual','club');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.club_role as enum ('admin','coach','team_manager','member');
exception when duplicate_object then null; end $$;

-- Clubs
create table if not exists public.clubs (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text not null unique,
  owner_id uuid not null,
  created_at timestamptz not null default now()
);
alter table public.clubs enable row level security;

create table if not exists public.club_members (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs(id) on delete cascade,
  user_id uuid not null,
  role public.club_role not null default 'member',
  created_at timestamptz not null default now(),
  unique (club_id, user_id)
);
alter table public.club_members enable row level security;

-- Profile extensions
alter table public.profiles
  add column if not exists account_type public.account_type not null default 'individual',
  add column if not exists club_id uuid references public.clubs(id) on delete set null;

-- Team extensions
alter table public.teams
  add column if not exists club_id uuid references public.clubs(id) on delete cascade,
  add column if not exists age_group text,
  add column if not exists gender text,
  add column if not exists colour text;

-- Player extensions
alter table public.players
  add column if not exists date_of_birth date,
  add column if not exists expires_at timestamptz;

-- Helper functions
create or replace function public.is_club_member(_club_id uuid, _user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.club_members where club_id = _club_id and user_id = _user_id);
$$;

create or replace function public.has_club_role(_club_id uuid, _user_id uuid, _role public.club_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.club_members where club_id = _club_id and user_id = _user_id and role = _role);
$$;

create or replace function public.is_club_admin(_club_id uuid, _user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.clubs c where c.id = _club_id and c.owner_id = _user_id
    union all
    select 1 from public.club_members where club_id = _club_id and user_id = _user_id and role = 'admin'
  );
$$;

-- Update team access to include club membership
create or replace function public.can_access_team(_team_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select
    public.has_role(auth.uid(), 'admin')
    or exists (select 1 from public.teams t where t.id = _team_id and t.owner_id = auth.uid())
    or public.is_team_member(_team_id, auth.uid())
    or exists (
      select 1 from public.teams t
      where t.id = _team_id and t.club_id is not null
        and public.is_club_member(t.club_id, auth.uid())
    );
$$;

-- Clubs RLS
drop policy if exists "clubs read members" on public.clubs;
create policy "clubs read members" on public.clubs for select
  using (owner_id = auth.uid() or public.is_club_member(id, auth.uid()) or public.has_role(auth.uid(),'admin'));

drop policy if exists "clubs insert auth" on public.clubs;
create policy "clubs insert auth" on public.clubs for insert
  with check (owner_id = auth.uid());

drop policy if exists "clubs update admin" on public.clubs;
create policy "clubs update admin" on public.clubs for update
  using (owner_id = auth.uid() or public.is_club_admin(id, auth.uid()) or public.has_role(auth.uid(),'admin'));

drop policy if exists "clubs delete owner" on public.clubs;
create policy "clubs delete owner" on public.clubs for delete
  using (owner_id = auth.uid() or public.has_role(auth.uid(),'admin'));

-- Club members RLS
drop policy if exists "club_members read self or club" on public.club_members;
create policy "club_members read self or club" on public.club_members for select
  using (
    user_id = auth.uid()
    or public.is_club_admin(club_id, auth.uid())
    or public.is_club_member(club_id, auth.uid())
    or public.has_role(auth.uid(),'admin')
  );

drop policy if exists "club_members self join" on public.club_members;
create policy "club_members self join" on public.club_members for insert
  with check (user_id = auth.uid() or public.is_club_admin(club_id, auth.uid()));

drop policy if exists "club_members admin manage" on public.club_members;
create policy "club_members admin manage" on public.club_members for update
  using (public.is_club_admin(club_id, auth.uid()) or public.has_role(auth.uid(),'admin'));

drop policy if exists "club_members admin delete" on public.club_members;
create policy "club_members admin delete" on public.club_members for delete
  using (public.is_club_admin(club_id, auth.uid()) or user_id = auth.uid() or public.has_role(auth.uid(),'admin'));

-- Replace teams owner-only insert with broader insert (kept ALL policy still uses can_access_team for select/update/delete)
drop policy if exists "teams insert" on public.teams;
create policy "teams insert" on public.teams for insert
  with check (
    owner_id = auth.uid()
    and (
      club_id is null
      or public.is_club_admin(club_id, auth.uid())
      or public.has_club_role(club_id, auth.uid(), 'coach')
      or public.has_club_role(club_id, auth.uid(), 'team_manager')
    )
  );

-- Trigger: enforce individual player limits (max 4 across personal teams) + 12-month expiry
create or replace function public.enforce_individual_player_limits()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_owner uuid;
  v_club uuid;
  v_count int;
begin
  select owner_id, club_id into v_owner, v_club from public.teams where id = new.team_id;
  if v_club is null then
    -- individual team: set expiry, enforce 4-player cap
    if new.expires_at is null then
      new.expires_at := now() + interval '12 months';
    end if;
    select count(*) into v_count
    from public.players p
    join public.teams t on t.id = p.team_id
    where t.owner_id = v_owner and t.club_id is null
      and (p.expires_at is null or p.expires_at > now());
    if (tg_op = 'INSERT') and v_count >= 4 then
      raise exception 'Individual accounts can have at most 4 active players';
    end if;
  else
    new.expires_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_enforce_individual_player_limits on public.players;
create trigger trg_enforce_individual_player_limits
before insert or update on public.players
for each row execute function public.enforce_individual_player_limits();

-- Trigger: enforce max 2 personal teams per individual user
create or replace function public.enforce_individual_team_limit()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_count int;
begin
  if new.club_id is null then
    select count(*) into v_count from public.teams
      where owner_id = new.owner_id and club_id is null and id <> new.id;
    if v_count >= 2 then
      raise exception 'Individual accounts can have at most 2 teams';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_enforce_individual_team_limit on public.teams;
create trigger trg_enforce_individual_team_limit
before insert on public.teams
for each row execute function public.enforce_individual_team_limit();
