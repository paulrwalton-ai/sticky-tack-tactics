import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

type Action =
  | { action: "list" }
  | { action: "update_email"; user_id: string; email: string }
  | { action: "update_password"; user_id: string; password: string }
  | { action: "send_password_reset"; email: string }
  | { action: "delete_user"; user_id: string }
  | { action: "club_directory"; club_id: string }
  | { action: "club_send_reset"; club_id: string; user_id: string };

async function getCaller(request: Request) {
  const auth = request.headers.get("authorization");
  if (!auth?.startsWith("Bearer ")) return null;
  const token = auth.slice(7);
  const url = process.env.SUPABASE_URL!;
  const anon = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY!;
  const userClient = createClient(url, anon, {
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data, error } = await userClient.auth.getUser();
  if (error || !data.user) return null;
  return data.user;
}

async function isSuperAdmin(userId: string) {
  const { data } = await supabaseAdmin
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "admin")
    .maybeSingle();
  return !!data;
}

async function isClubAdmin(clubId: string, userId: string) {
  const { data: club } = await supabaseAdmin
    .from("clubs")
    .select("owner_id")
    .eq("id", clubId)
    .maybeSingle();
  if (club?.owner_id === userId) return true;
  const { data: member } = await supabaseAdmin
    .from("club_members")
    .select("id")
    .eq("club_id", clubId)
    .eq("user_id", userId)
    .eq("role", "admin")
    .maybeSingle();
  return !!member;
}

/** Every user id connected to a club: staff members plus parents of its players. */
async function clubPeople(clubId: string) {
  const { data: members } = await supabaseAdmin
    .from("club_members")
    .select("id,user_id,role")
    .eq("club_id", clubId);

  const { data: teams } = await supabaseAdmin
    .from("teams")
    .select("id,name")
    .eq("club_id", clubId);
  const teamIds = (teams ?? []).map((t) => t.id);

  let players: { id: string; name: string; team_id: string }[] = [];
  if (teamIds.length > 0) {
    const { data } = await supabaseAdmin
      .from("players")
      .select("id,name,team_id")
      .in("team_id", teamIds);
    players = (data ?? []) as any;
  }
  const playerIds = players.map((p) => p.id);

  let links: { id: string; user_id: string; player_id: string }[] = [];
  if (playerIds.length > 0) {
    const { data } = await supabaseAdmin
      .from("player_parents")
      .select("id,user_id,player_id")
      .in("player_id", playerIds);
    links = (data ?? []) as any;
  }

  return { members: members ?? [], teams: teams ?? [], players, links };
}

async function requireAdmin(request: Request): Promise<{ ok: true; userId: string } | { ok: false; res: Response }> {
  const user = await getCaller(request);
  if (!user) {
    return { ok: false, res: new Response("Unauthorized", { status: 401 }) };
  }
  if (!(await isSuperAdmin(user.id))) {
    return { ok: false, res: new Response("Forbidden", { status: 403 }) };
  }
  return { ok: true, userId: user.id };
}


export const Route = createFileRoute("/api/admin/users")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const gate = await requireAdmin(request);
        if (!gate.ok) return gate.res;

        let body: Action;
        try {
          body = (await request.json()) as Action;
        } catch {
          return new Response("Invalid JSON", { status: 400 });
        }

        try {
          if (body.action === "list") {
            const { data, error } = await supabaseAdmin.auth.admin.listUsers({ perPage: 200 });
            if (error) throw error;
            return Response.json({
              users: data.users.map((u) => ({
                id: u.id,
                email: u.email,
                created_at: u.created_at,
                last_sign_in_at: u.last_sign_in_at,
              })),
            });
          }
          if (body.action === "update_email") {
            const { error } = await supabaseAdmin.auth.admin.updateUserById(body.user_id, {
              email: body.email,
              email_confirm: true,
            });
            if (error) throw error;
            return Response.json({ ok: true });
          }
          if (body.action === "update_password") {
            if (!body.password || body.password.length < 8) {
              return new Response("Password must be at least 8 characters", { status: 400 });
            }
            const { error } = await supabaseAdmin.auth.admin.updateUserById(body.user_id, {
              password: body.password,
            });
            if (error) throw error;
            return Response.json({ ok: true });
          }
          if (body.action === "send_password_reset") {
            const origin = new URL(request.url).origin;
            const { error } = await supabaseAdmin.auth.resetPasswordForEmail(body.email, {
              redirectTo: `${origin}/reset-password`,
            });
            if (error) throw error;
            return Response.json({ ok: true });
          }
          if (body.action === "delete_user") {
            const { error } = await supabaseAdmin.auth.admin.deleteUser(body.user_id);
            if (error) throw error;
            return Response.json({ ok: true });
          }
          return new Response("Unknown action", { status: 400 });
        } catch (e: any) {
          return new Response(e?.message ?? "Server error", { status: 500 });
        }
      },
    },
  },
});
