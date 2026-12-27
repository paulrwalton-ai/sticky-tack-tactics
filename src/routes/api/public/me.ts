import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { one } from "@/lib/api-schemas/benchd";

const Me = z.object({
  userId: z.uuid(),
  displayName: z.string().nullable(),
  // "individual" or "club" today; shown as text.
  accountType: z.string(),
  isAdmin: z.boolean(),
  // True when the account is linked to players by a player code and sees those players instead of teams.
  isParent: z.boolean(),
  clubs: z.array(z.object({ id: z.uuid(), name: z.string(), role: z.string(), isOwner: z.boolean() })),
});

export const Route = createFileRoute("/api/public/me")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getMe",
        output: Me,
        handler: async ({ supabase, userId }) => {
          const [profile, roles, members, owned, links] = await Promise.all([
            supabase.from("profiles").select("display_name,account_type").eq("id", userId).maybeSingle(),
            supabase.from("user_roles").select("role").eq("user_id", userId),
            supabase.from("club_members").select("club_id,role,clubs(name,owner_id)").eq("user_id", userId),
            supabase.from("clubs").select("id,name").eq("owner_id", userId),
            supabase.from("player_parents").select("id", { count: "exact", head: true }).eq("user_id", userId),
          ]);
          for (const result of [profile, roles, members, owned, links]) {
            if (result.error) throw result.error;
          }
          const clubs = new Map<string, { id: string; name: string; role: string; isOwner: boolean }>();
          for (const member of members.data ?? []) {
            const club = one(member.clubs);
            clubs.set(member.club_id, {
              id: member.club_id,
              name: club?.name ?? "Club",
              role: String(member.role),
              isOwner: club?.owner_id === userId,
            });
          }
          for (const club of owned.data ?? []) {
            clubs.set(club.id, { id: club.id, name: club.name, role: clubs.get(club.id)?.role ?? "admin", isOwner: true });
          }
          return {
            userId,
            displayName: profile.data?.display_name ?? null,
            accountType: String(profile.data?.account_type ?? "individual"),
            isAdmin: (roles.data ?? []).some((row) => row.role === "admin"),
            isParent: (links.count ?? 0) > 0,
            clubs: Array.from(clubs.values()),
          };
        },
      }),
    ),
  },
});
