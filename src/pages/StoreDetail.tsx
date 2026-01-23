import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, Search, Store as StoreIcon, Users } from 'lucide-react';

import { AppHeader } from '@/components/AppHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useAuth } from '@/hooks/useAuth';
import { useStores } from '@/hooks/useStores';
import { useUserRole } from '@/hooks/useUserRole';
import { toast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';

type MembershipRow = {
  id: string;
  member_user_id: string;
  store_id: string;
};

type DirectoryUser = {
  user_id: string;
  display_name: string | null;
};

type ActionRow = {
  id: string;
  user_id: string;
  title: string;
  subtitle: string;
  category: string;
  status: string;
  day: string;
  created_at: string;
  completed_at: string | null;
};

function todayISODate() {
  return new Date().toISOString().slice(0, 10);
}

export default function StoreDetail() {
  const navigate = useNavigate();
  const { storeId } = useParams();

  const { user, loading: authLoading } = useAuth();
  const { role, loading: roleLoading } = useUserRole();
  const { stores, loading: storesLoading, getStore } = useStores();

  const [loading, setLoading] = useState(false);
  const [q, setQ] = useState('');
  const [memberships, setMemberships] = useState<MembershipRow[]>([]);
  const [directoryById, setDirectoryById] = useState<Map<string, DirectoryUser>>(new Map());
  const [actions, setActions] = useState<ActionRow[]>([]);

  // Auth gate
  useEffect(() => {
    if (!authLoading && !user) navigate('/auth');
  }, [authLoading, navigate, user]);

  const isManager = role === 'manager';

  const store = useMemo(() => {
    if (!storeId) return null;
    return getStore(storeId);
  }, [getStore, storeId]);

  const refresh = useCallback(async () => {
    if (!user || !storeId) return;
    if (!isManager) return;

    setLoading(true);
    try {
      const teamRes = await supabase
        .from('store_memberships')
        .select('id,member_user_id,store_id')
        .eq('manager_user_id', user.id)
        .eq('store_id', storeId)
        .order('created_at', { ascending: false });
      if (teamRes.error) throw teamRes.error;

      const teamRows = (teamRes.data ?? []) as MembershipRow[];
      setMemberships(teamRows);

      const memberIds = Array.from(new Set(teamRows.map((m) => m.member_user_id)));
      if (memberIds.length === 0) {
        setDirectoryById(new Map());
        setActions([]);
        return;
      }

      const [dirRes, actionsRes] = await Promise.all([
        supabase.from('user_directory').select('user_id,display_name').in('user_id', memberIds).limit(200),
        supabase
          .from('actions')
          .select('id,user_id,title,subtitle,category,status,day,created_at,completed_at')
          .in('user_id', memberIds)
          .eq('day', todayISODate())
          .order('created_at', { ascending: true }),
      ]);

      if (dirRes.error) throw dirRes.error;
      if (actionsRes.error) throw actionsRes.error;

      const map = new Map<string, DirectoryUser>();
      for (const u of (dirRes.data ?? []) as DirectoryUser[]) map.set(u.user_id, u);
      setDirectoryById(map);

      setActions((actionsRes.data ?? []) as ActionRow[]);
    } catch (e) {
      console.error('store detail refresh failed', e);
      toast({ title: 'Échec', description: 'Impossible de charger les données du magasin.' });
    } finally {
      setLoading(false);
    }
  }, [isManager, storeId, user]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const members = useMemo(() => {
    const uniq = new Map<string, { user_id: string; display_name: string }>();
    for (const m of memberships) {
      const u = directoryById.get(m.member_user_id);
      const name = u?.display_name || m.member_user_id.slice(0, 8);
      uniq.set(m.member_user_id, { user_id: m.member_user_id, display_name: name });
    }
    return Array.from(uniq.values()).sort((a, b) => a.display_name.localeCompare(b.display_name));
  }, [directoryById, memberships]);

  const filteredMembers = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return members;
    return members.filter((m) => m.display_name.toLowerCase().includes(term) || m.user_id.toLowerCase().includes(term));
  }, [members, q]);

  const actionsByUser = useMemo(() => {
    const term = q.trim().toLowerCase();
    const map = new Map<string, ActionRow[]>();
    for (const a of actions) {
      if (term) {
        const hay = `${a.title} ${a.subtitle} ${a.category} ${a.status}`.toLowerCase();
        const userName = directoryById.get(a.user_id)?.display_name ?? '';
        if (!hay.includes(term) && !userName.toLowerCase().includes(term) && !a.user_id.toLowerCase().includes(term)) {
          continue;
        }
      }
      const prev = map.get(a.user_id) ?? [];
      prev.push(a);
      map.set(a.user_id, prev);
    }
    return map;
  }, [actions, directoryById, q]);

  const subtitle = useMemo(() => {
    if (storesLoading) return 'Chargement…';
    if (!storeId) return 'Magasin introuvable';
    const base = store?.label ?? storeId;
    const count = memberships.length;
    return `${base} • ${count} membre${count > 1 ? 's' : ''}`;
  }, [memberships.length, store?.label, storeId, storesLoading]);

  return (
    <div className="app-container">
      <AppHeader
        title="Détail magasin"
        subtitle={subtitle}
        left={
          <button
            onClick={() => navigate(-1)}
            className="mt-0.5 text-muted-foreground hover:text-foreground transition-colors"
            aria-label="Retour"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
        }
        right={
          <Button variant="secondary" size="sm" onClick={refresh} disabled={loading || !isManager}>
            Actualiser
          </Button>
        }
      />

      <main className="px-5 py-6 space-y-4">
        {!roleLoading && !isManager && (
          <section className="bg-card rounded-2xl p-5 border border-border">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-muted flex items-center justify-center shrink-0">
                <StoreIcon className="w-5 h-5 text-muted-foreground" />
              </div>
              <div>
                <h2 className="font-semibold text-foreground">Accès restreint</h2>
                <p className="text-sm text-muted-foreground mt-1">Cette page est réservée aux Managers.</p>
              </div>
            </div>
          </section>
        )}

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            className="pl-9"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Rechercher (membre, action, statut)"
            autoComplete="off"
          />
        </div>

        <section className="bg-card rounded-2xl p-5 border border-border">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                <Users className="w-4 h-4 text-primary" />
              </div>
              <h2 className="font-semibold text-foreground">Équipe assignée</h2>
            </div>
            <p className="text-xs text-muted-foreground">Actions du jour: {todayISODate()}</p>
          </div>

          <div className="mt-4 overflow-hidden rounded-xl border border-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Membre</TableHead>
                  <TableHead className="w-[120px]">Actions</TableHead>
                  <TableHead className="w-[140px]">Terminées</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {storesLoading || loading ? (
                  <TableRow>
                    <TableCell colSpan={3} className="text-muted-foreground">
                      Chargement…
                    </TableCell>
                  </TableRow>
                ) : filteredMembers.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={3} className="text-muted-foreground">
                      Aucun membre.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredMembers.map((m) => {
                    const list = actionsByUser.get(m.user_id) ?? [];
                    const done = list.filter((a) => a.status === 'done').length;
                    return (
                      <TableRow key={m.user_id}>
                        <TableCell className="font-medium text-foreground">{m.display_name}</TableCell>
                        <TableCell>{list.length}</TableCell>
                        <TableCell>{done}</TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>

          {isManager && filteredMembers.length > 0 && (
            <div className="mt-4 space-y-3">
              {filteredMembers.map((m) => {
                const list = actionsByUser.get(m.user_id) ?? [];
                if (q.trim() && list.length === 0) return null;
                return (
                  <div key={m.user_id} className="rounded-xl border border-border p-4">
                    <p className="text-sm font-semibold text-foreground">{m.display_name}</p>
                    {list.length === 0 ? (
                      <p className="mt-2 text-sm text-muted-foreground">Aucune action pour aujourd’hui.</p>
                    ) : (
                      <ul className="mt-3 space-y-2">
                        {list.map((a) => (
                          <li key={a.id} className="rounded-lg bg-secondary px-3 py-2">
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-foreground truncate">{a.title}</p>
                                <p className="text-xs text-muted-foreground truncate">{a.subtitle}</p>
                              </div>
                              <span className="text-xs text-muted-foreground shrink-0">
                                {a.status === 'done' ? 'Fait' : 'À faire'}
                              </span>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
