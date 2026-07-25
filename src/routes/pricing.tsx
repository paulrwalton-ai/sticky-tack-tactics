import { createFileRoute, Link } from "@tanstack/react-router";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Check, Mail } from "lucide-react";
import { SiteFooter } from "@/components/site-footer";
import benchdLogo from "@/assets/benchd-logo.png";
import { CONTACT_EMAIL, PLANS, SEASON_MATCHES } from "@/lib/plans";

export const Route = createFileRoute("/pricing")({
  head: () => ({
    meta: [
      { title: "Pricing — Bench'd" },
      {
        name: "description",
        content:
          "Pay per match or buy a season pass. Free tracker for two players; Pro from $15 a match; club plans for 2 to 20 teams.",
      },
      { property: "og:title", content: "Pricing — Bench'd" },
      {
        property: "og:description",
        content: "Pay per match or buy a season pass. Free tracker for two players.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PricingPage,
});

const FREE_FEATURES = [
  "Track up to 2 players",
  "Position dropdown and stat buttons",
  "Quarter start/stop timer",
  "Split screen or swipe between players",
  "Export a PDF at the end of the match",
  "Nothing is saved to an account",
];

function PricingPage() {
  return (
    <div className="min-h-screen bg-muted">
      <header className="border-b bg-background">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <Link to="/" className="flex items-center gap-2 font-semibold">
            <img src={benchdLogo} alt="Bench'd" className="h-8 w-auto" />
          </Link>
          <Button asChild size="sm">
            <Link to="/auth">Sign in</Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-10">
        <div className="text-center">
          <h1 className="text-3xl font-bold">Plans &amp; pricing</h1>
          <p className="mt-2 text-muted-foreground">
            Pay for the matches you play, or buy a season pass. All prices in AUD.
          </p>
        </div>

        <div className="mt-8 grid gap-4 lg:grid-cols-2">
          <Card className="flex flex-col p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Free</h2>
              <Badge variant="outline">No account needed</Badge>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              Track two players from the sideline on your own device.
            </p>
            <div className="my-4">
              <span className="text-3xl font-bold">$0</span>
            </div>
            <ul className="mb-6 flex-1 space-y-2 text-sm">
              {FREE_FEATURES.map((f) => (
                <li key={f} className="flex gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
            <Button asChild variant="outline" className="w-full">
              <Link to="/free">Open the free tracker</Link>
            </Button>
          </Card>

          <Card className="flex flex-col bg-background p-6">
            <h2 className="text-lg font-semibold">How paid plans work</h2>
            <ul className="mt-3 flex-1 space-y-3 text-sm text-muted-foreground">
              <li>
                <strong className="text-foreground">Per match</strong> — buy one match at a
                time. A match is deducted when you start it.
              </li>
              <li>
                <strong className="text-foreground">Season pass</strong> — covers{" "}
                {SEASON_MATCHES} matches from a start date you choose. Start it early to
                include preseason.
              </li>
              <li>
                <strong className="text-foreground">Finals and extras</strong> — once the{" "}
                {SEASON_MATCHES} are used, buy more matches at the per-match rate for your
                tier.
              </li>
              <li>
                Season passes are a one-off payment. Nothing renews automatically.
              </li>
            </ul>
          </Card>
        </div>

        <h2 className="mt-12 text-center text-2xl font-bold">Paid plans</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {PLANS.map((plan) => (
            <Card key={plan.tier} className="flex flex-col p-6">
              <h3 className="text-lg font-semibold">{plan.name}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{plan.blurb}</p>

              <div className="my-4 space-y-2">
                {plan.seasonOnly ? (
                  <div>
                    <span className="text-3xl font-bold">{plan.seasonAmount}</span>
                    <span className="text-sm text-muted-foreground"> / season</span>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Season pass only. Extra matches {plan.matchAmount} each once your pass
                      is active.
                    </p>
                  </div>
                ) : (
                  <div>
                    <div>
                      <span className="text-3xl font-bold">{plan.matchAmount}</span>
                      <span className="text-sm text-muted-foreground"> / match</span>
                    </div>
                    <div className="mt-1 text-sm text-muted-foreground">
                      or <strong className="text-foreground">{plan.seasonAmount}</strong> for
                      a {SEASON_MATCHES}-match season pass
                    </div>
                  </div>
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
              <Button asChild className="w-full">
                <Link to="/auth">Get started</Link>
              </Button>
            </Card>
          ))}
        </div>

        <Card className="mt-6 flex flex-wrap items-center justify-between gap-4 p-6">
          <div>
            <h3 className="font-semibold">More than 20 teams?</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              We'll put together pricing that suits your program.
            </p>
          </div>
          <Button asChild variant="outline">
            <a href={`mailto:${CONTACT_EMAIL}?subject=Bench'd%20pricing%20for%2020%2B%20teams`}>
              <Mail className="mr-2 h-4 w-4" />
              Contact us
            </a>
          </Button>
        </Card>

        <p className="mt-8 text-center text-xs text-muted-foreground">
          Payments are processed by our reseller Paddle.com, the Merchant of Record. See our{" "}
          <Link to="/terms" className="underline">
            Terms
          </Link>
          ,{" "}
          <Link to="/refund" className="underline">
            Refund Policy
          </Link>
          , and{" "}
          <Link to="/privacy" className="underline">
            Privacy Notice
          </Link>
          .
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
