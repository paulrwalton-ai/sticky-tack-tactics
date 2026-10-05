import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { RotationRule } from "@/lib/coach-assistant.functions";

export interface AssistantSettings {
  team_id: string;
  enabled: boolean;
  snapshots_enabled: boolean;
  notes_enabled: boolean;
  timers_enabled: boolean;
  bench_enabled: boolean;
  bench_limit_seconds: number;
  audio_alerts: boolean;
  screen_alerts: boolean;
  instructions_text: string | null;
  rules: RotationRule[];
}

const defaults = (team_id: string): AssistantSettings => ({
  team_id,
  enabled: false,
  snapshots_enabled: true,
  notes_enabled: true,
  timers_enabled: true,
  bench_enabled: true,
  bench_limit_seconds: 240,
  audio_alerts: true,
  screen_alerts: true,
  instructions_text: "",
  rules: [],
});

export function useAssistantSettings(teamId: string | undefined) {
  const [settings, setSettings] = useState<AssistantSettings | null>(null);
  useEffect(() => {
    if (!teamId) return;
    supabase
      .from("coach_assistant_settings")
      .select("*")
      .eq("team_id", teamId)
      .maybeSingle()
      .then(({ data }) => setSettings(data ? ({ ...defaults(teamId), ...(data as any) } as AssistantSettings) : defaults(teamId)));
  }, [teamId]);

  const save = useCallback(
    async (patch: Partial<AssistantSettings>) => {
      if (!settings) return;
      const next = { ...settings, ...patch };
      setSettings(next);
      const { error } = await supabase
        .from("coach_assistant_settings")
        .upsert({ ...next, rules: next.rules as any, updated_at: new Date().toISOString() });
      if (error) throw error;
    },
    [settings],
  );
  return { settings, save };
}

export async function recordSnapshot(args: {
  matchId: string;
  side: "us" | "opp";
  kind: "goal" | "behind";
  quarter: number;
  clock: number;
  players: { player_id: string; location: string; position_key: string | null }[];
}) {
  const field: Record<string, string> = {};
  const bench: string[] = [];
  for (const p of args.players) {
    if (p.location === "field") field[p.player_id] = p.position_key ?? "field";
    else if (p.location === "bench") bench.push(p.player_id);
  }
  await supabase.from("score_snapshots").insert({
    match_id: args.matchId,
    side: args.side,
    kind: args.kind,
    quarter: args.quarter,
    game_clock_seconds: Math.floor(args.clock),
    field,
    bench,
  });
}
