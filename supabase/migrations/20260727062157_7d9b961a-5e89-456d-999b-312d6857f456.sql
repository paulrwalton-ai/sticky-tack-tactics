ALTER TABLE public.player_parents
  ADD CONSTRAINT player_parents_player_id_fkey
  FOREIGN KEY (player_id) REFERENCES public.players(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS player_parents_player_id_idx ON public.player_parents(player_id);
CREATE INDEX IF NOT EXISTS player_parents_user_id_idx ON public.player_parents(user_id);