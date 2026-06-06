import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteFooter } from "@/components/site-footer";
import benchdLogo from "@/assets/benchd-logo.png";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy Notice — Bench'd" },
      { name: "description", content: "How Elite Sporting Technology collects, uses and protects your data." },
    ],
  }),
  component: PrivacyPage,
});

function PrivacyPage() {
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
          <h1 className="text-3xl font-bold">Privacy Notice</h1>
          <p className="text-muted-foreground">Last updated: {new Date().toLocaleDateString()}</p>

          <h2 className="mt-6 text-xl font-semibold">1. Who we are</h2>
          <p><strong>Elite Sporting Technology</strong> ("we", "us") operates Bench'd. We act as the data controller for personal data you provide through the Service.</p>

          <h2 className="mt-6 text-xl font-semibold">2. Data we collect</h2>
          <ul className="list-disc pl-6">
            <li><strong>Account data</strong>: name, email, login credentials, display name.</li>
            <li><strong>Service content</strong>: team rosters, players (including names and dates of birth used for age-group eligibility), match stats, notes you create.</li>
            <li><strong>Support data</strong>: messages you send to us.</li>
            <li><strong>Usage and device data</strong>: pages visited, actions, IP address, browser/device identifiers, log timestamps.</li>
          </ul>

          <h2 className="mt-6 text-xl font-semibold">3. Why we use it</h2>
          <ul className="list-disc pl-6">
            <li>Create and operate your account (contract performance).</li>
            <li>Provide the Service: rosters, planner, stats, exports (contract performance).</li>
            <li>Security, fraud prevention and abuse detection (legitimate interests).</li>
            <li>Customer support (legitimate interests / contract).</li>
            <li>Product improvement and analytics (legitimate interests).</li>
            <li>Marketing communications, where you have opted in (consent).</li>
            <li>Compliance with legal obligations.</li>
          </ul>

          <h2 className="mt-6 text-xl font-semibold">4. Who we share with</h2>
          <ul className="list-disc pl-6">
            <li><strong>Service providers / subprocessors</strong>: cloud hosting, database, authentication and analytics providers, under appropriate data-processing agreements.</li>
            <li><strong>Merchant of Record</strong>: <strong>Paddle.com</strong> processes our payments, manages subscriptions, handles taxes and issues invoices. Paddle is an independent controller for payment data.</li>
            <li><strong>Professional advisers</strong>: legal and accounting, where required.</li>
            <li><strong>Authorities</strong>: where required by law.</li>
          </ul>

          <h2 className="mt-6 text-xl font-semibold">5. International transfers</h2>
          <p>Where data is transferred outside your country, we rely on appropriate safeguards (such as standard contractual clauses or adequacy decisions).</p>

          <h2 className="mt-6 text-xl font-semibold">6. Retention</h2>
          <p>We retain personal data for as long as your account is active and for a reasonable period afterwards to meet legal, accounting or reporting obligations, after which it is deleted or anonymised. Match and player data may be retained on a short grace window after a downgrade or cancellation so you can export it.</p>

          <h2 className="mt-6 text-xl font-semibold">7. Your rights</h2>
          <p>Subject to local law you may request access, rectification, erasure, restriction, portability, or object to certain processing. You may withdraw consent at any time. You may also lodge a complaint with your local data protection authority. Contact us to exercise these rights.</p>

          <h2 className="mt-6 text-xl font-semibold">8. Security</h2>
          <p>We use appropriate technical and organisational measures, including encryption in transit, access controls and database-level row security.</p>

          <h2 className="mt-6 text-xl font-semibold">9. Cookies</h2>
          <p>We use essential cookies and local storage required to keep you signed in and to operate the Service. We may use limited analytics cookies to understand aggregate usage. You can control cookies through your browser settings.</p>

          <h2 className="mt-6 text-xl font-semibold">10. Children</h2>
          <p>Coaches and parents may enter children's roster data (such as name, jumper number and date of birth) to operate a team. Access to that data is restricted via role-based access controls to coaches and linked parents of the player.</p>

          <h2 className="mt-6 text-xl font-semibold">11. Contact</h2>
          <p>Contact Elite Sporting Technology via the support details on our website for any privacy questions.</p>
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}
