import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers } from "@/lib/api-route";
import { Player } from "@/lib/api-schemas/benchd";

export const Route = createFileRoute("/api/public/teams/$id")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getTeam",
        input: z.object({ id: z.uuid() }),
        output: z.object({
          id: z.uuid(),
          name: z.string(),
          ageGroup: z.string().nullable(),
          gender: z.string().nullable(),
          colour: z.string().nullable(),
          players: z.array(Player),
        }),
        handler: async ({ input, supabase }) => {
          const [team, players] = await Promise.all([
            supabase.from("teams").select("id,name,age_group,gender,colour").eq("id", input.id).maybeSingle(),
            supabase
              .from("players")
              .select("id,name,jumper_number,active")
              .eq("team_id", input.id)
              .order("jumper_number")
              .order("id")
              .limit(200),
          ]);
          if (team.error) throw team.error;
          if (players.error) throw players.error;
          if (!team.data) throw apiError(404, "Team not found");
          return {
            id: team.data.id,
            name: team.data.name,
            ageGroup: team.data.age_group,
            gender: team.data.gender,
            colour: team.data.colour,
            players: players.data.map((row) => ({
              id: row.id,
              name: row.name,
              jumperNumber: row.jumper_number,
              active: row.active,
            })),
          };
        },
      }),
    ),
  },
});
