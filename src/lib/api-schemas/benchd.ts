// Shapes the phone app receives. Installed phone builds depend on these: add fields, never rename or remove them.
import { z } from "zod/v4";

export const Timestamp = z.iso.datetime({ offset: true });
export const toTimestamp = (value: string) => new Date(value).toISOString();

export const TeamSummary = z.object({
  id: z.uuid(),
  name: z.string(),
  ageGroup: z.string().nullable(),
  gender: z.string().nullable(),
  colour: z.string().nullable(),
  isClubTeam: z.boolean(),
  playerCount: z.number(),
});

export const Player = z.object({
  id: z.uuid(),
  name: z.string(),
  jumperNumber: z.number(),
  active: z.boolean(),
});

export const MatchSummary = z.object({
  id: z.uuid(),
  teamId: z.uuid(),
  teamName: z.string(),
  opponent: z.string(),
  venue: z.string().nullable(),
  playedAt: Timestamp,
  // "setup", "live" or "completed" today; shown as text, so a new value needs no app update.
  status: z.string(),
  currentQuarter: z.number(),
  teamGoals: z.number(),
  teamBehinds: z.number(),
  oppGoals: z.number(),
  oppBehinds: z.number(),
});

export const MATCH_COLUMNS =
  "id,team_id,opponent,venue,played_at,status,current_quarter,team_score_goals,team_score_behinds,opp_score_goals,opp_score_behinds,teams(name)" as const;

export interface MatchRow {
  id: string;
  team_id: string;
  opponent: string;
  venue: string | null;
  played_at: string;
  status: string;
  current_quarter: number;
  team_score_goals: number;
  team_score_behinds: number;
  opp_score_goals: number;
  opp_score_behinds: number;
  teams: { name: string } | { name: string }[] | null;
}

export function one<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

export const toMatchSummary = (row: MatchRow) => ({
  id: row.id,
  teamId: row.team_id,
  teamName: one(row.teams)?.name ?? "Team",
  opponent: row.opponent,
  venue: row.venue,
  playedAt: toTimestamp(row.played_at),
  status: String(row.status),
  currentQuarter: row.current_quarter,
  teamGoals: row.team_score_goals,
  teamBehinds: row.team_score_behinds,
  oppGoals: row.opp_score_goals,
  oppBehinds: row.opp_score_behinds,
});
