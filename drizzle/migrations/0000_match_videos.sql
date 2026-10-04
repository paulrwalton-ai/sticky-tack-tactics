CREATE TABLE public.match_videos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id uuid NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
  storage_path text NOT NULL,
  file_name text,
  duration_seconds real,
  quarter_offsets jsonb NOT NULL DEFAULT '{}'::jsonb,
  uploaded_by uuid NOT NULL DEFAULT auth.uid(),
  status text NOT NULL DEFAULT 'ready',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.match_videos(match_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.match_videos TO authenticated;
GRANT ALL ON public.match_videos TO service_role;
ALTER TABLE public.match_videos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "videos read" ON public.match_videos FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.matches m WHERE m.id = match_id AND public.can_access_team(m.team_id)));
CREATE POLICY "videos insert" ON public.match_videos FOR INSERT TO authenticated
  WITH CHECK (uploaded_by = auth.uid() AND EXISTS (SELECT 1 FROM public.matches m WHERE m.id = match_id AND public.can_manage_team(m.team_id)));
CREATE POLICY "videos update" ON public.match_videos FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.matches m WHERE m.id = match_id AND public.can_manage_team(m.team_id)));
CREATE POLICY "videos delete" ON public.match_videos FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.matches m WHERE m.id = match_id AND public.can_manage_team(m.team_id)));

ALTER TABLE public.stat_events
  ADD COLUMN video_id uuid REFERENCES public.match_videos(id) ON DELETE SET NULL,
  ADD COLUMN video_seconds real,
  ADD COLUMN created_by uuid DEFAULT auth.uid(),
  ADD COLUMN edited_by uuid,
  ADD COLUMN updated_at timestamptz;

DROP POLICY IF EXISTS "stat_events via match" ON public.stat_events;
CREATE POLICY "stat_events read" ON public.stat_events FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.matches m WHERE m.id = match_id AND public.can_access_team(m.team_id)));
CREATE POLICY "stat_events insert" ON public.stat_events FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.matches m WHERE m.id = match_id AND public.can_access_team(m.team_id)));
CREATE POLICY "stat_events update" ON public.stat_events FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.matches m WHERE m.id = match_id AND public.can_manage_team(m.team_id))
         OR (created_by = auth.uid() AND public.is_player_parent(player_id, auth.uid())))
  WITH CHECK (EXISTS (SELECT 1 FROM public.matches m WHERE m.id = match_id AND public.can_manage_team(m.team_id))
         OR (created_by = auth.uid() AND public.is_player_parent(player_id, auth.uid())));
CREATE POLICY "stat_events delete" ON public.stat_events FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.matches m WHERE m.id = match_id AND public.can_manage_team(m.team_id))
         OR (created_by = auth.uid() AND public.is_player_parent(player_id, auth.uid())));

CREATE OR REPLACE FUNCTION public.stat_events_touch()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.updated_at := now();
  NEW.edited_by := auth.uid();
  NEW.created_by := OLD.created_by;
  NEW.source := OLD.source;
  RETURN NEW;
END $$;
CREATE TRIGGER stat_events_touch_trg BEFORE UPDATE ON public.stat_events
  FOR EACH ROW EXECUTE FUNCTION public.stat_events_touch();

CREATE POLICY "match videos read" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'match-videos' AND public.can_access_team(((storage.foldername(name))[1])::uuid));
CREATE POLICY "match videos write" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'match-videos' AND public.can_manage_team(((storage.foldername(name))[1])::uuid));
CREATE POLICY "match videos delete" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'match-videos' AND public.can_manage_team(((storage.foldername(name))[1])::uuid));

ALTER PUBLICATION supabase_realtime ADD TABLE public.stat_events;