## Why two clubs are created

The "Create a club" flow currently runs **twice** for a brand-new account:

1. On `/auth` sign-up, `signUp()` in `src/lib/auth.tsx` calls `applyOnboarding(...)` which inserts the club (club #1) and sets `profiles.onboarded = true`.
2. Supabase fires `onAuthStateChange` the moment the user is created — `loadAll()` reads the profile **before** `applyOnboarding` has finished, so `onboarded` is briefly `false` in React state.
3. `OnboardingGate` in `src/routes/__root.tsx` sees `onboarded === false` and redirects to `/onboarding`. The user lands on that page (often with the same club name still typed) and submits again → club #2.

There is no DB constraint stopping a single owner from creating multiple clubs, and `applyOnboarding` has no "already done" guard, so the second submit succeeds.

## Fix

Single source of truth for onboarding: the `/onboarding` screen. The `/auth` sign-up form becomes the lightweight email/password/name step, and account-mode selection (individual / join / create / parent) only happens on `/onboarding`. This also matches the Google sign-up flow, removing a whole class of race conditions.

### 1. `src/routes/auth.tsx` — slim down sign-up

- Remove the Account-type radio group and the `clubCode` / `clubName` / `clubPlayerCode` / `playerCode` inputs from the Sign-up tab.
- `onSignUp` calls `signUp(email, password, displayName)` with **no** `opts`.
- After success, `OnboardingGate` will route the new user to `/onboarding`.

### 2. `src/lib/auth.tsx` — stop running onboarding inside `signUp`

- Drop the `opts` parameter and the `applyOnboarding(...)` call from `signUp`.
- Keep `reloadProfile` so `/onboarding` can refresh state after it runs.

### 3. `src/lib/onboarding.ts` — make `applyOnboarding` idempotent (defence in depth)

Before doing any work, short-circuit if the user is already set up:

- `create` mode: if the user already owns a club (`clubs.owner_id = uid`), skip insert; just mark `onboarded = true` and return success.
- `join` mode: if the user is already a `club_members` row for that club, skip insert.
- `parent` mode: if the `player_parents` row already exists, skip insert.
- `individual` mode: unchanged (just marks onboarded).

This guarantees that even if the screen is somehow submitted twice (double-click, retry after a network hiccup) only one club exists.

### 4. `src/routes/onboarding.tsx` — guard the submit button

- Disable the submit while `busy` (already done) **and** while `reloadProfile` is in flight.
- After a successful create, navigate immediately and don't allow re-submit.

### Out of scope

- No DB migration / unique constraint on `clubs(owner_id, name)` — the user may legitimately want to own multiple clubs later via the in-app flow. The idempotency guard above only blocks the onboarding double-submit.
- No change to club-team limits, billing, or RLS.
- Existing duplicate clubs already in your account aren't auto-deleted; you can remove the extra one from the club page.

## How to verify in preview

1. Sign out, then sign up a brand-new email on `/auth` (the form will no longer ask for club name).
2. You'll land on `/onboarding`. Pick "Create a new club", enter a name, Continue.
3. Go to `/teams` → exactly **one** club listed.
4. Bonus: open DevTools, throttle network to Slow 3G, and double-click Continue on `/onboarding` → still one club.
