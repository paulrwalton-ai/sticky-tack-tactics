import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { respond, transcribeAudio } from "./coach-ai.server";

async function assertStaff(supabase: any, teamId: string) {
  const { data } = await supabase.rpc("can_manage_team", { _team_id: teamId });
  if (!data) throw new Error("Only team staff can use the coach assistant");
}

export const transcribeNote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ teamId: z.string().uuid(), audio: z.string().max(28_000_000), mime: z.string().max(100) }).parse(d))
  .handler(async ({ data, context }) => {
    await assertStaff(context.supabase, data.teamId);
    return { text: await transcribeAudio(data.audio, data.mime) };
  });

export interface RotationRule {
  id: string;
  label: string;
  every_seconds: number | null;
  at_quarter_seconds: number | null;
  reset_each_quarter: boolean;
  players: string[];
}

export const parseRotationInstructions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ teamId: z.string().uuid(), text: z.string().min(1).max(4000), quarterLengthSeconds: z.number().int().positive().max(7200) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertStaff(context.supabase, data.teamId);
    const schema = {
      type: "json_schema",
      name: "rotation_rules",
      strict: true,
      schema: {
        type: "object",
        additionalProperties: false,
        required: ["rules"],
        properties: {
          rules: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              required: ["label", "every_seconds", "at_quarter_seconds", "reset_each_quarter", "players"],
              properties: {
                label: { type: "string", description: "Short spoken reminder, e.g. 'Rotate the wings'" },
                every_seconds: { type: ["integer", "null"], description: "Repeat interval in game-clock seconds" },
                at_quarter_seconds: { type: ["integer", "null"], description: "One-off time within each quarter, seconds" },
                reset_each_quarter: { type: "boolean" },
                players: { type: "array", items: { type: "string" }, description: "Player names or positions mentioned" },
              },
            },
          },
        },
      },
    };
    const text = await respond(
      [
        {
          role: "system",
          content: `You convert an Australian rules football coach's rotation instructions into timer rules. Quarters are ${data.quarterLengthSeconds} seconds of game clock. "Half time of each quarter" means at_quarter_seconds = ${Math.round(data.quarterLengthSeconds / 2)}. Use every_seconds for repeating reminders, at_quarter_seconds for fixed points. Default reset_each_quarter to true.`,
        },
        { role: "user", content: data.text },
      ],
      schema,
    );
    let parsed: { rules: Omit<RotationRule, "id">[] };
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new Error("Couldn't understand those instructions — try rewording them.");
    }
    return { rules: parsed.rules.map((r) => ({ ...r, id: crypto.randomUUID() })) as RotationRule[] };
  });

export const analyseScoring = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ matchId: z.string().uuid(), question: z.string().max(1000).optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const sb = context.supabase;
    const { data: m } = await sb.from("matches").select("team_id,opponent,current_quarter,quarter_length_seconds").eq("id", data.matchId).maybeSingle();
    if (!m) throw new Error("Match not found");
    await assertStaff(sb, m.team_id);
    const [{ data: snaps }, { data: mps }, { data: rots }] = await Promise.all([
      sb.from("score_snapshots").select("*").eq("match_id", data.matchId).order("quarter").order("game_clock_seconds"),
      sb.from("match_players").select("player_id,time_on_seconds,player:players(name,jumper_number)").eq("match_id", data.matchId),
      sb.from("rotations").select("player_id,to_location,to_position,quarter,game_clock_seconds").eq("match_id", data.matchId).order("created_at"),
    ]);
    if (!snaps?.length) return { answer: "No scores have been recorded with the assistant on yet, so there's nothing to compare." };

    const names: Record<string, string> = {};
    for (const p of (mps ?? []) as any[]) names[p.player_id] = `#${p.player?.jumper_number} ${p.player?.name}`;
    const per: Record<string, { for: number; against: number; minutes: number; positions: Record<string, number> }> = {};
    for (const p of (mps ?? []) as any[]) per[p.player_id] = { for: 0, against: 0, minutes: Math.round(p.time_on_seconds / 6) / 10, positions: {} };
    for (const s of snaps as any[]) {
      const pts = s.kind === "goal" ? 6 : 1;
      for (const [pid, pos] of Object.entries(s.field as Record<string, string>)) {
        per[pid] ??= { for: 0, against: 0, minutes: 0, positions: {} };
        if (s.side === "us") per[pid].for += pts;
        else per[pid].against += pts;
        per[pid].positions[pos] = (per[pid].positions[pos] ?? 0) + 1;
      }
    }
    const playerTable = Object.entries(per)
      .map(([pid, v]) => `${names[pid] ?? pid}: on field ${v.minutes} min, points for ${v.for}, against ${v.against}, positions ${JSON.stringify(v.positions)}`)
      .join("\n");
    const timeline = (snaps as any[])
      .map((s) => `Q${s.quarter} ${Math.floor(s.game_clock_seconds / 60)}:${String(s.game_clock_seconds % 60).padStart(2, "0")} ${s.side === "us" ? "US" : "OPP"} ${s.kind}`)
      .join("\n");
    const rotText = ((rots ?? []) as any[])
      .map((r) => `Q${r.quarter} ${r.game_clock_seconds}s ${names[r.player_id] ?? r.player_id} → ${r.to_location}${r.to_position ? " " + r.to_position : ""}`)
      .slice(-80)
      .join("\n");

    const answer = await respond([
      {
        role: "system",
        content:
          "You are a concise assistant for a junior Australian rules football coach. Using only the data given, compare how quickly points came for and against under different players/positions and rotations. Answer in plain English, under 150 words, using player names and minutes-per-score where useful. Suggest which changes seemed to help. Say when the sample is too small to be sure.",
      },
      {
        role: "user",
        content: `Opponent: ${m.opponent}\nScoring timeline:\n${timeline}\n\nPer player while on field:\n${playerTable}\n\nRotations:\n${rotText || "none"}\n\nCoach's question: ${data.question || "Which setups scored faster or conceded slower?"}`,
      },
    ]);
    return { answer: answer.trim() || "I couldn't produce an answer this time." };
  });
