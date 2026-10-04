import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Copy, Trash2, ChevronRight, Plus, Mail } from "lucide-react";
import { toast } from "sonner";
import { ClubVideoReview } from "@/components/club-video-review";

export const Route = createFileRoute("/clubs/$clubId")({
  component: ClubPage,
});

type ClubRole = "admin" | "coach" | "team_manager" | "member";

interface Club {
  id: string;
  name: string;
  code: string;
  player_code: string | null;
  parents_enabled: boolean;
  owner_id: string;
}
interface Member {
  id: string;
  user_id: string;
  role: ClubRole;
  profile?: { display_name: string | null } | null;
}
interface Team {
  id: string;
  name: string;
  age_group: string | null;
  gender: string | null;
  colour: string | null;
}

interface DirectoryMember {
  id: string;
  user_id: string;
  role: ClubRole;
  display_name: string | null;
  email: string | null;
}
interface DirectoryParent {
  id: string;
  user_id: string;
  player_id: string;
  player_name: string;
  team_name: string;
  display_name: string | null;
  email: string | null;
}

async function clubAdminApi(action: string, payload: Record<string, unknown>) {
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
  if (!res.ok) throw new Error((await res.text()) || `Request failed (${res.status})`);
  return res.json();
}

function ClubPage() {
  const { clubId } = Route.useParams();
  const { user, clubs } = useAuth();
  const [club, setClub] = useState<Club | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [tName, setTName] = useState("");
  const [tAge, setTAge] = useState("");
  const [tGender, setTGender] = useState("");
  const [tColour, setTColour] = useState("");
  const [directory, setDirectory] = useState<{
    members: DirectoryMember[];
    parents: DirectoryParent[];
  } | null>(null);

  const myMembership = clubs.find((c) => c.club_id === clubId);
  const isAdmin = !!myMembership && (myMembership.isOwner || myMembership.role === "admin");
  const canCreateTeam =
    !!myMembership &&
    (isAdmin || myMembership.role === "coach" || myMembership.role === "team_manager");


  async function load() {
    const [{ data: c }, { data: codes }, { data: m }, { data: t }] = await Promise.all([
      supabase.from("clubs").select("id,name,parents_enabled,owner_id").eq("id", clubId).maybeSingle(),
      supabase.rpc("get_club_codes", { _club_id: clubId }),
      supabase
        .from("club_members")
        .select("id,user_id,role,profile:profiles(display_name)")
        .eq("club_id", clubId),
      supabase
        .from("teams")
        .select("id,name,age_group,gender,colour")
        .eq("club_id", clubId)
        .order("age_group"),
    ]);
    const codeRow = Array.isArray(codes) ? codes[0] : null;
    setClub(c ? ({ ...(c as any), code: codeRow?.code ?? "", player_code: codeRow?.player_code ?? null }) as any : null);
    setMembers((m as any) ?? []);
    setTeams((t as any) ?? []);
  }

  async function loadDirectory() {
    try {
      const d = await clubAdminApi("club_directory", { club_id: clubId });
      setDirectory(d);
    } catch (e: any) {
      toast.error(e.message);
    }
  }

  async function sendMemberReset(userId: string) {
    try {
      await clubAdminApi("club_send_reset", { club_id: clubId, user_id: userId });
      toast.success("Password reset email sent");
    } catch (e: any) {
      toast.error(e.message);
    }
  }

  useEffect(() => {
    if (isAdmin) loadDirectory();
  }, [isAdmin, clubId]);

  useEffect(() => {
    load();
  }, [clubId]);




  async function changeRole(memberId: string, role: ClubRole) {
    const { error } = await supabase.from("club_members").update({ role }).eq("id", memberId);
    if (error) return toast.error(error.message);
    load();
  }

  async function removeMember(memberId: string) {
    if (!confirm("Remove this member?")) return;
    const { error } = await supabase.from("club_members").delete().eq("id", memberId);
    if (error) return toast.error(error.message);
    load();
  }

  async function addTeam(e: React.FormEvent) {
    e.preventDefault();
    if (!tName.trim() || !user) return;
    const { error } = await supabase.from("teams").insert({
      name: tName.trim(),
      owner_id: user.id,
      club_id: clubId,
      age_group: tAge.trim() || null,
      gender: tGender.trim() || null,
      colour: tColour.trim() || null,
    });
    if (error) return toast.error(error.message);
    setTName("");
    setTAge("");
    setTGender("");
    setTColour("");
    load();
  }

  async function removeTeam(id: string) {
    if (!confirm("Delete this team and all its data?")) return;
    const { error } = await supabase.from("teams").delete().eq("id", id);
    if (error) return toast.error(error.message);
    load();
  }

  function copyCode(code: string, label: string) {
    navigator.clipboard.writeText(code);
    toast.success(`${label} copied`);
  }

  async function toggleParents(checked: boolean) {
    if (!club) return;
    const { error } = await supabase
      .from("clubs")
      .update({ parents_enabled: checked })
      .eq("id", club.id);
    if (error) return toast.error(error.message);
    setClub({ ...club, parents_enabled: checked });
  }

  if (!club) {
    return (
      <AppShell title="Club">
        <p className="text-muted-foreground">Loading…</p>
      </AppShell>
    );
  }

  // Group teams by age group
  const grouped = teams.reduce<Record<string, Team[]>>((acc, t) => {
    const k = t.age_group || "Other";
    (acc[k] ??= []).push(t);
    return acc;
  }, {});

  return (
    <AppShell title={club.name}>
      <Card className="mb-4 space-y-3 p-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs uppercase text-muted-foreground">Staff join code</div>
            <div className="font-mono text-2xl font-bold">{club.code}</div>
            <p className="text-xs text-muted-foreground">For coaches, managers and admins.</p>
          </div>
          <Button variant="outline" size="sm" onClick={() => copyCode(club.code, "Staff code")}>
            <Copy className="mr-1 h-4 w-4" /> Copy
          </Button>
        </div>
        <div className="flex items-center justify-between border-t pt-3">
          <div>
            <div className="text-xs uppercase text-muted-foreground">Player code</div>
            <div className="font-mono text-2xl font-bold">{club.player_code ?? "—"}</div>
            <p className="text-xs text-muted-foreground">Give this to parents along with each player's own code.</p>
          </div>
          {club.player_code && (
            <Button variant="outline" size="sm" onClick={() => copyCode(club.player_code!, "Player code")}>
              <Copy className="mr-1 h-4 w-4" /> Copy
            </Button>
          )}
        </div>
        {isAdmin && (
          <div className="flex items-center justify-between border-t pt-3">
            <div>
              <div className="text-sm font-medium">Allow parent stat entry</div>
              <p className="text-xs text-muted-foreground">
                When off, individuals linked to this club's players can't record stats.
              </p>
            </div>
            <Switch checked={club.parents_enabled} onCheckedChange={toggleParents} />
          </div>
        )}
      </Card>

      <Card className="mb-4 p-4">
        <h2 className="mb-3 font-semibold">Members</h2>
        {members.length === 0 ? (
          <p className="text-sm text-muted-foreground">No members yet.</p>
        ) : (
          <div className="space-y-2">
            {members.map((m) => {
              const dir = directory?.members.find((d) => d.user_id === m.user_id);
              return (
              <div key={m.id} className="flex flex-wrap items-center gap-2 rounded border p-2">
                <span className="flex-1 text-sm font-medium">
                  {m.profile?.display_name || dir?.display_name || m.user_id.slice(0, 8)}
                  {dir?.email && (
                    <span className="ml-2 text-xs font-normal text-muted-foreground">
                      {dir.email}
                    </span>
                  )}
                  {m.user_id === club.owner_id && (
                    <Badge variant="secondary" className="ml-2">Owner</Badge>
                  )}
                </span>
                {isAdmin ? (
                  <Select value={m.role} onValueChange={(v) => changeRole(m.id, v as ClubRole)}>
                    <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="admin">Admin</SelectItem>
                      <SelectItem value="coach">Coach</SelectItem>
                      <SelectItem value="team_manager">Team manager</SelectItem>
                      <SelectItem value="member">Member</SelectItem>
                    </SelectContent>
                  </Select>
                ) : (
                  <Badge variant="outline">{m.role}</Badge>
                )}
                {isAdmin && (
                  <Button variant="outline" size="sm" onClick={() => sendMemberReset(m.user_id)}>
                    <Mail className="mr-1 h-3 w-3" /> Reset password
                  </Button>
                )}
                {isAdmin && m.user_id !== club.owner_id && (
                  <Button variant="ghost" size="icon" onClick={() => removeMember(m.id)}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                )}
              </div>
              );
            })}
          </div>
        )}
      </Card>

      {isAdmin && (
        <Card className="mb-4 p-4">
          <h2 className="mb-1 font-semibold">Parents &amp; players</h2>
          <p className="mb-3 text-xs text-muted-foreground">
            Individuals linked to a player in this club.
          </p>
          {!directory ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : directory.parents.length === 0 ? (
            <p className="text-sm text-muted-foreground">No parents linked yet.</p>
          ) : (
            <div className="space-y-2">
              {directory.parents.map((p) => (
                <div key={p.id} className="flex flex-wrap items-center gap-2 rounded border p-2">
                  <span className="flex-1 text-sm font-medium">
                    {p.display_name || p.email || p.user_id.slice(0, 8)}
                    {p.email && (
                      <span className="ml-2 text-xs font-normal text-muted-foreground">
                        {p.email}
                      </span>
                    )}
                  </span>
                  <Badge variant="outline">
                    {p.player_name} · {p.team_name}
                  </Badge>
                  <Button variant="outline" size="sm" onClick={() => sendMemberReset(p.user_id)}>
                    <Mail className="mr-1 h-3 w-3" /> Reset password
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}



      {canCreateTeam && (
        <Card className="mb-4 p-4">
          <h2 className="mb-1 font-semibold">New team</h2>
          <p className="mb-3 text-xs text-muted-foreground">
            {isAdmin
              ? "Admins can create up to 20 teams in this club."
              : "Coaches and team managers can create 1 team per club."}
          </p>
          <form onSubmit={addTeam} className="grid gap-2 sm:grid-cols-4">
            <Input placeholder="Team name" value={tName} onChange={(e) => setTName(e.target.value)} />
            <Input placeholder="Age group (U10)" value={tAge} onChange={(e) => setTAge(e.target.value)} />
            <Input placeholder="Gender" value={tGender} onChange={(e) => setTGender(e.target.value)} />
            <div className="flex gap-2">
              <Input placeholder="Colour" value={tColour} onChange={(e) => setTColour(e.target.value)} />
              <Button type="submit"><Plus className="h-4 w-4" /></Button>
            </div>
          </form>
        </Card>
      )}

      <ClubVideoReview teamIds={teams.map((t) => t.id)} />

      <Card className="p-4">
        <h2 className="mb-3 font-semibold">Teams</h2>
        {teams.length === 0 ? (
          <p className="text-sm text-muted-foreground">No teams yet.</p>
        ) : (
          <div className="space-y-4">
            {Object.entries(grouped).map(([group, list]) => (
              <div key={group}>
                <div className="mb-2 text-xs font-semibold uppercase text-muted-foreground">
                  {group}
                </div>
                <div className="space-y-2">
                  {list.map((t) => (
                    <div key={t.id} className="flex items-center gap-2 rounded border p-2">
                      <Link
                        to="/teams/$teamId"
                        params={{ teamId: t.id }}
                        className="flex flex-1 items-center justify-between"
                      >
                        <div>
                          <div className="font-medium">{t.name}</div>
                          <div className="flex gap-1 text-xs text-muted-foreground">
                            {t.gender && <span>{t.gender}</span>}
                            {t.colour && (
                              <span className="inline-flex items-center gap-1">
                                <span
                                  className="inline-block h-3 w-3 rounded-full border"
                                  style={{ backgroundColor: t.colour }}
                                />
                                {t.colour}
                              </span>
                            )}
                          </div>
                        </div>
                        <ChevronRight className="h-4 w-4 text-muted-foreground" />
                      </Link>
                      {isAdmin && (
                        <Button variant="ghost" size="icon" onClick={() => removeTeam(t.id)}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </AppShell>
  );
}
