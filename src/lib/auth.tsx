import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { applyOnboarding } from "@/lib/onboarding";


type Role = "admin" | "coach" | "manager";
type ClubRole = "admin" | "coach" | "team_manager" | "member";
export type AccountType = "individual" | "club";

export interface ClubMembership {
  club_id: string;
  name: string;
  role: ClubRole;
  isOwner: boolean;
}

interface AuthCtx {
  user: User | null;
  session: Session | null;
  loading: boolean;
  roles: Role[];
  isAdmin: boolean;
  isCoach: boolean;
  accountType: AccountType;
  onboarded: boolean;
  clubs: ClubMembership[];
  reloadProfile: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (
    email: string,
    password: string,
    displayName: string,
    opts?: {
      mode?: "individual" | "join" | "create" | "parent";
      clubCode?: string;
      clubName?: string;
      clubPlayerCode?: string;
      playerCode?: string;
    }
  ) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
}


const Ctx = createContext<AuthCtx | null>(null);

function randomCode(len = 6) {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [roles, setRoles] = useState<Role[]>([]);
  const [accountType, setAccountType] = useState<AccountType>("individual");
  const [onboarded, setOnboarded] = useState<boolean>(true);

  const [clubs, setClubs] = useState<ClubMembership[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      setSession(s);
      setUser(s?.user ?? null);
      if (s?.user) {
        setTimeout(() => loadAll(s.user.id), 0);
      } else {
        setRoles([]);
        setClubs([]);
        setAccountType("individual");
      }
    });
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session);
      setUser(data.session?.user ?? null);
      if (data.session?.user) await loadAll(data.session.user.id);
      setLoading(false);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  async function loadAll(uid: string) {
    const [{ data: r }, { data: prof }, { data: mems }, { data: owned }] = await Promise.all([
      supabase.from("user_roles").select("role").eq("user_id", uid),
      supabase.from("profiles").select("account_type,onboarded").eq("id", uid).maybeSingle(),
      supabase
        .from("club_members")
        .select("club_id,role,clubs(name,owner_id)")
        .eq("user_id", uid),
      supabase.from("clubs").select("id,name,owner_id").eq("owner_id", uid),
    ]);
    setRoles((r ?? []).map((x) => x.role as Role));
    setAccountType(((prof as any)?.account_type as AccountType) ?? "individual");
    setOnboarded(((prof as any)?.onboarded as boolean) ?? true);

    const map = new Map<string, ClubMembership>();
    for (const m of (mems ?? []) as any[]) {
      map.set(m.club_id, {
        club_id: m.club_id,
        name: m.clubs?.name ?? "Club",
        role: m.role,
        isOwner: m.clubs?.owner_id === uid,
      });
    }
    for (const c of (owned ?? []) as any[]) {
      const ex = map.get(c.id);
      map.set(c.id, { club_id: c.id, name: c.name, role: ex?.role ?? "admin", isOwner: true });
    }
    setClubs(Array.from(map.values()));
  }

  async function reloadProfile() {
    if (user) await loadAll(user.id);
  }

  const signIn: AuthCtx["signIn"] = async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error?.message ?? null };
  };

  const signUp: AuthCtx["signUp"] = async (email, password, displayName, opts) => {
    const mode = opts?.mode ?? "individual";
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/`,
        data: { display_name: displayName },
      },
    });
    if (error) return { error: error.message };
    const uid = data.user?.id;
    if (!uid) return { error: null };

    // Wait briefly for handle_new_user trigger to create profile row
    await new Promise((r) => setTimeout(r, 400));

    if (mode === "join" && opts?.clubCode) {
      const code = opts.clubCode.trim().toUpperCase();
      const { data: club, error: clubErr } = await supabase
        .from("clubs")
        .select("id")
        .eq("code", code)
        .maybeSingle();
      if (clubErr || !club) return { error: "Invalid club code" };
      const { error: memErr } = await supabase
        .from("club_members")
        .insert({ club_id: club.id, user_id: uid, role: "member" });
      if (memErr) return { error: memErr.message };
      await supabase
        .from("profiles")
        .update({ account_type: "club", club_id: club.id })
        .eq("id", uid);
    } else if (mode === "create" && opts?.clubName) {
      // Generate unique-ish code
      let code = randomCode();
      for (let i = 0; i < 5; i++) {
        const { data: exists } = await supabase.from("clubs").select("id").eq("code", code).maybeSingle();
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
        .update({ account_type: "club", club_id: club.id })
        .eq("id", uid);
    } else if (mode === "parent" && opts?.clubPlayerCode && opts?.playerCode) {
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
      const { error: linkErr } = await supabase
        .from("player_parents")
        .insert({ player_id: (player as any).id, user_id: uid });
      if (linkErr) return { error: linkErr.message };
    }
    // Refresh local state if we already have a session
    if (data.session) await loadAll(uid);
    return { error: null };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  return (
    <Ctx.Provider
      value={{
        user,
        session,
        loading,
        roles,
        isAdmin: roles.includes("admin"),
        isCoach: roles.includes("coach") || roles.includes("admin"),
        accountType,
        onboarded,
        clubs,

        reloadProfile,
        signIn,
        signUp,
        signOut,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth outside provider");
  return v;
}
