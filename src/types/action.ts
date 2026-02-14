export type ActionCategory = 'STOCK' | 'CLIENT' | 'MERCH';
export type ActionStatus = 'pending' | 'in_progress' | 'done' | 'delegated' | 'rejected' | 'impossible';
export type ActionScope = 'self' | 'team';
export type ActionPriority = 'critical' | 'important' | 'normal';

// Status labels for UI
export const actionStatusConfig: Record<ActionStatus, { label: string; color: string; bgColor: string }> = {
  pending: { label: 'À faire', color: 'text-muted-foreground', bgColor: 'bg-muted' },
  in_progress: { label: 'En cours', color: 'text-info', bgColor: 'bg-info/10' },
  done: { label: 'Réalisée', color: 'text-success', bgColor: 'bg-success/10' },
  delegated: { label: 'Déléguée', color: 'text-primary', bgColor: 'bg-primary/10' },
  rejected: { label: 'Rejetée', color: 'text-destructive', bgColor: 'bg-destructive/10' },
  impossible: { label: 'Impossible', color: 'text-warning', bgColor: 'bg-warning/10' },
};

/** Predefined reasons for the "Impossible" status */
export const impossibleReasons = [
  'Ressources insuffisantes',
  'Recommandation non pertinente',
  'Problème déjà résolu par un autre moyen',
  'Contrainte externe bloquante',
] as const;

export type ImpossibleReason = (typeof impossibleReasons)[number];

export interface Action {
  id: string;
  user_id?: string;
  manager_user_id?: string;
  store_id?: string;
  category: ActionCategory;
  priority?: ActionPriority;
  title: string;
  subtitle: string;
  reason: string;
  instruction: string;
  status: ActionStatus;
  scope?: ActionScope;
  tags?: string[];
  revenue_impact?: number;
  estimated_minutes?: number;
  day?: string; // YYYY-MM-DD
  source?: 'seed' | 'ai' | 'template';
  completed_at?: string;
  created_at?: string;
  updated_at?: string;
}

export interface Profile {
  id: string;
  user_id: string;
  display_name?: string;
  first_name?: string | null;
  last_name?: string | null;
  store_id?: string | null;
  store_name?: string;
  onboarding_completed_at?: string | null;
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

// Helper to get human-readable data source label
export function getDataSourceLabel(action: Action): string {
  const categorySourceMap: Record<ActionCategory, string> = {
    STOCK: 'Données stocks',
    CLIENT: 'Données clients',
    MERCH: 'Données ventes',
  };
  return categorySourceMap[action.category] ?? 'Données internes';
}

// Check if action is delegated (either by status or scope)
export function isDelegatedAction(action: Action): boolean {
  return action.status === 'delegated' || action.scope === 'team';
}

// Check if action is actionable (can still be updated by user)
export function isActionableStatus(status: ActionStatus): boolean {
  return status === 'pending' || status === 'in_progress';
}

// Check if action is terminal (completed or rejected)
export function isTerminalStatus(status: ActionStatus): boolean {
  return status === 'done' || status === 'rejected' || status === 'impossible';
}
