import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { useAuth } from "@/lib/auth";
import { applyOnboarding, type OnboardingMode } from "@/lib/onboarding";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { toast } from "sonner";

export const Route = createFileRoute("/onboarding")({
  component: OnboardingPage,
  head: () => ({ meta: [{ title: "Welcome — Bench'd" }] }),
});

function OnboardingPage() {
  const { user, loading, onboarded, reloadProfile } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    mode: "individual" as OnboardingMode,
    clubCode: "",
    clubName: "",
    clubPlayerCode: "",
    playerCode: "",
  });

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/auth" });
    if (!loading && user && onboarded) navigate({ to: "/teams" });
  }, [user, loading, onboarded, navigate]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (form.mode === "join" && !form.clubCode.trim()) return toast.error("Enter a club code");
    if (form.mode === "create" && !form.clubName.trim()) return toast.error("Enter a club name");
    if (form.mode === "parent" && (!form.clubPlayerCode.trim() || !form.playerCode.trim()))
      return toast.error("Enter both club player code and player code");
    if (!user) return;
    setBusy(true);
    const { error } = await applyOnboarding(user.id, form);
    setBusy(false);
    if (error) return toast.error(error);
    toast.success("Welcome aboard!");
    await reloadProfile();
    navigate({ to: form.mode === "parent" ? "/my-players" : "/teams" });
  }

  if (loading || !user) return null;

  return (
    <div className="min-h-screen bg-background px-4 py-10">
      <div className="mx-auto max-w-lg">
        <h1 className="mb-2 text-2xl font-bold">Finish setting up your account</h1>
        <p className="mb-6 text-sm text-muted-foreground">
          Tell us how you'll be using Bench'd so we can get you to the right place.
        </p>
        <Card className="p-6">
          <form onSubmit={onSubmit} className="space-y-5">
            <div>
              <Label className="mb-2 block">I'm a…</Label>
              <RadioGroup
                value={form.mode}
                onValueChange={(v) => setForm({ ...form, mode: v as OnboardingMode })}
              >
                <div className="flex items-start gap-2">
                  <RadioGroupItem value="individual" id="m-ind" className="mt-1" />
                  <label htmlFor="m-ind" className="cursor-pointer text-sm">
                    <span className="font-medium">Individual coach</span>
                    <span className="block text-muted-foreground">
                      Manage my own team(s).
                    </span>
                  </label>
                </div>
                <div className="flex items-start gap-2">
                  <RadioGroupItem value="join" id="m-join" className="mt-1" />
                  <label htmlFor="m-join" className="cursor-pointer text-sm">
                    <span className="font-medium">Join an existing club</span>
                    <span className="block text-muted-foreground">
                      I have a club code from a club admin.
                    </span>
                  </label>
                </div>
                <div className="flex items-start gap-2">
                  <RadioGroupItem value="create" id="m-create" className="mt-1" />
                  <label htmlFor="m-create" className="cursor-pointer text-sm">
                    <span className="font-medium">Create a new club</span>
                    <span className="block text-muted-foreground">
                      I'm a club admin setting up our club.
                    </span>
                  </label>
                </div>
                <div className="flex items-start gap-2">
                  <RadioGroupItem value="parent" id="m-parent" className="mt-1" />
                  <label htmlFor="m-parent" className="cursor-pointer text-sm">
                    <span className="font-medium">Parent / guardian</span>
                    <span className="block text-muted-foreground">
                      I have player codes from the club.
                    </span>
                  </label>
                </div>
              </RadioGroup>
            </div>

            {form.mode === "join" && (
              <div>
                <Label>Club code</Label>
                <Input
                  value={form.clubCode}
                  onChange={(e) => setForm({ ...form, clubCode: e.target.value })}
                  placeholder="ABCDEF"
                />
              </div>
            )}
            {form.mode === "create" && (
              <div>
                <Label>Club name</Label>
                <Input
                  value={form.clubName}
                  onChange={(e) => setForm({ ...form, clubName: e.target.value })}
                  placeholder="Eastside FC"
                />
              </div>
            )}
            {form.mode === "parent" && (
              <>
                <div>
                  <Label>Club player code</Label>
                  <Input
                    value={form.clubPlayerCode}
                    onChange={(e) => setForm({ ...form, clubPlayerCode: e.target.value })}
                  />
                </div>
                <div>
                  <Label>Player code</Label>
                  <Input
                    value={form.playerCode}
                    onChange={(e) => setForm({ ...form, playerCode: e.target.value })}
                  />
                </div>
              </>
            )}

            <Button type="submit" disabled={busy} className="w-full">
              {busy ? "Setting up…" : "Continue"}
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
