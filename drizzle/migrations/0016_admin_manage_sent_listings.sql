GRANT SELECT, DELETE ON public.messages TO authenticated;
CREATE POLICY "Admins can view all messages" ON public.messages FOR SELECT TO authenticated USING ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admins can delete messages" ON public.messages FOR DELETE TO authenticated USING ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admins can view all conversations" ON public.conversations FOR SELECT TO authenticated USING ((select public.has_role((select auth.uid()), 'admin')));