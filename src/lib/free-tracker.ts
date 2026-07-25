import jsPDF from "jspdf";
import { FIELD_POSITIONS } from "@/lib/positions";

export const FREE_MAX_PLAYERS = 2;

export const FREE_STATS = [
  "kick",
  "handball",
  "mark",
  "tackle",
  "possession",
  "goal",
  "behind",
] as const;

export type FreeStat = (typeof FREE_STATS)[number];

export const FREE_STAT_LABEL: Record<FreeStat, string> = {
  kick: "Kick",
  handball: "Handball",
  mark: "Mark",
  tackle: "Tackle",
  possession: "Possession",
  goal: "Goal",
  behind: "Behind",
};

export interface FreePlayer {
  id: string;
  name: string;
  number: string;
  position: string;
  playing: boolean;
}

export interface FreeEvent {
  id: string;
  playerId: string;
  stat: FreeStat;
  quarter: number;
  clock: number;
  position: string;
}

export type FreeStatus = "setup" | "live" | "ended";

export interface FreeMatchState {
  opponent: string;
  players: FreePlayer[];
  events: FreeEvent[];
  status: FreeStatus;
  quarter: number;
  /** accumulated seconds for the current quarter while the clock was stopped */
  elapsed: number;
  /** epoch ms the clock was last started, or null when stopped */
  runningSince: number | null;
  viewMode: "split" | "swipe";
}

export const FREE_STORAGE_KEY = "benchd.free.match.v1";

export function emptyFreeMatch(): FreeMatchState {
  return {
    opponent: "",
    players: [],
    events: [],
    status: "setup",
    quarter: 1,
    elapsed: 0,
    runningSince: null,
    viewMode: "split",
  };
}

export function loadFreeMatch(): FreeMatchState {
  if (typeof window === "undefined") return emptyFreeMatch();
  try {
    const raw = window.localStorage.getItem(FREE_STORAGE_KEY);
    if (!raw) return emptyFreeMatch();
    const parsed = JSON.parse(raw) as Partial<FreeMatchState>;
    return { ...emptyFreeMatch(), ...parsed };
  } catch {
    return emptyFreeMatch();
  }
}

export function saveFreeMatch(state: FreeMatchState) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(FREE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* storage full or unavailable — the tracker keeps working in memory */
  }
}

export function clearFreeMatch() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(FREE_STORAGE_KEY);
}

export function quarterSeconds(state: FreeMatchState, now: number) {
  return state.elapsed + (state.runningSince ? Math.floor((now - state.runningSince) / 1000) : 0);
}

export function formatClock(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function positionName(key: string) {
  return FIELD_POSITIONS.find((p) => p.key === key)?.label ?? key ?? "—";
}

export function totalsFor(state: FreeMatchState, playerId: string) {
  const totals = {} as Record<FreeStat, number>;
  for (const s of FREE_STATS) totals[s] = 0;
  for (const e of state.events) {
    if (e.playerId === playerId) totals[e.stat] += 1;
  }
  return totals;
}

export function exportFreeMatchPdf(state: FreeMatchState) {
  const doc = new jsPDF();
  let y = 18;

  doc.setFontSize(18);
  doc.text("Bench'd — Match statistics", 14, y);
  y += 8;
  doc.setFontSize(11);
  if (state.opponent) {
    doc.text(`Opponent: ${state.opponent}`, 14, y);
    y += 6;
  }
  doc.text(`Exported: ${new Date().toLocaleString()}`, 14, y);
  y += 10;

  for (const p of state.players) {
    if (y > 250) {
      doc.addPage();
      y = 18;
    }
    const totals = totalsFor(state, p.id);
    doc.setFontSize(14);
    doc.text(`${p.name}${p.number ? ` (#${p.number})` : ""}`, 14, y);
    y += 7;
    doc.setFontSize(10);
    doc.text(`Position: ${positionName(p.position)}`, 18, y);
    y += 6;
    for (const s of FREE_STATS) {
      doc.text(`${FREE_STAT_LABEL[s]}: ${totals[s]}`, 18, y);
      y += 5.5;
    }

    const own = state.events.filter((e) => e.playerId === p.id);
    if (own.length) {
      y += 3;
      doc.setFontSize(12);
      doc.text("Event log", 14, y);
      y += 6;
      doc.setFontSize(9);
      for (const e of own) {
        if (y > 285) {
          doc.addPage();
          y = 18;
        }
        doc.text(
          `Q${e.quarter}  ${formatClock(e.clock)}  ${FREE_STAT_LABEL[e.stat]}  (${positionName(e.position)})`,
          18,
          y,
        );
        y += 4.5;
      }
    }
    y += 8;
  }

  doc.save(`benchd-match-${new Date().toISOString().slice(0, 10)}.pdf`);
}
