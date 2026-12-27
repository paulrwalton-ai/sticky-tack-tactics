import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { one } from "@/lib/api-schemas/benchd";

const LinkedPlayer = z.object({
  id: z.uuid(),
  name: z.string(),
  jumperNumber: z.number(),
  teamId: z.uuid().nullable(),
  teamName: z.string().nullable(),
});

type PlayerJoin = { id: string; name: string; jumper_number: number; team_id: string; teams: { name: string } | { name: string }[] | null };

export const Route = createFileRoute("/api/public/my-players")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listMyPlayers",
        output: z.object({ players: z.array(LinkedPlayer) }),
        handler: async ({ supabase, userId }) => {
          const { data, error } = await supabase
            .from("player_parents")
            .select("id,player:players(id,name,jumper_number,team_id,teams(name))")
            .eq("user_id", userId)
            .order("created_at")
            .order("id")
            .limit(50);
          if (error) throw error;
          const players = [];
          for (const row of data) {
            const player = one(row.player as unknown as PlayerJoin | PlayerJoin[] | null);
            if (!player) continue;
            players.push({
              id: player.id,
              name: player.name,
              jumperNumber: player.jumper_number,
              teamId: player.team_id,
              teamName: one(player.teams)?.name ?? null,
            });
          }
          return { players };
        },
      }),
    ),
  },
});
