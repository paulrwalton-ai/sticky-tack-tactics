import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, useCallback } from "react";
import { AppShell } from "@/components/app-shell";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { positionLabel } from "@/lib/positions";
import { toast } from "sonner";
import { VoiceCommandButton, type VoiceAction } from "@/components/voice-command-button";
import { useSubscription } from "@/hooks/useSubscription";
import { Lock } from "lucide-react";

export const Route = createFileRoute("/matches/$matchId/stats")({
  component: StatsPortal,
});

type StatType = "possession" | "kick" | "handball" | "mark" | "tackle" | "behind" | "goal";

const BUTTONS: { key: StatType; label: string; cls: string }[] = [
  { key: "possession", label: "P", cls: "bg-secondary text-secondary-foreground" },
  { key: "kick", label: "K", cls: "bg-secondary text-secondary-foreground" },
  { key: "handball", label: "HB", cls: "bg-secondary text-secondary-foreground" },
  { key: "mark", label: "M", cls: "bg-secondary text-secondary-foreground" },
  { key: "tackle", label: "T", cls: "bg-secondary text-secondary-foreground" },
  { key: "behind", label: "B", cls: "bg-amber-500 text-white" },
  { key: "goal", label: "G", cls: "bg-primary text-primary-foreground" },
];

interface Row {
  id: string;
  player_id: string;
  location: string;
  position_key: string | null;
  player: { name: string; jumper_number: number };
}

function StatsPortal() {
  const { matchId } = Route.useParams();
  const { isParent } = useSubscription();
  const [match, setMatch] = useState<any>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [stats, setStats] = useState<Record<string, Record<StatType, number>>>({});
  const [myPlayerIds, setMyPlayerIds] = useState<string[] | null>(null);

  useEffect(() => {
    if (!isParent) {
      setMyPlayerIds(null);
      return;
    }
    (async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return;
      const { data } = await supabase.from("player_parents").select("player_id").eq("user_id", u.user.id);
      setMyPlayerIds((data ?? []).map((r: any) => r.player_id));
    })();
  }, [isParent]);

  const canEdit = useCallback(
    (playerId: string) => !isParent || (myPlayerIds ?? []).includes(playerId),
    [isParent, myPlayerIds]
  );


  const load = useCallback(async () => {
    const [{ data: m }, { data: mp }, { data: ev }] = await Promise.all([
      supabase.from("matches").select("*").eq("id", matchId).maybeSingle(),
      supabase
        .from("match_players")
        .select("id,player_id,location,position_key,player:players(name,jumper_number)")
        .eq("match_id", matchId),
      supabase.from("stat_events").select("player_id,stat,delta").eq("match_id", matchId).eq("source", "club"),
    ]);
    setMatch(m);
    setRows(((mp as any) ?? []).sort((a: Row, b: Row) => a.player.jumper_number - b.player.jumper_number));
    const agg: Record<string, Record<StatType, number>> = {};
    for (const e of (ev ?? []) as any[]) {
      agg[e.player_id] ??= {} as any;
      agg[e.player_id][e.stat as StatType] = (agg[e.player_id][e.stat as StatType] ?? 0) + e.delta;
    }
    setStats(agg);
  }, [matchId]);

  useEffect(() => {
    load();
  }, [load]);

  const matchStarted =
    match?.status === "in_progress" ||
    match?.status === "completed" ||
    (match?.played_at && new Date(match.played_at).getTime() <= Date.now());
  const locked = isParent && !matchStarted;

  async function tap(playerId: string, stat: StatType) {
    if (locked) {
      toast.error("Stats unlock at match start time");
      return;
    }
    if (!canEdit(playerId)) {
      toast.error("You can only record stats for your linked players");
      return;
    }

    setStats((s) => {
      const cur = { ...(s[playerId] ?? {}) } as Record<StatType, number>;
      cur[stat] = (cur[stat] ?? 0) + 1;
      return { ...s, [playerId]: cur };
    });
    const { error } = await supabase.from("stat_events").insert({
      match_id: matchId,
      player_id: playerId,
      stat,
      delta: 1,
      quarter: match?.current_quarter ?? 1,
      source: isParent ? "parent" : "club",
    });
    if (error) toast.error(error.message);
  }

  async function applyVoice(actions: VoiceAction[]) {
    for (const a of actions) {
      if (a.type !== "add_stat") continue;
      const delta = a.delta ?? 1;
      await tap(a.player_id, a.stat as StatType);
      // tap adds 1; if delta>1 add the rest
      for (let i = 1; i < delta; i++) await tap(a.player_id, a.stat as StatType);
    }
  }

  if (!match) return <AppShell title="Stats"><p>Loading…</p></AppShell>;

  const teamTotals = rows.reduce(
    (acc, r) => {
      const s = stats[r.player_id] ?? ({} as any);
      acc.goals += s.goal ?? 0;
      acc.behinds += s.behind ?? 0;
      return acc;
    },
    { goals: 0, behinds: 0 }
  );
  const teamPts = teamTotals.goals * 6 + teamTotals.behinds;

  const voicePlayers = rows.map((r) => ({
    player_id: r.player_id,
    name: r.player.name,
    jumper_number: r.player.jumper_number,
    location: r.location,
    position_key: r.position_key,
  }));

  return (
    <AppShell title="Stats portal">
      <div className="mb-3 flex items-center justify-between text-sm">
        {isParent ? (
          <Link to="/my-players" className="text-muted-foreground hover:underline">
            ← My players
          </Link>
        ) : (
          <Link to="/matches/$matchId" params={{ matchId }} className="text-muted-foreground hover:underline">
            ← Match view
          </Link>
        )}
        <div className="flex items-center gap-2">
          <VoiceCommandButton players={voicePlayers} onActions={applyVoice} allow={["add_stat"]} />
          <Badge>Q{match.current_quarter}</Badge>
        </div>
      </div>

      <Card className="sticky top-[57px] z-20 mb-3 flex items-center justify-between p-3">
        <div>
          <div className="text-xs uppercase text-muted-foreground">Team score</div>
          <div className="font-mono text-2xl font-bold">
            {teamTotals.goals}.{teamTotals.behinds}{" "}
            <span className="text-muted-foreground">({teamPts})</span>
          </div>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link to="/matches/$matchId/summary" params={{ matchId }}>End-of-game totals</Link>
        </Button>
      </Card>

      {locked && (
        <Card className="mb-3 flex items-start gap-2 border-amber-500/40 bg-amber-500/5 p-3 text-sm">
          <Lock className="mt-0.5 h-4 w-4 text-amber-600" />
          <div>
            <div className="font-medium">Stats locked</div>
            <div className="text-muted-foreground">
              You can enter stats from {match.played_at ? new Date(match.played_at).toLocaleString() : "match start"}, or once the team starts the match.
            </div>
          </div>
        </Card>
      )}

      <div className={`space-y-2 ${locked ? "pointer-events-none opacity-60" : ""}`}>

        {rows.map((r) => {
          const s = stats[r.player_id] ?? ({} as any);
          const editable = canEdit(r.player_id);
          return (
            <Card key={r.id} className="p-2">
              <div className="mb-1.5 flex items-center gap-2">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                  {r.player.jumper_number}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold">{r.player.name}</div>
                  <div className="text-[11px] text-muted-foreground">
                    {r.location === "field" ? positionLabel(r.position_key) : "Bench"}
                  </div>
                </div>
                <div className="text-right text-[10px] text-muted-foreground">
                  G{s.goal ?? 0} · B{s.behind ?? 0}
                </div>
              </div>
              <div className={`grid grid-cols-7 gap-1 ${editable ? "" : "opacity-50"}`}>
                {BUTTONS.map((b) => (
                  <button
                    key={b.key}
                    disabled={!editable}
                    title={editable ? undefined : "View only — not your linked player"}
                    onClick={() => tap(r.player_id, b.key)}
                    className={`flex flex-col items-center justify-center rounded-md py-2 text-xs font-bold transition-transform ${editable ? "active:scale-95" : "cursor-not-allowed"} ${b.cls}`}
                  >
                    <span>{b.label}</span>
                    <span className="text-[10px] font-mono opacity-90">{s[b.key] ?? 0}</span>
                  </button>
                ))}
              </div>
            </Card>

            </Card>
          );
        })}
      </div>
    </AppShell>
  );
}
