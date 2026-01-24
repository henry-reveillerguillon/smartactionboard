import { useCallback, useEffect, useMemo, useState } from 'react';
import { Users, UserMinus, UserPlus, Shield } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useStores } from '@/hooks/useStores';
import { z } from 'zod';

type DirectoryUser = {
  user_id: string;
  display_name: string | null;
};

type MembershipRow = {
  id: string;
  member_user_id: string;
  store_id: string;
};

const uuidSchema = z.string().uuid();

export function TeamManagementCard({
  managerUserId,
  defaultStoreId,
}: {
  managerUserId: string;
  defaultStoreId?: string | null;
}) {
  const { stores, loading: storesLoading, getStore } = useStores();
  const [loading, setLoading] = useState(false);
  const [directory, setDirectory] = useState<DirectoryUser[]>([]);
  const [memberships, setMemberships] = useState<MembershipRow[]>([]);

  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [selectedStoreId, setSelectedStoreId] = useState<string>(defaultStoreId ?? '');

  const [removal, setRemoval] = useState<null | { membershipId: string; memberUserId: string }>(null);

  const directoryById = useMemo(() => {
    const map = new Map<string, DirectoryUser>();
    for (const u of directory) map.set(u.user_id, u);
    return map;
  }, [directory]);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [dirRes, teamRes] = await Promise.all([
        supabase.from('user_directory').select('user_id,display_name').order('display_name', { ascending: true }).limit(200),
        supabase
          .from('store_memberships')
          .select('id,member_user_id,store_id')
          .eq('manager_user_id', managerUserId)
          .order('created_at', { ascending: false }),
      ]);

      if (dirRes.error) throw dirRes.error;
      if (teamRes.error) throw teamRes.error;

      setDirectory((dirRes.data ?? []) as DirectoryUser[]);
      setMemberships((teamRes.data ?? []) as MembershipRow[]);
    } catch (e) {
      console.error('team refresh failed', e);
      toast({ title: 'Échec', description: 'Impossible de charger l’équipe.' });
    } finally {
      setLoading(false);
    }
  }, [managerUserId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Keep a sensible default store selected (single-store UX).
  useEffect(() => {
    if (selectedStoreId) return;
    if (defaultStoreId) {
      setSelectedStoreId(defaultStoreId);
      return;
    }
    if (stores[0]?.id) setSelectedStoreId(stores[0].id);
  }, [defaultStoreId, selectedStoreId, stores]);

  const assignStore = useCallback(async () => {
    const uid = uuidSchema.safeParse(selectedUserId);
    if (!uid.success) return;

    const storeId = z.string().min(1).max(60).safeParse(selectedStoreId);
    if (!storeId.success) return;

    setLoading(true);
    try {
      // Remove existing membership for this manager->member to keep a single row.
      await supabase
        .from('store_memberships')
        .delete()
        .eq('manager_user_id', managerUserId)
        .eq('member_user_id', selectedUserId);

      const { error } = await supabase.from('store_memberships').insert({
        manager_user_id: managerUserId,
        member_user_id: selectedUserId,
        store_id: selectedStoreId,
      });
      if (error) throw error;

      toast({ title: 'Membre assigné', description: 'Le magasin du membre a été mis à jour.' });
      await refresh();
    } catch (e) {
      console.error('assign store failed', e);
      toast({ title: 'Échec', description: 'Impossible d’assigner ce membre.' });
    } finally {
      setLoading(false);
    }
  }, [managerUserId, refresh, selectedStoreId, selectedUserId]);

  const promoteToManager = useCallback(
    async (memberUserId: string) => {
      const parsed = uuidSchema.safeParse(memberUserId);
      if (!parsed.success) return;

      setLoading(true);
      try {
        const { error } = await supabase.functions.invoke('assign-user-role', {
          body: { targetUserId: memberUserId, role: 'manager' },
        });
        if (error) throw error;
        toast({ title: 'Rôle mis à jour', description: 'Le membre est maintenant Manager.' });
      } catch (e) {
        console.error('promote failed', e);
        toast({ title: 'Échec', description: 'Impossible de promouvoir ce membre.' });
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const removeMember = useCallback(
    async (membershipId: string, memberUserId: string) => {
      setLoading(true);
      try {
        const { error } = await supabase
          .from('store_memberships')
          .delete()
          .eq('id', membershipId)
          .eq('manager_user_id', managerUserId)
          .eq('member_user_id', memberUserId);
        if (error) throw error;

        toast({ title: 'Membre retiré', description: 'Le membre a été retiré de ton équipe.' });
        await refresh();
      } catch (e) {
        console.error('remove member failed', e);
        toast({ title: 'Échec', description: 'Impossible de retirer ce membre.' });
      } finally {
        setLoading(false);
      }
    },
    [managerUserId, refresh],
  );

  return (
    <section className="bg-card rounded-2xl p-5 border border-border">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
              <Users className="w-4 h-4 text-primary" />
            </div>
            <h2 className="font-semibold text-foreground">Gestion équipe</h2>
          </div>
          <p className="text-sm text-muted-foreground mt-2">
            Ajouter/retirer des membres d’un magasin, et promouvoir un membre en Manager.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={refresh} disabled={loading}>
          Actualiser
        </Button>
      </div>

      <div className="mt-4 grid gap-4">
        <div className="grid gap-2">
          <Label>Membre</Label>
          <Select value={selectedUserId} onValueChange={setSelectedUserId}>
            <SelectTrigger className="h-10 w-full rounded-xl bg-secondary">
              <SelectValue placeholder="Choisir un membre" />
            </SelectTrigger>
            <SelectContent>
              {directory
                .filter((u) => u.user_id !== managerUserId)
                .map((u) => (
                  <SelectItem key={u.user_id} value={u.user_id}>
                    {u.display_name || u.user_id.slice(0, 8)}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
        </div>

        <div className="grid gap-2">
          <Label>Magasin assigné</Label>
          <Select value={selectedStoreId} onValueChange={setSelectedStoreId}>
            <SelectTrigger className="h-10 w-full rounded-xl bg-secondary">
              <SelectValue placeholder="Sélectionner un magasin" />
            </SelectTrigger>
            <SelectContent>
              {stores.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Button
          onClick={assignStore}
          disabled={loading || storesLoading || !uuidSchema.safeParse(selectedUserId).success || !selectedStoreId}
          className="w-full"
        >
          <UserPlus className="w-4 h-4 mr-2" />
          Assigner au magasin
        </Button>

        <div className="rounded-xl border border-border p-4">
          <p className="text-sm font-medium text-foreground">Équipe actuelle</p>
          <div className="mt-3 grid gap-2">
            {memberships.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aucun membre assigné pour l’instant.</p>
            ) : (
              memberships.map((m) => {
                const u = directoryById.get(m.member_user_id);
                const store = getStore(m.store_id);
                return (
                  <div key={m.id} className="flex items-center justify-between gap-3 rounded-xl bg-secondary px-3 py-2">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">{u?.display_name || m.member_user_id.slice(0, 8)}</p>
                      <p className="text-xs text-muted-foreground truncate">Magasin: {store?.label || m.store_id}</p>
                    </div>
                      <div className="flex items-center gap-2">
                        <AlertDialog
                          open={removal?.membershipId === m.id}
                          onOpenChange={(open) => setRemoval(open ? { membershipId: m.id, memberUserId: m.member_user_id } : null)}
                        >
                          <AlertDialogTrigger asChild>
                            <Button variant="secondary" size="sm" disabled={loading}>
                              <UserMinus className="w-4 h-4 mr-2" />
                              Retirer
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Retirer ce membre ?</AlertDialogTitle>
                              <AlertDialogDescription>
                                Le membre ne fera plus partie de l’équipe assignée à ce magasin.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel disabled={loading}>Annuler</AlertDialogCancel>
                              <AlertDialogAction
                                disabled={loading}
                                onClick={async () => {
                                  setRemoval(null);
                                  await removeMember(m.id, m.member_user_id);
                                }}
                              >
                                Retirer
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>

                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={loading}
                          onClick={() => promoteToManager(m.member_user_id)}
                        >
                          <Shield className="w-4 h-4 mr-2" />
                          Promouvoir
                        </Button>
                      </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
