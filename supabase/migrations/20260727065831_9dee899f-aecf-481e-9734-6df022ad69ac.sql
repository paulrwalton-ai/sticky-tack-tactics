CREATE OR REPLACE FUNCTION public.enforce_parent_stat_rules()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_is_parent boolean;
  v_is_parent_account boolean;
  v_is_staff boolean;
  v_player_enabled boolean;
  v_club_id uuid;
  v_club_enabled boolean;
  v_team_id uuid;
BEGIN
  SELECT public.is_player_parent(NEW.player_id, auth.uid()) INTO v_is_parent;
  SELECT public.is_parent_account(auth.uid()) INTO v_is_parent_account;

  SELECT m.team_id INTO v_team_id FROM public.matches m WHERE m.id = NEW.match_id;
  v_is_staff := public.can_manage_team(v_team_id);

  IF v_is_parent THEN
    NEW.source := 'parent';
    SELECT p.parents_enabled, t.club_id INTO v_player_enabled, v_club_id
      FROM public.players p
      JOIN public.teams t ON t.id = p.team_id
      WHERE p.id = NEW.player_id;
    IF v_club_id IS NOT NULL THEN
      SELECT parents_enabled INTO v_club_enabled FROM public.clubs WHERE id = v_club_id;
      IF v_club_enabled IS FALSE THEN
        RAISE EXCEPTION 'Parent stat entry is disabled by the club.';
      END IF;
    END IF;
    IF v_player_enabled IS FALSE THEN
      RAISE EXCEPTION 'Parent stat entry is disabled for this player.';
    END IF;
  ELSE
    IF v_is_parent_account AND NOT v_is_staff THEN
      RAISE EXCEPTION 'You can only record stats for players you are linked to.';
    END IF;
    NEW.source := 'club';
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS enforce_parent_stat_rules ON public.stat_events;
CREATE TRIGGER enforce_parent_stat_rules
  BEFORE INSERT ON public.stat_events
  FOR EACH ROW EXECUTE FUNCTION public.enforce_parent_stat_rules();