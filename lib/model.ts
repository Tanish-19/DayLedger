export const payments = ["Cash", "UPI", "Debit Card", "Credit Card", "Other"] as const;
export const categoryIcons = ["food","transport","home","groceries","shopping","medical","entertainment","phone","utilities","other","coffee","book","work","heart"] as const;
export type Payment = typeof payments[number];
export type CategoryIcon = typeof categoryIcons[number];
export type Period = "day" | "week" | "month";
type Owned = { owner_id: string };
type Identified = Owned & { id: string };

export type Category = Identified & { name: string; icon: CategoryIcon };
export type ExpenseFields = { name: string; amount_paise: number; category_id: string; payment_method: Payment };
export type Expense = Identified & ExpenseFields & {
  spent_on: string;
  spent_at: string;
  notes: string;
  request_id: string;
  recurring_id: string | null;
  occurs_on: string | null;
  generated: boolean;
  created_at: string;
  updated_at: string;
};
export type Income = Identified & { amount_paise: number; source: string; received_on: string; notes: string; created_at: string };
export type Budget = Owned & { month: string; amount_paise: number };
export type CategoryBudget = Budget & { category_id: string };
export type Template = Identified & ExpenseFields & { position: number };
export type Recurring = Identified & ExpenseFields & {
  starts_on: string;
  ends_on: string | null;
  period: Period;
  interval_count: number;
  enabled: boolean;
};
export type Occurrence = Owned & { recurring_id: string; occurs_on: string };
export type Receipt = Owned & { expense_id: string; object_path: string; filename: string; mime_type: string };
export type Settings = Owned & { opening_paise: number; reminder_time: string | null };
export type Profile = Owned & { display_name: string };
export type ViewerToken = Owned & { token_hash: string; created_at: string };

type Table<T, Required extends keyof T> = {
  Row: T;
  Insert: Pick<T, Required> & Partial<T>;
  Update: Partial<T>;
  Relationships: [];
};
export type Database = { public: {
  Tables: {
    profiles: Table<Profile, "owner_id">;
    user_settings: Table<Settings, "owner_id">;
    expenses: Table<Expense, "owner_id" | keyof ExpenseFields | "spent_on" | "spent_at">;
    categories: Table<Category, "owner_id" | "name" | "icon">;
    income_transactions: Table<Income, "owner_id" | "amount_paise" | "source" | "received_on">;
    budgets: Table<Budget, keyof Budget>;
    category_budgets: Table<CategoryBudget, keyof CategoryBudget>;
    recurring_expenses: Table<Recurring, Exclude<keyof Recurring, "id">>;
    recurring_expense_occurrences: Table<Occurrence, keyof Occurrence>;
    expense_templates: Table<Template, Exclude<keyof Template, "id">>;
    receipts: Table<Receipt, keyof Receipt>;
    viewer_tokens: Table<ViewerToken, "owner_id" | "token_hash">;
  };
  Views: Record<never, never>;
  Enums: { payment_method: Payment; recurrence_period: Period };
  Functions: {
    provision_ledger: { Args: { p_owner: string }; Returns: undefined };
    reconcile_recurring: { Args: { p_owner: string }; Returns: number };
    hit_rate_limit: { Args: { p_bucket: string; p_limit: number; p_window: number }; Returns: boolean };
  };
} };

export type Ledger = {
  profile: Profile;
  settings: Settings;
  expenses: Expense[];
  income: Income[];
  categories: Category[];
  budgets: Budget[];
  categoryBudgets: CategoryBudget[];
  recurring: Recurring[];
  occurrences: Occurrence[];
  receipts: Pick<Receipt, "expense_id" | "filename" | "mime_type">[];
};
