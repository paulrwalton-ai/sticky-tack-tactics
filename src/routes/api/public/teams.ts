import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { one, TeamSummary } from "@/lib/api-schemas/benchd";

export const Route = createFileRoute("/api/public/teams")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listTeams",
        output: z.object({ teams: z.array(TeamSummary) }),
        handler: async ({ supabase }) => {
          const { data, error } = await supabase
            .from("teams")
            .select("id,name,club_id,age_group,gender,colour,players(count)")
            .order("created_at")
            .order("id")
            .limit(200);
          if (error) throw error;
          return {
            teams: data.map((row) => ({
              id: row.id,
              name: row.name,
              ageGroup: row.age_group,
              gender: row.gender,
              colour: row.colour,
              isClubTeam: row.club_id !== null,
              playerCount: one(row.players as { count: number }[] | { count: number } | null)?.count ?? 0,
            })),
          };
        },
      }),
    ),
  },
});
