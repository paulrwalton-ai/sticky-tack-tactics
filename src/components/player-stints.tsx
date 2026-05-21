import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { positionLabel } from "@/lib/positions";

interface Rotation {
  id: string;
  created_at: string;
  quarter: number;
  game_clock_seconds: number;
  from_location: "field" | "bench" | "out" | null;
  to_location: "field" | "bench" | "out";
  from_position: string | null;
  to_position: string | null;
}

interface Stint {
  quarter: number;
  startClock: number;
  endClock: number | null;
  endQuarter: number | null;
  location: "field" | "bench" | "out";
  position: string | null;
  durationSec: number | null;
}

function fmtClock(sec: number) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function fmtDur(sec: number) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  if (m === 0) return `${s}s`;
  return `${m}m ${s}s`;
}

function describe(loc: string, pos: string | null) {
  if (loc === "field") return positionLabel(pos);
  if (loc === "bench") return "Bench";
  return "Off";
}

export function PlayerStints({
  matchId,
  playerId,
  currentLocation,
  currentPosition,
  currentQuarter,
  currentGameClock,
}: {
  matchId: string;
  playerId: string;
  currentLocation: "field" | "bench" | "out";
  currentPosition: string | null;
  currentQuarter: number;
  currentGameClock: number;
}) {
  const [rotations, setRotations] = useState<Rotation[] | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const { data } = await supabase
        .from("rotations")
        .select("id,created_at,quarter,game_clock_seconds,from_location,to_location,from_position,to_position")
        .eq("match_id", matchId)
        .eq("player_id", playerId)
        .order("created_at", { ascending: true });
      if (alive) setRotations((data as any) ?? []);
    })();
    return () => {
      alive = false;
    };
  }, [matchId, playerId]);

  if (!rotations) {
    return <p className="text-xs text-muted-foreground">Loading history…</p>;
  }

  // Build stints from rotations. Each rotation marks the moment they LEFT
  // the previous spot and arrived at the new one. Stint i runs from
  // rotations[i] arrival to rotations[i+1] arrival. The very first stint
  // (before any rotation) uses rotations[0].from_* as the starting state.
  const stints: Stint[] = [];
  if (rotations.length === 0) {
    // No moves yet - one ongoing stint at current spot
    stints.push({
      quarter: currentQuarter,
      startClock: 0,
      endClock: null,
      endQuarter: null,
      location: currentLocation,
      position: currentPosition,
      durationSec: null,
    });
  } else {
    const first = rotations[0];
    if (first.from_location) {
      stints.push({
        quarter: first.quarter,
        startClock: 0,
        endClock: first.game_clock_seconds,
        endQuarter: first.quarter,
        location: first.from_location,
        position: first.from_position,
        durationSec:
          first.game_clock_seconds >= 0 ? first.game_clock_seconds : null,
      });
    }
    for (let i = 0; i < rotations.length; i++) {
      const r = rotations[i];
      const next = rotations[i + 1];
      const startMs = new Date(r.created_at).getTime();
      const endMs = next ? new Date(next.created_at).getTime() : null;
      stints.push({
        quarter: r.quarter,
        startClock: r.game_clock_seconds,
        endClock: next ? next.game_clock_seconds : null,
        endQuarter: next ? next.quarter : null,
        location: r.to_location,
        position: r.to_position,
        durationSec: endMs ? Math.max(0, (endMs - startMs) / 1000) : null,
      });
    }
  }

  return (
    <div className="space-y-1">
      {stints
        .slice()
        .reverse()
        .map((st, i) => {
          const ongoing = st.endClock === null;
          return (
            <div
              key={i}
              className="flex items-center justify-between rounded border p-2 text-xs"
            >
              <div className="min-w-0">
                <div className="font-medium">
                  {describe(st.location, st.position)}
                  {ongoing && (
                    <span className="ml-2 rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                      Now
                    </span>
                  )}
                </div>
                <div className="text-[10px] text-muted-foreground">
                  Q{st.quarter} {fmtClock(st.startClock)}
                  {" → "}
                  {ongoing
                    ? `Q${currentQuarter} ${fmtClock(currentGameClock)}`
                    : `Q${st.endQuarter} ${fmtClock(st.endClock!)}`}
                </div>
              </div>
              <div className="ml-2 shrink-0 font-mono">
                {fmtDur(
                  st.durationSec ??
                    (ongoing
                      ? Math.max(0, currentGameClock - st.startClock)
                      : 0),
                )}
              </div>
            </div>
          );
        })}
    </div>
  );
}
