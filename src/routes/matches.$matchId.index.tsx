import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState, useCallback } from "react";
import { AppShell } from "@/components/app-shell";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { FIELD_POSITIONS, positionLabel } from "@/lib/positions";
import { Play, Pause, SkipForward, Plus, Minus, Flag, Pencil, ChevronDown, ChevronRight, Settings } from "lucide-react";
import { CoachHatIcon } from "@/components/coach-assistant/coach-hat-icon";
import { Switch } from "@/components/ui/switch";
import { CoachAssistantPanel } from "@/components/coach-assistant/panel";
import { AssistantSettingsSheet } from "@/components/coach-assistant/settings-sheet";
import { recordSnapshot, useAssistantSettings } from "@/components/coach-assistant/settings";
import { toast } from "sonner";
import { VoiceCommandButton, type VoiceAction } from "@/components/voice-command-button";
import { DrawOverlay } from "@/components/draw-overlay";
import { PlayerStints } from "@/components/player-stints";
import { useSubscription } from "@/hooks/useSubscription";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DndContext,
  PointerSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";

export const Route = createFileRoute("/matches/$matchId/")({
  head: () => ({ meta: [
    { title: "Match Board | Bench'd" },
    { name: "description", content: "Manage match positions, field time, scores and coach notes with Bench'd." },
    { property: "og:title", content: "Match Board | Bench'd" },
    { property: "og:description", content: "Manage match positions, field time, scores and coach notes with Bench'd." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: LiveMatch,
});

interface Match {
  id: string;
  team_id: string;
  opponent: string;
  current_quarter: number;
  status: "setup" | "in_progress" | "completed";
  timer_running: boolean;
  quarter_started_at: string | null;
  quarter_elapsed_seconds: number;
  quarter_length_seconds: number;
  team_score_goals: number;
  team_score_behinds: number;
  opp_score_goals: number;
  opp_score_behinds: number;
  players_on_field: number;
  team?: { club_id: string | null } | null;
}

interface MP {
  id: string;
  player_id: string;
  location: "field" | "bench" | "out";
  position_key: string | null;
  time_on_seconds: number;
  on_field_since: string | null;
  player: { id: string; name: string; jumper_number: number };
}

type StatType = "kick" | "handball" | "mark" | "tackle" | "goal" | "behind" | "possession";

const STATS: { key: StatType; label: string; short: string }[] = [
  { key: "kick", label: "Kicks", short: "K" },
  { key: "handball", label: "Handballs", short: "HB" },
  { key: "possession", label: "Possessions", short: "P" },
  { key: "mark", label: "Marks", short: "M" },
  { key: "tackle", label: "Tackles", short: "T" },
  { key: "goal", label: "Goals", short: "G" },
  { key: "behind", label: "Behinds", short: "B" },
];

function fmt(sec: number) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function LiveMatch() {
  const { matchId } = Route.useParams();
  const [match, setMatch] = useState<Match | null>(null);
  const [mps, setMps] = useState<MP[]>([]);
  const [stats, setStats] = useState<Record<string, Record<StatType, number>>>({});
  const [now, setNow] = useState(Date.now());
  const [openPlayer, setOpenPlayer] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const tickRef = useRef<number | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [displayMode, setDisplayMode] = useState<"number" | "name" | "both">(() => {
    if (typeof window === "undefined") return "number";
    return (localStorage.getItem("benchd:playerDisplayMode") as any) || "number";
  });
  useEffect(() => {
    if (typeof window !== "undefined") localStorage.setItem("benchd:playerDisplayMode", displayMode);
  }, [displayMode]);
  const { canTeamScore, tier, isParent, loading: subLoading } = useSubscription();
  const navigate = useNavigate();
  const [confirmEnd, setConfirmEnd] = useState(false);
  const assistant = useAssistantSettings(match?.team_id);
  const [assistantSettingsOpen, setAssistantSettingsOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(true);
  const [assistantOpen, setAssistantOpen] = useState(true);
  const [positionsOpen, setPositionsOpen] = useState(false);
  useEffect(() => setPositionsOpen(false), [openPlayer]);

  // Parents never get the game board — they only record stats.
  useEffect(() => {
    if (!subLoading && isParent) {
      navigate({ to: "/matches/$matchId/stats", params: { matchId }, replace: true });
    }
  }, [subLoading, isParent, matchId, navigate]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 5 } })
  );

  const load = useCallback(async () => {
    const [{ data: m, error: matchError }, { data: mp }, { data: ev }] = await Promise.all([
      supabase.from("matches").select("*, team:teams(club_id)").eq("id", matchId).maybeSingle(),
      supabase
        .from("match_players")
        .select("id,player_id,location,position_key,time_on_seconds,on_field_since,player:players(id,name,jumper_number)")
        .eq("match_id", matchId),
      supabase.from("stat_events").select("player_id,stat,delta").eq("match_id", matchId).eq("source", "club"),
    ]);
    if (matchError) {
      setLoadError(matchError.message);
      return;
    }
    if (!m) {
      setLoadError("This match could not be found.");
      return;
    }
    setLoadError(null);
    setMatch(m as Match);
    setMps(((mp as any) ?? []).sort((a: MP, b: MP) => a.player.jumper_number - b.player.jumper_number));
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

  // Tick every second when running
  useEffect(() => {
    if (match?.timer_running) {
      tickRef.current = window.setInterval(() => setNow(Date.now()), 500);
      return () => {
        if (tickRef.current) clearInterval(tickRef.current);
      };
    }
  }, [match?.timer_running]);

  if (loadError) {
    return (
      <AppShell title="Match">
        <Card className="space-y-3 p-4">
          <p className="text-sm text-muted-foreground">{loadError}</p>
          <Button asChild variant="outline">
            <Link to="/matches">Back to matches</Link>
          </Button>
        </Card>
      </AppShell>
    );
  }

  if (subLoading || isParent) return <AppShell title="Match"><p>Loading…</p></AppShell>;
  if (!match) return <AppShell title="Match"><p>Loading…</p></AppShell>;

  const liveAdd =
    match.timer_running && match.quarter_started_at
      ? Math.max(0, (now - new Date(match.quarter_started_at).getTime()) / 1000)
      : 0;
  const gameClock = match.quarter_elapsed_seconds + liveAdd;
  const remaining = Math.max(0, match.quarter_length_seconds - gameClock);

  function timeOn(mp: MP) {
    let s = mp.time_on_seconds;
    if (match!.timer_running && mp.location === "field" && mp.on_field_since) {
      s += Math.max(0, (now - new Date(mp.on_field_since).getTime()) / 1000);
    }
    return s;
  }

  async function startTimer() {
    const startIso = new Date().toISOString();
    await supabase
      .from("matches")
      .update({ timer_running: true, quarter_started_at: startIso, status: "in_progress" })
      .eq("id", matchId);
    // mark on_field_since for all field players
    const fieldIds = mps.filter((m) => m.location === "field").map((m) => m.id);
    if (fieldIds.length)
      await supabase.from("match_players").update({ on_field_since: startIso }).in("id", fieldIds);
    load();
  }

  async function pauseTimer() {
    if (!match!.quarter_started_at) return;
    const elapsed = (Date.now() - new Date(match!.quarter_started_at).getTime()) / 1000;
    await supabase
      .from("matches")
      .update({
        timer_running: false,
        quarter_started_at: null,
        quarter_elapsed_seconds: Math.floor(match!.quarter_elapsed_seconds + elapsed),
      })
      .eq("id", matchId);
    // accumulate time_on for all on-field players
    const updates = mps
      .filter((m) => m.location === "field" && m.on_field_since)
      .map((m) => ({
        id: m.id,
        addSec: (Date.now() - new Date(m.on_field_since!).getTime()) / 1000,
      }));
    for (const u of updates) {
      const cur = mps.find((x) => x.id === u.id)!;
      await supabase
        .from("match_players")
        .update({
          time_on_seconds: Math.floor(cur.time_on_seconds + u.addSec),
          on_field_since: null,
        })
        .eq("id", u.id);
    }
    load();
  }

  async function endQuarter() {
    if (match!.timer_running) await pauseTimer();
    if (match!.current_quarter >= 4) {
      await supabase.from("matches").update({ status: "completed" }).eq("id", matchId);
    } else {
      await supabase
        .from("matches")
        .update({
          current_quarter: match!.current_quarter + 1,
          quarter_elapsed_seconds: 0,
        })
        .eq("id", matchId);
    }
    load();
  }

  async function endGame() {
    if (match!.timer_running) await pauseTimer();
    const { error } = await supabase
      .from("matches")
      .update({ status: "completed", timer_running: false })
      .eq("id", matchId);
    if (error) {
      toast.error(error.message);
      return;
    }
    setConfirmEnd(false);
    toast.success("Game ended");
    load();
  }



  function snapshot(side: "us" | "opp", kind: "goal" | "behind") {
    const s = assistant.settings;
    if (!s?.enabled || !s.snapshots_enabled) return;
    recordSnapshot({ matchId, side, kind, quarter: match!.current_quarter, clock: gameClock, players: mps }).catch(() => {});
  }

  async function adjScore(side: "team" | "opp", kind: "goal" | "behind", delta: number) {
    const field =
      side === "team"
        ? kind === "goal"
          ? "team_score_goals"
          : "team_score_behinds"
        : kind === "goal"
          ? "opp_score_goals"
          : "opp_score_behinds";
    const cur = (match as any)[field] as number;
    const nv = Math.max(0, cur + delta);
    await supabase
      .from("matches")
      .update({ [field]: nv } as any)
      .eq("id", matchId);
    setMatch({ ...match!, [field]: nv } as Match);
    if (nv > cur) snapshot(side === "team" ? "us" : "opp", kind);
  }

  const isIndividualMatch = match?.team?.club_id == null;
  // Team scoring allowed for club teams, OR individuals on Pro/Club tier.
  const canScore = !isIndividualMatch || canTeamScore;

  async function addStat(playerId: string, stat: StatType, delta: number) {
    await supabase.from("stat_events").insert({
      match_id: matchId,
      player_id: playerId,
      stat,
      delta,
      quarter: match!.current_quarter,
      game_clock_seconds: Math.floor(gameClock),
    });
    setStats((s) => {
      const cur = { ...(s[playerId] ?? {}) } as Record<StatType, number>;
      cur[stat] = Math.max(0, (cur[stat] ?? 0) + delta);
      return { ...s, [playerId]: cur };
    });
    // When a player scores, roll it into the team totals (when scoring is enabled)
    if (canScore && (stat === "goal" || stat === "behind")) {
      const field = stat === "goal" ? "team_score_goals" : "team_score_behinds";
      const cur = (match as any)[field] as number;
      const nv = Math.max(0, cur + delta);
      await supabase.from("matches").update({ [field]: nv } as any).eq("id", matchId);
      setMatch((m) => (m ? ({ ...m, [field]: nv } as Match) : m));
    }
    if (delta > 0 && (stat === "goal" || stat === "behind")) snapshot("us", stat);
  }

  async function swapPlayers(aId: string, bId: string) {
    const a = mps.find((m) => m.id === aId);
    const b = mps.find((m) => m.id === bId);
    if (!a || !b || a.id === b.id) return;
    const aPatch: any = { location: b.location, position_key: b.position_key };
    const bPatch: any = { location: a.location, position_key: a.position_key };
    setMps((prev) =>
      prev.map((m) => (m.id === a.id ? { ...m, ...aPatch } : m.id === b.id ? { ...m, ...bPatch } : m))
    );
    await Promise.all([
      supabase.from("rotations").insert({
        match_id: matchId,
        player_id: a.player_id,
        from_location: a.location,
        to_location: b.location,
        from_position: a.position_key,
        to_position: b.position_key,
        quarter: match!.current_quarter,
        game_clock_seconds: Math.floor(gameClock),
      }),
      supabase.from("rotations").insert({
        match_id: matchId,
        player_id: b.player_id,
        from_location: b.location,
        to_location: a.location,
        from_position: b.position_key,
        to_position: a.position_key,
        quarter: match!.current_quarter,
        game_clock_seconds: Math.floor(gameClock),
      }),
      supabase.from("match_players").update(aPatch).eq("id", a.id),
      supabase.from("match_players").update(bPatch).eq("id", b.id),
    ]);
    load();
  }

  async function movePlayer(draggedId: string, target: "bench" | string /* position key */) {
    const dragged = mps.find((m) => m.id === draggedId);
    if (!dragged) return;
    const isBench = target === "bench";
    const targetPos = isBench ? null : target;
    if (!isBench && dragged.location === "field" && dragged.position_key === targetPos) return;
    if (isBench && dragged.location === "bench") return;

    const occupant = !isBench
      ? mps.find((m) => m.location === "field" && m.position_key === targetPos && m.id !== dragged.id)
      : undefined;

    const nowIso = new Date().toISOString();
    const running = match!.timer_running;

    function toBench(mp: MP) {
      const patch: any = { location: "bench", position_key: null };
      if (running && mp.on_field_since) {
        const add = (Date.now() - new Date(mp.on_field_since).getTime()) / 1000;
        patch.time_on_seconds = Math.floor(mp.time_on_seconds + add);
        patch.on_field_since = null;
      }
      return patch;
    }
    function toField(mp: MP, pos: string) {
      const patch: any = { location: "field", position_key: pos };
      if (running && !mp.on_field_since) patch.on_field_since = nowIso;
      return patch;
    }

    const updates: { id: string; patch: any }[] = [];
    if (isBench) {
      updates.push({ id: dragged.id, patch: toBench(dragged) });
    } else {
      if (occupant) {
        // swap: occupant takes dragged's old spot (or bench)
        if (dragged.location === "field") {
          updates.push({ id: occupant.id, patch: toField(occupant, dragged.position_key!) });
        } else {
          updates.push({ id: occupant.id, patch: toBench(occupant) });
        }
      }
      updates.push({ id: dragged.id, patch: toField(dragged, targetPos!) });
    }

    // optimistic UI
    setMps((prev) =>
      prev.map((m) => {
        const u = updates.find((u) => u.id === m.id);
        return u ? { ...m, ...u.patch } : m;
      })
    );

    await supabase.from("rotations").insert({
      match_id: matchId,
      player_id: dragged.player_id,
      from_location: dragged.location,
      to_location: isBench ? "bench" : "field",
      from_position: dragged.position_key,
      to_position: targetPos,
      quarter: match!.current_quarter,
      game_clock_seconds: Math.floor(gameClock),
    });

    for (const u of updates) {
      await supabase.from("match_players").update(u.patch).eq("id", u.id);
    }
    load();
  }

  function onDragEnd(e: DragEndEvent) {
    const draggedId = e.active.id as string;
    const overId = e.over?.id as string | undefined;
    if (!overId) return;
    const target = overId === "bench" ? "bench" : overId.replace("pos-", "");
    movePlayer(draggedId, target);
  }

  const fieldPlayers = mps.filter((m) => m.location === "field");
  const benchPlayers = mps.filter((m) => m.location === "bench");
  const teamPts = match.team_score_goals * 6 + match.team_score_behinds;
  const oppPts = match.opp_score_goals * 6 + match.opp_score_behinds;
  const openMp = openPlayer ? mps.find((m) => m.id === openPlayer) : null;

  return (
    <AppShell>
      <div className="mb-3 flex items-center justify-between text-sm">
        <Link to="/matches" className="text-muted-foreground hover:underline">
          ← Matches
        </Link>
        <Button size="sm" variant="ghost" onClick={() => setMenuOpen((v) => !v)} aria-expanded={menuOpen} aria-controls="match-menu" aria-label={menuOpen ? "Hide match menu" : "Show match menu"} title={menuOpen ? "Hide match menu" : "Show match menu"}>
          {menuOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          Menu
        </Button>
      </div>
      <div id="match-menu" hidden={!menuOpen} className="mb-3 space-y-2">
        <div className="flex items-center gap-1.5">
          <VoiceCommandButton
            players={mps.map((m) => ({
              player_id: m.player_id,
              name: m.player.name,
              jumper_number: m.player.jumper_number,
              location: m.location,
              position_key: m.position_key,
            }))}
            onActions={async (actions: VoiceAction[]) => {
              for (const a of actions) {
                if (a.type === "add_stat") {
                  await addStat(a.player_id, a.stat as StatType, a.delta ?? 1);
                } else if (a.type === "move_player") {
                  const mp = mps.find((m) => m.player_id === a.player_id);
                  if (mp) await movePlayer(mp.id, a.position);
                } else if (a.type === "swap_players") {
                  const a1 = mps.find((m) => m.player_id === a.player_id);
                  const a2 = mps.find((m) => m.player_id === a.other_player_id);
                  if (a1 && a2) await swapPlayers(a1.id, a2.id);
                }
              }
            }}
          />
          <Button
            size="sm"
            variant={drawing ? "default" : "outline"}
            onClick={() => setDrawing((d) => !d)}
            aria-label="Draw on field"
          >
            <Pencil className="h-4 w-4" />
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link to="/matches/$matchId/stats" params={{ matchId }}>Stats portal</Link>
          </Button>
        </div>
        <div className="flex items-center gap-1.5">
          <Button asChild size="sm" variant="outline">
            <Link to="/matches/$matchId/video" params={{ matchId }}>Video</Link>
          </Button>
          {assistant.settings && (
            <div className="flex items-center gap-1 rounded-md border px-2 py-1">
              <CoachHatIcon className="h-4 w-4" />
              <span className="hidden text-xs sm:inline">Assistant</span>
              <Switch
                checked={assistant.settings.enabled}
                onCheckedChange={(v) => assistant.save({ enabled: v }).catch((e) => toast.error(e.message))}
                aria-label="Coach assistant"
              />
              <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => setAssistantSettingsOpen(true)} aria-label="Assistant settings">
                <Settings className="h-4 w-4" />
              </Button>
            </div>
          )}
          <Badge variant={match.status === "completed" ? "secondary" : "default"}>
            {match.status}
          </Badge>
        </div>
      </div>

      {/* Timer + Score */}
      <Card className="mb-4 p-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-xs uppercase text-muted-foreground">Quarter</div>
            <div className="text-2xl font-bold">Q{match.current_quarter}</div>
          </div>
          <div className="text-center">
            <div className="font-mono text-3xl font-bold tabular-nums">{fmt(gameClock)}</div>
            <div className="text-xs text-muted-foreground">{fmt(remaining)} left</div>
          </div>
          <div className="flex gap-1">
            {match.timer_running ? (
              <Button size="sm" variant="secondary" onClick={pauseTimer}>
                <Pause className="h-4 w-4" />
              </Button>
            ) : (
              <Button size="sm" onClick={startTimer} disabled={match.status === "completed"}>
                <Play className="h-4 w-4" />
              </Button>
            )}
            <Button size="sm" variant="outline" onClick={endQuarter} title="End quarter">
              <SkipForward className="h-4 w-4" />
            </Button>
            <Button
              size="sm"
              variant="destructive"
              onClick={() => setConfirmEnd(true)}
              disabled={match.status === "completed"}
              title="End game"
            >
              <Flag className="h-4 w-4" />
              <span className="ml-1 hidden sm:inline">End game</span>
            </Button>
          </div>

        </div>

        {!canScore ? (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded border bg-muted/40 p-2 text-xs">
            <span className="text-muted-foreground">
              Team scoring requires the Pro or Club plan (you're on{" "}
              <span className="font-medium capitalize">{tier}</span>). Player stats still work.
            </span>
            <Button asChild size="sm" variant="outline">
              <Link to="/billing">Upgrade</Link>
            </Button>
          </div>
        ) : (
          <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
            <ScoreEditor label="Us" goals={match.team_score_goals} behinds={match.team_score_behinds} pts={teamPts} onAdj={(k, d) => adjScore("team", k, d)} />
            <ScoreEditor label={match.opponent || "Opp"} goals={match.opp_score_goals} behinds={match.opp_score_behinds} pts={oppPts} onAdj={(k, d) => adjScore("opp", k, d)} />
          </div>
        )}
      </Card>

      {assistant.settings?.enabled && (
        <div className="mb-4 -mt-1">
          <Button size="sm" variant="outline" onClick={() => setAssistantOpen((v) => !v)} aria-expanded={assistantOpen} aria-controls="coach-assistant-panel" aria-label={assistantOpen ? "Hide coach assistant" : "Show coach assistant"} title={assistantOpen ? "Hide coach assistant" : "Show coach assistant"}>
            <CoachHatIcon className="h-5 w-5" />
            {assistantOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
          </Button>
          <div id="coach-assistant-panel" hidden={!assistantOpen}>
          <CoachAssistantPanel
            settings={assistant.settings}
            matchId={matchId}
            quarter={match.current_quarter}
            gameClock={gameClock}
            running={match.timer_running}
            quarterLength={match.quarter_length_seconds}
            players={mps}
          />
          </div>
        </div>
      )}
      {assistant.settings && (
        <AssistantSettingsSheet
          open={assistantSettingsOpen}
          onOpenChange={setAssistantSettingsOpen}
          settings={assistant.settings}
          save={assistant.save}
          quarterLengthSeconds={match.quarter_length_seconds}
        />
      )}

      <DndContext sensors={sensors} onDragEnd={onDragEnd}>
        <div className="mb-2 flex items-center justify-end gap-1 text-xs">
          <span className="mr-1 text-muted-foreground">Show:</span>
          {(["number", "name", "both"] as const).map((m) => (
            <Button
              key={m}
              size="sm"
              variant={displayMode === m ? "default" : "outline"}
              className="h-7 px-2 text-xs capitalize"
              onClick={() => setDisplayMode(m)}
            >
              {m}
            </Button>
          ))}
        </div>
        {/* Ground */}
        <Card className="mb-4 overflow-hidden p-2">
          <div
            className="relative mx-auto"
            style={{
              aspectRatio: "2 / 3",
              maxWidth: 520,
              background: "radial-gradient(ellipse at center, oklch(0.72 0.15 145) 0%, oklch(0.55 0.15 145) 100%)",
              borderRadius: "50% / 35%",
              border: "3px solid white",
            }}
          >
            {/* Centre square */}
            <div
              className="absolute border-2 border-white/80"
              style={{ left: "35%", top: "40%", width: "30%", height: "20%" }}
            />
            <div
              className="absolute rounded-full border-2 border-white/80"
              style={{ left: "45%", top: "47%", width: "10%", height: "6%" }}
            />
            {/* 50m arcs */}
            <div
              className="absolute border-2 border-b-0 border-white/60"
              style={{ left: "20%", top: "0", width: "60%", height: "20%", borderRadius: "0 0 50% 50%" }}
            />
            <div
              className="absolute border-2 border-t-0 border-white/60"
              style={{ left: "20%", bottom: "0", width: "60%", height: "20%", borderRadius: "50% 50% 0 0" }}
            />

            {FIELD_POSITIONS.map((pos) => {
              const occupant = fieldPlayers.find((mp) => mp.position_key === pos.key);
              return (
                <PositionSlot
                  key={pos.key}
                  posKey={pos.key}
                  label={pos.short}
                  x={pos.x}
                  y={pos.y}
                  occupant={occupant}
                  timeOn={occupant ? timeOn(occupant) : 0}
                  onOpen={(id) => setOpenPlayer(id)}
                  displayMode={displayMode}
                />
              );
            })}
            <DrawOverlay active={drawing} onClose={() => setDrawing(false)} />
          </div>
        </Card>

        {/* Bench */}
        <BenchArea players={benchPlayers} timeOn={timeOn} onOpen={(id) => setOpenPlayer(id)} displayMode={displayMode} />
      </DndContext>

      <Sheet open={!!openMp} onOpenChange={(o) => !o && setOpenPlayer(null)}>
        <SheetContent side="bottom" className="max-h-[85vh] overflow-y-auto">
          {openMp && (
            <>
              <SheetHeader>
                <SheetTitle className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground font-bold">
                    {openMp.player.jumper_number}
                  </span>
                  {openMp.player.name}
                </SheetTitle>
              </SheetHeader>
              <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 text-sm">
                <Button variant="outline" className="h-auto min-w-0 justify-between gap-1 px-2 py-2 text-left" onClick={() => setPositionsOpen((v) => !v)} aria-expanded={positionsOpen} aria-controls="player-positions">
                  <span className="min-w-0 whitespace-normal text-xs font-medium">
                    {openMp.location === "field" ? positionLabel(openMp.position_key) : "Bench"}
                  </span>
                  {positionsOpen ? <ChevronDown className="h-3 w-3 shrink-0" /> : <ChevronRight className="h-3 w-3 shrink-0" />}
                </Button>
                <div className="text-center">
                  <div className="text-[10px] text-muted-foreground">Time on field</div>
                  <div className="font-mono font-medium">{fmt(timeOn(openMp))}</div>
                </div>
                <Button variant="secondary" size="sm" className="px-2 text-xs" disabled={openMp.location === "bench"} onClick={async () => { await movePlayer(openMp.id, "bench"); }}>
                  Send to bench
                </Button>
              </div>

              <div id="player-positions" hidden={!positionsOpen} className="mt-4">
                <div className="mb-2 text-xs font-semibold uppercase text-muted-foreground">
                  Move to position
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {FIELD_POSITIONS.map((pos) => {
                    const occupant = mps.find(
                      (m) => m.location === "field" && m.position_key === pos.key
                    );
                    const isCurrent =
                      openMp.location === "field" && openMp.position_key === pos.key;
                    return (
                      <Button
                        key={pos.key}
                        size="sm"
                        variant={isCurrent ? "default" : "outline"}
                        className="h-auto flex-col py-1.5 text-[10px] leading-tight"
                        disabled={isCurrent}
                        onClick={async () => {
                          await movePlayer(openMp.id, pos.key);
                           setPositionsOpen(false);
                        }}
                      >
                        <span className="font-semibold">{pos.short}</span>
                        <span className="text-[9px] opacity-70">
                          {occupant ? `#${occupant.player.jumper_number}` : "open"}
                        </span>
                      </Button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-4">
                <div className="mb-2 text-xs font-semibold uppercase text-muted-foreground">
                  Position history
                </div>
                <PlayerStints
                  matchId={matchId}
                  playerId={openMp.player_id}
                  currentLocation={openMp.location}
                  currentPosition={openMp.position_key}
                  currentQuarter={match.current_quarter}
                  currentGameClock={Math.floor(gameClock)}
                />
              </div>

              <div className="mt-4 space-y-2">

                {STATS.map((s) => {
                  const v = stats[openMp.player_id]?.[s.key] ?? 0;
                  return (
                    <div key={s.key} className="flex items-center justify-between rounded border p-2">
                      <span className="font-medium">{s.label}</span>
                      <div className="flex items-center gap-2">
                        <Button
                          size="icon"
                          variant="outline"
                          onClick={() => addStat(openMp.player_id, s.key, -1)}
                          disabled={v <= 0}
                        >
                          <Minus className="h-4 w-4" />
                        </Button>
                        <span className="w-8 text-center font-mono text-lg">{v}</span>
                        <Button size="icon" onClick={() => addStat(openMp.player_id, s.key, 1)}>
                          <Plus className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      <AlertDialog open={confirmEnd} onOpenChange={setConfirmEnd}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>End this game?</AlertDialogTitle>
            <AlertDialogDescription>
              This marks the match as complete and stops the clock. You won't be able to run the
              game board for this match again.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep playing</AlertDialogCancel>
            <AlertDialogAction onClick={endGame}>End game</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {match.status === "completed" && (
        <Card className="mt-4 p-4 text-center">
          <Flag className="mx-auto h-6 w-6 text-primary" />
          <p className="mt-2 font-semibold">Match complete</p>
          <Button asChild variant="link">
            <Link to="/matches/$matchId/summary" params={{ matchId }}>
              View summary
            </Link>
          </Button>
        </Card>
      )}
    </AppShell>
  );
}

function ScoreEditor({
  label,
  goals,
  behinds,
  pts,
  onAdj,
}: {
  label: string;
  goals: number;
  behinds: number;
  pts: number;
  onAdj: (k: "goal" | "behind", d: number) => void;
}) {
  return (
    <div className="rounded border p-2">
      <div className="text-xs font-medium text-muted-foreground">{label}</div>
      <div className="font-mono text-lg">
        {goals}.{behinds} <span className="text-muted-foreground">({pts})</span>
      </div>
      <div className="mt-1 flex gap-1">
        <Button size="sm" variant="outline" className="h-7 px-2" onClick={() => onAdj("goal", 1)}>
          +G
        </Button>
        <Button size="sm" variant="outline" className="h-7 px-2" onClick={() => onAdj("goal", -1)}>
          −G
        </Button>
        <Button size="sm" variant="outline" className="h-7 px-2" onClick={() => onAdj("behind", 1)}>
          +B
        </Button>
        <Button size="sm" variant="outline" className="h-7 px-2" onClick={() => onAdj("behind", -1)}>
          −B
        </Button>
      </div>
    </div>
  );
}

type DisplayMode = "number" | "name" | "both";

function PositionSlot({
  posKey,
  label,
  x,
  y,
  occupant,
  timeOn,
  onOpen,
  displayMode,
}: {
  posKey: string;
  label: string;
  x: number;
  y: number;
  occupant?: MP;
  timeOn: number;
  onOpen: (id: string) => void;
  displayMode: DisplayMode;
}) {
  const { isOver, setNodeRef } = useDroppable({ id: `pos-${posKey}` });
  const size = displayMode === "number" ? 52 : 64;
  return (
    <div
      ref={setNodeRef}
      className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full ${
        isOver ? "ring-2 ring-yellow-300" : ""
      }`}
      style={{ left: `${x}%`, top: `${y}%`, width: size, height: size }}
    >
      {occupant ? (
        <PlayerChip mp={occupant} timeOn={timeOn} onOpen={onOpen} displayMode={displayMode} />
      ) : (
        <div className="flex h-full w-full items-center justify-center rounded-full border-2 border-dashed border-white/70 text-[10px] font-bold text-white/80">
          {label}
        </div>
      )}
    </div>
  );
}

function BenchArea({
  players,
  timeOn,
  onOpen,
  displayMode,
}: {
  players: MP[];
  timeOn: (mp: MP) => number;
  onOpen: (id: string) => void;
  displayMode: DisplayMode;
}) {
  const { isOver, setNodeRef } = useDroppable({ id: "bench" });
  const size = displayMode === "number" ? 56 : 68;
  return (
    <Card
      ref={setNodeRef}
      className={`p-3 ${isOver ? "ring-2 ring-primary" : ""}`}
    >
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-sm font-semibold">Bench ({players.length})</h3>
      </div>
      {players.length === 0 ? (
        <p className="text-sm text-muted-foreground">Drag a player here.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {players.map((mp) => (
            <div key={mp.id} style={{ width: size, height: size }}>
              <PlayerChip mp={mp} timeOn={timeOn(mp)} onOpen={onOpen} displayMode={displayMode} />
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

function shortName(name: string) {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 8);
  return `${parts[0][0]}. ${parts[parts.length - 1]}`.slice(0, 10);
}

function PlayerChip({
  mp,
  timeOn,
  onOpen,
  displayMode,
}: {
  mp: MP;
  timeOn: number;
  onOpen: (id: string) => void;
  displayMode: DisplayMode;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: mp.id });
  const downRef = useRef<{ x: number; y: number; t: number } | null>(null);
  const style = transform
    ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`, zIndex: 50, touchAction: "none" as const }
    : { touchAction: "none" as const };
  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      style={style}
      onPointerDownCapture={(e) => {
        downRef.current = { x: e.clientX, y: e.clientY, t: Date.now() };
      }}
      onPointerUp={(e) => {
        const d = downRef.current;
        downRef.current = null;
        if (!d) return;
        const dx = Math.abs(e.clientX - d.x);
        const dy = Math.abs(e.clientY - d.y);
        const dt = Date.now() - d.t;
        if (!isDragging && dx < 5 && dy < 5 && dt < 400) {
          onOpen(mp.id);
        }
      }}
      className={`flex h-full w-full cursor-grab select-none flex-col items-center justify-center rounded-full bg-card text-card-foreground shadow ring-2 ring-primary px-1 text-center ${
        isDragging ? "opacity-70" : ""
      }`}
    >
      {displayMode === "number" && (
        <span className="text-sm font-bold leading-none">{mp.player.jumper_number}</span>
      )}
      {displayMode === "name" && (
        <span className="text-[10px] font-semibold leading-tight break-words">{shortName(mp.player.name)}</span>
      )}
      {displayMode === "both" && (
        <>
          <span className="text-xs font-bold leading-none">{mp.player.jumper_number}</span>
          <span className="text-[9px] font-medium leading-tight break-words">{shortName(mp.player.name)}</span>
        </>
      )}
      <span className="mt-0.5 font-mono text-[8px] leading-none text-muted-foreground">
        {Math.floor(timeOn / 60)}'
      </span>
    </div>
  );
}
