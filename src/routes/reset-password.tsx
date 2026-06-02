import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";

export const Route = createFileRoute("/reset-password")({
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [checking, setChecking] = useState(true);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") {
        setReady(true);
        setChecking(false);
      } else if (session) {
        setReady(true);
        setChecking(false);
      }
    });
    // Fallback: if the hash was already processed before listener attached
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) setReady(true);
      setChecking(false);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  async function onUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 6) return toast.error("Password must be 6+ chars");
    if (password !== confirm) return toast.error("Passwords do not match");
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      setBusy(false);
      return toast.error(error.message);
    }
    await supabase.auth.signOut();
    setBusy(false);
    toast.success("Password updated. Please sign in.");
    navigate({ to: "/auth" });
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-muted px-4 py-10">
      <Card className="w-full max-w-md p-6">
        <div className="mb-6 text-center">
          <Link to="/auth" className="text-sm text-muted-foreground hover:underline">
            ← back to sign in
          </Link>
          <h1 className="mt-2 text-2xl font-bold">Reset password</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {ready ? "Choose a new password" : "Verifying reset link…"}
          </p>
        </div>

        {checking ? (
          <p className="text-center text-sm text-muted-foreground">Loading…</p>
        ) : ready ? (
          <form onSubmit={onUpdate} className="space-y-3">
            <div>
              <Label htmlFor="new-pw">New password</Label>
              <Input
                id="new-pw"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="confirm-pw">Confirm password</Label>
              <Input
                id="confirm-pw"
                type="password"
                required
                minLength={6}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
            </div>
            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? "..." : "Update password"}
            </Button>
          </form>
        ) : (
          <div className="space-y-3 text-center text-sm">
            <p className="text-muted-foreground">
              This reset link is invalid or has expired.
            </p>
            <Link to="/auth" className="inline-block text-primary hover:underline">
              Request a new reset email
            </Link>
          </div>
        )}
      </Card>
    </main>
  );
}
