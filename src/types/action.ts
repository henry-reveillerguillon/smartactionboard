export type ActionCategory = 'STOCK' | 'CLIENT' | 'MERCH';
export type ActionStatus = 'pending' | 'done' | 'delegated';

export interface Action {
  id: string;
  user_id?: string;
  category: ActionCategory;
  title: string;
  subtitle: string;
  reason: string;
  instruction: string;
  status: ActionStatus;
  tags?: string[];
  revenue_impact?: number;
  day?: string; // YYYY-MM-DD
  source?: 'seed' | 'ai';
  completed_at?: string;
  created_at?: string;
  updated_at?: string;
}

export type NotificationType = 'stockout' | 'vip' | 'performance' | 'system';
export type NotificationPriority = 'low' | 'normal' | 'high' | 'urgent';

export interface Notification {
  id: string;
  user_id?: string;
  type: NotificationType;
  title: string;
  message: string;
  priority: NotificationPriority;
  read: boolean;
  action_id?: string;
  created_at?: string;
}

export interface Profile {
  id: string;
  user_id: string;
  display_name?: string;
  store_name?: string;
  created_at?: string;
  updated_at?: string;
}

export interface WeeklyStats {
  date: string;
  completed: number;
  revenue: number;
}

export interface CategoryStats {
  category: ActionCategory;
  count: number;
  percentage: number;
}
