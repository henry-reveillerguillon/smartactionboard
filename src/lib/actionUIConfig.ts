import {
  Package, User, TrendingUp, AlertTriangle, AlertCircle, Minus,
  CheckCircle2, Clock, Users, XCircle, Ban,
} from 'lucide-react';
import type { ActionCategory, ActionPriority, ActionStatus } from '@/types/action';

/* ──────────────────────────────────────────────
 *  Shared UI configuration for action cards
 *  and action detail modal.
 * ────────────────────────────────────────────── */

export const categoryConfig: Record<ActionCategory, {
  icon: typeof Package;
  label: string;
  /** Tailwind text color class */
  color: string;
  /** Tailwind bg color class */
  bgColor: string;
  /** Smart-card CSS class (left-border color) */
  cardClass: string;
}> = {
  STOCK: {
    icon: Package,
    label: 'Stock',
    color: 'text-category-stock',
    bgColor: 'bg-category-stock/10',
    cardClass: 'smart-card-stock',
  },
  CLIENT: {
    icon: User,
    label: 'Client',
    color: 'text-category-client',
    bgColor: 'bg-category-client/10',
    cardClass: 'smart-card-client',
  },
  MERCH: {
    icon: TrendingUp,
    label: 'Ventes',
    color: 'text-category-merch',
    bgColor: 'bg-category-merch/10',
    cardClass: 'smart-card-merch',
  },
};

export const priorityConfig: Record<ActionPriority, {
  icon: typeof AlertTriangle;
  label: string;
  pillClass: string;
}> = {
  critical: {
    icon: AlertTriangle,
    label: 'Critique',
    pillClass: 'bg-priority-critical/10 text-priority-critical border-priority-critical/30',
  },
  important: {
    icon: AlertCircle,
    label: 'Important',
    pillClass: 'bg-priority-important/10 text-priority-important border-priority-important/30',
  },
  normal: {
    icon: Minus,
    label: 'Normal',
    pillClass: 'bg-priority-normal/10 text-priority-normal border-priority-normal/30',
  },
};

export const statusIcons: Partial<Record<ActionStatus, typeof CheckCircle2>> = {
  done: CheckCircle2,
  in_progress: Clock,
  delegated: Users,
  rejected: XCircle,
  impossible: Ban,
};

/* ── Shared badge sizing tokens ── */
/** Compact badges for cards in lists */
export const badgeSizeCard = 'gap-1 text-[11px] font-medium px-2 py-0 h-5';
/** Slightly larger badges for the detail sheet */
export const badgeSizeDetail = 'gap-1 text-xs font-medium px-2.5 py-0.5 h-6';
