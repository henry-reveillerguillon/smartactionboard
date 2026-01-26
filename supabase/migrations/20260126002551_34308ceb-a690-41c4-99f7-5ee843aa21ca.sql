-- Fix delegation visibility: team members should see delegated actions from their store
-- Drop the old policy that checks store_memberships (obsolete table)
DROP POLICY IF EXISTS "Team members can view delegated actions" ON public.actions;
DROP POLICY IF EXISTS "Team members can update delegated actions" ON public.actions;

-- Create new policies that check profiles.store_id instead
CREATE POLICY "Team members can view delegated actions"
ON public.actions
FOR SELECT
USING (
  scope = 'team'
  AND store_id IS NOT NULL
  AND store_id = (SELECT store_id FROM public.profiles WHERE user_id = auth.uid())
);

CREATE POLICY "Team members can update delegated actions"
ON public.actions
FOR UPDATE
USING (
  scope = 'team'
  AND store_id IS NOT NULL
  AND store_id = (SELECT store_id FROM public.profiles WHERE user_id = auth.uid())
)
WITH CHECK (
  scope = 'team'
  AND store_id IS NOT NULL
  AND store_id = (SELECT store_id FROM public.profiles WHERE user_id = auth.uid())
);