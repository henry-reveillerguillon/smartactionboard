import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import type { UserRole } from '@/lib/briefTone';

type DbRole = 'manager' | 'equipe' | 'siege';

function normalizeRole(role: string | null | undefined): UserRole {
  if (role === 'equipe') return 'equipe';
  if (role === 'siege') return 'siege';
  return 'manager';
}

export function useUserRole() {
  const { user } = useAuth();
  // Default to the least-privileged role until the backend confirms.
  const [role, setRoleState] = useState<UserRole>('equipe');
  // Start with loading=true to prevent premature redirects before role is fetched
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', user.id)
        .maybeSingle();

      if (error) throw error;

      if (!data) {
        // Create a default (least-privileged) role row if missing.
        const { error: insertError } = await supabase
          .from('user_roles')
          .insert({ user_id: user.id, role: 'equipe' satisfies DbRole });
        if (insertError) throw insertError;
        setRoleState('equipe');
        window.dispatchEvent(new CustomEvent('np:role-changed', { detail: { role: 'equipe' as UserRole } }));
        return;
      }

      const next = normalizeRole(data.role);
      setRoleState(next);
      window.dispatchEvent(new CustomEvent('np:role-changed', { detail: { role: next } }));
    } catch {
      // keep last known role
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const setRole = useCallback(
    async (next: UserRole) => {
      // Users cannot directly modify their own role after creation.
      // Role changes must go through manager-controlled backend functions.
      await refresh();
    },
    [refresh, user],
  );

  return { role, setRole, loading, refresh };
}
