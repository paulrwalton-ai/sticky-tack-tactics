import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { zodValidator } from "@tanstack/zod-adapter";
import { AppShell } from "@/components/app-shell";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { FIELD_POSITIONS } from "@/lib/positions";

const search = z.object({ teamId: z.string().optional() });

export const Route = createFileRoute("/matches/new")({
  validateSearch: zodValidator(search),
  component: NewMatch,
});

interface Team {
  id: string;
  name: string;
}
interface Player {
  id: string;
  name: string;
  jumper_number: number;
}

function NewMatch() {
  const { teamId: initialTeamId } = Route.useSearch();
  const navigate = useNavigate();
  const [teams, setTeams] = useState<Team[]>([]);
  const [teamId, setTeamId] = useState<string>(initialTeamId ?? "");
  const [players, setPlayers] = useState<Player[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [opponent, setOpponent] = useState("");
  const [venue, setVenue] = useState("");
  const [playedAt, setPlayedAt] = useState(() => {
    const d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 16);
  });
  const [onField, setOnField] = useState(18);
  const [onBench, setOnBench] = useState(4);
  const [quarterMin, setQuarterMin] = useState(20);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabase
      .from("teams")
      .select("id,name")
      .order("created_at")
      .then(({ data }) => {
        setTeams(data ?? []);
        if (!teamId && data && data.length > 0) setTeamId(data[0].id);
      });
  }, []);

  useEffect(() => {
    if (!teamId) return;
    supabase
      .from("players")
      .select("id,name,jumper_number")
      .eq("team_id", teamId)
      .eq("active", true)
      .order("jumper_number")
      .then(({ data }) => {
        const list = data ?? [];
        setPlayers(list);
        setSelected(new Set(list.map((p) => p.id)));
      });
  }, [teamId]);

  function toggle(id: string) {
    const s = new Set(selected);
    if (s.has(id)) s.delete(id);
    else s.add(id);
    setSelected(s);
  }

  async function create() {
    if (!teamId || selected.size === 0) return toast.error("Pick a team and players");
    setBusy(true);
    const { data: match, error } = await supabase
      .from("matches")
      .insert({
        team_id: teamId,
        opponent,
        venue,
        played_at: new Date(playedAt).toISOString(),
        players_on_field: onField,
        players_on_bench: onBench,
        quarter_length_seconds: quarterMin * 60,
      })
      .select("id")
      .single();
    if (error || !match) {
      setBusy(false);
      return toast.error(error?.message ?? "Failed");
    }
    // assign first N selected players to field positions, rest to bench
    const ids = Array.from(selected);
    const inserts = ids.map((pid, i) => {
      if (i < onField) {
        const pos = FIELD_POSITIONS[i % FIELD_POSITIONS.length];
        return {
          match_id: match.id,
          player_id: pid,
          location: "field" as const,
          position_key: pos.key,
        };
      }
      return { match_id: match.id, player_id: pid, location: "bench" as const };
    });
    const { error: e2 } = await supabase.from("match_players").insert(inserts);
    if (e2) {
      setBusy(false);
      return toast.error(e2.message);
    }
    navigate({ to: "/matches/$matchId", params: { matchId: match.id } });
  }

  return (
    <AppShell title="New match">
      <Card className="space-y-4 p-4">
        <div>
          <Label>Team</Label>
          <Select value={teamId} onValueChange={setTeamId}>
            <SelectTrigger>
              <SelectValue placeholder="Choose team" />
            </SelectTrigger>
            <SelectContent>
              {teams.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label>Opponent</Label>
            <Input value={opponent} onChange={(e) => setOpponent(e.target.value)} />
          </div>
          <div>
            <Label>Venue</Label>
            <Input value={venue} onChange={(e) => setVenue(e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <Label>Date &amp; time</Label>
            <Input type="datetime-local" value={playedAt} onChange={(e) => setPlayedAt(e.target.value)} />
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <Label>On field</Label>
            <Input
              type="number"
              value={onField}
              onChange={(e) => setOnField(parseInt(e.target.value) || 0)}
            />
          </div>
          <div>
            <Label>On bench</Label>
            <Input
              type="number"
              value={onBench}
              onChange={(e) => setOnBench(parseInt(e.target.value) || 0)}
            />
          </div>
          <div>
            <Label>Quarter (min)</Label>
            <Input
              type="number"
              value={quarterMin}
              onChange={(e) => setQuarterMin(parseInt(e.target.value) || 0)}
            />
          </div>
        </div>

        {players.length > 0 && (
          <div>
            <Label>Available players ({selected.size}/{players.length})</Label>
            <div className="mt-2 grid gap-1 sm:grid-cols-2">
              {players.map((p) => (
                <label
                  key={p.id}
                  className="flex items-center gap-2 rounded border p-2 hover:bg-accent"
                >
                  <Checkbox checked={selected.has(p.id)} onCheckedChange={() => toggle(p.id)} />
                  <span className="font-mono text-sm">#{p.jumper_number}</span>
                  <span>{p.name}</span>
                </label>
              ))}
            </div>
          </div>
        )}

        <Button onClick={create} disabled={busy} className="w-full">
          {busy ? "Creating…" : "Start match"}
        </Button>
      </Card>
    </AppShell>
  );
}
