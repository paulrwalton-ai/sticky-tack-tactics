## Goal

Three layers of account administration:

1. **Super admin** — full visibility of clubs, teams, individuals, parents and their plans, plus password resets for anyone.
2. **Club admin** — same abilities scoped to their own club (coaches, team managers, parents).
3. **Individual** — self-service password reset and a full account reset guarded by an emailed verification code.

## 1. Super admin panel (rebuild of `/super-admin`)

New **Overview** tab with counts (clubs, teams, individuals, parents, active passes/credits) and a global search box that filters every tab.

Improved tabs:
- **Clubs** — each club expands to show its teams, members with roles, and the parents linked to players in that club. Shows the club's current plan (season pass tier / match credits / matches remaining).
- **Individuals** — one row per user: name, email, account type, plan tier (season pass, credits, or free), teams owned, players linked as a parent, last sign-in. Actions: send password reset, edit, delete.
- **Parents** — dedicated tab listing parent accounts, the players they're linked to, and the club each player belongs to. Action: send password reset, unlink a player.
- **Teams / Players** — kept as-is with the search filter applied.

Plan data comes from the existing `season_passes` / `match_credits` tables, fetched for all owners in one query.

## 2. Club administrator management

On the club page (`/clubs/$clubId`), a **People** section visible only to club admins:
- Lists members (coach / team manager / member) with email, role dropdown, remove.
- Lists parents linked to players in the club, with the player name and the ability to disable parent stat entry.
- A "Send password reset" button on each row.

Club admins send reset emails only — they never set or view passwords. Enforced server-side: a new admin endpoint verifies the caller is an admin of the club that the target user belongs to before sending a reset.

## 3. Individual account self-service

New **Account** page reachable from the header menu:
- **Change password** — current password confirmation then new password.
- **Reset my account** — destructive flow:
  1. Warning screen listing exactly what will be removed (teams, players, matches, stats, club memberships, parent links) and what is kept (login and any purchased season passes / match credits).
  2. "Send verification code" emails a 6-digit code valid for 15 minutes.
  3. User enters the code; on success the account data is wiped server-side and they land on a fresh onboarding screen.

Codes are single-use, rate limited (max 5 per hour per user), and verified server-side — never checked in the browser.

## 4. Email setup

Branded app emails are not yet configured on this project, so the verification code needs a sender domain first. Once the domain is set up I'll add the email infrastructure and a branded "Confirm account reset" template matching the Bench'd look.

<presentation-actions>
<presentation-open-email-setup>Set up email domain</presentation-open-email-setup>
</presentation-actions>

## Technical notes

- Migration: `account_reset_codes` table (user_id, code hash, expires_at, consumed_at, attempts) with service-role-only grants and RLS enabled; no client access.
- Server functions in `src/utils/account.functions.ts`: `requestAccountResetCode`, `confirmAccountReset` (both `requireSupabaseAuth`). Reset deletes owned teams/players/matches/stats, `club_members` rows and `player_parents` rows for the caller, resets their `profiles` row to un-onboarded, and deliberately leaves `season_passes` / `match_credits` / `payment_grants` untouched.
- Extend `src/routes/api/admin.users.ts` with a `send_password_reset_scoped` action: allows a super admin unconditionally, or a club admin when `is_club_admin(club_id, caller)` is true and the target is a member of that club (or a parent of a player in that club).
- New `useAdminOverview` hook batching the super admin queries; plan derivation reuses the logic in `src/hooks/useEntitlement.ts` extracted into a shared helper.
- Email template `src/lib/email-templates/account-reset-code.tsx` registered in the templates registry after infrastructure setup.
