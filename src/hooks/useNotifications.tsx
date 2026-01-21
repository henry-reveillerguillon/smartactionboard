import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Notification, NotificationType, NotificationPriority } from '@/types/action';
import { useAuth } from './useAuth';

const mockNotifications: Omit<Notification, 'id' | 'user_id' | 'created_at'>[] = [
  {
    type: 'stockout',
    title: 'Critical Stock Alert',
    message: 'Slim Jeans Size 38 has only 2 units left. Immediate action required.',
    priority: 'urgent',
    read: false
  },
  {
    type: 'vip',
    title: 'VIP Arriving Soon',
    message: 'Mrs. Martin scheduled for Click & Collect at 10:00 AM.',
    priority: 'high',
    read: false
  },
  {
    type: 'performance',
    title: 'Zone Performance Update',
    message: 'Bath Section sales recovered +5% after your morning action.',
    priority: 'normal',
    read: true
  },
  {
    type: 'system',
    title: 'Daily Brief Ready',
    message: 'Your personalized action plan for today is now available.',
    priority: 'low',
    read: true
  }
];

export const useNotifications = () => {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchNotifications = useCallback(async () => {
    if (!user) {
      setNotifications([]);
      setLoading(false);
      return;
    }

    const { data, error } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching notifications:', error);
      setLoading(false);
      return;
    }

    // If no notifications exist, seed with mock data
    if (data.length === 0) {
      await seedNotifications();
    } else {
      setNotifications(data.map(mapDbNotification));
    }
    setLoading(false);
  }, [user]);

  const seedNotifications = async () => {
    if (!user) return;

    const notificationsToInsert = mockNotifications.map(n => ({
      user_id: user.id,
      type: n.type,
      title: n.title,
      message: n.message,
      priority: n.priority,
      read: n.read
    }));

    const { data, error } = await supabase
      .from('notifications')
      .insert(notificationsToInsert)
      .select();

    if (!error && data) {
      setNotifications(data.map(mapDbNotification));
    }
  };

  const mapDbNotification = (dbNotif: any): Notification => ({
    id: dbNotif.id,
    user_id: dbNotif.user_id,
    type: dbNotif.type as NotificationType,
    title: dbNotif.title,
    message: dbNotif.message,
    priority: dbNotif.priority as NotificationPriority,
    read: dbNotif.read,
    action_id: dbNotif.action_id,
    created_at: dbNotif.created_at
  });

  const markAsRead = async (notificationId: string) => {
    const { error } = await supabase
      .from('notifications')
      .update({ read: true })
      .eq('id', notificationId);

    if (!error) {
      setNotifications(prev =>
        prev.map(n =>
          n.id === notificationId ? { ...n, read: true } : n
        )
      );
    }
  };

  const markAllAsRead = async () => {
    if (!user) return;

    const { error } = await supabase
      .from('notifications')
      .update({ read: true })
      .eq('user_id', user.id)
      .eq('read', false);

    if (!error) {
      setNotifications(prev =>
        prev.map(n => ({ ...n, read: true }))
      );
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const unreadCount = notifications.filter(n => !n.read).length;

  return {
    notifications,
    loading,
    unreadCount,
    markAsRead,
    markAllAsRead,
    refetch: fetchNotifications
  };
};
