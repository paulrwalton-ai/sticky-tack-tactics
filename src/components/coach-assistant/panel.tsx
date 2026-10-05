import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Bell, Mic, Square, Loader2, Check, Clock } from "lucide-react";
import { toast } from "sonner";
import { analyseScoring, transcribeNote } from "@/lib/coach-assistant.functions";
import type { AssistantSettings } from "./settings";
import { speak, useRecorder } from "./use-recorder";

interface P {
  player_id: string;
  location: string;
  position_key: string | null;
  player: { name: string; jumper_number: number };
}
interface Alert {
  key: string;
  text: string;
  snoozeUntil?: number;
}

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export function CoachAssistantPanel({
  settings,
  matchId,
  quarter,
  gameClock,
  running,
  quarterLength,
  players,
}: {
  settings: AssistantSettings;
  matchId: string;
  quarter: number;
  gameClock: number;
  running: boolean;
  quarterLength: number;
  players: P[];
}) {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const fired = useRef<Set<string>>(new Set());
  const [benchSince, setBenchSince] = useState<Record<string, { q: number; c: number }>>({});
  const [snaps, setSnaps] = useState<any[]>([]);
  const [notes, setNotes] = useState<any[]>([]);
  const [noteText, setNoteText] = useState("");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<string | null>(null);
  const [busy, setBusy] = useState<"note" | "ask" | null>(null);
  const noteRec = useRecorder();
  const askRec = useRecorder();
  const transcribe = useServerFn(transcribeNote);
  const analyse = useServerFn(analyseScoring);

  const benchKey = players.map((p) => p.player_id + p.location).join(",");
  useEffect(() => {
    supabase
      .from("rotations")
      .select("player_id,to_location,quarter,game_clock_seconds")
      .eq("match_id", matchId)
      .order("created_at")
      .then(({ data }) => {
        const m: Record<string, { q: number; c: number }> = {};
        for (const r of data ?? []) {
          if (r.to_location === "bench") m[r.player_id] = { q: r.quarter, c: r.game_clock_seconds };
          else delete m[r.player_id];
        }
        setBenchSince(m);
      });
  }, [matchId, benchKey]);

  const loadLists = () => {
    supabase.from("score_snapshots").select("*").eq("match_id", matchId).order("created_at", { ascending: false }).then(({ data }) => setSnaps(data ?? []));
    supabase.from("coach_notes").select("*").eq("match_id", matchId).order("created_at", { ascending: false }).then(({ data }) => setNotes(data ?? []));
  };
  useEffect(() => {
    loadLists();
    const ch = supabase
      .channel(`assistant-${matchId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "score_snapshots", filter: `match_id=eq.${matchId}` }, loadLists)
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matchId]);

  function raise(key: string, text: string) {
    if (fired.current.has(key)) return;
    fired.current.add(key);
    if (settings.screen_alerts) setAlerts((a) => [...a, { key, text }]);
    if (settings.audio_alerts) speak(text);
  }

  // Ticker: game-clock driven
  const tick = Math.floor(gameClock);
  useEffect(() => {
    if (!running) return;
    if (settings.timers_enabled) {
      for (const r of settings.rules) {
        if (r.every_seconds && r.every_seconds > 0) {
          const n = Math.floor(tick / r.every_seconds);
          if (n >= 1) raise(`${r.id}-q${quarter}-${n}`, r.label);
        } else if (r.at_quarter_seconds != null && tick >= r.at_quarter_seconds && tick < r.at_quarter_seconds + 30) {
          raise(`${r.id}-q${quarter}`, r.label);
        }
      }
    }
    if (settings.bench_enabled) {
      for (const p of players) {
        if (p.location !== "bench") continue;
        const since = benchSince[p.player_id] ?? { q: 1, c: 0 };
        const dur = since.q === quarter ? tick - since.c : (quarter - since.q) * quarterLength - since.c + tick;
        if (dur >= settings.bench_limit_seconds) {
          raise(`bench-${p.player_id}-${since.q}-${since.c}`, `${p.player.name} has been on the bench ${fmt(dur)}`);
        }
      }
    }
    // re-raise snoozed
    setAlerts((a) => a.map((x) => (x.snoozeUntil && x.snoozeUntil <= Date.now() ? (settings.audio_alerts && speak(x.text), { ...x, snoozeUntil: undefined }) : x)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick, running, quarter]);

  async function toggleNote() {
    if (!noteRec.recording) return noteRec.start().catch(() => toast.error("Microphone not available"));
    const a = await noteRec.stop();
    if (!a) return;
    setBusy("note");
    try {
      const { text } = await transcribe({ data: { teamId: settings.team_id, ...a } });
      if (!text) return toast.error("Didn't catch that");
      await saveNote(text, "voice");
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(null);
    }
  }

  async function saveNote(text: string, source: "voice" | "typed") {
    const { error } = await supabase.from("coach_notes").insert({ match_id: matchId, quarter, game_clock_seconds: tick, text, source });
    if (error) return toast.error(error.message);
    toast.success("Note saved");
    loadLists();
  }

  async function ask(q?: string) {
    setBusy("ask");
    setAnswer(null);
    try {
      const { answer } = await analyse({ data: { matchId, question: q || question || undefined } });
      setAnswer(answer);
      if (settings.audio_alerts) speak(answer);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(null);
    }
  }

  async function toggleAsk() {
    if (!askRec.recording) return askRec.start().catch(() => toast.error("Microphone not available"));
    const a = await askRec.stop();
    if (!a) return;
    setBusy("ask");
    try {
      const { text } = await transcribe({ data: { teamId: settings.team_id, ...a } });
      setQuestion(text);
      await ask(text);
    } catch (e: any) {
      toast.error(e.message);
      setBusy(null);
    }
  }

  const nameOf = Object.fromEntries(players.map((p) => [p.player_id, `#${p.player.jumper_number} ${p.player.name}`]));
  const visible = alerts.filter((a) => !a.snoozeUntil);

  return (
    <Card className="mt-3 p-3">
      {visible.length > 0 && (
        <div className="mb-3 space-y-2">
          {visible.map((a) => (
            <div key={a.key} className="flex items-center gap-2 rounded-md border border-primary bg-primary/10 p-2 text-sm">
              <Bell className="h-4 w-4 shrink-0 text-primary" />
              <span className="flex-1 font-medium">{a.text}</span>
              <Button size="sm" variant="outline" onClick={() => setAlerts((x) => x.map((y) => (y.key === a.key ? { ...y, snoozeUntil: Date.now() + 60000 } : y)))}>
                <Clock className="mr-1 h-3 w-3" /> 1 min
              </Button>
              <Button size="sm" onClick={() => setAlerts((x) => x.filter((y) => y.key !== a.key))}>
                <Check className="mr-1 h-3 w-3" /> Done
              </Button>
            </div>
          ))}
        </div>
      )}
      <Tabs defaultValue="scoring">
        <TabsList className="w-full">
          <TabsTrigger value="scoring" className="flex-1">Scoring</TabsTrigger>
          {settings.notes_enabled && <TabsTrigger value="notes" className="flex-1">Notes</TabsTrigger>}
          <TabsTrigger value="timers" className="flex-1">Timers</TabsTrigger>
        </TabsList>

        <TabsContent value="scoring" className="space-y-2">
          <div className="flex gap-2">
            <Input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Ask: which lineup scored faster?" className="h-9" />
            <Button size="icon" variant="outline" onClick={toggleAsk} aria-label="Ask out loud" disabled={busy === "ask" && !askRec.recording}>
              {askRec.recording ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </Button>
            <Button size="sm" onClick={() => ask()} disabled={busy === "ask"}>
              {busy === "ask" ? <Loader2 className="h-4 w-4 animate-spin" /> : "Analyse"}
            </Button>
          </div>
          {answer && <div className="whitespace-pre-wrap rounded-md bg-muted p-2 text-sm">{answer}</div>}
          {!settings.snapshots_enabled && <p className="text-xs text-muted-foreground">Scoring snapshots are off in settings.</p>}
          <div className="max-h-48 space-y-1 overflow-y-auto text-xs">
            {snaps.length === 0 && <p className="text-muted-foreground">No scores recorded yet.</p>}
            {snaps.map((s) => (
              <details key={s.id} className="rounded border px-2 py-1">
                <summary className="cursor-pointer">
                  Q{s.quarter} {fmt(s.game_clock_seconds)} · <b>{s.side === "us" ? "Us" : "Opp"}</b> {s.kind}
                </summary>
                <div className="mt-1 text-muted-foreground">
                  Field: {Object.keys(s.field).map((id) => nameOf[id] ?? "?").join(", ")}
                  <br />
                  Bench: {(s.bench as string[]).map((id) => nameOf[id] ?? "?").join(", ") || "—"}
                </div>
              </details>
            ))}
          </div>
        </TabsContent>

        {settings.notes_enabled && (
          <TabsContent value="notes" className="space-y-2">
            <div className="flex gap-2">
              <Button variant={noteRec.recording ? "destructive" : "default"} size="sm" onClick={toggleNote} disabled={busy === "note"}>
                {busy === "note" ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : noteRec.recording ? <Square className="mr-1 h-4 w-4" /> : <Mic className="mr-1 h-4 w-4" />}
                {noteRec.recording ? "Stop & save" : "Voice note"}
              </Button>
              <Input value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder="Or type a note" className="h-9" />
              <Button
                size="sm"
                variant="outline"
                disabled={!noteText.trim()}
                onClick={async () => {
                  await saveNote(noteText.trim(), "typed");
                  setNoteText("");
                }}
              >
                Save
              </Button>
            </div>
            <div className="max-h-48 space-y-1 overflow-y-auto text-sm">
              {notes.map((n) => (
                <div key={n.id} className="rounded border px-2 py-1">
                  <span className="mr-2 font-mono text-xs text-muted-foreground">Q{n.quarter} {fmt(n.game_clock_seconds)}</span>
                  {n.text}
                </div>
              ))}
            </div>
          </TabsContent>
        )}

        <TabsContent value="timers" className="space-y-1 text-sm">
          {!settings.timers_enabled && <p className="text-xs text-muted-foreground">Rotation timers are off.</p>}
          {settings.rules.length === 0 && <p className="text-xs text-muted-foreground">Add timers from the settings button.</p>}
          {settings.rules.map((r) => {
            const next =
              r.every_seconds && r.every_seconds > 0
                ? r.every_seconds - (tick % r.every_seconds)
                : r.at_quarter_seconds != null && tick < r.at_quarter_seconds
                  ? r.at_quarter_seconds - tick
                  : null;
            return (
              <div key={r.id} className="flex justify-between rounded border px-2 py-1">
                <span>{r.label}</span>
                <span className="font-mono text-xs text-muted-foreground">{next != null ? `in ${fmt(next)}` : "done this qtr"}</span>
              </div>
            );
          })}
          {settings.bench_enabled && <p className="pt-1 text-xs text-muted-foreground">Bench reminder after {fmt(settings.bench_limit_seconds)}.</p>}
        </TabsContent>
      </Tabs>
    </Card>
  );
}
