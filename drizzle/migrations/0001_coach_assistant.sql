CREATE TABLE public.coach_assistant_settings (
  team_id uuid PRIMARY KEY REFERENCES public.teams(id) ON DELETE CASCADE,
  enabled boolean NOT NULL DEFAULT false,
  snapshots_enabled boolean NOT NULL DEFAULT true,
  notes_enabled boolean NOT NULL DEFAULT true,
  timers_enabled boolean NOT NULL DEFAULT true,
  bench_enabled boolean NOT NULL DEFAULT true,
  bench_limit_seconds integer NOT NULL DEFAULT 240,
  audio_alerts boolean NOT NULL DEFAULT true,
  screen_alerts boolean NOT NULL DEFAULT true,
  instructions_text text,
  rules jsonb NOT NULL DEFAULT '[]'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.coach_assistant_settings TO authenticated;
GRANT ALL ON public.coach_assistant_settings TO service_role;
ALTER TABLE public.coach_assistant_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff manage assistant settings" ON public.coach_assistant_settings FOR ALL TO authenticated
  USING (public.can_manage_team(team_id)) WITH CHECK (public.can_manage_team(team_id));

CREATE TABLE public.score_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id uuid NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
  side text NOT NULL CHECK (side IN ('us','opp')),
  kind text NOT NULL CHECK (kind IN ('goal','behind')),
  quarter integer NOT NULL,
  game_clock_seconds integer NOT NULL DEFAULT 0,
  field jsonb NOT NULL DEFAULT '{}'::jsonb,
  bench uuid[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.score_snapshots(match_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.score_snapshots TO authenticated;
GRANT ALL ON public.score_snapshots TO service_role;
ALTER TABLE public.score_snapshots ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff manage snapshots" ON public.score_snapshots FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.matches m WHERE m.id = match_id AND public.can_manage_team(m.team_id)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.matches m WHERE m.id = match_id AND public.can_manage_team(m.team_id)));

CREATE TABLE public.coach_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id uuid NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
  quarter integer NOT NULL DEFAULT 1,
  game_clock_seconds integer NOT NULL DEFAULT 0,
  text text NOT NULL,
  source text NOT NULL DEFAULT 'typed',
  created_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.coach_notes(match_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.coach_notes TO authenticated;
GRANT ALL ON public.coach_notes TO service_role;
ALTER TABLE public.coach_notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff manage notes" ON public.coach_notes FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.matches m WHERE m.id = match_id AND public.can_manage_team(m.team_id)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.matches m WHERE m.id = match_id AND public.can_manage_team(m.team_id)));