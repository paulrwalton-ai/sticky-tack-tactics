import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Eye, EyeOff } from "lucide-react";

import { toast } from "sonner";
import benchdLogo from "@/assets/benchd-logo.png";

function PasswordInput({
  id,
  value,
  onChange,
  required,
  minLength,
  autoComplete,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  required?: boolean;
  minLength?: number;
  autoComplete?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input
        id={id}
        type={show ? "text" : "password"}
        required={required}
        minLength={minLength}
        autoComplete={autoComplete}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="pr-10"
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground"
        aria-label={show ? "Hide password" : "Show password"}
      >
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

export const Route = createFileRoute("/auth")({
  component: AuthPage,
});



function AuthPage() {
  const { user, signIn, signUp } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (user) navigate({ to: "/teams" });
  }, [user, navigate]);

  const [signInForm, setSignInForm] = useState({ email: "", password: "" });
  const [signUpForm, setSignUpForm] = useState({
    email: "",
    password: "",
    displayName: "",
  });

  async function onSignIn(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await signIn(signInForm.email, signInForm.password);
    setBusy(false);
    if (error) toast.error(error);
  }
  async function onSignUp(e: React.FormEvent) {
    e.preventDefault();
    if (signUpForm.password.length < 6) return toast.error("Password must be 6+ chars");
    setBusy(true);
    const { error } = await signUp(signUpForm.email, signUpForm.password, signUpForm.displayName);
    setBusy(false);
    if (error) toast.error(error);
    else toast.success("Account created — let's finish setup.");
  }
  async function onGoogle() {
    setBusy(true);
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin,
    });
    if (result.error) {
      setBusy(false);
      toast.error("Google sign-in failed");
    }
    // If redirected, the browser navigates away; if tokens returned, AuthProvider takes over.
  }
  async function onForgotPassword() {
    if (!signInForm.email) return toast.error("Enter your email above first");
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(signInForm.email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setBusy(false);
    if (error) toast.error(error.message);
    else toast.success("Password reset email sent. Check your inbox.");
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-muted px-4 py-10">
      <Card className="w-full max-w-md p-6">
        <div className="mb-6 text-center">
          <Link to="/" className="text-sm text-muted-foreground hover:underline">
            ← back
          </Link>
          <img src={benchdLogo} alt="Bench'd" className="mx-auto mt-2 h-20 w-auto" />
        </div>
        <Tabs defaultValue="signin">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="signin">Sign in</TabsTrigger>
            <TabsTrigger value="signup">Sign up</TabsTrigger>
          </TabsList>
          <TabsContent value="signin">
            <div className="space-y-3 pt-4">
              <Button type="button" variant="outline" className="w-full" onClick={onGoogle} disabled={busy}>
                Continue with Google
              </Button>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <div className="h-px flex-1 bg-border" /> or <div className="h-px flex-1 bg-border" />
              </div>
              <form onSubmit={onSignIn} className="space-y-3">
                <div>
                  <Label htmlFor="si-email">Email</Label>
                  <Input id="si-email" type="email" required value={signInForm.email}
                    onChange={(e) => setSignInForm({ ...signInForm, email: e.target.value })} />
                </div>
                <div>
                  <Label htmlFor="si-pw">Password</Label>
                  <PasswordInput id="si-pw" required autoComplete="current-password"
                    value={signInForm.password}
                    onChange={(v) => setSignInForm({ ...signInForm, password: v })} />
                </div>
                <Button type="submit" className="w-full" disabled={busy}>
                  {busy ? "..." : "Sign in"}
                </Button>
                <button type="button"
                  className="w-full text-center text-sm text-muted-foreground hover:underline"
                  onClick={onForgotPassword} disabled={busy}>
                  Forgot password?
                </button>
              </form>
            </div>
          </TabsContent>
          <TabsContent value="signup">
            <div className="space-y-3 pt-4">
              <Button type="button" variant="outline" className="w-full" onClick={onGoogle} disabled={busy}>
                Sign up with Google
              </Button>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <div className="h-px flex-1 bg-border" /> or <div className="h-px flex-1 bg-border" />
              </div>
            <form onSubmit={onSignUp} className="space-y-3">
              <div>
                <Label htmlFor="su-name">Your name</Label>
                <Input id="su-name" required value={signUpForm.displayName}
                  onChange={(e) => setSignUpForm({ ...signUpForm, displayName: e.target.value })} />
              </div>
              <div>
                <Label htmlFor="su-email">Email</Label>
                <Input id="su-email" type="email" required value={signUpForm.email}
                  onChange={(e) => setSignUpForm({ ...signUpForm, email: e.target.value })} />
              </div>
              <div>
                <Label htmlFor="su-pw">Password</Label>
                <PasswordInput id="su-pw" required minLength={6} autoComplete="new-password"
                  value={signUpForm.password}
                  onChange={(v) => setSignUpForm({ ...signUpForm, password: v })} />
              </div>
              <p className="text-xs text-muted-foreground">
                We'll ask about your account type (individual, club, or parent) on the next step.
              </p>


              <Button type="submit" className="w-full" disabled={busy}>
                {busy ? "..." : "Create account"}
              </Button>
            </form>
            </div>
          </TabsContent>
        </Tabs>
      </Card>
    </main>
  );
}
