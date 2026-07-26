import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Trash2, Shield, Mail, KeyRound, Check, Pencil, UserPlus, ChevronDown, ChevronRight } from "lucide-react";
import { toast } from "sonner";

type ClubRole = "admin" | "coach" | "team_manager" | "member";
const CLUB_ROLES: ClubRole[] = ["admin", "coach", "team_manager", "member"];

interface ClubMember {
  id: string;
  club_id: string;
  user_id: string;
  role: ClubRole;
}

export const Route = createFileRoute("/super-admin")({
  component: SuperAdminPage,
});

interface Club {
  id: string;
  name: string;
  code: string;
  owner_id: string;
  status: "limited" | "full";
  created_at: string;
}
interface Team {
  id: string;
  name: string;
  owner_id: string;
  club_id: string | null;
  age_group: string | null;
}
interface Player {
  id: string;
  name: string;
  jumper_number: number;
  team_id: string;
  expires_at: string | null;
}
interface Profile {
  id: string;
  display_name: string | null;
  account_type: "individual" | "club";
  club_id: string | null;
}
interface AuthUser {
  id: string;
  email: string | null;
  created_at: string;
  last_sign_in_at: string | null;
}
interface SeasonPassRow {
  owner_id: string;
  tier: string;
  ends_at: string;
  matches_allowed: number;
  matches_used: number;
}
interface CreditRow {
  owner_id: string;
  tier: string;
  balance: number;
}
interface ParentLink {
  id: string;
  user_id: string;
  player_id: string;
}


async function adminApi(action: string, payload: Record<string, unknown> = {}) {
  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData.session?.access_token;
  const res = await fetch("/api/admin/users", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ action, ...payload }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `Request failed (${res.status})`);
  }
  return res.json();
}

function SuperAdminPage() {
  const { isAdmin, loading } = useAuth();
  const navigate = useNavigate();

  const [clubs, setClubs] = useState<Club[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [authUsers, setAuthUsers] = useState<AuthUser[]>([]);
  const [clubMembers, setClubMembers] = useState<ClubMember[]>([]);
  const [expandedClubs, setExpandedClubs] = useState<Set<string>>(new Set());
  const [addMemberUserId, setAddMemberUserId] = useState<Record<string, string>>({});
  const [passes, setPasses] = useState<SeasonPassRow[]>([]);
  const [credits, setCredits] = useState<CreditRow[]>([]);
  const [parentLinks, setParentLinks] = useState<ParentLink[]>([]);
  const [search, setSearch] = useState("");


  const [editUser, setEditUser] = useState<{ id: string; email: string; display_name: string; account_type: "individual" | "club"; club_id: string | null } | null>(null);
  const [newEmail, setNewEmail] = useState("");
  const [newName, setNewName] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newAccountType, setNewAccountType] = useState<"individual" | "club">("individual");
  const [newProfileClub, setNewProfileClub] = useState<string>("");

  useEffect(() => {
    if (!loading && !isAdmin) {
      toast.error("Admins only");
      navigate({ to: "/teams" });
    }
  }, [loading, isAdmin, navigate]);

  async function loadAll() {
    const [{ data: c }, { data: t }, { data: p }, { data: pr }, { data: cm }] = await Promise.all([
      supabase.from("clubs").select("*").order("created_at", { ascending: false }),
      supabase.from("teams").select("id,name,owner_id,club_id,age_group").order("name"),
      supabase.from("players").select("id,name,jumper_number,team_id,expires_at").order("name"),
      supabase.from("profiles").select("id,display_name,account_type,club_id"),
      supabase.from("club_members").select("id,club_id,user_id,role"),
    ]);
    setClubs((c as any) ?? []);
    setTeams((t as any) ?? []);
    setPlayers((p as any) ?? []);
    setProfiles((pr as any) ?? []);
    setClubMembers((cm as any) ?? []);
    try {
      const { users } = await adminApi("list");
      setAuthUsers(users);
      const ov = await adminApi("overview");
      setPasses(ov.passes ?? []);
      setCredits(ov.credits ?? []);
      setParentLinks(ov.parent_links ?? []);
    } catch (e: any) {
      toast.error(e.message);
    }
  }

  const today = new Date().toISOString().slice(0, 10);
  function planFor(userId: string): string {
    const activePass = passes.find(
      (p) => p.owner_id === userId && p.ends_at >= today && p.matches_used < p.matches_allowed,
    );
    if (activePass)
      return `Season pass (${activePass.tier}) · ${activePass.matches_allowed - activePass.matches_used} matches left`;
    const credit = credits.filter((c) => c.owner_id === userId && c.balance > 0);
    if (credit.length > 0)
      return `Match credits · ${credit.reduce((n, c) => n + c.balance, 0)} left`;
    if (parentLinks.some((l) => l.user_id === userId)) return "Parent (free)";
    return "Free";
  }

  function matchesSearch(userId: string) {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    const email = authUsers.find((u) => u.id === userId)?.email ?? "";
    const name = profiles.find((p) => p.id === userId)?.display_name ?? "";
    return email.toLowerCase().includes(q) || name.toLowerCase().includes(q);
  }


  useEffect(() => {
    if (isAdmin) loadAll();
  }, [isAdmin]);

  // ----- Clubs -----
  async function setClubStatus(id: string, status: "limited" | "full") {
    const { error } = await supabase.from("clubs").update({ status }).eq("id", id);
    if (error) return toast.error(error.message);
    toast.success(status === "full" ? "Granted full access" : "Set to limited");
    loadAll();
  }
  async function renameClub(id: string, current: string) {
    const name = prompt("New club name", current);
    if (!name || name === current) return;
    const { error } = await supabase.from("clubs").update({ name }).eq("id", id);
    if (error) return toast.error(error.message);
    loadAll();
  }
  async function deleteClub(id: string) {
    if (!confirm("Delete this club? Teams keep existing but lose their club link.")) return;
    await supabase.from("teams").update({ club_id: null }).eq("club_id", id);
    await supabase.from("club_members").delete().eq("club_id", id);
    const { error } = await supabase.from("clubs").delete().eq("id", id);
    if (error) return toast.error(error.message);
    loadAll();
  }

  // ----- Teams -----
  async function deleteTeam(id: string) {
    if (!confirm("Delete this team and all its data?")) return;
    const { error } = await supabase.from("teams").delete().eq("id", id);
    if (error) return toast.error(error.message);
    loadAll();
  }
  async function setTeamClub(id: string, clubId: string | null) {
    const { error } = await supabase.from("teams").update({ club_id: clubId }).eq("id", id);
    if (error) return toast.error(error.message);
    toast.success(clubId ? "Team moved to club" : "Team detached from club");
    loadAll();
  }

  // ----- Players -----
  async function deletePlayer(id: string) {
    if (!confirm("Delete this player?")) return;
    const { error } = await supabase.from("players").delete().eq("id", id);
    if (error) return toast.error(error.message);
    loadAll();
  }

  // ----- Club members -----
  async function setMemberRole(memberId: string, role: ClubRole) {
    const { error } = await supabase.from("club_members").update({ role }).eq("id", memberId);
    if (error) return toast.error(error.message);
    toast.success("Role updated");
    loadAll();
  }
  async function removeMember(memberId: string) {
    if (!confirm("Remove this user from the club?")) return;
    const { error } = await supabase.from("club_members").delete().eq("id", memberId);
    if (error) return toast.error(error.message);
    loadAll();
  }
  async function addMember(clubId: string) {
    const userId = addMemberUserId[clubId];
    if (!userId) return toast.error("Pick a user first");
    const { error } = await supabase.from("club_members").insert({ club_id: clubId, user_id: userId, role: "member" });
    if (error) return toast.error(error.message);
    setAddMemberUserId((m) => ({ ...m, [clubId]: "" }));
    toast.success("Member added");
    loadAll();
  }
  function toggleClubExpanded(id: string) {
    setExpandedClubs((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  // ----- Users -----
  function openEditUser(u: AuthUser) {
    const prof = profiles.find((p) => p.id === u.id);
    setEditUser({
      id: u.id,
      email: u.email ?? "",
      display_name: prof?.display_name ?? "",
      account_type: prof?.account_type ?? "individual",
      club_id: prof?.club_id ?? null,
    });
    setNewEmail(u.email ?? "");
    setNewName(prof?.display_name ?? "");
    setNewPassword("");
    setNewAccountType(prof?.account_type ?? "individual");
    setNewProfileClub(prof?.club_id ?? "");
  }
  async function saveUser() {
    if (!editUser) return;
    try {
      const profileChanges: { display_name?: string; account_type?: "individual" | "club"; club_id?: string | null } = {};
      if (newName !== editUser.display_name) profileChanges.display_name = newName;
      if (newAccountType !== editUser.account_type) profileChanges.account_type = newAccountType;
      const desiredClub = newProfileClub || null;
      if (desiredClub !== editUser.club_id) profileChanges.club_id = desiredClub;
      if (Object.keys(profileChanges).length > 0) {
        const { error } = await supabase.from("profiles").update(profileChanges).eq("id", editUser.id);
        if (error) throw error;
      }
      if (newEmail && newEmail !== editUser.email) {
        await adminApi("update_email", { user_id: editUser.id, email: newEmail });
      }
      if (newPassword) {
        await adminApi("update_password", { user_id: editUser.id, password: newPassword });
      }
      toast.success("User updated");
      setEditUser(null);
      loadAll();
    } catch (e: any) {
      toast.error(e.message);
    }
  }
  async function sendReset(email: string | null) {
    if (!email) return;
    try {
      await adminApi("send_password_reset", { email });
      toast.success("Reset email sent");
    } catch (e: any) {
      toast.error(e.message);
    }
  }
  async function deleteUser(id: string) {
    if (!confirm("Permanently delete this user account?")) return;
    try {
      await adminApi("delete_user", { user_id: id });
      toast.success("User deleted");
      loadAll();
    } catch (e: any) {
      toast.error(e.message);
    }
  }

  if (!isAdmin) return null;

  const profileById = new Map(profiles.map((p) => [p.id, p]));
  const teamById = new Map(teams.map((t) => [t.id, t]));
  const clubById = new Map(clubs.map((c) => [c.id, c]));
  const individualProfiles = profiles.filter((p) => p.account_type === "individual");

  return (
    <AppShell title="Super Admin">
      <div className="mb-4 flex items-center gap-2 text-sm text-muted-foreground">
        <Shield className="h-4 w-4" /> Manage clubs, teams, players, and user accounts.
      </div>

      <div className="mb-4">
        <Input
          placeholder="Search people by name or email…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-sm"
        />
      </div>

      <Tabs defaultValue="clubs">
        <TabsList>
          <TabsTrigger value="clubs">Clubs</TabsTrigger>
          <TabsTrigger value="teams">Teams</TabsTrigger>
          <TabsTrigger value="players">Players</TabsTrigger>
          <TabsTrigger value="individuals">Individuals</TabsTrigger>
          <TabsTrigger value="parents">Parents</TabsTrigger>
          <TabsTrigger value="users">Users</TabsTrigger>
        </TabsList>


        {/* CLUBS */}
        <TabsContent value="clubs" className="mt-4">
          <Card className="p-4">
            <h2 className="mb-3 font-semibold">All clubs ({clubs.length})</h2>
            {clubs.length === 0 ? (
              <p className="text-sm text-muted-foreground">No clubs yet.</p>
            ) : (
              <div className="space-y-2">
                {clubs.map((c) => {
                  const expanded = expandedClubs.has(c.id);
                  const members = clubMembers.filter((m) => m.club_id === c.id);
                  const memberUserIds = new Set(members.map((m) => m.user_id));
                  const availableUsers = authUsers.filter((u) => !memberUserIds.has(u.id));
                  return (
                    <div key={c.id} className="rounded border">
                      <div className="flex flex-wrap items-center gap-2 p-2">
                        <Button size="sm" variant="ghost" className="h-6 w-6 p-0" onClick={() => toggleClubExpanded(c.id)}>
                          {expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                        </Button>
                        <Link to="/clubs/$clubId" params={{ clubId: c.id }} className="flex-1 font-medium hover:underline">
                          {c.name}
                        </Link>
                        <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{c.code}</code>
                        <Badge variant={c.status === "full" ? "default" : "secondary"}>
                          {c.status === "full" ? "Full access" : "Limited"}
                        </Badge>
                        {c.status === "limited" ? (
                          <Button size="sm" variant="outline" onClick={() => setClubStatus(c.id, "full")}>
                            <Check className="mr-1 h-3 w-3" /> Grant full
                          </Button>
                        ) : (
                          <Button size="sm" variant="outline" onClick={() => setClubStatus(c.id, "limited")}>
                            Restrict
                          </Button>
                        )}
                        <Button size="sm" variant="ghost" onClick={() => renameClub(c.id, c.name)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => deleteClub(c.id)}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                      {expanded && (
                        <div className="space-y-2 border-t bg-muted/30 p-3">
                          <div className="text-xs font-semibold uppercase text-muted-foreground">
                            Members ({members.length})
                          </div>
                          {members.length === 0 && (
                            <div className="text-xs text-muted-foreground">No members yet.</div>
                          )}
                          {members.map((m) => {
                            const prof = profileById.get(m.user_id);
                            const u = authUsers.find((a) => a.id === m.user_id);
                            return (
                              <div key={m.id} className="flex flex-wrap items-center gap-2 rounded border bg-background p-2">
                                <span className="flex-1 text-sm">
                                  {prof?.display_name || u?.email || m.user_id}
                                  {u?.email && <span className="ml-2 text-xs text-muted-foreground">{u.email}</span>}
                                </span>
                                <select
                                  value={m.role}
                                  onChange={(e) => setMemberRole(m.id, e.target.value as ClubRole)}
                                  className="h-8 rounded border bg-background px-2 text-xs"
                                >
                                  {CLUB_ROLES.map((r) => (
                                    <option key={r} value={r}>{r}</option>
                                  ))}
                                </select>
                                <Button size="sm" variant="ghost" onClick={() => removeMember(m.id)}>
                                  <Trash2 className="h-4 w-4 text-destructive" />
                                </Button>
                              </div>
                            );
                          })}
                          <div className="flex items-center gap-2 pt-1">
                            <select
                              value={addMemberUserId[c.id] ?? ""}
                              onChange={(e) => setAddMemberUserId((s) => ({ ...s, [c.id]: e.target.value }))}
                              className="h-8 flex-1 rounded border bg-background px-2 text-xs"
                            >
                              <option value="">Add user…</option>
                              {availableUsers.map((u) => {
                                const prof = profileById.get(u.id);
                                return (
                                  <option key={u.id} value={u.id}>
                                    {prof?.display_name || u.email || u.id}
                                  </option>
                                );
                              })}
                            </select>
                            <Button size="sm" variant="outline" onClick={() => addMember(c.id)}>
                              <UserPlus className="mr-1 h-3 w-3" /> Add
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </TabsContent>

        {/* TEAMS */}
        <TabsContent value="teams" className="mt-4">
          <Card className="p-4">
            <h2 className="mb-3 font-semibold">All teams ({teams.length})</h2>
            <div className="space-y-2">
              {teams.map((t) => {
                return (
                  <div key={t.id} className="flex flex-wrap items-center gap-2 rounded border p-2">
                    <Link
                      to="/teams/$teamId"
                      params={{ teamId: t.id }}
                      className="flex-1 font-medium hover:underline"
                    >
                      {t.name}
                    </Link>
                    {t.age_group && <Badge variant="outline">{t.age_group}</Badge>}
                    <select
                      value={t.club_id ?? ""}
                      onChange={(e) => setTeamClub(t.id, e.target.value || null)}
                      className="h-8 rounded border bg-background px-2 text-xs"
                    >
                      <option value="">— Individual —</option>
                      {clubs.map((c) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                    <Button size="sm" variant="ghost" onClick={() => deleteTeam(t.id)}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                );
              })}
            </div>
          </Card>
        </TabsContent>

        {/* PLAYERS */}
        <TabsContent value="players" className="mt-4">
          <Card className="p-4">
            <h2 className="mb-3 font-semibold">All players ({players.length})</h2>
            <div className="space-y-2">
              {players.map((p) => {
                const team = teamById.get(p.team_id);
                return (
                  <div key={p.id} className="flex items-center gap-2 rounded border p-2">
                    <span className="w-8 text-center font-mono text-sm">{p.jumper_number}</span>
                    <span className="flex-1 font-medium">{p.name}</span>
                    <span className="text-xs text-muted-foreground">{team?.name ?? "—"}</span>
                    {p.expires_at && (
                      <Badge variant="outline">
                        Expires {new Date(p.expires_at).toLocaleDateString()}
                      </Badge>
                    )}
                    <Button size="sm" variant="ghost" onClick={() => deletePlayer(p.id)}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                );
              })}
            </div>
          </Card>
        </TabsContent>

        {/* INDIVIDUALS */}
        <TabsContent value="individuals" className="mt-4">
          <Card className="p-4">
            <h2 className="mb-3 font-semibold">Individual accounts ({individualProfiles.length})</h2>
            <div className="space-y-2">
              {individualProfiles.filter((p) => matchesSearch(p.id)).map((p) => {
                const u = authUsers.find((a) => a.id === p.id);
                return (
                  <div key={p.id} className="flex flex-wrap items-center gap-2 rounded border p-2">
                    <span className="flex-1 font-medium">
                      {p.display_name || "(no name)"}
                      <span className="ml-2 text-xs text-muted-foreground">{u?.email}</span>
                    </span>
                    <Badge variant="secondary">{planFor(p.id)}</Badge>
                    {u?.email && (
                      <Button size="sm" variant="outline" onClick={() => sendReset(u.email)}>
                        <Mail className="mr-1 h-3 w-3" /> Reset password
                      </Button>
                    )}
                    <Button size="sm" variant="ghost" onClick={() => u && openEditUser(u)}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => deleteUser(p.id)}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                );
              })}
            </div>
          </Card>
        </TabsContent>

        {/* PARENTS */}
        <TabsContent value="parents" className="mt-4">
          <Card className="p-4">
            <h2 className="mb-3 font-semibold">Parent accounts ({parentLinks.length} links)</h2>
            <div className="space-y-2">
              {parentLinks.filter((l) => matchesSearch(l.user_id)).map((l) => {
                const u = authUsers.find((a) => a.id === l.user_id);
                const prof = profileById.get(l.user_id);
                const player = players.find((p) => p.id === l.player_id);
                const team = player ? teams.find((t) => t.id === player.team_id) : undefined;
                const club = team?.club_id ? clubs.find((c) => c.id === team.club_id) : undefined;
                return (
                  <div key={l.id} className="flex flex-wrap items-center gap-2 rounded border p-2">
                    <div className="flex-1">
                      <div className="font-medium">{prof?.display_name || u?.email || "(unknown)"}</div>
                      <div className="text-xs text-muted-foreground">{u?.email}</div>
                    </div>
                    <Badge variant="outline">
                      {player?.name ?? "—"} · {team?.name ?? "—"} · {club?.name ?? "No club"}
                    </Badge>
                    {u?.email && (
                      <Button size="sm" variant="outline" onClick={() => sendReset(u.email)}>
                        <Mail className="mr-1 h-3 w-3" /> Reset password
                      </Button>
                    )}
                  </div>
                );
              })}
              {parentLinks.length === 0 && (
                <p className="text-sm text-muted-foreground">No parent links yet.</p>
              )}
            </div>
          </Card>
        </TabsContent>

        {/* USERS */}
        <TabsContent value="users" className="mt-4">
          <Card className="p-4">
            <h2 className="mb-3 font-semibold">All users ({authUsers.length})</h2>
            <div className="space-y-2">
              {authUsers.filter((u) => matchesSearch(u.id)).map((u) => {
                const prof = profileById.get(u.id);
                return (
                  <div key={u.id} className="flex flex-wrap items-center gap-2 rounded border p-2">
                    <div className="flex-1">
                      <div className="font-medium">{prof?.display_name || u.email}</div>
                      <div className="text-xs text-muted-foreground">{u.email}</div>
                    </div>
                    <Badge variant="outline">{prof?.account_type ?? "—"}</Badge>
                    <Badge variant="secondary">{planFor(u.id)}</Badge>
                    <Button size="sm" variant="outline" onClick={() => sendReset(u.email)}>
                      <Mail className="mr-1 h-3 w-3" /> Reset email
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => openEditUser(u)}>
                      <KeyRound className="mr-1 h-3 w-3" /> Edit
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => deleteUser(u.id)}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                );
              })}
            </div>
          </Card>
        </TabsContent>

      </Tabs>

      <Dialog open={!!editUser} onOpenChange={(o) => !o && setEditUser(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit user</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <label className="text-xs text-muted-foreground">Display name</label>
              <Input value={newName} onChange={(e) => setNewName(e.target.value)} />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Email</label>
              <Input type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">
                New password (leave blank to keep current)
              </label>
              <Input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min 8 characters"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-xs text-muted-foreground">Account type</label>
                <select
                  value={newAccountType}
                  onChange={(e) => setNewAccountType(e.target.value as "individual" | "club")}
                  className="mt-1 h-9 w-full rounded border bg-background px-2 text-sm"
                >
                  <option value="individual">Individual</option>
                  <option value="club">Club</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Primary club</label>
                <select
                  value={newProfileClub}
                  onChange={(e) => setNewProfileClub(e.target.value)}
                  className="mt-1 h-9 w-full rounded border bg-background px-2 text-sm"
                >
                  <option value="">— None —</option>
                  {clubs.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEditUser(null)}>Cancel</Button>
            <Button onClick={saveUser}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
