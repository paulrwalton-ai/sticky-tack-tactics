import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Video, ChevronRight } from "lucide-react";

export function ClubVideoReview({ teamIds }: { teamIds: string[] }) {
  const [rows, setRows] = useState<any[]>([]);
  const key = teamIds.join(",");
  useEffect(() => {
    if (!teamIds.length) return setRows([]);
    (async () => {
      const { data: ms } = await supabase.from("matches").select("id,opponent,played_at,team_id").in("team_id", teamIds);
      const ids = (ms ?? []).map((m) => m.id);
      if (!ids.length) return setRows([]);
      const { data: vs } = await supabase
        .from("match_videos")
        .select("id,match_id,file_name,created_at")
        .in("match_id", ids)
        .order("created_at", { ascending: false });
      const { data: tags } = await supabase.from("stat_events").select("video_id").in("match_id", ids).not("video_id", "is", null);
      const counts: Record<string, number> = {};
      for (const t of tags ?? []) counts[t.video_id!] = (counts[t.video_id!] ?? 0) + 1;
      const byId = Object.fromEntries((ms ?? []).map((m) => [m.id, m]));
      setRows((vs ?? []).map((v) => ({ ...v, match: byId[v.match_id], tags: counts[v.id] ?? 0 })));
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return (
    <Card className="mb-4 p-4">
      <h2 className="mb-3 flex items-center gap-2 font-semibold">
        <Video className="h-4 w-4" /> Video review
      </h2>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">No match videos uploaded yet.</p>
      ) : (
        <div className="space-y-2">
          {rows.map((r) => (
            <Link
              key={r.id}
              to="/matches/$matchId/video"
              params={{ matchId: r.match_id }}
              className="flex items-center justify-between rounded border p-2 hover:bg-muted"
            >
              <div>
                <div className="font-medium">vs {r.match?.opponent}</div>
                <div className="text-xs text-muted-foreground">
                  {r.file_name ?? "Video"} · {r.tags} tags · uploaded {new Date(r.created_at).toLocaleDateString()}
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </Link>
          ))}
        </div>
      )}
    </Card>
  );
}
