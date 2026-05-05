-- Team assignments
create table public.team_assignments (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null,
  user_id uuid not null,
  role text not null check (role in ('coach','manager')),
  created_at timestamptz not null default now(),
  unique (team_id, user_id, role)
);

alter table public.team_assignments enable row level security;

-- Helper: is user assigned to the team (any role)
create or replace function public.is_team_member(_team_id uuid, _user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.team_assignments
    where team_id = _team_id and user_id = _user_id
  );
$$;

-- Replace can_access_team to include assigned members
create or replace function public.can_access_team(_team_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    public.has_role(auth.uid(), 'admin')
    or exists (select 1 from public.teams t where t.id = _team_id and t.owner_id = auth.uid())
    or public.is_team_member(_team_id, auth.uid());
$$;

-- RLS for team_assignments
create policy "assignments admin manage"
on public.team_assignments
for all
using (public.has_role(auth.uid(), 'admin'))
with check (public.has_role(auth.uid(), 'admin'));

create policy "assignments read self or team owner"
on public.team_assignments
for select
using (
  user_id = auth.uid()
  or exists (select 1 from public.teams t where t.id = team_id and t.owner_id = auth.uid())
);

-- Allow admins to read all profiles (so admin panel can list users)
create policy "profiles admin read all"
on public.profiles
for select
using (public.has_role(auth.uid(), 'admin'));

-- Allow admins to read all teams (already covered via owner_id check + has_role in teams policy).
-- The existing teams policy already includes has_role(auth.uid(),'admin'), good.