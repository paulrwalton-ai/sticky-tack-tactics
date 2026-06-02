-- Subscription lifecycle: past-due grace, cancellation export window, scheduled change tracking

ALTER TABLE public.subscriptions
  ADD COLUMN IF NOT EXISTS past_due_since timestamptz,
  ADD COLUMN IF NOT EXISTS data_retention_until timestamptz,
  ADD COLUMN IF NOT EXISTS scheduled_change_action text,
  ADD COLUMN IF NOT EXISTS scheduled_change_at timestamptz,
  ADD COLUMN IF NOT EXISTS scheduled_change_price_id text;

-- Access rules:
--   active / trialing -> full access until current_period_end
--   past_due -> 24h grace from past_due_since, then no access
--   canceled -> full access until current_period_end
CREATE OR REPLACE FUNCTION public.has_active_subscription(user_uuid uuid, check_env text DEFAULT 'live'::text)
 RETURNS boolean
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (
    select 1 from public.subscriptions
    where user_id = user_uuid
      and environment = check_env
      and (
        (status in ('active','trialing')
          and (current_period_end is null or current_period_end > now()))
        or (status = 'past_due'
          and past_due_since is not null
          and past_due_since > now() - interval '24 hours')
        or (status = 'canceled'
          and current_period_end is not null
          and current_period_end > now())
      )
  );
$function$;

-- Export-only grace: 7 days after access ends (canceled OR past_due lapsed)
CREATE OR REPLACE FUNCTION public.is_in_export_grace(user_uuid uuid, check_env text DEFAULT 'live'::text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (
    select 1 from public.subscriptions
    where user_id = user_uuid
      and environment = check_env
      and data_retention_until is not null
      and data_retention_until > now()
      and not public.has_active_subscription(user_uuid, check_env)
  );
$function$;