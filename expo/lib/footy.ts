// Australian football scoring and the words Bench'd uses for a match. Pure logic: no react-native imports.

/** A goal is worth six points and a behind one. */
export function points(goals: number, behinds: number): number {
  return goals * 6 + behinds;
}

/** The scoreline as it is written at the ground: goals.behinds. */
export function scoreline(goals: number, behinds: number): string {
  return `${goals}.${behinds}`;
}

export type MatchPhase = "upcoming" | "live" | "finished";

export function matchPhase(status: string): MatchPhase {
  if (status === "in_progress") return "live";
  if (status === "completed") return "finished";
  return "upcoming";
}

export function phaseLabel(status: string, quarter: number): string {
  const phase = matchPhase(status);
  if (phase === "live") return `Live · Q${quarter}`;
  if (phase === "finished") return "Full time";
  return "Not started";
}

export function opponentName(opponent: string): string {
  return opponent.trim() || "Opponent to be named";
}

/** Minutes and seconds a player has been on, as m:ss. */
export function timeOn(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Sat 14 Dec", in the phone's own time zone. */
export function matchDay(iso: string): string {
  const date = new Date(iso);
  return `${DAYS[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()]}`;
}
