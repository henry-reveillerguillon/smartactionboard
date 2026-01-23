import { motion, AnimatePresence } from 'framer-motion';
import { Bell, Package, User, TrendingUp, Settings, Check, AlertTriangle, CircleUserRound } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import BottomNav from '@/components/BottomNav';
import { useNavigate } from 'react-router-dom';
import { useNotifications } from '@/hooks/useNotifications';
import { NotificationType, NotificationPriority } from '@/types/action';
import { Button } from '@/components/ui/button';
import { usePushNotifications } from '@/hooks/usePushNotifications';

const typeConfig: Record<NotificationType, { icon: typeof Bell; className: string }> = {
  stockout: { icon: AlertTriangle, className: 'bg-destructive/10 text-destructive' },
  vip: { icon: User, className: 'bg-info/10 text-info' },
  performance: { icon: TrendingUp, className: 'bg-success/10 text-success' },
  system: { icon: Settings, className: 'bg-muted text-muted-foreground' }
};

const priorityBadge: Record<NotificationPriority, string> = {
  urgent: 'bg-destructive text-destructive-foreground',
  high: 'bg-destructive/20 text-destructive',
  normal: 'bg-primary/10 text-primary',
  low: 'bg-muted text-muted-foreground'
};

const priorityLabel: Record<NotificationPriority, string> = {
  urgent: 'Urgent',
  high: 'Élevée',
  normal: 'Normale',
  low: 'Faible',
};

const Notifications = () => {
  const navigate = useNavigate();
  const { notifications, loading, unreadCount, markAsRead, markAllAsRead } = useNotifications();
  const push = usePushNotifications();

  return (
    <div className="app-container">
      {/* Header */}
      <header className="safe-top px-5 pb-4 bg-card border-b border-border">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Notifications</h1>
            <p className="text-muted-foreground text-sm mt-0.5">
              {unreadCount > 0 ? `${unreadCount} non lue${unreadCount > 1 ? 's' : ''}` : 'Rien à signaler'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => navigate('/profile')}
              className="text-muted-foreground"
              aria-label="Mon profil"
            >
              <CircleUserRound className="w-5 h-5" />
            </Button>

            {unreadCount > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={markAllAsRead}
                className="text-primary"
              >
                <Check className="w-4 h-4 mr-1" />
                Tout marquer comme lu
              </Button>
            )}
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between gap-3">
          <div className="text-sm text-muted-foreground">
            Les ruptures urgentes peuvent vous alerter même lorsque l’app est fermée.
          </div>
          <Button
            variant="secondary"
            size="sm"
            disabled={!push.supported || push.loading || push.permission === 'denied' || push.subscribed}
            onClick={push.enable}
          >
            {push.subscribed ? 'Notifications activées' : push.permission === 'denied' ? 'Bloqué' : 'Activer'}
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <main className="px-5 py-4">
        {loading ? (
          <div className="text-center py-8 text-muted-foreground">Chargement…</div>
        ) : notifications.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-center py-12"
          >
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-muted flex items-center justify-center">
              <Bell className="w-8 h-8 text-muted-foreground" />
            </div>
            <h3 className="text-lg font-semibold text-foreground mb-2">Aucune notification</h3>
            <p className="text-muted-foreground text-sm">
              Vous verrez ici les alertes (ruptures urgentes, etc.).
            </p>
          </motion.div>
        ) : (
          <div className="space-y-3">
            <AnimatePresence>
              {notifications.map((notification, index) => {
                const config = typeConfig[notification.type];
                const Icon = config.icon;
                const timeAgo = notification.created_at
                  ? formatDistanceToNow(new Date(notification.created_at), { addSuffix: true })
                  : 'Just now';

                return (
                  <motion.button
                    key={notification.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 20 }}
                    transition={{ delay: index * 0.05 }}
                    onClick={() => markAsRead(notification.id)}
                    className={`w-full text-left bg-card rounded-xl p-4 border transition-all ${
                      notification.read
                        ? 'border-border opacity-70'
                        : 'border-primary/20 shadow-sm'
                    }`}
                  >
                    <div className="flex gap-3">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${config.className}`}>
                        <Icon className="w-5 h-5" />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          {!notification.read && (
                            <span className="w-2 h-2 rounded-full bg-primary" />
                          )}
                          <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                            priorityBadge[notification.priority]
                          }`}>
                            {priorityLabel[notification.priority]}
                          </span>
                        </div>

                        <h3 className="font-semibold text-foreground text-sm">
                          {notification.title}
                        </h3>
                        <p className="text-muted-foreground text-sm mt-1 line-clamp-2">
                          {notification.message}
                        </p>
                        <p className="text-xs text-muted-foreground mt-2">
                          {timeAgo}
                        </p>
                      </div>
                    </div>
                  </motion.button>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </main>

      <BottomNav active="notifications" onNavigate={(item) => {
        if (item === 'home') navigate('/');
        else if (item === 'stats') navigate('/stats');
      }} />
    </div>
  );
};

export default Notifications;
