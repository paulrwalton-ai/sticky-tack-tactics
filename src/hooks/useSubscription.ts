import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { getPaddleEnvironment } from "@/lib/paddle";
import { useAuth } from "@/lib/auth";

export type Tier = "starter" | "pro" | "club" | "parent";

interface SubRow {
  product_id: string;
  price_id: string;
  status: string;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  past_due_since: string | null;
  data_retention_until: string | null;
  scheduled_change_action: string | null;
  scheduled_change_at: string | null;
  scheduled_change_price_id: string | null;
}

function isActiveRow(row: SubRow | null): boolean {
  if (!row) return false;
  const now = Date.now();
  if (["active", "trialing"].includes(row.status)) {
    return !row.current_period_end || new Date(row.current_period_end).getTime() > now;
  }
  if (row.status === "past_due") {
    // 24h grace from past_due_since
    return (
      !!row.past_due_since &&
      now - new Date(row.past_due_since).getTime() < 24 * 60 * 60 * 1000
    );
  }
  if (row.status === "canceled") {
    return (
      !!row.current_period_end && new Date(row.current_period_end).getTime() > now
    );
  }
  return false;
}

function deriveTier(row: SubRow | null): Tier {
  if (!isActiveRow(row)) return "starter";
  if (row!.product_id === "club_plan") return "club";
  if (row!.product_id === "pro_plan") return "pro";
  return "starter";
}

export function useSubscription() {
  const { user } = useAuth();
  const [sub, setSub] = useState<SubRow | null>(null);
  const [parentLinks, setParentLinks] = useState(0);
  const [loading, setLoading] = useState(true);
  const env = getPaddleEnvironment();

  async function load() {
    if (!user) {
      setSub(null);
      setParentLinks(0);
      setLoading(false);
      return;
    }
    const [{ data: s }, { count }] = await Promise.all([
      supabase
        .from("subscriptions")
        .select(
          "product_id,price_id,status,current_period_end,cancel_at_period_end,past_due_since,data_retention_until,scheduled_change_action,scheduled_change_at,scheduled_change_price_id",
        )
        .eq("user_id", user.id)
        .eq("environment", env)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase
        .from("player_parents")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id),
    ]);
    setSub((s as SubRow | null) ?? null);
    setParentLinks(count ?? 0);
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
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "player_parents", filter: `user_id=eq.${user.id}` },
        () => load(),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const isParent = parentLinks > 0;
  const tier: Tier = isParent ? "parent" : deriveTier(sub);

  const now = Date.now();
  const isActive = isActiveRow(sub);
  const pastDueGrace =
    sub?.status === "past_due" && isActive
      ? Math.max(
          0,
          24 * 60 * 60 * 1000 -
            (now - new Date(sub.past_due_since!).getTime()),
        )
      : 0;
  const inExportGrace =
    !isActive &&
    !!sub?.data_retention_until &&
    new Date(sub.data_retention_until).getTime() > now;
  const scheduledDowngradeAt =
    sub?.scheduled_change_action === "cancel" || sub?.scheduled_change_price_id
      ? sub.scheduled_change_at
      : null;
  const downgradeReminderDue =
    !!scheduledDowngradeAt &&
    new Date(scheduledDowngradeAt).getTime() - now <= 24 * 60 * 60 * 1000 &&
    new Date(scheduledDowngradeAt).getTime() > now;

  return {
    loading,
    tier,
    sub,
    isParent,
    parentLinkCount: parentLinks,
    playerLimit:
      tier === "club" ? Infinity : tier === "pro" ? 24 : tier === "parent" ? 3 : 2,
    teamLimit:
      tier === "club" ? Infinity : tier === "pro" ? 1 : tier === "parent" ? 0 : 2,
    canTeamScore: tier === "pro" || tier === "club",
    cancelAtPeriodEnd: sub?.cancel_at_period_end ?? false,
    currentPeriodEnd: sub?.current_period_end ?? null,
    pastDueGraceMs: pastDueGrace,
    inExportGrace,
    dataRetentionUntil: sub?.data_retention_until ?? null,
    scheduledDowngradeAt,
    scheduledDowngradePriceId: sub?.scheduled_change_price_id ?? null,
    downgradeReminderDue,
    reload: load,
  };
}
