import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Trash2, Shield } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/admin")({
  component: AdminPanel,
});

interface Team {
  id: string;
  name: string;
}
interface Profile {
  id: string;
  display_name: string | null;
}
interface Assignment {
  id: string;
  team_id: string;
  user_id: string;
  role: "coach" | "manager";
  team: { name: string } | null;
  profile: { display_name: string | null } | null;
}

function AdminPanel() {
  const { isAdmin, loading } = useAuth();
  const navigate = useNavigate();
  const [teams, setTeams] = useState<Team[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [teamId, setTeamId] = useState("");
  const [userId, setUserId] = useState("");
  const [role, setRole] = useState<"coach" | "manager">("coach");

  useEffect(() => {
    if (!loading && !isAdmin) {
      toast.error("Admins only");
      navigate({ to: "/teams" });
    }
  }, [loading, isAdmin, navigate]);

  async function load() {
    const [{ data: t }, { data: p }, { data: a }] = await Promise.all([
      supabase.from("teams").select("id,name").order("name"),
      supabase.from("profiles").select("id,display_name").order("display_name"),
      supabase
        .from("team_assignments")
        .select("id,team_id,user_id,role,team:teams(name),profile:profiles(display_name)")
        .order("created_at", { ascending: false }),
    ]);
    setTeams(t ?? []);
    setProfiles((p as any) ?? []);
    setAssignments((a as any) ?? []);
  }

  useEffect(() => {
    if (isAdmin) load();
  }, [isAdmin]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!teamId || !userId) return toast.error("Pick team and user");
    const { error } = await supabase
      .from("team_assignments")
      .insert({ team_id: teamId, user_id: userId, role });
    if (error) return toast.error(error.message);
    toast.success("Assigned");
    load();
  }

  async function remove(id: string) {
    const { error } = await supabase.from("team_assignments").delete().eq("id", id);
    if (error) return toast.error(error.message);
    load();
  }

  if (!isAdmin) return null;

  return (
    <AppShell title="Admin Panel">
      <div className="mb-4 flex items-center gap-2 text-sm text-muted-foreground">
        <Shield className="h-4 w-4" /> Assign coaches and team managers to teams.
      </div>

      <Card className="mb-4 p-4">
        <h2 className="mb-3 font-semibold">New assignment</h2>
        <form onSubmit={add} className="grid gap-2 sm:grid-cols-4">
          <Select value={teamId} onValueChange={setTeamId}>
            <SelectTrigger><SelectValue placeholder="Team" /></SelectTrigger>
            <SelectContent>
              {teams.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={userId} onValueChange={setUserId}>
            <SelectTrigger><SelectValue placeholder="User" /></SelectTrigger>
            <SelectContent>
              {profiles.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.display_name || p.id.slice(0, 8)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={role} onValueChange={(v) => setRole(v as any)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="coach">Coach</SelectItem>
              <SelectItem value="manager">Team Manager</SelectItem>
            </SelectContent>
          </Select>
          <Button type="submit">Assign</Button>
        </form>
      </Card>

      <Card className="p-4">
        <h2 className="mb-3 font-semibold">Current assignments</h2>
        {assignments.length === 0 ? (
          <p className="text-sm text-muted-foreground">No assignments yet.</p>
        ) : (
          <div className="space-y-2">
            {assignments.map((a) => (
              <div key={a.id} className="flex items-center justify-between rounded border p-2">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-medium">{a.profile?.display_name || a.user_id.slice(0, 8)}</span>
                  <Badge variant="outline">{a.role}</Badge>
                  <span className="text-muted-foreground">→</span>
                  <Link
                    to="/teams/$teamId"
                    params={{ teamId: a.team_id }}
                    className="font-medium hover:underline"
                  >
                    {a.team?.name}
                  </Link>
                </div>
                <Button variant="ghost" size="icon" onClick={() => remove(a.id)}>
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </Card>
    </AppShell>
  );
}
