-- Add delegation fields to actions
ALTER TABLE public.actions
ADD COLUMN IF NOT EXISTS scope text NOT NULL DEFAULT 'self',
ADD COLUMN IF NOT EXISTS manager_user_id uuid,
ADD COLUMN IF NOT EXISTS store_id text;

CREATE INDEX IF NOT EXISTS idx_actions_scope ON public.actions (scope);
CREATE INDEX IF NOT EXISTS idx_actions_team_lookup ON public.actions (store_id, manager_user_id) WHERE scope = 'team';

-- Rework RLS policies to support team-delegated actions
DROP POLICY IF EXISTS "Users can view their own actions" ON public.actions;
DROP POLICY IF EXISTS "Users can create their own actions" ON public.actions;
DROP POLICY IF EXISTS "Users can update their own actions" ON public.actions;
DROP POLICY IF EXISTS "Users can delete their own actions" ON public.actions;
DROP POLICY IF EXISTS "Managers can view team actions" ON public.actions;

-- Self actions (default)
CREATE POLICY "Users can view their own actions"
ON public.actions
FOR SELECT
USING (scope = 'self' AND auth.uid() = user_id);

CREATE POLICY "Users can update their own actions"
ON public.actions
FOR UPDATE
USING (scope = 'self' AND auth.uid() = user_id)
WITH CHECK (scope = 'self' AND auth.uid() = user_id);

-- Managers create/delete their own actions (including team actions they create)
CREATE POLICY "Managers can create actions"
ON public.actions
FOR INSERT
WITH CHECK (public.is_manager(auth.uid()) AND auth.uid() = user_id);

CREATE POLICY "Managers can delete actions"
ON public.actions
FOR DELETE
USING (public.is_manager(auth.uid()) AND auth.uid() = user_id);

-- Team actions: visible to manager + all members of that manager's store
CREATE POLICY "Managers can view their team actions"
ON public.actions
FOR SELECT
USING (scope = 'team' AND manager_user_id = auth.uid());

CREATE POLICY "Managers can update their team actions"
ON public.actions
FOR UPDATE
USING (scope = 'team' AND manager_user_id = auth.uid())
WITH CHECK (scope = 'team' AND manager_user_id = auth.uid());

CREATE POLICY "Managers can delete their team actions"
ON public.actions
FOR DELETE
USING (scope = 'team' AND manager_user_id = auth.uid());

CREATE POLICY "Team members can view delegated actions"
ON public.actions
FOR SELECT
USING (
  scope = 'team'
  AND EXISTS (
    SELECT 1
    FROM public.store_memberships m
    WHERE m.member_user_id = auth.uid()
      AND m.manager_user_id = actions.manager_user_id
      AND m.store_id = actions.store_id
  )
);

CREATE POLICY "Team members can update delegated actions"
ON public.actions
FOR UPDATE
USING (
  scope = 'team'
  AND EXISTS (
    SELECT 1
    FROM public.store_memberships m
    WHERE m.member_user_id = auth.uid()
      AND m.manager_user_id = actions.manager_user_id
      AND m.store_id = actions.store_id
  )
)
WITH CHECK (
  scope = 'team'
  AND EXISTS (
    SELECT 1
    FROM public.store_memberships m
    WHERE m.member_user_id = auth.uid()
      AND m.manager_user_id = actions.manager_user_id
      AND m.store_id = actions.store_id
  )
);
