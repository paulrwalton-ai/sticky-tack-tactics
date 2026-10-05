import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const Route = createFileRoute("/matches/$matchId/summary")({
  component: Summary,
});

const STATS = ["kick", "handball", "possession", "mark", "tackle", "goal", "behind"] as const;

function Summary() {
  const { matchId } = Route.useParams();
  const [match, setMatch] = useState<any>(null);
  const [rows, setRows] = useState<any[]>([]);

  useEffect(() => {
    (async () => {
      const { data: m } = await supabase
        .from("matches")
        .select("*, teams(name)")
        .eq("id", matchId)
        .single();
      setMatch(m);

      const { data: mp } = await supabase
        .from("match_players")
        .select("player_id,time_on_seconds,player:players(name,jumper_number)")
        .eq("match_id", matchId);

      const { data: ev } = await supabase
        .from("stat_events")
        .select("player_id,stat,delta")
        .eq("match_id", matchId)
        .eq("source", "club");

      const totals: Record<string, any> = {};
      for (const p of mp ?? []) {
        totals[p.player_id] = {
          name: (p.player as any).name,
          number: (p.player as any).jumper_number,
          time: p.time_on_seconds,
          ...Object.fromEntries(STATS.map((s) => [s, 0])),
        };
      }
      for (const e of ev ?? []) {
        if (!totals[e.player_id]) continue;
        totals[e.player_id][e.stat] = (totals[e.player_id][e.stat] ?? 0) + e.delta;
      }
      setRows(Object.values(totals).sort((a: any, b: any) => a.number - b.number));
    })();
  }, [matchId]);

  if (!match) return <AppShell title="Summary"><p>Loading…</p></AppShell>;
  const us = match.team_score_goals * 6 + match.team_score_behinds;
  const them = match.opp_score_goals * 6 + match.opp_score_behinds;

  return (
    <AppShell title="Match summary">
      <Link to="/matches/$matchId" params={{ matchId }} className="text-sm text-muted-foreground hover:underline">
        ← Back to match
      </Link>
      <Card className="my-4 p-4 text-center">
        <div className="text-sm text-muted-foreground">
          {match.teams?.name} vs {match.opponent || "Opponent"}
        </div>
        <div className="mt-2 font-mono text-3xl font-bold">
          {match.team_score_goals}.{match.team_score_behinds} ({us}) — {match.opp_score_goals}.
          {match.opp_score_behinds} ({them})
        </div>
        <div className="mt-1 text-sm">
          {us > them ? "Win 🎉" : us < them ? "Loss" : "Draw"}
        </div>
      </Card>
      <Card className="overflow-x-auto p-2">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>#</TableHead>
              <TableHead>Player</TableHead>
              <TableHead>Time</TableHead>
              {STATS.map((s) => (
                <TableHead key={s} className="text-center capitalize">
                  {s.slice(0, 1).toUpperCase()}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.number}>
                <TableCell className="font-mono">{r.number}</TableCell>
                <TableCell className="font-medium">{r.name}</TableCell>
                <TableCell className="font-mono">
                  {Math.floor(r.time / 60)}:{(r.time % 60).toString().padStart(2, "0")}
                </TableCell>
                {STATS.map((s) => (
                  <TableCell key={s} className="text-center">
                    {r[s]}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
      <CoachNotes matchId={matchId} />
    </AppShell>
  );
}

function CoachNotes({ matchId }: { matchId: string }) {
  const [notes, setNotes] = useState<any[]>([]);
  useEffect(() => {
    supabase
      .from("coach_notes")
      .select("id,quarter,game_clock_seconds,text,source")
      .eq("match_id", matchId)
      .order("quarter")
      .order("game_clock_seconds")
      .then(({ data }) => setNotes(data ?? []));
  }, [matchId]);
  if (!notes.length) return null;
  return (
    <Card className="mt-4 p-4">
      <h2 className="mb-2 font-semibold">Coach notes</h2>
      <div className="space-y-1 text-sm">
        {notes.map((n) => (
          <div key={n.id} className="rounded border px-2 py-1">
            <span className="mr-2 font-mono text-xs text-muted-foreground">
              Q{n.quarter} {Math.floor(n.game_clock_seconds / 60)}:{String(n.game_clock_seconds % 60).padStart(2, "0")}
            </span>
            {n.text}
          </div>
        ))}
      </div>
    </Card>
  );
}
