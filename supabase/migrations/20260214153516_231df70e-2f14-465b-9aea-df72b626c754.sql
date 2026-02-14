
-- ═══════════════════════════════════════════
-- FIX: Restrict all public table policies to authenticated role
-- ═══════════════════════════════════════════

-- ── ACTIONS ──
DROP POLICY IF EXISTS "Managers can create actions" ON public.actions;
CREATE POLICY "Managers can create actions" ON public.actions FOR INSERT TO authenticated
  WITH CHECK (is_manager(auth.uid()) AND auth.uid() = user_id);

DROP POLICY IF EXISTS "Managers can delete actions" ON public.actions;
CREATE POLICY "Managers can delete actions" ON public.actions FOR DELETE TO authenticated
  USING (is_manager(auth.uid()) AND auth.uid() = user_id);

DROP POLICY IF EXISTS "Managers can view their team actions" ON public.actions;
CREATE POLICY "Managers can view their team actions" ON public.actions FOR SELECT TO authenticated
  USING (scope = 'team' AND manager_user_id = auth.uid());

DROP POLICY IF EXISTS "Users can view their own actions" ON public.actions;
CREATE POLICY "Users can view their own actions" ON public.actions FOR SELECT TO authenticated
  USING (scope = 'self' AND auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own actions" ON public.actions;
CREATE POLICY "Users can update their own actions" ON public.actions FOR UPDATE TO authenticated
  USING (scope = 'self' AND auth.uid() = user_id)
  WITH CHECK (scope = 'self' AND auth.uid() = user_id);

DROP POLICY IF EXISTS "Managers can update their team actions" ON public.actions;
CREATE POLICY "Managers can update their team actions" ON public.actions FOR UPDATE TO authenticated
  USING (scope = 'team' AND manager_user_id = auth.uid())
  WITH CHECK (scope = 'team' AND manager_user_id = auth.uid());

DROP POLICY IF EXISTS "Managers can delete their team actions" ON public.actions;
CREATE POLICY "Managers can delete their team actions" ON public.actions FOR DELETE TO authenticated
  USING (scope = 'team' AND manager_user_id = auth.uid());

DROP POLICY IF EXISTS "Team members can view delegated actions" ON public.actions;
CREATE POLICY "Team members can view delegated actions" ON public.actions FOR SELECT TO authenticated
  USING (scope = 'team' AND store_id IS NOT NULL AND store_id = (SELECT profiles.store_id FROM profiles WHERE profiles.user_id = auth.uid()));

DROP POLICY IF EXISTS "Team members can update delegated actions" ON public.actions;
CREATE POLICY "Team members can update delegated actions" ON public.actions FOR UPDATE TO authenticated
  USING (scope = 'team' AND store_id IS NOT NULL AND store_id = (SELECT profiles.store_id FROM profiles WHERE profiles.user_id = auth.uid()))
  WITH CHECK (scope = 'team' AND store_id IS NOT NULL AND store_id = (SELECT profiles.store_id FROM profiles WHERE profiles.user_id = auth.uid()));

DROP POLICY IF EXISTS "Siege can view all actions" ON public.actions;
CREATE POLICY "Siege can view all actions" ON public.actions FOR SELECT TO authenticated
  USING (is_siege(auth.uid()));

-- ── NOTIFICATIONS ──
DROP POLICY IF EXISTS "Users can update their own notifications" ON public.notifications;
CREATE POLICY "Users can update their own notifications" ON public.notifications FOR UPDATE TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "No direct inserts notifications" ON public.notifications;
CREATE POLICY "No direct inserts notifications" ON public.notifications AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (false);

DROP POLICY IF EXISTS "Users can view their own notifications" ON public.notifications;
CREATE POLICY "Users can view their own notifications" ON public.notifications FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

-- ── PROFILES ──
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
CREATE POLICY "Users can view own profile" ON public.profiles FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;
CREATE POLICY "Users can insert their own profile" ON public.profiles FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
CREATE POLICY "Users can update their own profile" ON public.profiles FOR UPDATE TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Managers can view same-store profiles" ON public.profiles;
CREATE POLICY "Managers can view same-store profiles" ON public.profiles FOR SELECT TO authenticated
  USING (is_manager(auth.uid()) AND store_id IS NOT NULL AND store_id = get_user_store_id(auth.uid()));

DROP POLICY IF EXISTS "Managers can update store_id of same-store profiles" ON public.profiles;
CREATE POLICY "Managers can update store_id of same-store profiles" ON public.profiles FOR UPDATE TO authenticated
  USING (is_manager(auth.uid()) AND (store_id IS NULL OR store_id = get_user_store_id(auth.uid())))
  WITH CHECK (is_manager(auth.uid()) AND (store_id IS NULL OR store_id = get_user_store_id(auth.uid())));

DROP POLICY IF EXISTS "Siege can view all profiles" ON public.profiles;
CREATE POLICY "Siege can view all profiles" ON public.profiles FOR SELECT TO authenticated
  USING (is_siege(auth.uid()));

-- ── PUSH_SUBSCRIPTIONS ──
DROP POLICY IF EXISTS "Users can view their own subscriptions" ON public.push_subscriptions;
CREATE POLICY "Users can view their own subscriptions" ON public.push_subscriptions FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert their own subscriptions" ON public.push_subscriptions;
CREATE POLICY "Users can insert their own subscriptions" ON public.push_subscriptions FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete their own subscriptions" ON public.push_subscriptions;
CREATE POLICY "Users can delete their own subscriptions" ON public.push_subscriptions FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

-- ── STORE_MEMBERSHIPS ──
DROP POLICY IF EXISTS "Members can view their membership" ON public.store_memberships;
CREATE POLICY "Members can view their membership" ON public.store_memberships FOR SELECT TO authenticated
  USING (auth.uid() = member_user_id);

DROP POLICY IF EXISTS "Managers can view their team" ON public.store_memberships;
CREATE POLICY "Managers can view their team" ON public.store_memberships FOR SELECT TO authenticated
  USING (auth.uid() = manager_user_id);

DROP POLICY IF EXISTS "Managers can assign team" ON public.store_memberships;
CREATE POLICY "Managers can assign team" ON public.store_memberships FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = manager_user_id);

DROP POLICY IF EXISTS "Managers can update team" ON public.store_memberships;
CREATE POLICY "Managers can update team" ON public.store_memberships FOR UPDATE TO authenticated
  USING (auth.uid() = manager_user_id);

DROP POLICY IF EXISTS "Managers can remove team" ON public.store_memberships;
CREATE POLICY "Managers can remove team" ON public.store_memberships FOR DELETE TO authenticated
  USING (auth.uid() = manager_user_id);

DROP POLICY IF EXISTS "Members can view store team" ON public.store_memberships;
CREATE POLICY "Members can view store team" ON public.store_memberships FOR SELECT TO authenticated
  USING (is_store_member(store_id, manager_user_id, auth.uid()));

DROP POLICY IF EXISTS "Siege can view all memberships" ON public.store_memberships;
CREATE POLICY "Siege can view all memberships" ON public.store_memberships FOR SELECT TO authenticated
  USING (is_siege(auth.uid()));

-- ── STORES ──
DROP POLICY IF EXISTS "Authenticated can view stores" ON public.stores;
CREATE POLICY "Authenticated can view stores" ON public.stores FOR SELECT TO authenticated
  USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Managers can manage stores" ON public.stores;
CREATE POLICY "Managers can manage stores" ON public.stores FOR ALL TO authenticated
  USING (is_manager(auth.uid())) WITH CHECK (is_manager(auth.uid()));

-- ── USER_PREFERENCES ──
DROP POLICY IF EXISTS "Users can view their own preferences" ON public.user_preferences;
CREATE POLICY "Users can view their own preferences" ON public.user_preferences FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert their own preferences" ON public.user_preferences;
CREATE POLICY "Users can insert their own preferences" ON public.user_preferences FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own preferences" ON public.user_preferences;
CREATE POLICY "Users can update their own preferences" ON public.user_preferences FOR UPDATE TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete their own preferences" ON public.user_preferences;
CREATE POLICY "Users can delete their own preferences" ON public.user_preferences FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

-- ── USER_ROLES ──
DROP POLICY IF EXISTS "Users can view their own role" ON public.user_roles;
CREATE POLICY "Users can view their own role" ON public.user_roles FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Siege can view all roles" ON public.user_roles;
CREATE POLICY "Siege can view all roles" ON public.user_roles FOR SELECT TO authenticated
  USING (is_siege(auth.uid()));

-- ── STORAGE (avatars) ──
DROP POLICY IF EXISTS "Avatars are publicly accessible" ON storage.objects;
CREATE POLICY "Avatars are publicly accessible" ON storage.objects FOR SELECT TO authenticated, anon
  USING (bucket_id = 'avatars');

DROP POLICY IF EXISTS "Users can delete own avatar" ON storage.objects;
CREATE POLICY "Users can delete own avatar" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]);

DROP POLICY IF EXISTS "Users can update own avatar" ON storage.objects;
CREATE POLICY "Users can update own avatar" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]);
