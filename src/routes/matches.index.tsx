import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChevronRight } from "lucide-react";

export const Route = createFileRoute("/matches/")({
  component: MatchesPage,
});

interface Match {
  id: string;
  opponent: string;
  played_at: string;
  status: string;
  team_score_goals: number;
  team_score_behinds: number;
  opp_score_goals: number;
  opp_score_behinds: number;
  teams: { name: string } | null;
}

function MatchesPage() {
  const [matches, setMatches] = useState<Match[]>([]);

  useEffect(() => {
    supabase
      .from("matches")
      .select(
        "id,opponent,played_at,status,team_score_goals,team_score_behinds,opp_score_goals,opp_score_behinds,teams(name)"
      )
      .order("played_at", { ascending: false })
      .then(({ data }) => setMatches((data as any) ?? []));
  }, []);

  return (
    <AppShell title="Matches">
      <div className="mb-4 flex justify-end">
        <Button asChild>
          <Link to="/matches/new">New match</Link>
        </Button>
      </div>
      {matches.length === 0 ? (
        <p className="text-muted-foreground">No matches yet.</p>
      ) : (
        <div className="space-y-2">
          {matches.map((m) => (
            <Link key={m.id} to="/matches/$matchId" params={{ matchId: m.id }}>
              <Card className="flex items-center gap-3 p-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">{m.teams?.name}</span>
                    <span className="text-muted-foreground">vs</span>
                    <span className="font-semibold">{m.opponent || "TBD"}</span>
                    <Badge variant={m.status === "completed" ? "secondary" : "default"}>
                      {m.status}
                    </Badge>
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {new Date(m.played_at).toLocaleString()} ·{" "}
                    {m.team_score_goals}.{m.team_score_behinds} ({m.team_score_goals * 6 + m.team_score_behinds})
                    {" — "}
                    {m.opp_score_goals}.{m.opp_score_behinds} ({m.opp_score_goals * 6 + m.opp_score_behinds})
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              </Card>
            </Link>
          ))}
        </div>
      )}
    </AppShell>
  );
}
