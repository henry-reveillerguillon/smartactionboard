import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import type { UserRole } from '@/lib/briefTone';

type DbRole = 'manager' | 'equipe';

function normalizeRole(role: string | null | undefined): UserRole {
  return role === 'equipe' ? 'equipe' : 'manager';
}

export function useUserRole() {
  const { user } = useAuth();
  const [role, setRoleState] = useState<UserRole>('manager');
  const [loading, setLoading] = useState(false);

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
        // create a default role row (POC)
        const { error: insertError } = await supabase
          .from('user_roles')
          .insert({ user_id: user.id, role: 'manager' satisfies DbRole });
        if (insertError) throw insertError;
        setRoleState('manager');
        window.dispatchEvent(new CustomEvent('np:role-changed', { detail: { role: 'manager' as UserRole } }));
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
      if (!user) return;
      const normalized: DbRole = next === 'equipe' ? 'equipe' : 'manager';

      // optimistic
      setRoleState(next);
      window.dispatchEvent(new CustomEvent('np:role-changed', { detail: { role: next } }));

      const { error } = await supabase
        .from('user_roles')
        .upsert({ user_id: user.id, role: normalized }, { onConflict: 'user_id' });

      if (error) {
        // revert by refetch
        await refresh();
      }
    },
    [refresh, user],
  );

  return { role, setRole, loading, refresh };
}
