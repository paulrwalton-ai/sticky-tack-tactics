import { supabase } from "@/integrations/supabase/client";

export type OnboardingMode = "individual" | "join" | "create" | "parent";

export interface OnboardingOpts {
  mode: OnboardingMode;
  clubCode?: string;
  clubName?: string;
  clubPlayerCode?: string;
  playerCode?: string;
}

function randomCode(len = 6) {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

/**
 * Apply the user's chosen account mode (individual / join club / create club / parent)
 * and mark the profile as onboarded. Idempotent: safe to call from both signup and the
 * post-OAuth onboarding screen.
 */
export async function applyOnboarding(
  uid: string,
  opts: OnboardingOpts,
): Promise<{ error: string | null }> {
  const { mode } = opts;

  if (mode === "join" && opts.clubCode) {
    const code = opts.clubCode.trim().toUpperCase();
    const { data: club, error: clubErr } = await supabase
      .from("clubs")
      .select("id")
      .eq("code", code)
      .maybeSingle();
    if (clubErr || !club) return { error: "Invalid club code" };
    const { data: existingMem } = await supabase
      .from("club_members")
      .select("id")
      .eq("club_id", club.id)
      .eq("user_id", uid)
      .maybeSingle();
    if (!existingMem) {
      const { error: memErr } = await supabase
        .from("club_members")
        .insert({ club_id: club.id, user_id: uid, role: "member" });
      if (memErr && !memErr.message.includes("duplicate")) return { error: memErr.message };
    }
    await supabase
      .from("profiles")
      .update({ account_type: "club", club_id: club.id, onboarded: true })
      .eq("id", uid);
    return { error: null };
  }

  if (mode === "create" && opts.clubName) {
    // Idempotency: if this user already owns a club, don't create another.
    const { data: existingOwned } = await supabase
      .from("clubs")
      .select("id")
      .eq("owner_id", uid)
      .limit(1)
      .maybeSingle();
    if (existingOwned) {
      await supabase
        .from("profiles")
        .update({ account_type: "club", club_id: existingOwned.id, onboarded: true })
        .eq("id", uid);
      return { error: null };
    }

    let code = randomCode();
    for (let i = 0; i < 5; i++) {
      const { data: exists } = await supabase
        .from("clubs")
        .select("id")
        .eq("code", code)
        .maybeSingle();
      if (!exists) break;
      code = randomCode();
    }
    const { data: club, error: clubErr } = await supabase
      .from("clubs")
      .insert({ name: opts.clubName.trim(), code, owner_id: uid })
      .select("id")
      .single();
    if (clubErr || !club) return { error: clubErr?.message ?? "Could not create club" };
    await supabase
      .from("club_members")
      .insert({ club_id: club.id, user_id: uid, role: "admin" });
    await supabase
      .from("profiles")
      .update({ account_type: "club", club_id: club.id, onboarded: true })
      .eq("id", uid);
    return { error: null };
  }

  if (mode === "parent" && opts.clubPlayerCode && opts.playerCode) {
    const clubPlayerCode = opts.clubPlayerCode.trim().toUpperCase();
    const playerCode = opts.playerCode.trim().toUpperCase();
    const { data: club } = await supabase
      .from("clubs")
      .select("id")
      .eq("player_code", clubPlayerCode)
      .maybeSingle();
    if (!club) return { error: "Invalid club player code" };
    const { data: player } = await supabase
      .from("players")
      .select("id, team_id, teams!inner(club_id)")
      .eq("player_code", playerCode)
      .maybeSingle();
    if (!player || (player as any).teams?.club_id !== club.id) {
      return { error: "Player code does not match this club" };
    }
    const { data: existingLink } = await supabase
      .from("player_parents")
      .select("id")
      .eq("player_id", (player as any).id)
      .eq("user_id", uid)
      .maybeSingle();
    if (!existingLink) {
      const { error: linkErr } = await supabase
        .from("player_parents")
        .insert({ player_id: (player as any).id, user_id: uid });
      if (linkErr && !linkErr.message.includes("duplicate")) return { error: linkErr.message };
    }
    await supabase.from("profiles").update({ onboarded: true }).eq("id", uid);
    return { error: null };
  }

  // Individual / default: just mark onboarded.
  await supabase
    .from("profiles")
    .update({ account_type: "individual", onboarded: true })
    .eq("id", uid);
  return { error: null };
}
