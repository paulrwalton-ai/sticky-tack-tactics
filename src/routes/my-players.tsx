import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/lib/auth";
import { useSubscription } from "@/hooks/useSubscription";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { ChevronRight } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/my-players")({
  component: MyPlayersPage,
});

interface LinkedPlayer {
  id: string;
  player_id: string;
  player: {
    id: string;
    name: string;
    jumper_number: number;
    teams: { name: string } | null;
  } | null;
}

function MyPlayersPage() {
  const { user, loading: authLoading } = useAuth();
  const { isParent, loading: subLoading } = useSubscription();
  const navigate = useNavigate();
  const [linked, setLinked] = useState<LinkedPlayer[]>([]);
  const [loading, setLoading] = useState(true);

  // If not a parent account, send them back to /teams
  useEffect(() => {
    if (!authLoading && !subLoading && user && !isParent) {
      navigate({ to: "/teams", replace: true });
    }
  }, [authLoading, subLoading, user, isParent, navigate]);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data, error } = await supabase
        .from("player_parents")
        .select("id,player_id,player:players(id,name,jumper_number,teams(name))")
        .eq("user_id", user.id);
      if (error) toast.error(error.message);
      else setLinked((data ?? []) as any);
      setLoading(false);
    })();
  }, [user]);

  if (authLoading || subLoading || loading) {
    return (
      <AppShell title="My Players">
        <p className="text-muted-foreground">Loading…</p>
      </AppShell>
    );
  }

  return (
    <AppShell title="My Players">
      <Card className="mb-4 p-4">
        <h2 className="mb-2 font-semibold">My players</h2>
        <p className="text-xs text-muted-foreground">
          Tap a player to view stats or record stats for a live match.
        </p>
      </Card>
      {linked.length === 0 ? (
        <p className="text-muted-foreground">No players linked yet.</p>
      ) : (
        <div className="space-y-2">
          {linked.map((lp) => lp.player && (
            <Link key={lp.id} to="/players/$playerId" params={{ playerId: lp.player.id }}>
              <Card className="flex items-center justify-between p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary font-bold text-primary-foreground">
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
    </AppShell>
  );
}
