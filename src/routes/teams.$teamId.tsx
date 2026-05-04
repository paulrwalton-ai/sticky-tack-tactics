import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Plus, Trash2, Calendar } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/teams/$teamId")({
  component: TeamDetail,
});

interface Player {
  id: string;
  name: string;
  jumper_number: number;
  active: boolean;
}

function TeamDetail() {
  const { teamId } = Route.useParams();
  const [teamName, setTeamName] = useState("");
  const [players, setPlayers] = useState<Player[]>([]);
  const [name, setName] = useState("");
  const [num, setNum] = useState("");

  async function load() {
    const [{ data: team }, { data: pl }] = await Promise.all([
      supabase.from("teams").select("name").eq("id", teamId).single(),
      supabase
        .from("players")
        .select("id,name,jumper_number,active")
        .eq("team_id", teamId)
        .order("jumper_number"),
    ]);
    if (team) setTeamName(team.name);
    setPlayers(pl ?? []);
  }

  useEffect(() => {
    load();
  }, [teamId]);

  async function addPlayer(e: React.FormEvent) {
    e.preventDefault();
    const n = parseInt(num);
    if (!name.trim() || isNaN(n)) return toast.error("Name + jumper number required");
    const { error } = await supabase
      .from("players")
      .insert({ team_id: teamId, name: name.trim(), jumper_number: n });
    if (error) return toast.error(error.message);
    setName("");
    setNum("");
    load();
  }

  async function removePlayer(id: string) {
    const { error } = await supabase.from("players").delete().eq("id", id);
    if (error) return toast.error(error.message);
    load();
  }

  return (
    <AppShell title={teamName || "Team"}>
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

      <Card className="mb-4 p-4">
        <h2 className="mb-3 font-semibold">Add player</h2>
        <form onSubmit={addPlayer} className="flex gap-2">
          <Input
            type="number"
            placeholder="#"
            className="w-20"
            value={num}
            onChange={(e) => setNum(e.target.value)}
          />
          <Input placeholder="Player name" value={name} onChange={(e) => setName(e.target.value)} />
          <Button type="submit">
            <Plus className="h-4 w-4" />
          </Button>
        </form>
      </Card>

      {players.length === 0 ? (
        <p className="text-muted-foreground">No players yet.</p>
      ) : (
        <div className="space-y-2">
          {players.map((p) => (
            <Card key={p.id} className="flex items-center gap-3 p-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground font-bold">
                {p.jumper_number}
              </div>
              <span className="flex-1 font-medium">{p.name}</span>
              <Button variant="ghost" size="icon" onClick={() => removePlayer(p.id)}>
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </Card>
          ))}
        </div>
      )}
    </AppShell>
  );
}
