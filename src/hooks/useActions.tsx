import { useState, useEffect, useCallback } from 'react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Action, ActionCategory, ActionStatus } from '@/types/action';
import { useAuth } from './useAuth';
import { initialActions } from '@/data/actions';
import { useUserRole } from '@/hooks/useUserRole';

export const useActions = () => {
  const { user, profile } = useAuth();
  const { role } = useUserRole();
  const [actions, setActions] = useState<Action[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchActions = useCallback(async () => {
    if (!user) {
      setActions([]);
      setLoading(false);
      return;
    }

    let query = supabase.from('actions').select('*').order('created_at', { ascending: true });

    // Equipe: personal actions OR delegated actions from their store
    // Manager: only personal actions (team views handled elsewhere)
    if (role === 'equipe') {
      const storeId = profile?.store_id;
      if (storeId) {
        // Personal actions (scope=self, own user_id) OR team actions for my store
        query = query.or(`and(scope.eq.self,user_id.eq.${user.id}),and(scope.eq.team,store_id.eq.${storeId})`);
      } else {
        // No store assigned, only personal actions
        query = query.eq('user_id', user.id);
      }
    } else {
      query = query.eq('user_id', user.id);
    }

    const { data, error } = await query;

    if (error) {
      console.error('Error fetching actions:', error);
      setLoading(false);
      return;
    }

    // If no actions exist, seed with initial data (managers only)
    if (data.length === 0 && role === 'manager') {
      await seedActions();
    } else {
      setActions(data.map(mapDbAction));
    }
    setLoading(false);
  }, [user, role, profile?.store_id]);

  const seedActions = async () => {
    if (!user) return;

    const actionsToInsert = initialActions.map(action => ({
      user_id: user.id,
      category: action.category,
      priority: action.priority ?? 'normal',
      title: action.title,
      subtitle: action.subtitle,
      reason: action.reason,
      instruction: action.instruction,
      status: action.status,
      tags: action.tags || [],
      revenue_impact: 120,
      estimated_minutes: action.estimated_minutes ?? null,
    }));

    const { data, error } = await supabase
      .from('actions')
      .insert(actionsToInsert)
      .select();

    if (!error && data) {
      setActions(data.map(mapDbAction));
    }
  };

  const mapDbAction = (dbAction: any): Action => ({
    id: dbAction.id,
    user_id: dbAction.user_id,
    category: dbAction.category as ActionCategory,
    priority: dbAction.priority ?? 'normal',
    title: dbAction.title,
    subtitle: dbAction.subtitle,
    reason: dbAction.reason,
    instruction: dbAction.instruction,
    status: dbAction.status as ActionStatus,
    tags: dbAction.tags,
    revenue_impact: dbAction.revenue_impact,
    estimated_minutes: dbAction.estimated_minutes,
    day: dbAction.day,
    source: dbAction.source,
    completed_at: dbAction.completed_at,
    created_at: dbAction.created_at,
    updated_at: dbAction.updated_at
  });

  const updateActionStatus = async (actionId: string, status: ActionStatus, rejectReason?: string) => {
    const updates: any = { status };
    
    // Set completed_at for terminal statuses
    if (status === 'done') {
      updates.completed_at = new Date().toISOString();
    } else if (status === 'rejected') {
      updates.completed_at = new Date().toISOString();
      if (rejectReason) {
        const existingAction = actions.find(a => a.id === actionId);
        const existingTags = existingAction?.tags ?? [];
        updates.tags = [...existingTags.filter(t => !t.startsWith('Rejet:')), `Rejet: ${rejectReason}`];
      }
    } else if (status === 'pending' || status === 'in_progress') {
      updates.completed_at = null;
      // Remove 'reportée' tag when reopening
      const existingAction2 = actions.find(a => a.id === actionId);
      const existingTags2 = existingAction2?.tags ?? [];
      if (existingTags2.includes('reportée')) {
        updates.tags = existingTags2.filter(t => t !== 'reportée');
      }
    }

    const { error } = await supabase
      .from('actions')
      .update(updates)
      .eq('id', actionId);

    if (!error) {
      // Optimistic local update — no full refetch needed
      setActions(prev =>
        prev.map(a =>
          a.id === actionId ? { ...a, ...updates } : a
        )
      );

      // If action was marked as done, notify the manager (for delegated actions)
      if (status === 'done') {
        try {
          await supabase.functions.invoke('notify-action-completed', {
            body: { action_id: actionId },
          });
        } catch (notifErr) {
          // Don't block the UI if notification fails
          console.error('Failed to send completion notification:', notifErr);
        }
      }
    }

    return { error };
  };

  // Manager-only: convert a personal action into a delegated team action so equipe can see it.
  const delegateAction = async (actionId: string) => {
    if (!user) return { error: new Error('Not authenticated') };
    const storeId = (profile?.store_id ?? '').trim();
    if (!storeId) return { error: new Error('Store is missing on profile') };

    const updates: any = {
      status: 'delegated',
      scope: 'team',
      manager_user_id: user.id,
      store_id: storeId,
    };

    const { error } = await supabase.from('actions').update(updates).eq('id', actionId);

    if (!error) {
      setActions((prev) => prev.map((a) => (a.id === actionId ? { ...a, ...updates } : a)));
    }

    return { error };
  };

  // Postpone action to tomorrow
  const postponeAction = async (actionId: string) => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowKey = tomorrow.toISOString().slice(0, 10);

    // Add 'reportée' tag to identify postponed actions
    const existingAction = actions.find(a => a.id === actionId);
    const existingTags = existingAction?.tags ?? [];
    const updatedTags = existingTags.includes('reportée') ? existingTags : [...existingTags, 'reportée'];

    const { error } = await supabase
      .from('actions')
      .update({ day: tomorrowKey, tags: updatedTags })
      .eq('id', actionId);

    if (!error) {
      setActions(prev => prev.filter(a => a.id !== actionId));
      window.dispatchEvent(new Event('actions-updated'));
      toast.success('Action reportée à demain');
    }

    return { error };
  };

  useEffect(() => {
    fetchActions();
  }, [fetchActions]);

  // Sync across multiple useActions instances
  useEffect(() => {
    const handler = () => fetchActions();
    window.addEventListener('actions-updated', handler);
    return () => window.removeEventListener('actions-updated', handler);
  }, [fetchActions]);

  const pendingActions = actions.filter(a => a.status === 'pending');
  const completedActions = actions.filter(a => a.status === 'done');

  // Cancel postpone: move action back to today and remove 'reportée' tag
  const cancelPostpone = async (actionId: string) => {
    const todayKey = new Date().toISOString().slice(0, 10);
    const existingAction = actions.find(a => a.id === actionId);
    const existingTags = existingAction?.tags ?? [];
    const updatedTags = existingTags.filter(t => t !== 'reportée');

    const { error } = await supabase
      .from('actions')
      .update({ day: todayKey, tags: updatedTags, status: 'pending', completed_at: null })
      .eq('id', actionId);

    if (!error) {
      setActions(prev => prev.map(a =>
        a.id === actionId
          ? { ...a, day: todayKey, tags: updatedTags, status: 'pending' as ActionStatus, completed_at: undefined }
          : a
      ));
      window.dispatchEvent(new Event('actions-updated'));
      toast.success('Action remise à aujourd\'hui');
    }

    return { error };
  };

  const pendingActions = actions.filter(a => a.status === 'pending');
  const completedActions = actions.filter(a => a.status === 'done');

  return {
    actions,
    loading,
    pendingActions,
    completedActions,
    updateActionStatus,
    delegateAction,
    postponeAction,
    cancelPostpone,
    refetch: fetchActions
  };
};
