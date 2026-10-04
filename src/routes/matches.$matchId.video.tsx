import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as tus from "tus-js-client";
import { AppShell } from "@/components/app-shell";
import { supabase } from "@/integrations/supabase/client";
import { useSubscription } from "@/hooks/useSubscription";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Upload, Trash2, Flag, Pencil, X } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/matches/$matchId/video")({
  head: () => ({
    meta: [
      { title: "Match video tagging — Bench'd" },
      { name: "description", content: "Upload match footage and tag stats on the video timeline." },
      { property: "og:title", content: "Match video tagging — Bench'd" },
      { property: "og:description", content: "Upload match footage and tag stats on the video timeline." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: VideoPage,
});

type StatType = "possession" | "kick" | "handball" | "mark" | "tackle" | "behind" | "goal";
const STATS: { key: StatType; label: string }[] = [
  { key: "kick", label: "Kick" },
  { key: "handball", label: "Handball" },
  { key: "mark", label: "Mark" },
  { key: "tackle", label: "Tackle" },
  { key: "possession", label: "Possession" },
  { key: "behind", label: "Behind" },
  { key: "goal", label: "Goal" },
];

interface Tag {
  id: string;
  player_id: string;
  stat: StatType;
  quarter: number;
  game_clock_seconds: number;
  video_id: string | null;
  video_seconds: number | null;
  source: string;
  created_by: string | null;
  edited_by: string | null;
}

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

function VideoPage() {
  const { matchId } = Route.useParams();
  const { isParent } = useSubscription();
  const [match, setMatch] = useState<any>(null);
  const [players, setPlayers] = useState<{ id: string; name: string; jumper_number: number }[]>([]);
  const [videos, setVideos] = useState<any[]>([]);
  const [videoId, setVideoId] = useState<string | null>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [tags, setTags] = useState<Tag[]>([]);
  const [canManage, setCanManage] = useState(false);
  const [myPlayers, setMyPlayers] = useState<string[]>([]);
  const [uid, setUid] = useState<string | null>(null);
  const [playerId, setPlayerId] = useState<string>("");
  const [filterPlayer, setFilterPlayer] = useState("all");
  const [filterStat, setFilterStat] = useState("all");
  const [progress, setProgress] = useState<number | null>(null);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [editing, setEditing] = useState<Tag | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const video = videos.find((v) => v.id === videoId);
  const offsets: Record<string, number> = video?.quarter_offsets ?? {};

  const load = useCallback(async () => {
    const [{ data: m }, { data: mp }, { data: vs }, { data: ev }, { data: u }] = await Promise.all([
      supabase.from("matches").select("*").eq("id", matchId).maybeSingle(),
      supabase.from("match_players").select("player:players(id,name,jumper_number)").eq("match_id", matchId),
      supabase.from("match_videos").select("*").eq("match_id", matchId).order("created_at"),
      supabase
        .from("stat_events")
        .select("id,player_id,stat,quarter,game_clock_seconds,video_id,video_seconds,source,created_by,edited_by")
        .eq("match_id", matchId),
      supabase.auth.getUser(),
    ]);
    setMatch(m);
    setPlayers(((mp ?? []) as any[]).map((r) => r.player).filter(Boolean).sort((a, b) => a.jumper_number - b.jumper_number));
    setVideos(vs ?? []);
    setVideoId((cur) => cur ?? vs?.[0]?.id ?? null);
    setTags((ev ?? []) as Tag[]);
    setUid(u.user?.id ?? null);
    if (m) {
      const { data: cm } = await supabase.rpc("can_manage_team", { _team_id: m.team_id });
      setCanManage(!!cm);
    }
    if (u.user) {
      const { data: pp } = await supabase.from("player_parents").select("player_id").eq("user_id", u.user.id);
      setMyPlayers((pp ?? []).map((r) => r.player_id));
    }
  }, [matchId]);

  useEffect(() => {
    load();
  }, [load]);

  // live sync with the match board / stats portal
  useEffect(() => {
    const ch = supabase
      .channel(`video-stats-${matchId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "stat_events", filter: `match_id=eq.${matchId}` }, () => load())
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [matchId, load]);

  useEffect(() => {
    if (!video) return setSrc(null);
    supabase.storage
      .from("match-videos")
      .createSignedUrl(video.storage_path, 60 * 60 * 6)
      .then(({ data, error }) => {
        if (error) toast.error(error.message);
        setSrc(data?.signedUrl ?? null);
      });
  }, [video?.storage_path]);

  // Map between video time and game time using quarter start offsets
  const toGame = (vs: number) => {
    let q = 1;
    for (let i = 1; i <= 4; i++) if (offsets[i] != null && vs >= offsets[i]) q = i;
    const start = offsets[q] ?? 0;
    return { quarter: q, clock: Math.max(0, Math.round(vs - start)) };
  };
  const toVideo = (t: Tag): number | null => {
    if (t.video_id === videoId && t.video_seconds != null) return t.video_seconds;
    if (offsets[t.quarter] != null) return offsets[t.quarter] + t.game_clock_seconds;
    return null;
  };

  const canTagPlayer = (pid: string) => canManage || myPlayers.includes(pid);
  const canEditTag = (t: Tag) => canManage || (t.created_by === uid && myPlayers.includes(t.player_id));
  const tagPlayers = players.filter((p) => canTagPlayer(p.id));

  async function upload(file: File) {
    if (!match) return;
    const { data: sess } = await supabase.auth.getSession();
    const token = sess.session?.access_token;
    if (!token) return toast.error("Please sign in again");
    const ext = file.name.split(".").pop() ?? "mp4";
    const path = `${match.team_id}/${matchId}/${crypto.randomUUID()}.${ext}`;
    setProgress(0);
    await new Promise<void>((resolve) => {
      const up = new tus.Upload(file, {
        endpoint: `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/upload/resumable`,
        retryDelays: [0, 3000, 5000, 10000, 20000],
        headers: { authorization: `Bearer ${token}`, "x-upsert": "false" },
        uploadDataDuringCreation: true,
        removeFingerprintOnSuccess: true,
        metadata: { bucketName: "match-videos", objectName: path, contentType: file.type || "video/mp4", cacheControl: "3600" },
        chunkSize: 6 * 1024 * 1024,
        onError: (e) => {
          toast.error(`Upload failed: ${e.message}`);
          setProgress(null);
          resolve();
        },
        onProgress: (sent, total) => setProgress(Math.round((sent / total) * 100)),
        onSuccess: async () => {
          const { data, error } = await supabase
            .from("match_videos")
            .insert({ match_id: matchId, storage_path: path, file_name: file.name })
            .select()
            .single();
          if (error) toast.error(error.message);
          else {
            toast.success("Video uploaded");
            setVideoId(data.id);
          }
          setProgress(null);
          await load();
          resolve();
        },
      });
      up.findPreviousUploads().then((prev) => {
        if (prev.length) up.resumeFromPreviousUpload(prev[0]);
        up.start();
      });
    });
  }

  async function tag(stat: StatType) {
    if (!videoId) return;
    if (!playerId) return toast.error("Pick a player first");
    const vs = videoRef.current?.currentTime ?? 0;
    const g = toGame(vs);
    const { error } = await supabase.from("stat_events").insert({
      match_id: matchId,
      player_id: playerId,
      stat,
      delta: 1,
      quarter: g.quarter,
      game_clock_seconds: g.clock,
      video_id: videoId,
      video_seconds: vs,
      source: isParent ? "parent" : "club",
    });
    if (error) toast.error(error.message);
    else {
      toast.success(`${stat} @ ${fmt(vs)}`);
      load();
    }
  }

  async function setQuarterStart(q: number) {
    if (!video) return;
    const next = { ...offsets, [q]: videoRef.current?.currentTime ?? 0 };
    const { error } = await supabase.from("match_videos").update({ quarter_offsets: next }).eq("id", video.id);
    if (error) return toast.error(error.message);
    toast.success(`Q${q} start set`);
    load();
  }

  async function saveEdit(t: Tag) {
    const g = t.video_seconds != null ? toGame(t.video_seconds) : { quarter: t.quarter, clock: t.game_clock_seconds };
    const { error } = await supabase
      .from("stat_events")
      .update({
        player_id: t.player_id,
        stat: t.stat,
        video_seconds: t.video_seconds,
        video_id: t.video_id ?? videoId,
        quarter: g.quarter,
        game_clock_seconds: g.clock,
      })
      .eq("id", t.id);
    if (error) return toast.error(error.message);
    toast.success("Tag updated");
    setEditing(null);
    load();
  }

  async function removeTag(id: string) {
    const { error } = await supabase.from("stat_events").delete().eq("id", id);
    if (error) return toast.error(error.message);
    load();
  }

  async function removeVideo() {
    if (!video || !confirm("Delete this video? Tags stay on the match.")) return;
    await supabase.storage.from("match-videos").remove([video.storage_path]);
    await supabase.from("match_videos").delete().eq("id", video.id);
    setVideoId(null);
    load();
  }

  const nameOf = useMemo(() => Object.fromEntries(players.map((p) => [p.id, `#${p.jumper_number} ${p.name}`])), [players]);
  const placed = tags
    .map((t) => ({ t, at: toVideo(t) }))
    .filter((x) => (filterPlayer === "all" || x.t.player_id === filterPlayer) && (filterStat === "all" || x.t.stat === filterStat));
  const onTimeline = placed.filter((x) => x.at != null).sort((a, b) => a.at! - b.at!);
  const unplaced = placed.filter((x) => x.at == null).length;

  if (!match) return <AppShell title="Video"><p>Loading…</p></AppShell>;

  const seek = (s: number) => {
    if (videoRef.current) videoRef.current.currentTime = s;
  };

  return (
    <AppShell title={`Video · vs ${match.opponent}`}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm">
        <Link to={isParent ? "/matches/$matchId/stats" : "/matches/$matchId"} params={{ matchId }} className="text-muted-foreground hover:underline">
          ← Back to match
        </Link>
        <div className="flex items-center gap-2">
          {videos.length > 1 && (
            <Select value={videoId ?? ""} onValueChange={setVideoId}>
              <SelectTrigger className="h-8 w-48"><SelectValue placeholder="Video" /></SelectTrigger>
              <SelectContent>
                {videos.map((v, i) => (
                  <SelectItem key={v.id} value={v.id}>{v.file_name ?? `Video ${i + 1}`}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          {canManage && (
            <>
              <input
                ref={fileRef}
                type="file"
                accept="video/mp4,video/quicktime,video/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) upload(f);
                  e.target.value = "";
                }}
              />
              <Button size="sm" onClick={() => fileRef.current?.click()} disabled={progress != null}>
                <Upload className="mr-1 h-4 w-4" /> Upload video
              </Button>
              {video && (
                <Button size="sm" variant="ghost" onClick={removeVideo} aria-label="Delete video">
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              )}
            </>
          )}
        </div>
      </div>

      {progress != null && (
        <Card className="mb-3 p-3">
          <div className="mb-1 text-sm">Uploading… {progress}% (keep this page open — it will resume if the connection drops)</div>
          <Progress value={progress} />
        </Card>
      )}

      {!video ? (
        <Card className="p-6 text-center text-sm text-muted-foreground">
          {canManage ? "Upload a recording of this match to start tagging." : "No video has been uploaded for this match yet."}
        </Card>
      ) : (
        <>
          <Card className="mb-3 overflow-hidden">
            {src ? (
              <video
                ref={videoRef}
                src={src}
                controls
                playsInline
                className="aspect-video w-full bg-foreground"
                onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
                onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
              />
            ) : (
              <div className="p-6 text-sm">Loading video…</div>
            )}
            {/* Timeline */}
            <div className="relative h-8 border-t bg-muted" onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              if (duration) seek(((e.clientX - r.left) / r.width) * duration);
            }}>
              {duration > 0 && (
                <>
                  <div className="absolute top-0 h-full w-0.5 bg-foreground" style={{ left: `${(time / duration) * 100}%` }} />
                  {Object.entries(offsets).map(([q, s]) => (
                    <div key={q} className="absolute top-0 h-full border-l-2 border-dashed border-primary text-[9px] text-primary" style={{ left: `${(s / duration) * 100}%` }}>
                      Q{q}
                    </div>
                  ))}
                  {onTimeline.map(({ t, at }) => (
                    <button
                      key={t.id}
                      title={`${nameOf[t.player_id] ?? ""} ${t.stat} @ ${fmt(at!)}`}
                      onClick={(e) => { e.stopPropagation(); seek(at!); }}
                      className={`absolute top-2 h-4 w-1.5 -translate-x-1/2 rounded ${t.stat === "goal" ? "bg-primary" : t.stat === "behind" ? "bg-accent-foreground" : t.video_id ? "bg-secondary-foreground" : "bg-muted-foreground"}`}
                      style={{ left: `${(at! / duration) * 100}%` }}
                    />
                  ))}
                </>
              )}
            </div>
          </Card>

          {canManage && (
            <Card className="mb-3 p-3">
              <div className="mb-2 text-xs text-muted-foreground">
                Line up the video with the game clock: pause at the first bounce of each quarter and tap its button. Live stats then appear on the timeline.
              </div>
              <div className="flex flex-wrap gap-2">
                {[1, 2, 3, 4].map((q) => (
                  <Button key={q} size="sm" variant={offsets[q] != null ? "secondary" : "outline"} onClick={() => setQuarterStart(q)}>
                    <Flag className="mr-1 h-3 w-3" /> Q{q} start{offsets[q] != null ? ` · ${fmt(offsets[q])}` : ""}
                  </Button>
                ))}
              </div>
            </Card>
          )}

          {tagPlayers.length > 0 && (
            <Card className="mb-3 p-3">
              <div className="mb-2 flex items-center gap-2">
                <span className="text-sm font-medium">Tag at {fmt(time)}</span>
                <Select value={playerId} onValueChange={setPlayerId}>
                  <SelectTrigger className="h-8 flex-1"><SelectValue placeholder="Choose player" /></SelectTrigger>
                  <SelectContent>
                    {tagPlayers.map((p) => (
                      <SelectItem key={p.id} value={p.id}>#{p.jumper_number} {p.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
                {STATS.map((s) => (
                  <Button key={s.key} size="sm" variant={s.key === "goal" ? "default" : "secondary"} onClick={() => tag(s.key)}>
                    {s.label}
                  </Button>
                ))}
              </div>
            </Card>
          )}
        </>
      )}

      <Card className="p-3">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <h2 className="mr-auto font-semibold">Tags ({onTimeline.length})</h2>
          <Select value={filterPlayer} onValueChange={setFilterPlayer}>
            <SelectTrigger className="h-8 w-40"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All players</SelectItem>
              {players.map((p) => <SelectItem key={p.id} value={p.id}>#{p.jumper_number} {p.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={filterStat} onValueChange={setFilterStat}>
            <SelectTrigger className="h-8 w-32"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All stats</SelectItem>
              {STATS.map((s) => <SelectItem key={s.key} value={s.key}>{s.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        {unplaced > 0 && (
          <p className="mb-2 text-xs text-muted-foreground">{unplaced} live stats aren't on the timeline yet — set quarter start points to line them up.</p>
        )}
        <div className="max-h-96 space-y-1 overflow-y-auto">
          {onTimeline.map(({ t, at }) =>
            editing?.id === t.id ? (
              <div key={t.id} className="flex flex-wrap items-center gap-2 rounded border p-2">
                <Select value={editing.player_id} onValueChange={(v) => setEditing({ ...editing, player_id: v })}>
                  <SelectTrigger className="h-8 w-40"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(canManage ? players : tagPlayers).map((p) => <SelectItem key={p.id} value={p.id}>#{p.jumper_number} {p.name}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Select value={editing.stat} onValueChange={(v) => setEditing({ ...editing, stat: v as StatType })}>
                  <SelectTrigger className="h-8 w-32"><SelectValue /></SelectTrigger>
                  <SelectContent>{STATS.map((s) => <SelectItem key={s.key} value={s.key}>{s.label}</SelectItem>)}</SelectContent>
                </Select>
                <Button size="sm" variant="outline" onClick={() => setEditing({ ...editing, video_seconds: videoRef.current?.currentTime ?? at, video_id: videoId })}>
                  Use current time ({fmt(editing.video_seconds ?? at ?? 0)})
                </Button>
                <Button size="sm" onClick={() => saveEdit(editing)}>Save</Button>
                <Button size="sm" variant="ghost" onClick={() => setEditing(null)}><X className="h-4 w-4" /></Button>
              </div>
            ) : (
              <div key={t.id} className="flex items-center gap-2 rounded px-2 py-1 text-sm hover:bg-muted">
                <button className="font-mono text-xs text-primary hover:underline" onClick={() => seek(at!)}>{fmt(at!)}</button>
                <span className="flex-1 truncate">{nameOf[t.player_id] ?? "Player"} — <span className="capitalize">{t.stat}</span></span>
                <Badge variant="outline" className="text-[10px]">
                  {t.source === "parent" ? "parent" : t.video_id ? "video" : "live"}{t.edited_by ? " · edited" : ""}
                </Badge>
                {canEditTag(t) && (
                  <>
                    <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setEditing({ ...t, video_seconds: at })} aria-label="Edit tag">
                      <Pencil className="h-3 w-3" />
                    </Button>
                    <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => removeTag(t.id)} aria-label="Delete tag">
                      <Trash2 className="h-3 w-3 text-destructive" />
                    </Button>
                  </>
                )}
              </div>
            )
          )}
        </div>
      </Card>
    </AppShell>
  );
}
