import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/app-shell";
import { PaymentTestModeBanner } from "@/components/PaymentTestModeBanner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Check, Loader2 } from "lucide-react";
import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { useSubscription } from "@/hooks/useSubscription";
import { usePaddleCheckout } from "@/hooks/usePaddleCheckout";
import { getPaddleEnvironment } from "@/lib/paddle";
import { createCustomerPortal, changeSubscriptionPlan } from "@/utils/payments.functions";
import { toast } from "sonner";

export const Route = createFileRoute("/billing")({
  head: () => ({
    meta: [
      { title: "Pricing & Billing — Bench'd" },
      {
        name: "description",
        content: "Choose a plan to manage more players, teams and unlock team scoring.",
      },
    ],
  }),
  component: BillingPage,
});

type PlanId = "starter" | "pro" | "club";
type Cycle = "monthly" | "yearly";

const PLANS: Array<{
  id: PlanId;
  name: string;
  blurb: string;
  prices: Record<Cycle, { amount: string; priceId: string | null }>;
  features: string[];
}> = [
  {
    id: "starter",
    name: "Starter",
    blurb: "Try Bench'd with up to 2 players.",
    prices: {
      monthly: { amount: "Free", priceId: null },
      yearly: { amount: "Free", priceId: null },
    },
    features: ["Up to 2 players", "Up to 2 teams", "Live position planner", "Player time on field"],
  },
  {
    id: "pro",
    name: "Pro",
    blurb: "For individual coaches managing a full squad.",
    prices: {
      monthly: { amount: "$9", priceId: "pro_monthly" },
      yearly: { amount: "$90", priceId: "pro_yearly" },
    },
    features: ["Up to 24 players", "1 team", "Team scoring (goals, behinds)", "Match stats & summaries", "PDF player exports"],
  },
  {
    id: "club",
    name: "Club",
    blurb: "Unlimited everything for your whole club.",
    prices: {
      monthly: { amount: "$29", priceId: "club_monthly" },
      yearly: { amount: "$290", priceId: "club_yearly" },
    },
    features: ["Unlimited teams & players", "Unlimited club members", "Admin roles & invites", "Everything in Pro"],
  },
];

function BillingPage() {
  const { user } = useAuth();
  const {
    tier,
    sub,
    cancelAtPeriodEnd,
    currentPeriodEnd,
    loading,
    reload,
    inExportGrace,
    dataRetentionUntil,
    scheduledDowngradeAt,
    scheduledDowngradePriceId,
    downgradeReminderDue,
    pastDueGraceMs,
  } = useSubscription();
  const { openCheckout, loading: checkoutLoading } = usePaddleCheckout();
  const [cycle, setCycle] = useState<Cycle>("monthly");
  const [portalLoading, setPortalLoading] = useState(false);
  const [switchLoading, setSwitchLoading] = useState(false);

  const env = getPaddleEnvironment();
  const hasActiveSub = !!sub && ["active", "trialing", "past_due"].includes(sub.status);

  async function handleBuy(priceId: string | null) {
    if (!priceId || !user) return;
    // Existing subscriber → switch via Paddle subscription update (upgrade/downgrade).
    if (hasActiveSub) {
      setSwitchLoading(true);
      try {
        const res = await changeSubscriptionPlan({
          data: { userId: user.id, environment: env, targetPriceId: priceId },
        });
        toast.success(
          res.change === "upgrade"
            ? "Plan upgraded — new limits apply immediately."
            : "Downgrade scheduled — it takes effect at the end of your current billing cycle.",
        );
        await reload();
      } catch (e: any) {
        toast.error(e?.message ?? "Could not switch plan");
      } finally {
        setSwitchLoading(false);
      }
      return;
    }
    await openCheckout({
      priceId,
      customerEmail: user.email,
      customData: { userId: user.id },
    });
  }

  async function handleManage() {
    if (!user) return;
    setPortalLoading(true);
    try {
      const { url } = await createCustomerPortal({ data: { userId: user.id, environment: env } });
      window.open(url, "_blank");
    } catch (e: any) {
      toast.error(e?.message ?? "Could not open billing portal");
    } finally {
      setPortalLoading(false);
    }
  }

  const fmt = (iso: string | null) =>
    iso ? new Date(iso).toLocaleString() : "";

  return (
    <>
      <PaymentTestModeBanner />
      <AppShell title="Plans & billing">
        {!loading && sub?.status === "past_due" && pastDueGraceMs > 0 && (
          <Card className="mb-4 border-orange-300 bg-orange-50 p-4 text-sm text-orange-900">
            <div className="font-semibold">Payment failed</div>
            <p className="mt-1">
              We couldn't process your last payment. You have about{" "}
              {Math.ceil(pastDueGraceMs / (60 * 60 * 1000))} hours of access left.
              Update your payment method to keep your plan active.
            </p>
            <Button size="sm" className="mt-2" onClick={handleManage} disabled={portalLoading}>
              Update payment method
            </Button>
          </Card>
        )}
        {!loading && downgradeReminderDue && (
          <Card className="mb-4 border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
            <div className="font-semibold">
              {cancelAtPeriodEnd ? "Cancellation" : "Downgrade"} scheduled for {fmt(scheduledDowngradeAt)}
            </div>
            <p className="mt-1">
              {cancelAtPeriodEnd
                ? "Your subscription ends within 24 hours. Resubscribe to keep your current plan."
                : `Your plan changes to ${scheduledDowngradePriceId?.replace("_", " ")} within 24 hours. Stay on your current plan to keep all features.`}
            </p>
            <Button size="sm" className="mt-2" onClick={handleManage} disabled={portalLoading}>
              Manage subscription
            </Button>
          </Card>
        )}
        {!loading && inExportGrace && (
          <Card className="mb-4 border-red-300 bg-red-50 p-4 text-sm text-red-900">
            <div className="font-semibold">Your access has ended</div>
            <p className="mt-1">
              You can still download player statistics until {fmt(dataRetentionUntil)}.
              After that, your data will be permanently deleted. Resubscribe to keep it.
            </p>
          </Card>
        )}
        {!loading && tier !== "starter" && (
          <Card className="mb-6 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold capitalize">{tier} plan</span>
                  <Badge variant="outline">{sub?.status}</Badge>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  {cancelAtPeriodEnd && currentPeriodEnd
                    ? `Ends ${new Date(currentPeriodEnd).toLocaleDateString()}`
                    : currentPeriodEnd
                      ? `Renews ${new Date(currentPeriodEnd).toLocaleDateString()}`
                      : "Active"}
                </p>
              </div>
              <Button variant="outline" onClick={handleManage} disabled={portalLoading}>
                {portalLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Manage subscription
              </Button>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              Upgrades take effect immediately. Downgrades and cancellations apply at the end of
              your current billing cycle.
            </p>
          </Card>
        )}

        <div className="mb-6 flex justify-center">
          <div className="inline-flex rounded-md border bg-background p-1">
            <button
              onClick={() => setCycle("monthly")}
              className={`rounded px-4 py-1.5 text-sm font-medium ${cycle === "monthly" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
            >
              Monthly
            </button>
            <button
              onClick={() => setCycle("yearly")}
              className={`rounded px-4 py-1.5 text-sm font-medium ${cycle === "yearly" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
            >
              Yearly <span className="ml-1 text-xs opacity-80">save ~17%</span>
            </button>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {PLANS.map((plan) => {
            const isCurrent = tier === plan.id;
            const price = plan.prices[cycle];
            return (
              <Card key={plan.id} className={`flex flex-col p-6 ${isCurrent ? "border-primary" : ""}`}>
                <div className="mb-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-semibold">{plan.name}</h3>
                    {isCurrent && <Badge>Current</Badge>}
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">{plan.blurb}</p>
                </div>
                <div className="mb-4">
                  <span className="text-3xl font-bold">{price.amount}</span>
                  {price.priceId && (
                    <span className="text-sm text-muted-foreground">
                      /{cycle === "monthly" ? "mo" : "yr"}
                    </span>
                  )}
                </div>
                <ul className="mb-6 flex-1 space-y-2 text-sm">
                  {plan.features.map((f) => (
                    <li key={f} className="flex gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                {plan.id === "starter" ? (
                  <Button variant="outline" disabled className="w-full">
                    {tier === "starter" ? "Current plan" : "Included"}
                  </Button>
                ) : isCurrent ? (
                  <Button variant="outline" onClick={handleManage} disabled={portalLoading} className="w-full">
                    Manage
                  </Button>
                ) : (
                  <Button
                    className="w-full"
                    onClick={() => handleBuy(price.priceId)}
                    disabled={checkoutLoading || switchLoading || !user}
                  >
                    {(checkoutLoading || switchLoading) && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    {hasActiveSub ? "Switch plan" : "Subscribe"}
                  </Button>
                )}
              </Card>
            );
          })}
        </div>
      </AppShell>
    </>
  );
}
