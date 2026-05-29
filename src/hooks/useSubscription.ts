import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { getPaddleEnvironment } from "@/lib/paddle";
import { useAuth } from "@/lib/auth";

export type Tier = "starter" | "pro" | "club";

interface SubRow {
  product_id: string;
  price_id: string;
  status: string;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
}

function deriveTier(row: SubRow | null): Tier {
  if (!row) return "starter";
  // Past-due immediately downgrades to starter (per product decision).
  const active =
    (["active", "trialing"].includes(row.status) &&
      (!row.current_period_end || new Date(row.current_period_end) > new Date())) ||
    (row.status === "canceled" &&
      row.current_period_end &&
      new Date(row.current_period_end) > new Date());
  if (!active) return "starter";
  if (row.product_id === "club_plan") return "club";
  if (row.product_id === "pro_plan") return "pro";
  return "starter";
}

export function useSubscription() {
  const { user } = useAuth();
  const [sub, setSub] = useState<SubRow | null>(null);
  const [loading, setLoading] = useState(true);
  const env = getPaddleEnvironment();

  async function load() {
    if (!user) {
      setSub(null);
      setLoading(false);
      return;
    }
    const { data } = await supabase
      .from("subscriptions")
      .select("product_id,price_id,status,current_period_end,cancel_at_period_end")
      .eq("user_id", user.id)
      .eq("environment", env)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    setSub((data as SubRow | null) ?? null);
    setLoading(false);
  }

  useEffect(() => {
    load();
    if (!user) return;
    const channel = supabase
      .channel(`subs-${user.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "subscriptions", filter: `user_id=eq.${user.id}` },
        () => load(),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const tier = deriveTier(sub);
  return {
    loading,
    tier,
    sub,
    playerLimit: tier === "club" ? Infinity : tier === "pro" ? 24 : 2,
    teamLimit: tier === "club" ? Infinity : tier === "pro" ? 1 : 2,
    canTeamScore: tier !== "starter",
    cancelAtPeriodEnd: sub?.cancel_at_period_end ?? false,
    currentPeriodEnd: sub?.current_period_end ?? null,
    reload: load,
  };
}
