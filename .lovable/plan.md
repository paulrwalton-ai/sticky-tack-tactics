## Clubs, Individual accounts & roles

This is a significant restructure of how users, teams and players are organized. Here's the proposed plan.

### 1. Database changes

**New tables**
- `clubs` — `id`, `name`, `code` (unique 6-char join code), `owner_id`, `created_at`
- `club_members` — `id`, `club_id`, `user_id`, `role` (`admin` | `coach` | `team_manager` | `member`), `created_at`
- New enum `account_type` on `profiles`: `individual` | `club`
- New enum `club_role`

**Changes to existing tables**
- `profiles`: add `account_type` (`individual` default), `club_id` (nullable)
- `teams`: add `club_id` (nullable), `age_group`, `gender`, `colour` (existing `name` kept). For individuals, `club_id` is null and team is owned by user.
- `players`: add `date_of_birth` (optional), `notes` (optional), `created_by` — already linked to team via `team_id`. Add `expires_at` (only set for individual-owned players → 12 months from creation) for retention.

**RLS / functions**
- `is_club_member(_club_id, _user_id)`, `has_club_role(_club_id, _user_id, _role)` security-definer functions
- Update `can_access_team` to also allow club members of the team's club
- Teams policy: insert allowed if owner OR user has `admin`/`coach` role in club
- Players inherit team access
- Limit enforcement for individuals: trigger on `players` insert checks: if team has no `club_id`, user must own ≤ 4 players total across their individual teams; trigger on team_assignment of player ensures player not on > 2 teams

**Score restriction for individuals**
- Enforce in app + DB trigger: `matches.team_score_*` updates only allowed when the match's team has a `club_id`.

### 2. Signup flow (`/auth`)

Sign-up form gains a radio:
- **Individual** (default) — creates profile with `account_type='individual'`
- **Join a club** — text input for club code; on submit, validates code → adds to `club_members` with role `member`
- **Create a club** — name input; creates club, sets user as `admin` member, generates code

After signup, the chosen path is reflected in `profiles.account_type` and (if applicable) `club_id`.

### 3. Club admin UI

New route `/clubs/$clubId` (admins only):
- Show club code (copyable)
- Members list with role dropdown (`admin`, `coach`, `team_manager`, `member`) + remove
- Teams list grouped by age group, with create form (name, age group, gender, colour)
- Link to each team detail (existing `/teams/$teamId` reused; now shows club context if applicable)

### 4. Teams & players

- `/teams` (existing): for individuals shows their personal teams (max 2 enforced); for club users shows their club's teams filtered by what they have access to
- Team detail page: show age group / gender / colour badge; player form gains DOB
- Individual player cap (4) enforced in UI with friendly toast + DB trigger as backstop
- Player-on-max-2-teams enforced via a `player_team_assignments` join table OR by reusing existing team_id on players… **Decision:** keep current model where a player belongs to one team. The "max 2 teams" rule for individuals therefore means: an individual user can have up to 2 teams total and up to 4 distinct players, and the same player record can be duplicated across teams. Will confirm with user if a many-to-many is preferred. *(see Open question 1)*

### 5. Match scoring restriction

In `matches.$matchId.tsx`, hide the team score controls and skip the auto-team-score update in `addStat` when the match's team has no `club_id`. Show a small notice "Individual mode — team scores disabled".

### 6. Player data retention + PDF export (individuals)

- DB: nightly cleanup is overkill for now. Instead, on read filter out players where `expires_at < now()` for individual teams. Add a button on the player card "Export PDF" that uses `jspdf` to render player name, jumper, DOB, and aggregated stats (goals, behinds, etc. from `stat_events`) and downloads it. Add bulk "Export all" on the team page.
- Display expiry badge ("expires in X days") on individual players.

### Open questions

1. **Player ↔ team relationship for the "max 2 teams" rule**: currently each player belongs to one team. To literally support "a player assigned to up to 2 teams" we'd need a join table (breaking change). Is the simpler interpretation OK — individuals can have up to 2 teams + 4 players total, with the option to duplicate a player across both teams — or do you want the proper many-to-many?

2. **Club-member default role**: when someone joins with a code, should they start as `member` (read-only) and wait for an admin to promote them, or as `coach` immediately?

3. **Existing users**: the app already has users with teams. Should existing users default to `individual`, or should I leave their current owner-based access intact and only apply the new rules to new accounts?

Once you confirm these I'll ship it in one pass (migration → signup → club admin → restrictions → PDF export).
