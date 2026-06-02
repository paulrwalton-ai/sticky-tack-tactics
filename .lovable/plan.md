# Player Codes, Parent Access & Stat Overrides

## What we're building

1. **Two club codes**: existing `code` keeps working for staff; add a new `player_code` for parents/players.
2. **Per-player code**: every player gets a unique `player_code` the club hands to the parent.
3. **Parent signup flow**: individuals can enter a club player-code + a player code at signup (or later). This links their account to that player.
4. **Free access when linked**: if an individual is linked to ≥1 club player, billing is bypassed (no charges, limits relaxed to 3 players).
5. **Individual stat entry**: parents can record stats for their linked player.
6. **Score overrides**: club/team-entered goals/points override parent entries. Parent scores never appear in club totals.
7. **Club toggles**: club/team admins can enable/disable parent stat entry team-wide or per-player.

## Data model changes

### `clubs`
- add `player_code TEXT UNIQUE` (auto-generated like existing `code`)
- add `parents_enabled BOOLEAN DEFAULT true` (team-wide toggle)

### `players`
- add `player_code TEXT UNIQUE` (generated on insert)
- add `parents_enabled BOOLEAN DEFAULT true` (per-player override; null = inherit club)

### New table `player_parents`
| col | type |
|---|---|
| id | uuid pk |
| player_id | uuid (club player) |
| user_id | uuid (individual account) |
| created_at | timestamptz |
unique(player_id, user_id), and `unique(user_id)` enforced via app rule of max 3.

Actually: allow up to 3 rows per user_id. No DB unique on user_id; enforce count ≤ 3 in trigger.

### `stat_events` & `matches`
- add `source TEXT NOT NULL DEFAULT 'club'` — `'club'` or `'parent'`
- club totals queries filter `source = 'club'`
- parent stats view their own `source = 'parent'` rows

### Score override behavior
- `matches.team_score_*` are club-authoritative. Parents write to a new `parent_match_scores` table (per parent per match), only viewable by themselves. Club totals ignore.

## RLS / functions

- `is_player_parent(_player_id, _user_id)` security-definer helper.
- `can_access_team` extended to return true for parents (read-only-ish to their player).
- Parents can SELECT their player + matches; INSERT stat_events with `source='parent'` only; cannot modify club-source rows.
- Trigger: enforce parents_enabled (club + per-player) on parent inserts.
- Trigger: cap `player_parents` at 3 per user_id.
- Trigger: auto-generate `player_code` + `clubs.player_code`.

## Billing

`useSubscription`: if user has ≥1 row in `player_parents`, return tier `'parent'` with `playerLimit=3`, `teamLimit=0`, `canTeamScore=false`, and treat as paid (don't push to /billing). Server-side: `current_tier` updated to return `'parent_plan'` so DB limit triggers allow up to 3 players (though parents won't create players — they're linked to existing club players, so player_count cap doesn't apply the same way; we just don't run the personal-team triggers for them).

## UI changes

### Signup (`auth.tsx`)
- New "I have a player code" mode in individual signup → asks for club player-code + player code. On success, inserts `player_parents` row.

### Club admin page (`clubs.$clubId.tsx`)
- Show both codes (staff + player).
- Team-wide "Allow parent stat entry" switch.

### Player list (`teams.$teamId.tsx`)
- Show each player's `player_code` (copy button) for club admins.
- Per-player "Allow parent stats" switch for club admins.

### Account page (settings or new `/family`)
- Show linked players, allow adding more (up to 3) via code.

### Parent view
- Linked players appear in their teams list as read-only with a "Record stats" affordance.
- Match screen: parents see a stripped-down stat entry; club-entered scores show as authoritative; their own scores live in "My stats" view.

## Implementation order

1. Migration: schema + codes + triggers + RLS + `is_player_parent` + updated `current_tier`.
2. Update `useSubscription` for parent tier.
3. Auth signup: add player-code mode.
4. Club + team UI: display codes, toggles.
5. Parent stat entry path in match screen with `source='parent'`.
6. Stats/summary queries: filter `source='club'` for club totals; parent-only view for parent's own.
7. Account page: manage linked players.

## Testing notes

- Create a club → note both codes.
- As club admin, add a player → note player_code.
- Sign up new individual with player-code flow → verify no billing prompt, player appears, limited to 3.
- Record club stats vs parent stats → verify club totals ignore parent rows.
- Toggle parents_enabled off at club then per-player → verify parent insert is blocked.

## Open questions for you

1. **Players per club player-code**: should multiple parents be able to link to the same player (mum + dad)? I'll allow it (no unique on player_id).
2. **Existing free tier**: parents currently get the Starter free experience (2 players/2 teams). Should parents see ANY of the personal-team UI, or just the linked-player view? I'll hide personal team creation for parent accounts.
3. **Match scope for parents**: parents only see matches their linked player is in, right? I'll filter that way.
4. **Codes format**: 8-char alphanumeric like existing `code`? Yes.

If those defaults are wrong, tell me before I migrate. Otherwise I'll proceed in the next message with the migration first.