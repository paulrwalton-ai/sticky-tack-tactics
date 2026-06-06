import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteFooter } from "@/components/site-footer";
import benchdLogo from "@/assets/benchd-logo.png";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Terms & Conditions — Bench'd" },
      { name: "description", content: "Terms and conditions for using Bench'd by Elite Sporting Technology." },
    ],
  }),
  component: TermsPage,
});

function TermsPage() {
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
          <h1 className="text-3xl font-bold">Terms &amp; Conditions</h1>
          <p className="text-muted-foreground">Last updated: {new Date().toLocaleDateString()}</p>

          <h2 className="mt-6 text-xl font-semibold">1. Who we are</h2>
          <p>Bench'd ("the Service") is provided by <strong>Elite Sporting Technology</strong> ("we", "us", "our"). By creating an account or using the Service you agree to these Terms.</p>

          <h2 className="mt-6 text-xl font-semibold">2. Acceptance</h2>
          <p>Your continued use of the Service constitutes acceptance of these Terms. If you do not agree, do not use the Service. You must be of legal age in your jurisdiction or have authority to bind the organisation you represent.</p>

          <h2 className="mt-6 text-xl font-semibold">3. The Service</h2>
          <p>Bench'd helps Australian football coaches and clubs manage rosters, positions, rotations, match stats and reports. Specific features depend on the plan you select.</p>

          <h2 className="mt-6 text-xl font-semibold">4. Acceptable use</h2>
          <p>You must not misuse the Service. In particular, you must not: (a) use it unlawfully or fraudulently; (b) send spam or infringe intellectual property; (c) probe, scan, scrape or interfere with the Service's security or infrastructure; (d) upload malware; or (e) attempt to reverse engineer, resell or circumvent technical limits.</p>

          <h2 className="mt-6 text-xl font-semibold">5. Accounts</h2>
          <p>You are responsible for the accuracy of the information you provide and for keeping your credentials confidential. You are responsible for activity under your account.</p>

          <h2 className="mt-6 text-xl font-semibold">6. Intellectual property</h2>
          <p>We retain all rights, title and interest in and to the Service, including software, documentation and branding. You are granted a limited, non-exclusive, non-transferable right to use the Service within your selected plan.</p>

          <h2 className="mt-6 text-xl font-semibold">7. User content</h2>
          <p>You retain ownership of content you upload (rosters, stats, notes). You grant us a limited licence to host and process it solely to provide the Service.</p>

          <h2 className="mt-6 text-xl font-semibold">8. Payments, billing and subscriptions</h2>
          <p>Our order process is conducted by our online reseller <strong>Paddle.com</strong>. Paddle.com is the Merchant of Record for all our orders. Paddle provides all customer service inquiries and handles returns. Payment, billing, tax, cancellation and refund mechanics are governed by{" "}
            <a href="https://www.paddle.com/legal/checkout-buyer-terms" target="_blank" rel="noreferrer" className="underline">Paddle's Buyer Terms</a>. See our <Link to="/refund" className="underline">Refund Policy</Link>.
          </p>

          <h2 className="mt-6 text-xl font-semibold">9. Service availability</h2>
          <p>We strive to keep the Service available but do not guarantee uninterrupted or error-free operation. To the fullest extent permitted by law we disclaim all implied warranties, including merchantability and fitness for a particular purpose.</p>

          <h2 className="mt-6 text-xl font-semibold">10. Suspension and termination</h2>
          <p>We may suspend or terminate access for material breach of these Terms, non-payment, security or fraud risk, or repeated policy violations. On termination you may export your data for a reasonable period before deletion.</p>

          <h2 className="mt-6 text-xl font-semibold">11. Liability</h2>
          <p>To the extent permitted by law, our aggregate liability is capped at the fees you paid us in the 12 months preceding the claim. We exclude liability for indirect, consequential or special damages, including loss of profits, data or goodwill. Nothing limits liability for fraud, death or personal injury caused by negligence where such limitation is prohibited.</p>

          <h2 className="mt-6 text-xl font-semibold">12. Indemnity</h2>
          <p>You agree to indemnify us against claims arising from your content, unlawful use of the Service or breach of these Terms.</p>

          <h2 className="mt-6 text-xl font-semibold">13. Governing law</h2>
          <p>These Terms are governed by the laws of Australia. Disputes are subject to the exclusive jurisdiction of the Australian courts.</p>

          <h2 className="mt-6 text-xl font-semibold">14. Changes</h2>
          <p>We may update these Terms from time to time. Continued use after changes are posted constitutes acceptance.</p>

          <h2 className="mt-6 text-xl font-semibold">15. Contact</h2>
          <p>Questions about these Terms: contact Elite Sporting Technology via the support details on our website. For billing and refunds, contact Paddle at <a href="https://paddle.net" target="_blank" rel="noreferrer" className="underline">paddle.net</a>.</p>
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}
