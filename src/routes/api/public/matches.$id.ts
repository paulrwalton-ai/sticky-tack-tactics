import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers } from "@/lib/api-route";
import { MATCH_COLUMNS, type MatchRow, MatchSummary, one, toMatchSummary } from "@/lib/api-schemas/benchd";

const MatchPlayer = z.object({
  id: z.uuid(),
  playerId: z.uuid(),
  name: z.string(),
  jumperNumber: z.number(),
  // "field" or "bench" today; anything else is listed with the squad.
  location: z.string(),
  positionKey: z.string().nullable(),
  timeOnSeconds: z.number(),
});

export const Route = createFileRoute("/api/public/matches/$id")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getMatch",
        input: z.object({ id: z.uuid() }),
        output: z.object({ match: MatchSummary, players: z.array(MatchPlayer) }),
        handler: async ({ input, supabase }) => {
          const [match, players] = await Promise.all([
            supabase.from("matches").select(MATCH_COLUMNS).eq("id", input.id).maybeSingle(),
            supabase
              .from("match_players")
              .select("id,player_id,location,position_key,time_on_seconds,players(name,jumper_number)")
              .eq("match_id", input.id)
              .limit(200),
          ]);
          if (match.error) throw match.error;
          if (players.error) throw players.error;
          if (!match.data) throw apiError(404, "Match not found");
          return {
            match: toMatchSummary(match.data as unknown as MatchRow),
            players: players.data
              .map((row) => {
                const player = one(row.players as { name: string; jumper_number: number } | { name: string; jumper_number: number }[] | null);
                return {
                  id: row.id,
                  playerId: row.player_id,
                  name: player?.name ?? "Player",
                  jumperNumber: player?.jumper_number ?? 0,
                  location: String(row.location),
                  positionKey: row.position_key,
                  timeOnSeconds: row.time_on_seconds,
                };
              })
              .sort((a, b) => a.jumperNumber - b.jumperNumber),
          };
        },
      }),
    ),
  },
});
