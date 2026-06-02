## 1. Player codes are missing

Right now `src/routes/teams.$teamId.tsx` only shows `player_code` when the viewer is a **club admin** (`isClubAdmin` check on lines 202 and 207). Personal-team owners, coaches, and team managers all see nothing, which is why codes look missing.

**Fix:** display the player code (and the copy button) to anyone who can already see the team — i.e. drop the `isClubAdmin` gate on those two blocks. RLS already restricts who can read the player row, so visibility = "can access this team".

The `parents_enabled` switch (line 217) stays admin-only, since that's a club-policy toggle.

## 2. Team-creation limits

Today `enforce_individual_team_limit` only counts personal (club_id IS NULL) teams against the owner's billing tier. Club teams have **no per-user cap**, and coaches/team_managers have no defined personal-team allowance separate from the billing tier.

New rules:

| Role | Personal teams (`club_id IS NULL`) | Club teams (per club) |
|---|---|---|
| Coach (club_members.role = `coach`) | 1 | 1 |
| Team manager (club_members.role = `team_manager`) | 1 | 1 |
| Club admin (club owner or `role = admin`) | (unchanged — follows tier) | up to 20 in that club |
| Individual (no club membership) | unchanged — follows tier | n/a |

### Database changes (single migration)

1. **Rewrite `enforce_individual_team_limit`** so that for a personal team insert it:
   - If the owner is a coach/team_manager in any club AND has no paid tier → allow up to **1** personal team.
   - Otherwise fall back to the existing tier-based limit (`starter=2`, `pro=1`, `club=∞`).

2. **New trigger `enforce_club_team_limit`** on `teams` BEFORE INSERT, runs when `NEW.club_id IS NOT NULL`:
   - Count existing teams in that club owned by `NEW.owner_id`.
   - If the owner is club admin or club owner → cap at **20** teams in the club total (count all teams in the club, not just theirs).
   - Else (coach/team_manager) → cap at **1** team in that club owned by them.
   - Raise a clear error message on violation.

3. Helper: reuse `is_club_admin(_club_id, _user_id)` and `has_club_role(_club_id, _user_id, _role)` already present.

### Frontend changes

- `src/routes/teams.index.tsx`: keep the "New personal team" form visible when the user is a coach/team_manager with 0 personal teams (currently the gate uses `teamLimit` from the tier, which gives 2 to starter — already permissive enough, so no change needed unless we tighten coaches to exactly 1). I will:
  - Trust the DB trigger as the source of truth.
  - Update the limit copy so when a coach/team_manager hits 1 personal team they see "Coaches and team managers can have 1 personal team" instead of the generic upgrade pitch.

- `src/routes/clubs.$clubId.tsx`: surface the same error from the trigger via the existing toast — no logic change, but add a small helper label under the "New team" form: "Coaches and team managers can create 1 team per club. Admins can create up to 20."

## Out of scope

- No changes to player limits, billing logic, or RLS read policies.
- No data migration — limits apply to **new** inserts; existing over-limit data is left alone.
