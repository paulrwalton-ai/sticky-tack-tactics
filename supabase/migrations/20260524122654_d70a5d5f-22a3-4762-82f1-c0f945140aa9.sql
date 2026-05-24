
CREATE POLICY "profiles admin update all" ON public.profiles
  FOR UPDATE USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "club_members admin read all" ON public.club_members
  FOR SELECT USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "club_members admin manage all" ON public.club_members
  FOR ALL USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
