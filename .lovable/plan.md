## Problem

Clicking the "reset password" link in the email currently signs the user straight into the app. That happens because `resetPasswordForEmail` is called without a `redirectTo`, so the Supabase recovery link redirects to the Site URL (`/`), and `detectSessionInUrl` establishes a normal session — no password is ever changed.

The existing `/reset-password` page expects a 6-digit code typed in by the user, which doesn't match the link-based email Supabase actually sends.

## Fix

1. **`src/routes/auth.tsx` — forgot-password handler**
   - Pass `redirectTo: \`${window.location.origin}/reset-password\`` to `supabase.auth.resetPasswordForEmail(email, { ... })`.
   - After sending, show a toast telling the user to check their email; stop navigating to `/reset-password` with an `email` query (no code entry needed).

2. **`src/routes/reset-password.tsx` — rewrite as a recovery-session page**
   - Drop `email` / `code` / `verifyOtp` flow.
   - On mount, subscribe to `supabase.auth.onAuthStateChange`. Treat the page as "ready to reset" when either:
     - the event is `PASSWORD_RECOVERY`, or
     - a session already exists when the page loads via the recovery link (Supabase's `detectSessionInUrl` resolves the hash before the listener fires).
   - Render a single form with a "New password" + "Confirm password" input.
   - On submit: `supabase.auth.updateUser({ password })` → on success show toast → `supabase.auth.signOut()` → `navigate({ to: "/auth" })`.
   - If the user opens `/reset-password` directly without a recovery session, show a short message + link back to `/auth` to request a new reset email.
   - Keep the route public (no `_authenticated` move).

3. **`src/lib/auth.tsx` — don't auto-route recovery sessions into the app**
   - In the `onAuthStateChange` callback, if the event is `PASSWORD_RECOVERY`, skip `loadAll` and any default post-sign-in side-effects so the user stays on `/reset-password`. (No other consumers redirect on sign-in today, so no further changes are needed.)

## Out of scope

- No email template edits — the default Supabase recovery email already uses `{{ .ConfirmationURL }}`, which now correctly points at `/reset-password`.
- No changes to billing, teams, or other routes.
