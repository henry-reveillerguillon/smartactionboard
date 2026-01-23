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
      toast({ title: 'Push not supported', description: 'This browser does not support push notifications.' });
      return;
    }

    setState((s) => ({ ...s, loading: true }));
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        toast({ title: 'Permission denied', description: 'Enable notifications in your browser settings.' });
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

      toast({ title: 'Push enabled', description: 'You’ll receive urgent stockout alerts even when the app is closed.' });
      await refresh();
    } catch (e) {
      console.error('enable push failed', e);
      toast({ title: 'Push setup failed', description: 'Please try again.' });
    } finally {
      setState((s) => ({ ...s, loading: false }));
    }
  }, [refresh, supported]);

  return { ...state, enable, refresh };
}
