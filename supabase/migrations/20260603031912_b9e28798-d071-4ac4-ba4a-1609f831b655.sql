
-- 1) Fix current_tier to honor 24h past_due grace
CREATE OR REPLACE FUNCTION public.current_tier(user_uuid uuid, check_env text DEFAULT 'live'::text)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT CASE
    WHEN public.is_parent_account(user_uuid) THEN 'parent_plan'
    ELSE coalesce(
      (
        SELECT product_id FROM public.subscriptions
        WHERE user_id = user_uuid
          AND environment = check_env
          AND (
            (status IN ('active','trialing') AND (current_period_end IS NULL OR current_period_end > now()))
            OR (status = 'past_due' AND past_due_since IS NOT NULL AND past_due_since > now() - interval '24 hours')
            OR (status = 'canceled' AND current_period_end IS NOT NULL AND current_period_end > now())
          )
        ORDER BY CASE product_id WHEN 'club_plan' THEN 2 WHEN 'pro_plan' THEN 1 ELSE 0 END DESC,
                 created_at DESC
        LIMIT 1
      ),
      'starter_plan'
    )
  END::text;
$function$;

-- 2) Add a manual override flag on clubs so super-admins can keep a club 'full'
--    without a subscription (comps, trials).
ALTER TABLE public.clubs
  ADD COLUMN IF NOT EXISTS status_override boolean NOT NULL DEFAULT false;

-- 3) Helper: recompute clubs.status for all clubs owned by a given user.
--    A club becomes 'full' when the owner has an active subscription on club_plan;
--    otherwise it becomes 'limited'. status_override=true short-circuits and
--    leaves the club status untouched (super-admin manual control).
CREATE OR REPLACE FUNCTION public.sync_club_status_for_owner(_owner uuid, _env text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_tier text;
  v_target club_status;
BEGIN
  v_tier := public.current_tier(_owner, _env);
  IF v_tier = 'club_plan' THEN
    v_target := 'full'::club_status;
  ELSE
    v_target := 'limited'::club_status;
  END IF;

  UPDATE public.clubs
     SET status = v_target
   WHERE owner_id = _owner
     AND status_override = false
     AND status IS DISTINCT FROM v_target;
END;
$function$;

-- 4) Trigger on subscriptions to keep club status in sync as the user
--    subscribes / renews / cancels / lapses.
CREATE OR REPLACE FUNCTION public.subscriptions_sync_club_status()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM public.sync_club_status_for_owner(OLD.user_id, OLD.environment);
    RETURN OLD;
  ELSE
    PERFORM public.sync_club_status_for_owner(NEW.user_id, NEW.environment);
    RETURN NEW;
  END IF;
END;
$function$;

DROP TRIGGER IF EXISTS trg_subscriptions_sync_club_status ON public.subscriptions;
CREATE TRIGGER trg_subscriptions_sync_club_status
AFTER INSERT OR UPDATE OR DELETE ON public.subscriptions
FOR EACH ROW EXECUTE FUNCTION public.subscriptions_sync_club_status();

-- 5) Onboarding flag for new users (mode selection after Google sign-up).
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS onboarded boolean NOT NULL DEFAULT false;

-- Backfill: existing users are already through onboarding.
UPDATE public.profiles SET onboarded = true WHERE onboarded = false;

-- Update handle_new_user so newly created profile rows start as not-onboarded.
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_count int;
begin
  insert into public.profiles (id, display_name, onboarded)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email,'@',1)),
    false
  );

  select count(*) into v_count from public.user_roles;
  if v_count = 0 then
    insert into public.user_roles(user_id, role) values (new.id, 'admin');
    insert into public.user_roles(user_id, role) values (new.id, 'coach');
  else
    insert into public.user_roles(user_id, role) values (new.id, 'coach');
  end if;
  return new;
end;
$function$;
