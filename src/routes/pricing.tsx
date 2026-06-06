import { createFileRoute, Link } from "@tanstack/react-router";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Check } from "lucide-react";
import { useState } from "react";
import { SiteFooter } from "@/components/site-footer";
import benchdLogo from "@/assets/benchd-logo.png";

export const Route = createFileRoute("/pricing")({
  head: () => ({
    meta: [
      { title: "Pricing — Bench'd" },
      { name: "description", content: "Simple plans for coaches and clubs. Starter is free; Pro from $9/mo; Club from $29/mo." },
      { property: "og:title", content: "Pricing — Bench'd" },
      { property: "og:description", content: "Simple plans for coaches and clubs." },
    ],
  }),
  component: PricingPage,
});

type Cycle = "monthly" | "yearly";

const PLANS = [
  {
    name: "Starter",
    blurb: "Try Bench'd with up to 2 players.",
    prices: { monthly: "Free", yearly: "Free" },
    suffix: { monthly: "", yearly: "" },
    features: ["Up to 2 players", "Up to 2 teams", "Live position planner", "Player time on field"],
  },
  {
    name: "Pro",
    blurb: "For individual coaches managing a full squad.",
    prices: { monthly: "$9", yearly: "$90" },
    suffix: { monthly: "/mo", yearly: "/yr" },
    features: ["Up to 24 players", "1 team", "Team scoring (goals, behinds)", "Match stats & summaries", "PDF player exports"],
  },
  {
    name: "Club",
    blurb: "Unlimited everything for your whole club.",
    prices: { monthly: "$29", yearly: "$290" },
    suffix: { monthly: "/mo", yearly: "/yr" },
    features: ["Unlimited teams & players", "Unlimited club members", "Admin roles & invites", "Everything in Pro"],
  },
];

function PricingPage() {
  const [cycle, setCycle] = useState<Cycle>("monthly");
  return (
    <div className="min-h-screen bg-muted">
      <header className="border-b bg-background">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <Link to="/" className="flex items-center gap-2 font-semibold">
            <img src={benchdLogo} alt="Bench'd" className="h-8 w-auto" />
          </Link>
          <Button asChild size="sm"><Link to="/auth">Sign in</Link></Button>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-10">
        <div className="text-center">
          <h1 className="text-3xl font-bold">Plans &amp; pricing</h1>
          <p className="mt-2 text-muted-foreground">All prices in USD. Cancel anytime.</p>
        </div>
        <div className="my-6 flex justify-center">
          <div className="inline-flex rounded-md border bg-background p-1">
            <button
              onClick={() => setCycle("monthly")}
              className={`rounded px-4 py-1.5 text-sm font-medium ${cycle === "monthly" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
            >Monthly</button>
            <button
              onClick={() => setCycle("yearly")}
              className={`rounded px-4 py-1.5 text-sm font-medium ${cycle === "yearly" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
            >Yearly <span className="ml-1 text-xs opacity-80">save ~17%</span></button>
          </div>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {PLANS.map((p) => (
            <Card key={p.name} className="flex flex-col p-6">
              <h3 className="text-lg font-semibold">{p.name}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{p.blurb}</p>
              <div className="my-4">
                <span className="text-3xl font-bold">{p.prices[cycle]}</span>
                <span className="text-sm text-muted-foreground">{p.suffix[cycle]}</span>
              </div>
              <ul className="mb-6 flex-1 space-y-2 text-sm">
                {p.features.map((f) => (
                  <li key={f} className="flex gap-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
              <Button asChild className="w-full"><Link to="/auth">Get started</Link></Button>
            </Card>
          ))}
        </div>
        <p className="mt-8 text-center text-xs text-muted-foreground">
          Payments are processed by our reseller Paddle.com, the Merchant of Record. See our{" "}
          <Link to="/terms" className="underline">Terms</Link>,{" "}
          <Link to="/refund" className="underline">Refund Policy</Link>, and{" "}
          <Link to="/privacy" className="underline">Privacy Notice</Link>.
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
