import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";

const searchSchema = z.object({ email: z.string().email().optional() });

export const Route = createFileRoute("/reset-password")({
  validateSearch: searchSchema,
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const { email: emailFromQuery } = Route.useSearch();
  const [email, setEmail] = useState(emailFromQuery ?? "");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [verified, setVerified] = useState(false);

  async function onResend() {
    if (!email) return toast.error("Enter your email");
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email);
    setBusy(false);
    if (error) toast.error(error.message);
    else toast.success("New code sent");
  }

  async function onVerify(e: React.FormEvent) {
    e.preventDefault();
    if (!email || !code) return toast.error("Email and code required");
    setBusy(true);
    const { error } = await supabase.auth.verifyOtp({
      email,
      token: code.trim(),
      type: "recovery",
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    setVerified(true);
    toast.success("Code verified — set a new password");
  }

  async function onUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 6) return toast.error("Password must be 6+ chars");
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Password updated");
    navigate({ to: "/teams" });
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
            {verified
              ? "Choose a new password"
              : "Enter the code we emailed you"}
          </p>
        </div>

        {!verified ? (
          <form onSubmit={onVerify} className="space-y-3">
            <div>
              <Label htmlFor="rp-email">Email</Label>
              <Input
                id="rp-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="rp-code">Verification code</Label>
              <Input
                id="rp-code"
                required
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="6-digit code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </div>
            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? "..." : "Verify code"}
            </Button>
            <button
              type="button"
              className="w-full text-center text-sm text-muted-foreground hover:underline"
              onClick={onResend}
              disabled={busy}
            >
              Resend code
            </button>
          </form>
        ) : (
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
            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? "..." : "Update password"}
            </Button>
          </form>
        )}
      </Card>
    </main>
  );
}
