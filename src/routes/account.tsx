import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { useServerFn } from "@tanstack/react-start";
import { confirmAccountReset } from "@/utils/account.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { AlertTriangle, KeyRound, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/account")({
  component: AccountPage,
  head: () => ({
    meta: [
      { title: "Account settings | Bench'd" },
      {
        name: "description",
        content:
          "Manage your Bench'd account: change your password or reset your account and start fresh.",
      },
      { property: "og:title", content: "Account settings | Bench'd" },
      {
        property: "og:description",
        content: "Change your password or reset your Bench'd account.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function AccountPage() {
  const { user, reloadProfile } = useAuth();
  const navigate = useNavigate();
  const runReset = useServerFn(confirmAccountReset);

  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [savingPw, setSavingPw] = useState(false);

  const [warnOpen, setWarnOpen] = useState(false);
  const [codeSent, setCodeSent] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    if (pw.length < 8) return toast.error("Password must be at least 8 characters");
    if (pw !== pw2) return toast.error("Passwords don't match");
    setSavingPw(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setSavingPw(false);
    if (error) return toast.error(error.message);
    setPw("");
    setPw2("");
    toast.success("Password updated");
  }

  async function sendCode() {
    if (!user?.email) return;
    setBusy(true);
    const { error } = await supabase.auth.signInWithOtp({
      email: user.email,
      options: { shouldCreateUser: false },
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    setCodeSent(true);
    toast.success(`Verification code sent to ${user.email}`);
  }

  async function doReset() {
    setBusy(true);
    try {
      await runReset({ data: { code: code.trim() } });
      toast.success("Your account has been reset");
      setCode("");
      setCodeSent(false);
      setWarnOpen(false);
      await reloadProfile();
      navigate({ to: "/onboarding" });
    } catch (e: any) {
      toast.error(e?.message ?? "Reset failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell title="Account">
      <div className="mx-auto max-w-xl space-y-4">
        <Card className="p-4">
          <h2 className="mb-1 flex items-center gap-2 font-semibold">
            <KeyRound className="h-4 w-4" /> Change password
          </h2>
          <p className="mb-3 text-xs text-muted-foreground">
            Signed in as {user?.email}
          </p>
          <form onSubmit={changePassword} className="space-y-3">
            <div className="relative">
              <Input
                type={showPw ? "text" : "password"}
                placeholder="New password"
                value={pw}
                onChange={(e) => setPw(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setShowPw((s) => !s)}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground"
                aria-label={showPw ? "Hide password" : "Show password"}
              >
                {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <Input
              type={showPw ? "text" : "password"}
              placeholder="Confirm new password"
              value={pw2}
              onChange={(e) => setPw2(e.target.value)}
            />
            <Button type="submit" disabled={savingPw}>
              {savingPw ? "Saving…" : "Update password"}
            </Button>
          </form>
        </Card>

        <Card className="border-destructive/40 p-4">
          <h2 className="mb-1 flex items-center gap-2 font-semibold text-destructive">
            <AlertTriangle className="h-4 w-4" /> Reset my account
          </h2>
          <p className="text-sm text-muted-foreground">
            Clears all of your data and starts you over with a fresh setup. Your login and
            anything you've purchased are kept.
          </p>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            <li>Removes your teams, players, matches and statistics</li>
            <li>Removes your club memberships and any clubs you own</li>
            <li>Removes links to players you follow as a parent</li>
            <li>Keeps your login, season passes and match credits</li>
          </ul>
          <Button variant="destructive" className="mt-4" onClick={() => setWarnOpen(true)}>
            Reset my account
          </Button>
        </Card>
      </div>

      <AlertDialog open={warnOpen} onOpenChange={(o) => !o && setWarnOpen(false)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>This permanently removes your data</AlertDialogTitle>
            <AlertDialogDescription>
              Your teams, players, matches, statistics and club associations will be deleted and
              cannot be recovered. To continue, we'll email a 6-digit verification code to{" "}
              {user?.email}.
            </AlertDialogDescription>
          </AlertDialogHeader>

          {codeSent && (
            <div className="space-y-2">
              <label className="text-xs text-muted-foreground">Verification code</label>
              <Input
                inputMode="numeric"
                maxLength={6}
                placeholder="123456"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              />
              <button
                type="button"
                onClick={sendCode}
                className="text-xs text-muted-foreground underline"
              >
                Send a new code
              </button>
            </div>
          )}

          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            {codeSent ? (
              <AlertDialogAction
                onClick={(e) => {
                  e.preventDefault();
                  doReset();
                }}
                disabled={busy || code.length !== 6}
              >
                {busy ? "Resetting…" : "Confirm reset"}
              </AlertDialogAction>
            ) : (
              <AlertDialogAction
                onClick={(e) => {
                  e.preventDefault();
                  sendCode();
                }}
                disabled={busy}
              >
                {busy ? "Sending…" : "Email me a code"}
              </AlertDialogAction>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppShell>
  );
}
