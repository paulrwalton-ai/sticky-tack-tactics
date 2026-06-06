import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteFooter } from "@/components/site-footer";
import benchdLogo from "@/assets/benchd-logo.png";

export const Route = createFileRoute("/refund")({
  head: () => ({
    meta: [
      { title: "Refund Policy — Bench'd" },
      { name: "description", content: "30-day money-back guarantee. Refunds are handled by Paddle." },
    ],
  }),
  component: RefundPage,
});

function RefundPage() {
  return (
    <div className="min-h-screen bg-muted">
      <header className="border-b bg-background">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <Link to="/" className="flex items-center gap-2 font-semibold">
            <img src={benchdLogo} alt="Bench'd" className="h-8 w-auto" />
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-10">
        <article className="prose prose-slate max-w-none space-y-4 text-sm leading-6">
          <h1 className="text-3xl font-bold">Refund Policy</h1>
          <p className="text-muted-foreground">Last updated: {new Date().toLocaleDateString()}</p>

          <p>We want you to be happy with Bench'd. We offer a <strong>30-day money-back guarantee</strong>: if you are not satisfied with your purchase, you can request a full refund within 30 days of your order date.</p>

          <h2 className="mt-6 text-xl font-semibold">How to request a refund</h2>
          <p>Payments are processed by our reseller <strong>Paddle.com</strong>, the Merchant of Record for our orders. To request a refund, visit{" "}
            <a href="https://paddle.net" target="_blank" rel="noreferrer" className="underline">paddle.net</a> using the email address on your order, or contact our support team and we will assist you.
          </p>

          <h2 className="mt-6 text-xl font-semibold">What happens after a refund</h2>
          <p>Following a refund your subscription will end and access to paid features will be removed. You can continue to use the free Starter plan and, for a short grace window, export your data.</p>

          <p>For full payment and billing terms, see{" "}
            <a href="https://www.paddle.com/legal/refund-policy" target="_blank" rel="noreferrer" className="underline">Paddle's Refund Policy</a>{" "}
            and our <Link to="/terms" className="underline">Terms &amp; Conditions</Link>.
          </p>
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}
