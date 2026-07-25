import { createServerFn } from "@tanstack/react-start";
import { gatewayFetch, getPaddleClient, type PaddleEnv } from "@/lib/paddle.server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { createClient } from "@supabase/supabase-js";

export const resolvePaddlePrice = createServerFn({ method: "GET" })
  .inputValidator((data: { priceId: string; environment: PaddleEnv }) => data)
  .handler(async ({ data }) => {
    const response = await gatewayFetch(
      data.environment,
      `/prices?external_id=${encodeURIComponent(data.priceId)}`,
    );
    const result = await response.json();
    if (!result.data?.length) throw new Error("Price not found");
    return result.data[0].id as string;
  });

export const createCustomerPortal = createServerFn({ method: "POST" })
  .inputValidator((data: { userId: string; environment: PaddleEnv }) => data)
  .handler(async ({ data }) => {
    const supabase = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
    );
    const { data: sub } = await supabase
      .from("subscriptions")
      .select("paddle_customer_id,paddle_subscription_id")
      .eq("user_id", data.userId)
      .eq("environment", data.environment)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!sub) throw new Error("No subscription found");

    const paddle = getPaddleClient(data.environment);
    const session = await paddle.customerPortalSessions.create(
      sub.paddle_customer_id as string,
      [sub.paddle_subscription_id as string],
    );
    return { url: session.urls.general.overview };
  });

/**
 * Switch an existing subscription to a new price.
 * - Upgrades: prorate and bill immediately (effective now).
 * - Downgrades: schedule for next billing period, no immediate charge.
 * Tier ranking: starter < pro < club; yearly outranks monthly within the same tier.
 */
export const changeSubscriptionPlan = createServerFn({ method: "POST" })
  .inputValidator(
    (data: { userId: string; environment: PaddleEnv; targetPriceId: string }) => data,
  )
  .handler(async ({ data }) => {
    const supabase = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
    );
    const { data: sub } = await supabase
      .from("subscriptions")
      .select("paddle_subscription_id,product_id,price_id,status")
      .eq("user_id", data.userId)
      .eq("environment", data.environment)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!sub || !sub.paddle_subscription_id) {
      throw new Error("No subscription to update — start checkout instead");
    }

    // Resolve target external price id → Paddle internal id
    const priceLookup = await gatewayFetch(
      data.environment,
      `/prices?external_id=${encodeURIComponent(data.targetPriceId)}`,
    );
    const priceJson = await priceLookup.json();
    if (!priceJson.data?.length) throw new Error("Target price not found");
    const paddlePriceId = priceJson.data[0].id as string;

    // Rank current vs target to decide proration mode
    const rank = (p: string) => {
      if (p.startsWith("club_")) return 30;
      if (p.startsWith("pro_")) return 20;
      return 10;
    };
    const yearlyBonus = (p: string) => (p.endsWith("_yearly") ? 1 : 0);
    const currentScore = rank(sub.price_id as string) + yearlyBonus(sub.price_id as string);
    const targetScore = rank(data.targetPriceId) + yearlyBonus(data.targetPriceId);
    const isUpgrade = targetScore > currentScore;

    const paddle = getPaddleClient(data.environment);
    const updated = await paddle.subscriptions.update(sub.paddle_subscription_id as string, {
      items: [{ priceId: paddlePriceId, quantity: 1 }],
      prorationBillingMode: isUpgrade ? "prorated_immediately" : "do_not_bill",
      // For downgrades, request the change at the end of the current period.
      // Paddle accepts a literal "next_billing_period" or an ISO timestamp.
      ...(isUpgrade ? {} : { effectiveFrom: "next_billing_period" as const }),
    } as Parameters<typeof paddle.subscriptions.update>[1]);

    return { ok: true, status: updated.status, change: isUpgrade ? "upgrade" : "downgrade" };
  });

/**
 * Consume one match credit / season-pass match for a match that is about to start.
 * Idempotent per match. Returns the source used, or "none" when the owner has
 * nothing left to spend.
 */
export const consumeMatchEntitlement = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { matchId: string; environment: PaddleEnv }) => data)
  .handler(async ({ data, context }) => {
    // RLS check: the caller must be able to see this match.
    const { data: match, error } = await context.supabase
      .from("matches")
      .select("id")
      .eq("id", data.matchId)
      .maybeSingle();
    if (error || !match) throw new Error("Match not found or not accessible");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: result, error: rpcError } = await supabaseAdmin.rpc(
      "consume_match_entitlement",
      { _match_id: data.matchId, _env: data.environment },
    );
    if (rpcError) throw new Error(rpcError.message);
    return { source: result as string };
  });
