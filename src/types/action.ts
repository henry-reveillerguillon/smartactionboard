export type ActionCategory = 'STOCK' | 'CLIENT' | 'MERCH';
export type ActionStatus = 'pending' | 'done' | 'delegated';

export interface Action {
  id: number;
  category: ActionCategory;
  title: string;
  subtitle: string;
  reason: string;
  instruction: string;
  status: ActionStatus;
  tags?: string[];
}
