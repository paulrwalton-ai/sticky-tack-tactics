import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { verifyWebhook, EventName, type PaddleEnv } from "@/lib/paddle.server";

let _supabase: any = null;
function getSupabase(): any {
  if (!_supabase) {
    _supabase = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
    );
  }
  return _supabase;
}

async function handleSubscriptionCreated(data: any, env: PaddleEnv) {
  const { id, customerId, items, status, currentBillingPeriod, customData } = data;
  const userId = customData?.userId;
  if (!userId) {
    console.error("No userId in customData");
    return;
  }
  const item = items[0];
  const priceId = item.price.importMeta?.externalId;
  const productId = item.product.importMeta?.externalId;
  if (!priceId || !productId) {
    console.warn("Skipping subscription: missing importMeta.externalId", {
      rawPriceId: item.price.id,
      rawProductId: item.product.id,
    });
    return;
  }
  await getSupabase()
    .from("subscriptions")
    .upsert(
      {
        user_id: userId,
        paddle_subscription_id: id,
        paddle_customer_id: customerId,
        product_id: productId,
        price_id: priceId,
        status,
        current_period_start: currentBillingPeriod?.startsAt,
        current_period_end: currentBillingPeriod?.endsAt,
        environment: env,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "paddle_subscription_id" },
    );
}

async function handleSubscriptionUpdated(data: any, env: PaddleEnv) {
  const { id, status, currentBillingPeriod, scheduledChange, items } = data;
  const nowIso = new Date().toISOString();

  // Load current row so we only set past_due_since on the FIRST past_due transition
  const { data: existing } = await getSupabase()
    .from("subscriptions")
    .select("status,past_due_since")
    .eq("paddle_subscription_id", id)
    .eq("environment", env)
    .maybeSingle();

  const update: Record<string, unknown> = {
    status,
    current_period_start: currentBillingPeriod?.startsAt,
    current_period_end: currentBillingPeriod?.endsAt,
    cancel_at_period_end: scheduledChange?.action === "cancel",
    scheduled_change_action: scheduledChange?.action ?? null,
    scheduled_change_at: scheduledChange?.effectiveAt ?? null,
    updated_at: nowIso,
  };

  // Track 24h past-due grace window
  if (status === "past_due") {
    if (!existing?.past_due_since) update.past_due_since = nowIso;
  } else if (status === "active" || status === "trialing") {
    update.past_due_since = null;
  }

  // If items changed (upgrade/downgrade applied), update product/price + scheduled target
  const item = items?.[0];
  const priceId = item?.price?.importMeta?.externalId;
  const productId = item?.product?.importMeta?.externalId;
  if (priceId && productId) {
    update.price_id = priceId;
    update.product_id = productId;
  }
  const scheduledItem = scheduledChange?.items?.[0];
  update.scheduled_change_price_id =
    scheduledItem?.price?.importMeta?.externalId ?? null;

  await getSupabase()
    .from("subscriptions")
    .update(update)
    .eq("paddle_subscription_id", id)
    .eq("environment", env);
}

async function handleSubscriptionCanceled(data: any, env: PaddleEnv) {
  // Determine end-of-access from the current billing period; data retention is +7 days
  const endIso: string | null = data.currentBillingPeriod?.endsAt ?? null;
  const retentionIso = endIso
    ? new Date(new Date(endIso).getTime() + 7 * 24 * 60 * 60 * 1000).toISOString()
    : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  await getSupabase()
    .from("subscriptions")
    .update({
      status: "canceled",
      current_period_end: endIso,
      data_retention_until: retentionIso,
      scheduled_change_action: null,
      scheduled_change_at: null,
      scheduled_change_price_id: null,
      updated_at: new Date().toISOString(),
    })
    .eq("paddle_subscription_id", data.id)
    .eq("environment", env);
}

/**
 * One-off purchases: match credits and season passes.
 * Maps the human-readable price ID back to a plan tier and grants matches.
 */
const PRICE_MAP: Record<string, { tier: string; kind: "match" | "season" }> = {
  pro_match_1: { tier: "pro", kind: "match" },
  pro_season_1: { tier: "pro", kind: "season" },
  club_small_match_1: { tier: "club_small", kind: "match" },
  club_small_season_1: { tier: "club_small", kind: "season" },
  club_medium_match_1: { tier: "club_medium", kind: "match" },
  club_medium_season_1: { tier: "club_medium", kind: "season" },
  club_large_match_1: { tier: "club_large", kind: "match" },
  club_large_season_1: { tier: "club_large", kind: "season" },
};

async function handleTransactionCompleted(data: any, env: PaddleEnv) {
  const userId = data.customData?.userId;
  if (!userId) return;

  const seasonStart: string | null = data.customData?.seasonStart ?? null;

  for (const item of data.items ?? []) {
    const externalId = item?.price?.importMeta?.externalId;
    const mapped = externalId ? PRICE_MAP[externalId] : undefined;
    if (!mapped) continue;

    const { error } = await getSupabase().rpc("grant_match_purchase", {
      _transaction_id: `${data.id}:${externalId}`,
      _owner: userId,
      _tier: mapped.tier,
      _kind: mapped.kind,
      _quantity: item.quantity ?? 1,
      _env: env,
      _season_start: mapped.kind === "season" ? seasonStart : null,
    });
    if (error) console.error("grant_match_purchase failed", error);
  }
}

async function handleWebhook(req: Request, env: PaddleEnv) {
  const event = await verifyWebhook(req, env);
  switch (event.eventType) {
    case EventName.SubscriptionCreated:
      await handleSubscriptionCreated(event.data, env);
      break;
    case EventName.SubscriptionUpdated:
      await handleSubscriptionUpdated(event.data, env);
      break;
    case EventName.SubscriptionCanceled:
      await handleSubscriptionCanceled(event.data, env);
      break;
    case EventName.TransactionCompleted:
      await handleTransactionCompleted(event.data, env);
      break;
    default:
      console.log("Unhandled event:", event.eventType);
  }
}

export const Route = createFileRoute("/api/public/payments/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const url = new URL(request.url);
        const env = (url.searchParams.get("env") || "sandbox") as PaddleEnv;
        try {
          await handleWebhook(request, env);
          return Response.json({ received: true });
        } catch (e) {
          console.error("Webhook error:", e);
          return new Response("Webhook error", { status: 400 });
        }
      },
    },
  },
});
