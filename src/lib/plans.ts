/** Catalogue for the one-off purchase model (match credits + season passes). */

export type PlanTier = "pro" | "club_small" | "club_medium" | "club_large";

export const SEASON_MATCHES = 20;

export interface PlanDefinition {
  tier: PlanTier;
  name: string;
  blurb: string;
  /** teams covered, used for the club tier picker */
  teamRange: string;
  matchPriceId: string | null;
  matchAmount: string | null;
  /** true when the tier can only be entered via a season pass */
  seasonOnly: boolean;
  /** extra matches on this tier are only sold once a pass is active */
  matchTopUpOnly: boolean;
  seasonPriceId: string;
  seasonAmount: string;
  features: string[];
}

export const PRO_FEATURES = [
  "1 team, up to 40 players",
  "Full game planning board",
  "Quarter start/stop, game day info, team & opponent scoring",
  "Invite players and parents to record stats",
  "Managers can edit any statistic",
  "Statistics saved for the season",
];

export const CLUB_FEATURES = [
  "Assign coaches and team managers to teams",
  "Coaches get the game board for their teams",
  "Team managers get full Pro access to their team",
  "Scoring analysis broken down by team formation",
  "Planned rotations with timers",
  "Statistics saved for the season",
];

export const PLANS: PlanDefinition[] = [
  {
    tier: "pro",
    name: "Pro",
    blurb: "One team, run by a coach or team manager.",
    teamRange: "1 team",
    matchPriceId: "pro_match_1",
    matchAmount: "$15",
    seasonOnly: false,
    matchTopUpOnly: false,
    seasonPriceId: "pro_season_1",
    seasonAmount: "$200",
    features: PRO_FEATURES,
  },
  {
    tier: "club_small",
    name: "Club — 2 to 5 teams",
    blurb: "A small club with a handful of sides.",
    teamRange: "2-5 teams",
    matchPriceId: "club_small_match_1",
    matchAmount: "$30",
    seasonOnly: false,
    matchTopUpOnly: false,
    seasonPriceId: "club_small_season_1",
    seasonAmount: "$400",
    features: CLUB_FEATURES,
  },
  {
    tier: "club_medium",
    name: "Club — 6 to 10 teams",
    blurb: "A growing club across multiple age groups.",
    teamRange: "6-10 teams",
    matchPriceId: "club_medium_match_1",
    matchAmount: "$45",
    seasonOnly: false,
    matchTopUpOnly: false,
    seasonPriceId: "club_medium_season_1",
    seasonAmount: "$700",
    features: CLUB_FEATURES,
  },
  {
    tier: "club_large",
    name: "Club — 11 to 20 teams",
    blurb: "A full club program. Season pass only.",
    teamRange: "11-20 teams",
    matchPriceId: "club_large_match_1",
    matchAmount: "$45",
    seasonOnly: true,
    matchTopUpOnly: true,
    seasonPriceId: "club_large_season_1",
    seasonAmount: "$1000",
    features: CLUB_FEATURES,
  },
];

export const CONTACT_EMAIL = "hello@elitesportingtechnology.com.au";

export function planByTier(tier: PlanTier) {
  return PLANS.find((p) => p.tier === tier)!;
}

export function planByPriceId(priceId: string) {
  return PLANS.find((p) => p.matchPriceId === priceId || p.seasonPriceId === priceId);
}

export const TEAM_LIMIT_BY_TIER: Record<PlanTier, number> = {
  pro: 1,
  club_small: 5,
  club_medium: 10,
  club_large: 20,
};

export const PLAYER_LIMIT_BY_TIER: Record<PlanTier, number> = {
  pro: 40,
  club_small: 40,
  club_medium: 40,
  club_large: 40,
};

/** Currency for all catalogue prices. */
export const CURRENCY_NOTE = "All prices in AUD.";
