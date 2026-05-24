
-- Club status enum
DO $$ BEGIN
  CREATE TYPE public.club_status AS ENUM ('limited','full');
EXCEPTION WHEN duplicate_object THEN null; END $$;

ALTER TABLE public.clubs
  ADD COLUMN IF NOT EXISTS status public.club_status NOT NULL DEFAULT 'limited';

-- Existing clubs grandfathered to full
UPDATE public.clubs SET status = 'full' WHERE status = 'limited';

-- Helper: is team's club limited?
CREATE OR REPLACE FUNCTION public.team_is_limited(_team_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.teams t
    JOIN public.clubs c ON c.id = t.club_id
    WHERE t.id = _team_id AND c.status = 'limited'
  );
$$;

-- Block stat inserts for limited clubs
CREATE OR REPLACE FUNCTION public.enforce_club_status_stats()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_team uuid;
BEGIN
  SELECT team_id INTO v_team FROM public.matches WHERE id = NEW.match_id;
  IF public.team_is_limited(v_team) THEN
    RAISE EXCEPTION 'This club has limited access and cannot record statistics. Contact an administrator.';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_enforce_club_status_stats ON public.stat_events;
CREATE TRIGGER trg_enforce_club_status_stats
BEFORE INSERT ON public.stat_events
FOR EACH ROW EXECUTE FUNCTION public.enforce_club_status_stats();

-- Block starting matches (status change to 'live') for limited clubs
CREATE OR REPLACE FUNCTION public.enforce_club_status_matches()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.status::text = 'live' AND (OLD.status IS NULL OR OLD.status::text <> 'live') THEN
    IF public.team_is_limited(NEW.team_id) THEN
      RAISE EXCEPTION 'This club has limited access and cannot start matches. Contact an administrator.';
    END IF;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_enforce_club_status_matches_ins ON public.matches;
CREATE TRIGGER trg_enforce_club_status_matches_ins
BEFORE INSERT ON public.matches
FOR EACH ROW EXECUTE FUNCTION public.enforce_club_status_matches();

DROP TRIGGER IF EXISTS trg_enforce_club_status_matches_upd ON public.matches;
CREATE TRIGGER trg_enforce_club_status_matches_upd
BEFORE UPDATE ON public.matches
FOR EACH ROW EXECUTE FUNCTION public.enforce_club_status_matches();
