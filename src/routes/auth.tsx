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
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { toast } from "sonner";
import benchdLogo from "@/assets/benchd-logo.png";

export const Route = createFileRoute("/auth")({
  component: AuthPage,
});

type Mode = "individual" | "join" | "create" | "parent";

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
    mode: "individual" as Mode,
    clubCode: "",
    clubName: "",
    clubPlayerCode: "",
    playerCode: "",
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
    if (signUpForm.mode === "join" && !signUpForm.clubCode.trim())
      return toast.error("Enter a club code");
    if (signUpForm.mode === "create" && !signUpForm.clubName.trim())
      return toast.error("Enter a club name");
    if (signUpForm.mode === "parent" && (!signUpForm.clubPlayerCode.trim() || !signUpForm.playerCode.trim()))
      return toast.error("Enter both club player code and player code");
    setBusy(true);
    const { error } = await signUp(signUpForm.email, signUpForm.password, signUpForm.displayName, {
      mode: signUpForm.mode,
      clubCode: signUpForm.clubCode,
      clubName: signUpForm.clubName,
      clubPlayerCode: signUpForm.clubPlayerCode,
      playerCode: signUpForm.playerCode,
    });
    setBusy(false);
    if (error) toast.error(error);
    else toast.success("Account created — signed in.");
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
    const { error } = await supabase.auth.resetPasswordForEmail(signInForm.email);
    setBusy(false);
    if (error) toast.error(error.message);
    else {
      toast.success("Reset code sent. Check your email.");
      navigate({ to: "/reset-password", search: { email: signInForm.email } });
    }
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
                  <Input id="si-pw" type="password" required value={signInForm.password}
                    onChange={(e) => setSignInForm({ ...signInForm, password: e.target.value })} />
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
                <Input id="su-pw" type="password" required minLength={6} value={signUpForm.password}
                  onChange={(e) => setSignUpForm({ ...signUpForm, password: e.target.value })} />
              </div>

              <div className="space-y-2 rounded border p-3">
                <Label>Account type</Label>
                <RadioGroup
                  value={signUpForm.mode}
                  onValueChange={(v) => setSignUpForm({ ...signUpForm, mode: v as Mode })}
                  className="space-y-1"
                >
                  <div className="flex items-center gap-2">
                    <RadioGroupItem value="individual" id="m-ind" />
                    <Label htmlFor="m-ind" className="font-normal">
                      Individual (up to 2 players, 2 teams — upgrade for more)
                    </Label>
                  </div>
                  <div className="flex items-center gap-2">
                    <RadioGroupItem value="join" id="m-join" />
                    <Label htmlFor="m-join" className="font-normal">Join a club</Label>
                  </div>
                  <div className="flex items-center gap-2">
                    <RadioGroupItem value="create" id="m-create" />
                    <Label htmlFor="m-create" className="font-normal">Create a club</Label>
                  </div>
                  <div className="flex items-center gap-2">
                    <RadioGroupItem value="parent" id="m-parent" />
                    <Label htmlFor="m-parent" className="font-normal">
                      I have a player code (free — up to 3 players)
                    </Label>
                  </div>
                </RadioGroup>
                {signUpForm.mode === "join" && (
                  <Input placeholder="Club code (e.g. AB12CD)"
                    value={signUpForm.clubCode}
                    onChange={(e) => setSignUpForm({ ...signUpForm, clubCode: e.target.value.toUpperCase() })} />
                )}
                {signUpForm.mode === "create" && (
                  <Input placeholder="Club name"
                    value={signUpForm.clubName}
                    onChange={(e) => setSignUpForm({ ...signUpForm, clubName: e.target.value })} />
                )}
                {signUpForm.mode === "parent" && (
                  <div className="space-y-2">
                    <Input placeholder="Club player code"
                      value={signUpForm.clubPlayerCode}
                      onChange={(e) => setSignUpForm({ ...signUpForm, clubPlayerCode: e.target.value.toUpperCase() })} />
                    <Input placeholder="Player code (from your club)"
                      value={signUpForm.playerCode}
                      onChange={(e) => setSignUpForm({ ...signUpForm, playerCode: e.target.value.toUpperCase() })} />
                    <p className="text-xs text-muted-foreground">
                      Both codes are provided by your club. Linked accounts get free access.
                    </p>
                  </div>
                )}
              </div>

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
