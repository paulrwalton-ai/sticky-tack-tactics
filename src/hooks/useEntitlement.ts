import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { getPaddleEnvironment } from "@/lib/paddle";
import { useAuth } from "@/lib/auth";
import type { PlanTier } from "@/lib/plans";

export interface SeasonPassRow {
  id: string;
  tier: PlanTier;
  starts_at: string;
  ends_at: string;
  matches_allowed: number;
  matches_used: number;
}

export interface MatchCreditRow {
  tier: PlanTier;
  balance: number;
}

const RANK: Record<PlanTier, number> = {
  pro: 1,
  club_small: 2,
  club_medium: 3,
  club_large: 4,
};

export function useEntitlement() {
  const { user } = useAuth();
  const [passes, setPasses] = useState<SeasonPassRow[]>([]);
  const [credits, setCredits] = useState<MatchCreditRow[]>([]);
  const [loading, setLoading] = useState(true);
  const env = getPaddleEnvironment();

  const load = useCallback(async () => {
    if (!user) {
      setPasses([]);
      setCredits([]);
      setLoading(false);
      return;
    }
    const [{ data: p }, { data: c }] = await Promise.all([
      supabase
        .from("season_passes")
        .select("id,tier,starts_at,ends_at,matches_allowed,matches_used")
        .eq("owner_id", user.id)
        .eq("environment", env)
        .order("starts_at", { ascending: false }),
      supabase
        .from("match_credits")
        .select("tier,balance")
        .eq("owner_id", user.id)
        .eq("environment", env),
    ]);
    setPasses((p as SeasonPassRow[]) ?? []);
    setCredits((c as MatchCreditRow[]) ?? []);
    setLoading(false);
  }, [user?.id, env]);

  useEffect(() => {
    load();
  }, [load]);

  const today = new Date().toISOString().slice(0, 10);
  const activePasses = passes.filter(
    (p) => p.ends_at >= today && p.matches_used < p.matches_allowed,
  );
  const creditBalance = credits.reduce((n, c) => n + c.balance, 0);
  const passMatchesLeft = activePasses.reduce(
    (n, p) => n + (p.matches_allowed - p.matches_used),
    0,
  );

  const heldTiers = [
    ...activePasses.map((p) => p.tier),
    ...credits.filter((c) => c.balance > 0).map((c) => c.tier),
  ];
  const tier =
    heldTiers.length > 0
      ? heldTiers.reduce((best, t) => (RANK[t] > RANK[best] ? t : best))
      : null;

  return {
    loading,
    /** strongest tier the user currently holds, or null for the free tier */
    tier,
    passes,
    activePasses,
    credits,
    creditBalance,
    passMatchesLeft,
    matchesRemaining: creditBalance + passMatchesLeft,
    isClub: !!tier && tier !== "pro",
    reload: load,
  };
}
