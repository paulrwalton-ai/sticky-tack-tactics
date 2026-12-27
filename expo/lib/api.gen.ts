// lovable-skill: expo-backend-api@14. Generated from src/routes/api/public/ by `bun run gen:api`; do not edit.
import { api, setTokenProvider } from "./lovable-api";
import { getAccessToken } from "./api-auth";

export { ApiError } from "./lovable-api";

setTokenProvider(getAccessToken);

export interface GetMatchInput {
  id: string;
}
export interface GetMatchOutput {
  match: {
    id: string;
    teamId: string;
    teamName: string;
    opponent: string;
    venue: string | null;
    playedAt: string;
    status: string;
    currentQuarter: number;
    teamGoals: number;
    teamBehinds: number;
    oppGoals: number;
    oppBehinds: number;
  };
  players: {
    id: string;
    playerId: string;
    name: string;
    jumperNumber: number;
    location: string;
    positionKey: string | null;
    timeOnSeconds: number;
  }[];
}
export function getMatch(input: GetMatchInput): Promise<GetMatchOutput> {
  const { id, ...rest } = input;
  return api.get<GetMatchOutput>(`/api/public/matches/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface GetMeOutput {
  userId: string;
  displayName: string | null;
  accountType: string;
  isAdmin: boolean;
  isParent: boolean;
  clubs: {
    id: string;
    name: string;
    role: string;
    isOwner: boolean;
  }[];
}
export function getMe(): Promise<GetMeOutput> {
  return api.get<GetMeOutput>(`/api/public/me`);
}

export interface GetTeamInput {
  id: string;
}
export interface GetTeamOutput {
  id: string;
  name: string;
  ageGroup: string | null;
  gender: string | null;
  colour: string | null;
  players: {
    id: string;
    name: string;
    jumperNumber: number;
    active: boolean;
  }[];
}
export function getTeam(input: GetTeamInput): Promise<GetTeamOutput> {
  const { id, ...rest } = input;
  return api.get<GetTeamOutput>(`/api/public/teams/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface ListMatchesOutput {
  matches: {
    id: string;
    teamId: string;
    teamName: string;
    opponent: string;
    venue: string | null;
    playedAt: string;
    status: string;
    currentQuarter: number;
    teamGoals: number;
    teamBehinds: number;
    oppGoals: number;
    oppBehinds: number;
  }[];
}
export function listMatches(): Promise<ListMatchesOutput> {
  return api.get<ListMatchesOutput>(`/api/public/matches`);
}

export interface ListMyPlayersOutput {
  players: {
    id: string;
    name: string;
    jumperNumber: number;
    teamId: string | null;
    teamName: string | null;
  }[];
}
export function listMyPlayers(): Promise<ListMyPlayersOutput> {
  return api.get<ListMyPlayersOutput>(`/api/public/my-players`);
}

export interface ListTeamsOutput {
  teams: {
    id: string;
    name: string;
    ageGroup: string | null;
    gender: string | null;
    colour: string | null;
    isClubTeam: boolean;
    playerCount: number;
  }[];
}
export function listTeams(): Promise<ListTeamsOutput> {
  return api.get<ListTeamsOutput>(`/api/public/teams`);
}
