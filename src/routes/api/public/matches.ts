import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { MATCH_COLUMNS, type MatchRow, MatchSummary, toMatchSummary } from "@/lib/api-schemas/benchd";

export const Route = createFileRoute("/api/public/matches")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listMatches",
        // The newest matches first; the phone shows the most recent hundred.
        output: z.object({ matches: z.array(MatchSummary) }),
        handler: async ({ supabase }) => {
          const { data, error } = await supabase
            .from("matches")
            .select(MATCH_COLUMNS)
            .order("played_at", { ascending: false })
            .order("id")
            .limit(100);
          if (error) throw error;
          return { matches: (data as unknown as MatchRow[]).map(toMatchSummary) };
        },
      }),
    ),
  },
});
