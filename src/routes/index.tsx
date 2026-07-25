import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Trophy, Users, Timer, Activity } from "lucide-react";
import benchdLogo from "@/assets/benchd-logo.png";
import { SiteFooter } from "@/components/site-footer";

export const Route = createFileRoute("/")({
  component: Home,
});

function Home() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && user) navigate({ to: "/teams" });
  }, [loading, user, navigate]);

  return (
    <main className="min-h-screen bg-gradient-to-b from-background to-muted">
      <div className="mx-auto max-w-5xl px-6 py-16">
        <header className="text-center">
          <img src={benchdLogo} alt="Bench'd" className="mx-auto mb-4 h-40 w-auto" />
          <h1 className="sr-only">Bench'd</h1>
          <p className="mx-auto mt-3 max-w-xl text-muted-foreground">
            Manage your Australian football team from the sideline. Roster, positions, rotations,
            stats and quarter timers — all in one place.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button asChild size="lg">
              <Link to="/free">Start tracking for free</Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link to="/auth">Get started</Link>
            </Button>
            <Button asChild size="lg" variant="ghost">
              <Link to="/pricing">View pricing</Link>
            </Button>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            No account needed for the free tracker — up to 2 players, exports a PDF.
          </p>

        </header>

        <section className="mt-16 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: Users, title: "Team roster", desc: "Players, jumper numbers, availability." },
            { icon: Trophy, title: "Drag-drop ground", desc: "AFL oval with 18 labelled positions." },
            { icon: Timer, title: "Quarter timer", desc: "Auto-tracks every player's time on field." },
            { icon: Activity, title: "Live stats", desc: "Kicks, marks, handballs, goals & more." },
          ].map((f) => (
            <Card key={f.title} className="p-5">
              <f.icon className="h-6 w-6 text-primary" />
              <h3 className="mt-3 font-semibold">{f.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{f.desc}</p>
            </Card>
          ))}
        </section>
      </div>
      <SiteFooter />
    </main>
  );
}
