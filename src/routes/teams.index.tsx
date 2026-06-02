import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/lib/auth";
import { useSubscription } from "@/hooks/useSubscription";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Plus, ChevronRight, Trash2, Users } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/teams/")({
  component: TeamsPage,
});

interface Team {
  id: string;
  name: string;
  club_id: string | null;
  age_group: string | null;
  gender: string | null;
  colour: string | null;
}

interface LinkedPlayer {
  id: string;
  player_id: string;
  player: { id: string; name: string; jumper_number: number; teams: { name: string } | null } | null;
}

function TeamsPage() {
  const { user, accountType, clubs } = useAuth();
  const { tier, teamLimit, isParent, loading: subLoading } = useSubscription();
  const [teams, setTeams] = useState<Team[]>([]);
  const [linkedPlayers, setLinkedPlayers] = useState<LinkedPlayer[]>([]);
  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  const [gender, setGender] = useState("");
  const [colour, setColour] = useState("");
  const [loading, setLoading] = useState(true);

  async function load() {
    const [{ data, error }, { data: links }] = await Promise.all([
      supabase
        .from("teams")
        .select("id,name,club_id,age_group,gender,colour")
        .order("created_at"),
      supabase
        .from("player_parents")
        .select("id,player_id,player:players(id,name,jumper_number,teams(name))")
        .eq("user_id", user?.id ?? ""),
    ]);
    if (error) toast.error(error.message);
    else setTeams((data ?? []) as Team[]);
    setLinkedPlayers((links ?? []) as any);
    setLoading(false);
  }

  useEffect(() => {
    if (user) load();
  }, [user]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !user) return;
    const { error } = await supabase.from("teams").insert({
      name: name.trim(),
      owner_id: user.id,
      age_group: age.trim() || null,
      gender: gender.trim() || null,
      colour: colour.trim() || null,
    });
    if (error) return toast.error(error.message);
    setName("");
    setAge("");
    setGender("");
    setColour("");
    load();
  }

  async function remove(id: string) {
    if (!confirm("Delete this team and all its data?")) return;
    const { error } = await supabase.from("teams").delete().eq("id", id);
    if (error) return toast.error(error.message);
    load();
  }

  const personalTeams = teams.filter((t) => !t.club_id);
  const clubTeams = teams.filter((t) => t.club_id);

  if (subLoading || loading) {
    return (
      <AppShell title="Loading…">
        <p className="text-muted-foreground">Loading…</p>
      </AppShell>
    );
  }

  return (
    <AppShell title={isParent ? "My Players" : "My Teams"}>
      {isParent ? (
        <>
          <Card className="mb-4 p-4">
            <h2 className="mb-2 font-semibold">My players</h2>
            <p className="text-xs text-muted-foreground">
              Tap a player to view stats or record stats for a live match.
            </p>
          </Card>
          {loading ? (
            <p className="text-muted-foreground">Loading…</p>
          ) : linkedPlayers.length === 0 ? (
            <p className="text-muted-foreground">No players linked yet.</p>
          ) : (
            <div className="space-y-2">
              {linkedPlayers.map((lp) => lp.player && (
                <Link key={lp.id} to="/players/$playerId" params={{ playerId: lp.player.id }}>
                  <Card className="flex items-center justify-between p-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground font-bold">
                        {lp.player.jumper_number}
                      </div>
                      <div>
                        <div className="font-medium">{lp.player.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {lp.player.teams?.name ?? "Team"}
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </>
      ) : (
        <>
          {clubs.length > 0 && (
            <Card className="mb-4 p-4">
              <h2 className="mb-2 font-semibold">Clubs</h2>
              <div className="space-y-2">
                {clubs.map((c) => (
                  <Link
                    key={c.club_id}
                    to="/clubs/$clubId"
                    params={{ clubId: c.club_id }}
                    className="flex items-center justify-between rounded border p-2 hover:bg-muted"
                  >
                    <div className="flex items-center gap-2">
                      <Users className="h-4 w-4 text-primary" />
                      <span className="font-medium">{c.name}</span>
                      <Badge variant="outline">{c.role}</Badge>
                    </div>
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  </Link>
                ))}
              </div>
            </Card>
          )}

          {accountType === "individual" && personalTeams.length >= teamLimit ? (
            <Card className="mb-4 p-4 text-sm">
              <p className="mb-2 text-muted-foreground">
                You've reached the {teamLimit}-team limit on the{" "}
                <span className="font-medium capitalize">{tier}</span> plan.
              </p>
              {tier !== "club" && (
                <Button asChild size="sm">
                  <Link to="/billing">Upgrade to add more teams</Link>
                </Button>
              )}
            </Card>
          ) : (
            <Card className="mb-4 p-4">
              <h2 className="mb-3 font-semibold">New personal team</h2>
              <form onSubmit={add} className="grid gap-2 sm:grid-cols-[1fr_120px_120px_120px_auto]">
                <Input placeholder="Team name" value={name} onChange={(e) => setName(e.target.value)} />
                <Input placeholder="Age group" value={age} onChange={(e) => setAge(e.target.value)} />
                <Input placeholder="Gender" value={gender} onChange={(e) => setGender(e.target.value)} />
                <Input placeholder="Colour" value={colour} onChange={(e) => setColour(e.target.value)} />
                <Button type="submit"><Plus className="h-4 w-4" /></Button>
              </form>
            </Card>
          )}

          {loading ? (
            <p className="text-muted-foreground">Loading…</p>
          ) : teams.length === 0 ? (
            <p className="text-muted-foreground">No teams yet — create one above.</p>
          ) : (
            <>
              {personalTeams.length > 0 && (
                <div className="mb-4">
                  <h3 className="mb-2 text-xs font-semibold uppercase text-muted-foreground">
                    Personal
                  </h3>
                  <div className="space-y-2">
                    {personalTeams.map((t) => (
                      <TeamRow key={t.id} team={t} onRemove={remove} />
                    ))}
                  </div>
                </div>
              )}
              {clubTeams.length > 0 && (
                <div>
                  <h3 className="mb-2 text-xs font-semibold uppercase text-muted-foreground">
                    Club teams
                  </h3>
                  <div className="space-y-2">
                    {clubTeams.map((t) => (
                      <TeamRow key={t.id} team={t} onRemove={remove} />
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </>
      )}
    </AppShell>
  );
}

function TeamRow({ team, onRemove }: { team: Team; onRemove: (id: string) => void }) {
  return (
    <Card className="flex items-center justify-between p-4">
      <Link
        to="/teams/$teamId"
        params={{ teamId: team.id }}
        className="flex flex-1 items-center justify-between"
      >
        <div>
          <div className="font-medium">{team.name}</div>
          <div className="flex gap-2 text-xs text-muted-foreground">
            {team.age_group && <span>{team.age_group}</span>}
            {team.gender && <span>{team.gender}</span>}
            {team.colour && (
              <span className="inline-flex items-center gap-1">
                <span
                  className="inline-block h-3 w-3 rounded-full border"
                  style={{ backgroundColor: team.colour }}
                />
                {team.colour}
              </span>
            )}
          </div>
        </div>
        <ChevronRight className="h-4 w-4 text-muted-foreground" />
      </Link>
      <Button variant="ghost" size="icon" onClick={() => onRemove(team.id)} className="ml-2">
        <Trash2 className="h-4 w-4 text-destructive" />
      </Button>
    </Card>
  );
}
