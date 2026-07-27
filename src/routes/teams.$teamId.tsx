import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/lib/auth";
import { useSubscription } from "@/hooks/useSubscription";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Plus, Trash2, Calendar, FileDown, Copy } from "lucide-react";
import { toast } from "sonner";
import { exportPlayerPdf } from "@/lib/pdf-export";

export const Route = createFileRoute("/teams/$teamId")({
  component: TeamDetail,
});

interface Player {
  id: string;
  name: string;
  jumper_number: number;
  active: boolean;
  date_of_birth: string | null;
  expires_at: string | null;
  player_code: string | null;
  parents_enabled: boolean | null;
}
interface TeamMeta {
  name: string;
  club_id: string | null;
  age_group: string | null;
  gender: string | null;
  colour: string | null;
}

function TeamDetail() {
  const { teamId } = Route.useParams();
  const { accountType, clubs } = useAuth();
  const { tier, playerLimit, inExportGrace, isParent } = useSubscription();
  const canExport = tier === "pro" || tier === "club" || inExportGrace;


  const [team, setTeam] = useState<TeamMeta | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [name, setName] = useState("");
  const [num, setNum] = useState("");
  const [dob, setDob] = useState("");

  const isIndividual = team?.club_id === null;
  const atLimit = isIndividual && players.length >= playerLimit;
  const isClubAdmin =
    !!team?.club_id &&
    !!clubs.find((c) => c.club_id === team.club_id && (c.isOwner || c.role === "admin"));

  async function load() {
    const [{ data: t }, { data: pl }] = await Promise.all([
      supabase
        .from("teams")
        .select("name,club_id,age_group,gender,colour")
        .eq("id", teamId)
        .single(),
      supabase
        .from("players")
        .select("id,name,jumper_number,active,date_of_birth,expires_at,player_code,parents_enabled")
        .eq("team_id", teamId)
        .order("jumper_number"),
    ]);
    if (t) setTeam(t as TeamMeta);
    // Filter out expired players (individual mode)
    const visible = ((pl ?? []) as Player[]).filter(
      (p) => !p.expires_at || new Date(p.expires_at) > new Date()
    );
    setPlayers(visible);
  }

  useEffect(() => {
    load();
  }, [teamId]);

  async function addPlayer(e: React.FormEvent) {
    e.preventDefault();
    const n = parseInt(num);
    if (!name.trim() || isNaN(n)) return toast.error("Name + jumper number required");
    const { error } = await supabase.from("players").insert({
      team_id: teamId,
      name: name.trim(),
      jumper_number: n,
      date_of_birth: dob || null,
    });
    if (error) return toast.error(error.message);
    setName("");
    setNum("");
    setDob("");
    load();
  }

  async function removePlayer(id: string) {
    const { error } = await supabase.from("players").delete().eq("id", id);
    if (error) return toast.error(error.message);
    load();
  }

  async function togglePlayerParents(p: Player, checked: boolean) {
    const { error } = await supabase
      .from("players")
      .update({ parents_enabled: checked })
      .eq("id", p.id);
    if (error) return toast.error(error.message);
    setPlayers((prev) => prev.map((x) => (x.id === p.id ? { ...x, parents_enabled: checked } : x)));
  }

  function copyPlayerCode(code: string) {
    navigator.clipboard.writeText(code);
    toast.success("Player code copied");
  }

  function daysUntil(iso: string | null) {
    if (!iso) return null;
    const ms = new Date(iso).getTime() - Date.now();
    return Math.max(0, Math.floor(ms / (1000 * 60 * 60 * 24)));
  }

  return (
    <AppShell title={team?.name || "Team"}>
      <div className="mb-4 flex justify-between">
        <Link to="/teams" className="text-sm text-muted-foreground hover:underline">
          ← All teams
        </Link>
        <Button asChild size="sm">
          <Link to="/matches/new" search={{ teamId }}>
            <Calendar className="h-4 w-4" /> New match
          </Link>
        </Button>
      </div>

      {team && (team.age_group || team.gender || team.colour) && (
        <Card className="mb-4 flex flex-wrap items-center gap-2 p-3 text-sm">
          {team.age_group && <Badge variant="secondary">{team.age_group}</Badge>}
          {team.gender && <Badge variant="outline">{team.gender}</Badge>}
          {team.colour && (
            <span className="inline-flex items-center gap-1">
              <span
                className="inline-block h-4 w-4 rounded-full border"
                style={{ backgroundColor: team.colour }}
              />
              {team.colour}
            </span>
          )}
          {isIndividual && (
            <Badge variant="outline" className="ml-auto">
              Individual — player data kept 12 months
            </Badge>
          )}
        </Card>
      )}

      {!isParent && (
      <Card className="mb-4 p-4">
        <h2 className="mb-3 font-semibold">Add player</h2>
        <form onSubmit={addPlayer} className="grid gap-2 sm:grid-cols-[80px_1fr_160px_auto]">
          <Input type="number" placeholder="#" value={num} onChange={(e) => setNum(e.target.value)} disabled={atLimit} />
          <Input placeholder="Player name" value={name} onChange={(e) => setName(e.target.value)} disabled={atLimit} />
          <Input type="date" placeholder="DOB" value={dob} onChange={(e) => setDob(e.target.value)} disabled={atLimit} />
          <Button type="submit" disabled={atLimit}><Plus className="h-4 w-4" /></Button>
        </form>
        {isIndividual && (
          atLimit ? (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded border border-primary/40 bg-primary/5 p-3 text-sm">
              <span>
                You've reached the {playerLimit}-player limit on the{" "}
                <span className="font-medium capitalize">{tier}</span> plan.
              </span>
              {tier !== "club" && (
                <Button asChild size="sm">
                  <Link to="/billing">Upgrade</Link>
                </Button>
              )}
            </div>
          ) : (
            <p className="mt-2 text-xs text-muted-foreground">
              Player limits depend on your plan — Starter: 2, Pro: 24, Club: unlimited.{" "}
              <Link to="/billing" className="underline">View plans</Link>
            </p>
          )
        )}
      </Card>
      )}

      {players.length === 0 ? (
        <p className="text-muted-foreground">No players yet.</p>
      ) : (
        <div className="space-y-2">
          {players.map((p) => {
            const days = daysUntil(p.expires_at);
            return (
              <Card key={p.id} className="flex flex-wrap items-center gap-3 p-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground font-bold">
                  {p.jumper_number}
                </div>
                <div className="flex-1 min-w-[140px]">
                  <div className="font-medium">{p.name}</div>
                  <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                    {p.date_of_birth && <span>DOB {p.date_of_birth}</span>}
                    {days !== null && <span>Expires in {days}d</span>}
                    {p.player_code && (
                      <span className="font-mono">code: {p.player_code}</span>
                    )}
                  </div>
                </div>
                {p.player_code && (
                  <Button
                    variant="ghost"
                    size="icon"
                    title="Copy player code"
                    onClick={() => copyPlayerCode(p.player_code!)}
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                )}
                {isClubAdmin && (
                  <label className="flex items-center gap-2 text-xs">
                    <span className="text-muted-foreground">Parents</span>
                    <Switch
                      checked={p.parents_enabled !== false}
                      onCheckedChange={(c) => togglePlayerParents(p, c)}
                    />
                  </label>
                )}
                {accountType === "individual" && canExport && (
                  <Button
                    variant="ghost"
                    size="icon"
                    title="Export PDF"
                    onClick={() =>
                      exportPlayerPdf({
                        id: p.id,
                        name: p.name,
                        jumper_number: p.jumper_number,
                        date_of_birth: p.date_of_birth,
                        team_name: team?.name,
                      })
                    }
                  >
                    <FileDown className="h-4 w-4" />
                  </Button>
                )}

                {!isParent && (
                  <Button variant="ghost" size="icon" onClick={() => removePlayer(p.id)}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
