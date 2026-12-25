export type ToolId = 'paisa' | 'check' | 'locker' | 'khana' | 'samjhao';

export interface ExpenseEntry {
  id: string;
  title: string;
  amount: number;
  category: string;
  source: 'manual' | 'sms' | 'voice';
  dayKey: string; // YYYY-MM-DD
  createdAt: number;
}

export interface LockerItem {
  id: string;
  title: string;
  content: string;
  tag: string;
  hasImage?: boolean;
  createdAt: number;
}

export interface CommunityComment {
  id: string;
  toolId: ToolId;
  authorUid: string;
  authorName: string;
  text: string;
  itemLabel?: string; // e.g. dish name or product name user liked
  likedBy: string[];
  createdAt: number;
}

export interface ToolMeta {
  id: ToolId;
  label: string;
  shortLabel: string;
  tagline: string;
}

export interface FinancePrefs {
  monthlyBudget: number;
  currency: string;
}
