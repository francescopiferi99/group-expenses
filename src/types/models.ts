export type DesignStyle = 'material3' | 'liquid-glass';
export type ColorMode = 'light' | 'dark';
export type ThemePreference = 'system' | 'light' | 'dark';
export type AccentPaletteId =
  | 'system'
  | 'emerald'
  | 'indigo'
  | 'ocean'
  | 'amber'
  | 'coral'
  | 'graphite';
export type Language = 'en' | 'it';

export type SplitMethod = 'equal' | 'exact' | 'percentage' | 'shares';
export type RecurringFrequency = 'weekly' | 'monthly' | 'yearly';

export type BuiltInCategoryId =
  | 'food'
  | 'groceries'
  | 'transport'
  | 'accommodation'
  | 'utilities'
  | 'entertainment'
  | 'shopping'
  | 'health'
  | 'travel'
  | 'education'
  | 'gifts'
  | 'other';

export type ExpenseCategoryId = BuiltInCategoryId | (string & {});

export interface Profile {
  id: string;
  email: string | null;
  full_name: string;
  avatar_url: string | null;
  preferred_design: DesignStyle;
  preferred_mode: ColorMode;
  preferred_language: Language;
  created_at: string;
  updated_at?: string;
}

export interface Group {
  id: string;
  name: string;
  description: string;
  base_currency: string;
  invite_code: string;
  created_by: string;
  created_at: string;
  updated_at?: string;
}

export interface GroupMember {
  id: string;
  group_id: string;
  user_id: string;
  role: 'owner' | 'member';
  joined_at: string;
  profile?: Profile;
}

export interface ExpenseSplit {
  id?: string;
  expense_id?: string;
  user_id: string;
  paid_amount: number;
  paid_base_amount: number;
  owed_amount: number;
  owed_base_amount: number;
  split_value: number | null;
}

export interface Expense {
  id: string;
  group_id: string;
  created_by: string;
  paid_by: string;
  title: string;
  notes: string;
  category: ExpenseCategoryId;
  amount: number;
  currency: string;
  exchange_rate: number;
  base_amount: number;
  expense_date: string;
  split_method: SplitMethod;
  is_multi_payer: boolean;
  recurring_expense_id: string | null;
  occurrence_date: string | null;
  created_at: string;
  updated_at?: string;
  splits?: ExpenseSplit[];
}

export interface Settlement {
  id: string;
  group_id: string;
  from_user_id: string;
  to_user_id: string;
  amount: number;
  currency: string;
  exchange_rate: number;
  base_amount: number;
  settled_at: string;
  notes: string;
  created_by: string;
  created_at: string;
}

export interface RecurringExpense {
  id: string;
  group_id: string;
  created_by: string;
  paid_by: string;
  title: string;
  notes: string;
  category: ExpenseCategoryId;
  amount: number;
  currency: string;
  exchange_rate: number;
  base_amount: number;
  split_method: SplitMethod;
  splits_template: ExpenseSplit[];
  frequency: RecurringFrequency;
  start_date: string;
  end_date: string | null;
  next_occurrence_date: string;
  last_generated_date: string | null;
  is_active: boolean;
  created_at: string;
}

export interface InviteGroupPreview {
  id: string;
  name: string;
  description: string;
  base_currency: string;
  member_count: number;
  already_member: boolean;
}

export interface MemberBalance {
  userId: string;
  totalPaidBase: number;
  totalOwedBase: number;
  settlementsPaidBase: number;
  settlementsReceivedBase: number;
  netBalance: number; // positive = is owed money, negative = owes money
}

export interface SimplifiedDebt {
  fromUserId: string;
  toUserId: string;
  amount: number; // in group base currency, rounded to 2 decimals
}

export interface GroupWithSummary extends Group {
  memberCount: number;
  myNetBalance: number;
  totalSpendBase: number;
  members: GroupMember[];
}
