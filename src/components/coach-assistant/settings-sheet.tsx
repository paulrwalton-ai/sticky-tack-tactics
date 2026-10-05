import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Mic, Square, Trash2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { parseRotationInstructions, transcribeNote } from "@/lib/coach-assistant.functions";
import type { AssistantSettings } from "./settings";
import { useRecorder } from "./use-recorder";

export function AssistantSettingsSheet({
  open,
  onOpenChange,
  settings,
  save,
  quarterLengthSeconds,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  settings: AssistantSettings;
  save: (p: Partial<AssistantSettings>) => Promise<void>;
  quarterLengthSeconds: number;
}) {
  const [text, setText] = useState(settings.instructions_text ?? "");
  const [busy, setBusy] = useState(false);
  const parse = useServerFn(parseRotationInstructions);
  const transcribe = useServerFn(transcribeNote);
  const rec = useRecorder();

  const set = (p: Partial<AssistantSettings>) => save(p).catch((e) => toast.error(e.message));

  async function dictate() {
    if (!rec.recording) return rec.start().catch(() => toast.error("Microphone not available"));
    const a = await rec.stop();
    if (!a) return;
    setBusy(true);
    try {
      const { text: t } = await transcribe({ data: { teamId: settings.team_id, ...a } });
      setText((cur) => (cur ? cur + "\n" : "") + t);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function createTimers() {
    if (!text.trim()) return;
    setBusy(true);
    try {
      const { rules } = await parse({ data: { teamId: settings.team_id, text, quarterLengthSeconds } });
      await save({ instructions_text: text, rules: [...settings.rules, ...rules] });
      toast.success(`${rules.length} timer${rules.length === 1 ? "" : "s"} added`);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  const row = (label: string, key: keyof AssistantSettings, hint?: string) => (
    <div className="flex items-center justify-between gap-3 py-2">
      <div>
        <Label>{label}</Label>
        {hint && <div className="text-xs text-muted-foreground">{hint}</div>}
      </div>
      <Switch checked={!!settings[key]} onCheckedChange={(v) => set({ [key]: v } as any)} />
    </div>
  );

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Coach assistant settings</SheetTitle>
        </SheetHeader>
        <div className="mt-4 divide-y">
          {row("Scoring snapshots", "snapshots_enabled", "Save the lineup every time a goal or behind is scored")}
          {row("Voice notes", "notes_enabled", "Record notes for after-game review")}
          {row("Rotation timers", "timers_enabled")}
          {row("Bench reminders", "bench_enabled")}
          {settings.bench_enabled && (
            <div className="flex items-center justify-between py-2">
              <Label>Bench limit (minutes)</Label>
              <Input
                type="number"
                min={1}
                max={30}
                className="w-20"
                defaultValue={Math.round(settings.bench_limit_seconds / 60)}
                onBlur={(e) => set({ bench_limit_seconds: Math.max(1, Number(e.target.value) || 4) * 60 })}
              />
            </div>
          )}
          {row("Spoken alerts", "audio_alerts", "Read reminders aloud")}
          {row("On-screen alerts", "screen_alerts")}
        </div>

        <div className="mt-6 space-y-2">
          <Label>Timer & rotation instructions</Label>
          <Textarea
            rows={4}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={'e.g. "Rotate the wings every 6 minutes" or "Swap Jack and Tom at half time of each quarter"'}
          />
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={dictate} disabled={busy && !rec.recording}>
              {rec.recording ? <Square className="mr-1 h-4 w-4" /> : <Mic className="mr-1 h-4 w-4" />}
              {rec.recording ? "Stop" : "Speak"}
            </Button>
            <Button size="sm" onClick={createTimers} disabled={busy || !text.trim()}>
              {busy && <Loader2 className="mr-1 h-4 w-4 animate-spin" />} Create timers
            </Button>
          </div>
        </div>

        <div className="mt-6 space-y-2">
          <Label>Timers</Label>
          {settings.rules.length === 0 && <p className="text-xs text-muted-foreground">No timers yet.</p>}
          {settings.rules.map((r) => (
            <div key={r.id} className="space-y-1 rounded border p-2">
              <div className="flex items-center gap-2">
                <Input
                  defaultValue={r.label}
                  className="h-8"
                  onBlur={(e) => set({ rules: settings.rules.map((x) => (x.id === r.id ? { ...x, label: e.target.value } : x)) })}
                />
                <Button size="icon" variant="ghost" onClick={() => set({ rules: settings.rules.filter((x) => x.id !== r.id) })} aria-label="Delete timer">
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                {r.every_seconds != null ? "Every" : "At"}
                <Input
                  type="number"
                  min={0}
                  step={0.5}
                  className="h-7 w-16"
                  defaultValue={((r.every_seconds ?? r.at_quarter_seconds ?? 0) / 60).toString()}
                  onBlur={(e) => {
                    const s = Math.round(Number(e.target.value) * 60);
                    set({
                      rules: settings.rules.map((x) =>
                        x.id === r.id ? (x.every_seconds != null ? { ...x, every_seconds: s } : { ...x, at_quarter_seconds: s }) : x,
                      ),
                    });
                  }}
                />
                min {r.every_seconds == null && "into each quarter"}
              </div>
            </div>
          ))}
        </div>
      </SheetContent>
    </Sheet>
  );
}
