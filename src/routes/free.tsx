import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import { FIELD_POSITIONS } from "@/lib/positions";
import { SiteFooter } from "@/components/site-footer";
import benchdLogo from "@/assets/benchd-logo.png";
import { toast } from "sonner";
import {
  ChevronLeft,
  ChevronRight,
  Columns2,
  Download,
  Pause,
  Play,
  Plus,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import {
  FREE_MAX_PLAYERS,
  FREE_STATS,
  FREE_STAT_LABEL,
  clearFreeMatch,
  emptyFreeMatch,
  exportFreeMatchPdf,
  formatClock,
  loadFreeMatch,
  quarterSeconds,
  saveFreeMatch,
  totalsFor,
  type FreeMatchState,
  type FreePlayer,
  type FreeStat,
} from "@/lib/free-tracker";

export const Route = createFileRoute("/free")({
  head: () => ({
    meta: [
      { title: "Free match tracker — Bench'd" },
      {
        name: "description",
        content:
          "Track stats for up to two players from the sideline. No account needed — export a PDF when the match ends.",
      },
      { property: "og:title", content: "Free match tracker — Bench'd" },
      {
        property: "og:description",
        content:
          "Track stats for up to two players from the sideline. No account needed — export a PDF when the match ends.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: FreeTracker,
});

const uid = () => Math.random().toString(36).slice(2, 10);

function FreeTracker() {
  const [state, setState] = useState<FreeMatchState>(emptyFreeMatch);
  const [hydrated, setHydrated] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [activeIndex, setActiveIndex] = useState(0);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  // Restore any in-progress match after hydration (localStorage is browser-only).
  useEffect(() => {
    setState(loadFreeMatch());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (hydrated) saveFreeMatch(state);
  }, [state, hydrated]);

  // Tick the clock while it is running.
  useEffect(() => {
    if (!state.runningSince) return;
    const t = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(t);
  }, [state.runningSince]);

  // Warn before the tab closes — nothing here is saved to an account.
  useEffect(() => {
    if (state.status !== "live" && state.events.length === 0) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [state.status, state.events.length]);

  const clock = quarterSeconds(state, now);
  const playing = useMemo(() => state.players.filter((p) => p.playing), [state.players]);

  const patch = useCallback((next: Partial<FreeMatchState>) => {
    setState((s) => ({ ...s, ...next }));
  }, []);

  function addPlayer() {
    if (state.players.length >= FREE_MAX_PLAYERS) return;
    setState((s) => ({
      ...s,
      players: [
        ...s.players,
        { id: uid(), name: "", number: "", position: FIELD_POSITIONS[0].key, playing: true },
      ],
    }));
  }

  function updatePlayer(id: string, next: Partial<FreePlayer>) {
    setState((s) => ({
      ...s,
      players: s.players.map((p) => (p.id === id ? { ...p, ...next } : p)),
    }));
  }

  function removePlayer(id: string) {
    setState((s) => ({
      ...s,
      players: s.players.filter((p) => p.id !== id),
      events: s.events.filter((e) => e.playerId !== id),
    }));
  }

  function startMatch() {
    const named = state.players.filter((p) => p.name.trim());
    if (!named.length) {
      toast.error("Add at least one player with a name");
      return;
    }
    setState((s) => ({
      ...s,
      players: s.players.filter((p) => p.name.trim()),
      status: "live",
      quarter: 1,
      elapsed: 0,
      runningSince: null,
    }));
    setActiveIndex(0);
  }

  function toggleClock() {
    setState((s) =>
      s.runningSince
        ? { ...s, elapsed: quarterSeconds(s, Date.now()), runningSince: null }
        : { ...s, runningSince: Date.now() },
    );
    setNow(Date.now());
  }

  function nextQuarter() {
    setState((s) => ({
      ...s,
      quarter: Math.min(4, s.quarter + 1),
      elapsed: 0,
      runningSince: null,
    }));
    setNow(Date.now());
  }

  function record(playerId: string, stat: FreeStat) {
    const player = state.players.find((p) => p.id === playerId);
    setState((s) => ({
      ...s,
      events: [
        ...s.events,
        {
          id: uid(),
          playerId,
          stat,
          quarter: s.quarter,
          clock: quarterSeconds(s, Date.now()),
          position: player?.position ?? "",
        },
      ],
    }));
  }

  function undoLast(playerId: string) {
    setState((s) => {
      const idx = [...s.events].reverse().findIndex((e) => e.playerId === playerId);
      if (idx === -1) return s;
      const realIdx = s.events.length - 1 - idx;
      return { ...s, events: s.events.filter((_, i) => i !== realIdx) };
    });
  }

  function endMatch() {
    setState((s) => ({
      ...s,
      status: "ended",
      elapsed: quarterSeconds(s, Date.now()),
      runningSince: null,
    }));
    setConfirmEnd(false);
  }

  function resetAll() {
    clearFreeMatch();
    setState(emptyFreeMatch());
    setActiveIndex(0);
    setConfirmReset(false);
  }

  // ---- swipe handling -------------------------------------------------
  const touchStart = useRef<number | null>(null);
  const onTouchStart = (e: React.TouchEvent) => {
    touchStart.current = e.touches[0].clientX;
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    if (touchStart.current === null || playing.length < 2) return;
    const dx = e.changedTouches[0].clientX - touchStart.current;
    if (Math.abs(dx) > 60) {
      setActiveIndex((i) =>
        dx < 0 ? Math.min(playing.length - 1, i + 1) : Math.max(0, i - 1),
      );
    }
    touchStart.current = null;
  };

  const splitView = state.viewMode === "split" && playing.length > 1;
  const visible = splitView ? playing : playing.slice(activeIndex, activeIndex + 1);

  return (
    <main className="min-h-screen bg-gradient-to-b from-background to-muted">
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-2">
            <img src={benchdLogo} alt="Bench'd" className="h-10 w-auto" />
            <span className="font-semibold">Free tracker</span>
          </Link>
          <Button asChild variant="outline" size="sm">
            <Link to="/pricing">See paid plans</Link>
          </Button>
        </header>

        <Card className="mb-6 flex gap-3 border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            Nothing on this page is saved to an account. Your match stays on this device only —
            if you close or refresh the tab you may lose it. Export a PDF when the match ends.
          </p>
        </Card>

        {!hydrated ? null : state.status === "setup" ? (
          <Card className="p-6">
            <h2 className="text-lg font-semibold">Set up your match</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Track up to {FREE_MAX_PLAYERS} players. Add their name, jumper number and starting
              position.
            </p>

            <div className="mt-5 max-w-sm">
              <Label htmlFor="opponent">Opponent (optional)</Label>
              <Input
                id="opponent"
                value={state.opponent}
                onChange={(e) => patch({ opponent: e.target.value })}
                placeholder="e.g. Northside Tigers"
                className="mt-1"
              />
            </div>

            <div className="mt-6 space-y-4">
              {state.players.map((p, i) => (
                <div key={p.id} className="rounded-lg border p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-sm font-medium">Player {i + 1}</span>
                    <Button variant="ghost" size="sm" onClick={() => removePlayer(p.id)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-[1fr_100px_1fr]">
                    <div>
                      <Label htmlFor={`name-${p.id}`}>Name</Label>
                      <Input
                        id={`name-${p.id}`}
                        value={p.name}
                        onChange={(e) => updatePlayer(p.id, { name: e.target.value })}
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label htmlFor={`num-${p.id}`}>Number</Label>
                      <Input
                        id={`num-${p.id}`}
                        value={p.number}
                        inputMode="numeric"
                        onChange={(e) => updatePlayer(p.id, { number: e.target.value })}
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label>Starting position</Label>
                      <Select
                        value={p.position}
                        onValueChange={(v) => updatePlayer(p.id, { position: v })}
                      >
                        <SelectTrigger className="mt-1">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {FIELD_POSITIONS.map((pos) => (
                            <SelectItem key={pos.key} value={pos.key}>
                              {pos.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-5 flex flex-wrap gap-3">
              <Button
                variant="outline"
                onClick={addPlayer}
                disabled={state.players.length >= FREE_MAX_PLAYERS}
              >
                <Plus className="mr-2 h-4 w-4" />
                Add player
              </Button>
              <Button onClick={startMatch} disabled={!state.players.length}>
                Start match
              </Button>
            </div>
            {state.players.length >= FREE_MAX_PLAYERS && (
              <p className="mt-3 text-xs text-muted-foreground">
                The free tracker covers {FREE_MAX_PLAYERS} players.{" "}
                <Link to="/pricing" className="underline">
                  Upgrade
                </Link>{" "}
                to track a full squad with the game planning board.
              </p>
            )}
          </Card>
        ) : (
          <>
            <Card className="mb-4 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Badge variant="outline">Quarter {state.quarter}</Badge>
                  <span className="font-mono text-2xl font-semibold tabular-nums">
                    {formatClock(clock)}
                  </span>
                </div>
                {state.status === "live" && (
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" onClick={toggleClock}>
                      {state.runningSince ? (
                        <>
                          <Pause className="mr-2 h-4 w-4" />
                          Stop
                        </>
                      ) : (
                        <>
                          <Play className="mr-2 h-4 w-4" />
                          Start
                        </>
                      )}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={nextQuarter}
                      disabled={state.quarter >= 4}
                    >
                      Next quarter
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setConfirmEnd(true)}>
                      End match
                    </Button>
                  </div>
                )}
                {state.status === "ended" && <Badge>Match ended</Badge>}
              </div>

              {playing.length > 1 && state.status === "live" && (
                <div className="mt-4 flex items-center gap-2">
                  <Button
                    size="sm"
                    variant={state.viewMode === "split" ? "default" : "outline"}
                    onClick={() => patch({ viewMode: "split" })}
                  >
                    <Columns2 className="mr-2 h-4 w-4" />
                    Split screen
                  </Button>
                  <Button
                    size="sm"
                    variant={state.viewMode === "swipe" ? "default" : "outline"}
                    onClick={() => patch({ viewMode: "swipe" })}
                  >
                    Swipe
                  </Button>
                </div>
              )}
            </Card>

            {!splitView && playing.length > 1 && (
              <div className="mb-3 flex items-center justify-between">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
                  disabled={activeIndex === 0}
                >
                  <ChevronLeft className="h-4 w-4" />
                  Prev
                </Button>
                <span className="text-xs text-muted-foreground">
                  {activeIndex + 1} of {playing.length} — swipe to change player
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    setActiveIndex((i) => Math.min(playing.length - 1, i + 1))
                  }
                  disabled={activeIndex >= playing.length - 1}
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            )}

            <div
              className={`grid gap-4 ${splitView ? "sm:grid-cols-2" : ""}`}
              onTouchStart={onTouchStart}
              onTouchEnd={onTouchEnd}
            >
              {visible.map((p) => (
                <PlayerPanel
                  key={p.id}
                  player={p}
                  state={state}
                  compact={splitView}
                  disabled={state.status !== "live"}
                  onPosition={(v) => updatePlayer(p.id, { position: v })}
                  onRecord={(s) => record(p.id, s)}
                  onUndo={() => undoLast(p.id)}
                />
              ))}
            </div>

            <Card className="mt-6 flex flex-wrap items-center justify-between gap-3 p-4">
              <p className="text-sm text-muted-foreground">
                {state.status === "ended"
                  ? "Download your stats before leaving this page."
                  : "You can export at any time."}
              </p>
              <div className="flex gap-2">
                <Button onClick={() => exportFreeMatchPdf(state)}>
                  <Download className="mr-2 h-4 w-4" />
                  Export PDF
                </Button>
                <Button variant="outline" onClick={() => setConfirmReset(true)}>
                  New match
                </Button>
              </div>
            </Card>
          </>
        )}
      </div>

      <AlertDialog open={confirmEnd} onOpenChange={setConfirmEnd}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>End the match?</AlertDialogTitle>
            <AlertDialogDescription>
              The clock stops and no more stats can be recorded. You'll still be able to export a
              PDF.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep playing</AlertDialogCancel>
            <AlertDialogAction onClick={endMatch}>End match</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={confirmReset} onOpenChange={setConfirmReset}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Start a new match?</AlertDialogTitle>
            <AlertDialogDescription>
              This clears the current match from this device permanently. Export your PDF first if
              you still need it.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={resetAll}>Clear and start over</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <SiteFooter />
    </main>
  );
}

function PlayerPanel({
  player,
  state,
  compact,
  disabled,
  onPosition,
  onRecord,
  onUndo,
}: {
  player: FreePlayer;
  state: FreeMatchState;
  compact: boolean;
  disabled: boolean;
  onPosition: (v: string) => void;
  onRecord: (s: FreeStat) => void;
  onUndo: () => void;
}) {
  const totals = totalsFor(state, player.id);

  return (
    <Card className="p-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="font-semibold">
            {player.name}
            {player.number ? (
              <span className="ml-2 text-muted-foreground">#{player.number}</span>
            ) : null}
          </div>
          <div className="text-xs text-muted-foreground">
            {totals.goal} goals · {totals.behind} behinds
          </div>
        </div>
        <Button variant="ghost" size="sm" onClick={onUndo} disabled={disabled}>
          Undo
        </Button>
      </div>

      <div className="mt-3">
        <Label className="text-xs">Position</Label>
        <Select value={player.position} onValueChange={onPosition} disabled={disabled}>
          <SelectTrigger className="mt-1">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {FIELD_POSITIONS.map((pos) => (
              <SelectItem key={pos.key} value={pos.key}>
                {pos.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className={`mt-4 grid gap-2 ${compact ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-4"}`}>
        {FREE_STATS.map((s) => (
          <Button
            key={s}
            variant="outline"
            className="h-auto flex-col py-3"
            disabled={disabled}
            onClick={() => onRecord(s)}
          >
            <span className="text-lg font-semibold tabular-nums">{totals[s]}</span>
            <span className="text-xs font-normal">{FREE_STAT_LABEL[s]}</span>
          </Button>
        ))}
      </div>
    </Card>
  );
}
