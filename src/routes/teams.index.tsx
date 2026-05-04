import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Plus, ChevronRight, Trash2 } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/teams/")({
  component: TeamsPage,
});

interface Team {
  id: string;
  name: string;
}

function TeamsPage() {
  const { user } = useAuth();
  const [teams, setTeams] = useState<Team[]>([]);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(true);

  async function load() {
    const { data, error } = await supabase.from("teams").select("id,name").order("created_at");
    if (error) toast.error(error.message);
    else setTeams(data ?? []);
    setLoading(false);
  }

  useEffect(() => {
    if (user) load();
  }, [user]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !user) return;
    const { error } = await supabase.from("teams").insert({ name: name.trim(), owner_id: user.id });
    if (error) return toast.error(error.message);
    setName("");
    load();
  }

  async function remove(id: string) {
    if (!confirm("Delete this team and all its data?")) return;
    const { error } = await supabase.from("teams").delete().eq("id", id);
    if (error) return toast.error(error.message);
    load();
  }

  return (
    <AppShell title="My Teams">
      <Card className="mb-4 p-4">
        <form onSubmit={add} className="flex gap-2">
          <Input
            placeholder="New team name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Button type="submit">
            <Plus className="h-4 w-4" /> Add
          </Button>
        </form>
      </Card>
      {loading ? (
        <p className="text-muted-foreground">Loading…</p>
      ) : teams.length === 0 ? (
        <p className="text-muted-foreground">No teams yet — create one above.</p>
      ) : (
        <div className="space-y-2">
          {teams.map((t) => (
            <Card key={t.id} className="flex items-center justify-between p-4">
              <Link
                to="/teams/$teamId"
                params={{ teamId: t.id }}
                className="flex flex-1 items-center justify-between"
              >
                <span className="font-medium">{t.name}</span>
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              </Link>
              <Button variant="ghost" size="icon" onClick={() => remove(t.id)} className="ml-2">
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </Card>
          ))}
        </div>
      )}
    </AppShell>
  );
}
