import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { urlBase64ToUint8Array } from '@/lib/push';

type PushState = {
  supported: boolean;
  permission: NotificationPermission;
  subscribed: boolean;
  loading: boolean;
};

export function usePushNotifications() {
  const supported = useMemo(
    () => typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window,
    []
  );

  const [state, setState] = useState<PushState>({
    supported,
    permission: typeof Notification !== 'undefined' ? Notification.permission : 'default',
    subscribed: false,
    loading: false,
  });

  const refresh = useCallback(async () => {
    if (!supported) return;
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager.getSubscription();
    setState((s) => ({
      ...s,
      permission: Notification.permission,
      subscribed: Boolean(sub),
    }));
  }, [supported]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const enable = useCallback(async () => {
    if (!supported) {
      toast({ title: 'Non compatible', description: 'Ce navigateur ne prend pas en charge les notifications.' });
      return;
    }

    setState((s) => ({ ...s, loading: true }));
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        toast({ title: 'Autorisation refusée', description: 'Activez les notifications dans les réglages du navigateur.' });
        setState((s) => ({ ...s, permission, loading: false }));
        return;
      }

      const reg = await navigator.serviceWorker.register('/sw.js');
      const { data, error } = await supabase.functions.invoke('push-public-key');
      if (error || !data?.publicKey) throw error || new Error('Missing VAPID public key');

      const applicationServerKey = urlBase64ToUint8Array(data.publicKey);
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey });

      const { error: subErr } = await supabase.functions.invoke('push-subscribe', {
        body: sub.toJSON(),
      });
      if (subErr) throw subErr;

      toast({ title: 'Notifications activées', description: 'Vous recevrez les alertes de rupture urgente même si l’app est fermée.' });
      await refresh();
    } catch (e) {
      console.error('enable push failed', e);
      toast({ title: 'Échec de configuration', description: 'Veuillez réessayer.' });
    } finally {
      setState((s) => ({ ...s, loading: false }));
    }
  }, [refresh, supported]);

  return { ...state, enable, refresh };
}
