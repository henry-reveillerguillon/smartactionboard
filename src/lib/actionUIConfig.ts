import {
  Package, User, TrendingUp, AlertTriangle, Sparkles, Settings,
  CheckCircle2, Clock, Users, XCircle,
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
  urgent: {
    icon: AlertTriangle,
    label: 'Urgence',
    pillClass: 'bg-priority-urgent/10 text-priority-urgent border-priority-urgent/30',
  },
  opportunity: {
    icon: Sparkles,
    label: 'Opportunité',
    pillClass: 'bg-priority-opportunity/10 text-priority-opportunity border-priority-opportunity/30',
  },
  operational: {
    icon: Settings,
    label: 'Opérationnel',
    pillClass: 'bg-priority-operational/10 text-priority-operational border-priority-operational/30',
  },
};

export const statusIcons: Partial<Record<ActionStatus, typeof CheckCircle2>> = {
  done: CheckCircle2,
  in_progress: Clock,
  delegated: Users,
  rejected: XCircle,
};

/* ── Shared badge sizing tokens ── */
/** Compact badges for cards in lists */
export const badgeSizeCard = 'gap-1 text-[11px] font-medium px-2 py-0 h-5';
/** Slightly larger badges for the detail sheet */
export const badgeSizeDetail = 'gap-1 text-xs font-medium px-2.5 py-0.5 h-6';
