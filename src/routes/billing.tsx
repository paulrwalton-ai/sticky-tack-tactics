import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/app-shell";
import { PaymentTestModeBanner } from "@/components/PaymentTestModeBanner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Check, Loader2, Mail, Ticket } from "lucide-react";
import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { useEntitlement } from "@/hooks/useEntitlement";
import { usePaddleCheckout } from "@/hooks/usePaddleCheckout";
import { CONTACT_EMAIL, PLANS, SEASON_MATCHES, type PlanDefinition } from "@/lib/plans";

export const Route = createFileRoute("/billing")({
  head: () => ({
    meta: [
      { title: "Billing & match credits — Bench'd" },
      {
        name: "description",
        content:
          "Buy match credits or a season pass for your team or club, and see how many matches you have left.",
      },
      { property: "og:title", content: "Billing & match credits — Bench'd" },
      {
        property: "og:description",
        content: "Buy match credits or a season pass and track your remaining matches.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: BillingPage,
});

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function BillingPage() {
  const { user } = useAuth();
  const ent = useEntitlement();
  const { openCheckout, loading: checkoutLoading } = usePaddleCheckout();
  const [seasonPlan, setSeasonPlan] = useState<PlanDefinition | null>(null);
  const [seasonStart, setSeasonStart] = useState(todayIso());

  async function buyMatches(plan: PlanDefinition) {
    if (!plan.matchPriceId) return;
    await openCheckout({
      priceId: plan.matchPriceId,
      quantity: 1,
      customerEmail: user?.email ?? undefined,
      customData: { userId: user?.id ?? "" },
    });
  }

  async function buySeason() {
    if (!seasonPlan) return;
    const plan = seasonPlan;
    setSeasonPlan(null);
    await openCheckout({
      priceId: plan.seasonPriceId,
      quantity: 1,
      customerEmail: user?.email ?? undefined,
      customData: { userId: user?.id ?? "", seasonStart },
    });
  }

  const currentPlan = ent.tier ? PLANS.find((p) => p.tier === ent.tier) : null;

  return (
    <AppShell>
      <PaymentTestModeBanner />
      <div className="mx-auto max-w-5xl space-y-6 p-4">
        <div>
          <h1 className="text-2xl font-bold">Billing</h1>
          <p className="text-sm text-muted-foreground">
            Pay per match or buy a season pass. All prices in AUD.
          </p>
        </div>

        <Card className="p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <Ticket className="h-4 w-4 text-primary" />
                <h2 className="font-semibold">Your matches</h2>
                {currentPlan && <Badge>{currentPlan.name}</Badge>}
              </div>
              {ent.loading ? (
                <p className="mt-2 text-sm text-muted-foreground">Loading…</p>
              ) : (
                <p className="mt-2 text-sm text-muted-foreground">
                  {ent.matchesRemaining} match{ent.matchesRemaining === 1 ? "" : "es"}{" "}
                  remaining — {ent.passMatchesLeft} from season passes, {ent.creditBalance}{" "}
                  purchased individually.
                </p>
              )}
            </div>
            {!ent.loading && ent.matchesRemaining === 0 && (
              <p className="text-sm text-muted-foreground">
                No matches left — the{" "}
                <Link to="/free" className="underline">
                  free tracker
                </Link>{" "}
                is always available.
              </p>
            )}
          </div>

          {ent.activePasses.length > 0 && (
            <div className="mt-4 space-y-2 border-t pt-4">
              {ent.activePasses.map((p) => (
                <div key={p.id} className="flex justify-between text-sm">
                  <span>
                    {PLANS.find((pl) => pl.tier === p.tier)?.name ?? p.tier} season pass ·
                    starts {p.starts_at}
                  </span>
                  <span className="text-muted-foreground">
                    {p.matches_used}/{p.matches_allowed} matches used
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>

        <div className="grid gap-4 md:grid-cols-2">
          {PLANS.map((plan) => {
            const topUpBlocked =
              plan.matchTopUpOnly &&
              !ent.activePasses.some((p) => p.tier === plan.tier);
            return (
              <Card key={plan.tier} className="flex flex-col p-6">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold">{plan.name}</h3>
                    <p className="text-sm text-muted-foreground">{plan.blurb}</p>
                  </div>
                  <Badge variant="outline">{plan.teamRange}</Badge>
                </div>

                <ul className="my-4 flex-1 space-y-2 text-sm">
                  {plan.features.map((f) => (
                    <li key={f} className="flex gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>

                <div className="space-y-2">
                  <Button
                    className="w-full"
                    disabled={checkoutLoading}
                    onClick={() => {
                      setSeasonStart(todayIso());
                      setSeasonPlan(plan);
                    }}
                  >
                    {checkoutLoading ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : null}
                    Season pass — {plan.seasonAmount}
                  </Button>
                  <Button
                    variant="outline"
                    className="w-full"
                    disabled={checkoutLoading || topUpBlocked || !plan.matchPriceId}
                    onClick={() => buyMatches(plan)}
                  >
                    Single match — {plan.matchAmount}
                  </Button>
                  {topUpBlocked && (
                    <p className="text-xs text-muted-foreground">
                      Extra matches at this rate are available once your season pass is
                      active.
                    </p>
                  )}
                </div>
              </Card>
            );
          })}
        </div>

        <Card className="flex flex-wrap items-center justify-between gap-4 p-6">
          <div>
            <h3 className="font-semibold">More than 20 teams?</h3>
            <p className="text-sm text-muted-foreground">
              Get in touch for pricing that fits your program.
            </p>
          </div>
          <Button asChild variant="outline">
            <a href={`mailto:${CONTACT_EMAIL}?subject=Bench'd%20pricing%20for%2020%2B%20teams`}>
              <Mail className="mr-2 h-4 w-4" />
              Contact us
            </a>
          </Button>
        </Card>
      </div>

      <Dialog open={!!seasonPlan} onOpenChange={(o) => !o && setSeasonPlan(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>When does your season start?</DialogTitle>
            <DialogDescription>
              A season pass covers {SEASON_MATCHES} matches from your start date, so you can
              begin in preseason. Once they're used, extra matches (including finals) can be
              bought at the per-match rate.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="season-start">Season start date</Label>
            <Input
              id="season-start"
              type="date"
              value={seasonStart}
              onChange={(e) => setSeasonStart(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSeasonPlan(null)}>
              Cancel
            </Button>
            <Button onClick={buySeason} disabled={!seasonStart}>
              Continue to payment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
