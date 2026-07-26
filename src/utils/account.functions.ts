import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Wipes the caller's app data after they confirm with a one-time code emailed
 * to their address. Purchases (season passes, match credits, payment grants)
 * are deliberately preserved.
 */
export const confirmAccountReset = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { code: string }) => {
    const code = String(input?.code ?? "").trim();
    if (!/^\d{6}$/.test(code)) throw new Error("Enter the 6-digit code from your email.");
    return { code };
  })
  .handler(async ({ data, context }) => {
    const email = (context.claims as Record<string, unknown>)?.email as string | undefined;
    if (!email) throw new Error("No email address on this account.");

    const { createClient } = await import("@supabase/supabase-js");
    const verifier = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_PUBLISHABLE_KEY!,
      { auth: { storage: undefined, persistSession: false, autoRefreshToken: false } },
    );
    const { data: verified, error: verifyError } = await verifier.auth.verifyOtp({
      email,
      token: data.code,
      type: "email",
    });
    if (verifyError || verified?.user?.id !== context.userId) {
      throw new Error("That code isn't valid or has expired. Request a new one.");
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const uid = context.userId;

    // Teams the user owns (personal or club) and everything hanging off them.
    const { data: teams } = await supabaseAdmin.from("teams").select("id").eq("owner_id", uid);
    const teamIds = (teams ?? []).map((t) => t.id);

    if (teamIds.length > 0) {
      const { data: matches } = await supabaseAdmin
        .from("matches")
        .select("id")
        .in("team_id", teamIds);
      const matchIds = (matches ?? []).map((m) => m.id);
      if (matchIds.length > 0) {
        await supabaseAdmin.from("stat_events").delete().in("match_id", matchIds);
        await supabaseAdmin.from("rotations").delete().in("match_id", matchIds);
        await supabaseAdmin.from("match_players").delete().in("match_id", matchIds);
        await supabaseAdmin.from("parent_match_scores").delete().in("match_id", matchIds);
        await supabaseAdmin.from("match_entitlement_usage").delete().in("match_id", matchIds);
        await supabaseAdmin.from("matches").delete().in("id", matchIds);
      }
      await supabaseAdmin.from("players").delete().in("team_id", teamIds);
      await supabaseAdmin.from("team_assignments").delete().in("team_id", teamIds);
      await supabaseAdmin.from("teams").delete().in("id", teamIds);
    }

    // Clubs the user owns.
    const { data: clubs } = await supabaseAdmin.from("clubs").select("id").eq("owner_id", uid);
    const clubIds = (clubs ?? []).map((c) => c.id);
    if (clubIds.length > 0) {
      await supabaseAdmin.from("teams").update({ club_id: null }).in("club_id", clubIds);
      await supabaseAdmin.from("club_members").delete().in("club_id", clubIds);
      await supabaseAdmin.from("clubs").delete().in("id", clubIds);
    }

    // Memberships, parent links and the user's own submitted scores.
    await supabaseAdmin.from("club_members").delete().eq("user_id", uid);
    await supabaseAdmin.from("player_parents").delete().eq("user_id", uid);
    await supabaseAdmin.from("parent_match_scores").delete().eq("user_id", uid);
    await supabaseAdmin.from("team_assignments").delete().eq("user_id", uid);

    // Back to a fresh, un-onboarded individual account. Purchases stay.
    await supabaseAdmin
      .from("profiles")
      .update({ account_type: "individual", club_id: null, onboarded: false })
      .eq("id", uid);

    return { ok: true };
  });
