import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Action, ActionCategory, ActionStatus } from '@/types/action';
import { useAuth } from './useAuth';
import { initialActions } from '@/data/actions';

export const useActions = () => {
  const { user } = useAuth();
  const [actions, setActions] = useState<Action[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchActions = useCallback(async () => {
    if (!user) {
      setActions([]);
      setLoading(false);
      return;
    }

    const { data, error } = await supabase
      .from('actions')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: true });

    if (error) {
      console.error('Error fetching actions:', error);
      setLoading(false);
      return;
    }

    // If no actions exist, seed with initial data
    if (data.length === 0) {
      await seedActions();
    } else {
      setActions(data.map(mapDbAction));
    }
    setLoading(false);
  }, [user]);

  const seedActions = async () => {
    if (!user) return;

    const actionsToInsert = initialActions.map(action => ({
      user_id: user.id,
      category: action.category,
      title: action.title,
      subtitle: action.subtitle,
      reason: action.reason,
      instruction: action.instruction,
      status: action.status,
      tags: action.tags || [],
      revenue_impact: 120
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
    title: dbAction.title,
    subtitle: dbAction.subtitle,
    reason: dbAction.reason,
    instruction: dbAction.instruction,
    status: dbAction.status as ActionStatus,
    tags: dbAction.tags,
    revenue_impact: dbAction.revenue_impact,
    day: dbAction.day,
    source: dbAction.source,
    completed_at: dbAction.completed_at,
    created_at: dbAction.created_at,
    updated_at: dbAction.updated_at
  });

  const updateActionStatus = async (actionId: string, status: ActionStatus) => {
    const updates: any = { status };
    if (status === 'done') updates.completed_at = new Date().toISOString();
    if (status === 'pending') updates.completed_at = null;

    const { error } = await supabase
      .from('actions')
      .update(updates)
      .eq('id', actionId);

    if (!error) {
      setActions(prev =>
        prev.map(a =>
          a.id === actionId ? { ...a, ...updates } : a
        )
      );
    }

    return { error };
  };

  useEffect(() => {
    fetchActions();
  }, [fetchActions]);

  const pendingActions = actions.filter(a => a.status === 'pending');
  const completedActions = actions.filter(a => a.status === 'done');

  return {
    actions,
    loading,
    pendingActions,
    completedActions,
    updateActionStatus,
    refetch: fetchActions
  };
};
