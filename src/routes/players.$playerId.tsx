import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ChevronRight, Play, Lock } from "lucide-react";

export const Route = createFileRoute("/players/$playerId")({
  component: PlayerPage,
});

interface PlayerRow {
  id: string;
  name: string;
  jumper_number: number;
  team_id: string;
  teams: { name: string; club_id: string | null } | null;
}

interface MatchRow {
  id: string;
  opponent: string;
  venue: string | null;
  played_at: string;
  status: "setup" | "in_progress" | "completed";
}

type StatTotals = Record<string, number>;

function PlayerPage() {
  const { playerId } = Route.useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [player, setPlayer] = useState<PlayerRow | null>(null);
  const [matches, setMatches] = useState<MatchRow[]>([]);
  const [totals, setTotals] = useState<StatTotals>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data: p } = await supabase
        .from("players")
        .select("id,name,jumper_number,team_id,teams(name,club_id)")
        .eq("id", playerId)
        .maybeSingle();
      if (!p) { setLoading(false); return; }
      setPlayer(p as any);

      const { data: ms } = await supabase
        .from("matches")
        .select("id,opponent,venue,played_at,status")
        .eq("team_id", (p as any).team_id)
        .order("played_at", { ascending: false });
      setMatches((ms ?? []) as MatchRow[]);

      const { data: ev } = await supabase
        .from("stat_events")
        .select("stat,delta")
        .eq("player_id", playerId);
      const agg: StatTotals = {};
      for (const e of (ev ?? []) as any[]) {
        agg[e.stat] = (agg[e.stat] ?? 0) + e.delta;
      }
      setTotals(agg);
      setLoading(false);
    })();
  }, [playerId, user?.id]);

  if (loading) return <AppShell title="Player"><p>Loading…</p></AppShell>;
  if (!player) {
    return (
      <AppShell title="Player">
        <Card className="p-4"><p>Player not found or access denied.</p></Card>
      </AppShell>
    );
  }

  const now = Date.now();
  const upcoming = matches
    .filter((m) => m.status !== "completed")
    .sort((a, b) => new Date(a.played_at).getTime() - new Date(b.played_at).getTime())[0];
  const inProgress = matches.find((m) => m.status === "in_progress");
  const next = inProgress ?? upcoming;
  const nextStarted = next ? (next.status === "in_progress" || new Date(next.played_at).getTime() <= now) : false;

  const STAT_KEYS: { k: string; label: string }[] = [
    { k: "goal", label: "Goals" },
    { k: "behind", label: "Behinds" },
    { k: "kick", label: "Kicks" },
    { k: "handball", label: "Handballs" },
    { k: "mark", label: "Marks" },
    { k: "tackle", label: "Tackles" },
    { k: "possession", label: "Possessions" },
  ];

  return (
    <AppShell title={player.name}>
      <div className="mb-3 flex justify-between text-sm">
        <Link to="/teams" className="text-muted-foreground hover:underline">← Back</Link>
        <Badge variant="outline">#{player.jumper_number} · {player.teams?.name}</Badge>
      </div>

      {next && (
        <Card className="mb-4 p-4">
          <div className="mb-2 text-xs uppercase text-muted-foreground">
            {next.status === "in_progress" ? "Match in progress" : "Next match"}
          </div>
          <div className="font-semibold">vs {next.opponent || "TBD"}</div>
          <div className="text-sm text-muted-foreground">
            {new Date(next.played_at).toLocaleString()}
            {next.venue ? ` · ${next.venue}` : ""}
          </div>
          {nextStarted ? (
            <Button
              className="mt-3 w-full"
              onClick={() => navigate({ to: "/matches/$matchId/stats", params: { matchId: next.id } })}
            >
              <Play className="h-4 w-4" /> Record stats
            </Button>
          ) : (
            <Button className="mt-3 w-full" variant="outline" disabled>
              <Lock className="h-4 w-4" /> Opens at match start time
            </Button>
          )}
        </Card>
      )}

      <Card className="mb-4 p-4">
        <h2 className="mb-3 text-sm font-semibold uppercase text-muted-foreground">Totals</h2>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {STAT_KEYS.map((s) => (
            <div key={s.k} className="rounded border p-2 text-center">
              <div className="font-mono text-xl font-bold">{totals[s.k] ?? 0}</div>
              <div className="text-[10px] uppercase text-muted-foreground">{s.label}</div>
            </div>
          ))}
        </div>
      </Card>

      <h2 className="mb-2 text-sm font-semibold uppercase text-muted-foreground">Matches</h2>
      {matches.length === 0 ? (
        <p className="text-muted-foreground">No matches scheduled.</p>
      ) : (
        <div className="space-y-2">
          {matches.map((m) => (
            <Link key={m.id} to="/matches/$matchId/stats" params={{ matchId: m.id }}>
              <Card className="flex items-center justify-between p-3">
                <div>
                  <div className="font-medium">vs {m.opponent || "TBD"}</div>
                  <div className="text-xs text-muted-foreground">
                    {new Date(m.played_at).toLocaleString()}
                    {m.venue ? ` · ${m.venue}` : ""}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={m.status === "completed" ? "secondary" : "default"}>{m.status}</Badge>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </AppShell>
  );
}
