// Типы, повторяющие контракты API из ТЗ (/api/v1/).
// Денежные значения — строки с двумя знаками после запятой.

export type IncomeSource = 'salary' | 'bonus' | 'other';
export type SavingsSource = 'monthly_target' | 'manual_deposit' | 'manual_withdraw';
export type LedgerStatus = 'positive' | 'zero' | 'debt' | 'projected';
export type PeriodStatus = 'active' | 'closed';

export interface User {
  id: string;
  email: string;
}

export interface AuthResponse {
  access: string;
  user: User;
}

export interface UserSettings {
  base_limit: string;
  savings_target: string;
  timezone: string;
  currency: string;
  /** Дата, с которой вступят в силу изменения (первое число следующего месяца). */
  effective_from?: string;
}

export interface Category {
  id: string;
  name: string;
  color: string;
  icon: string;
  affects_limit: boolean;
  is_system: boolean;
  archived: boolean;
  sort_order: number;
}

export interface CategoryInput {
  name: string;
  color: string;
  icon: string;
  affects_limit: boolean;
}

export interface Period {
  id: string;
  year: number;
  month: number;
  start_date: string;
  end_date: string;
  base_limit: string;
  savings_target: string;
  initial_carry_over: string;
  status: PeriodStatus;
}

export interface Transaction {
  id: string;
  category: Category;
  amount: string;
  occurred_at: string;
  comment: string;
  created_at: string;
}

export interface TransactionInput {
  category_id: string;
  amount: string;
  occurred_at: string;
  comment?: string;
}

export interface TransactionFilters {
  from?: string;
  to?: string;
  category?: string;
  affects_limit?: boolean;
}

export interface IncomeEntry {
  id: string;
  period_id: string;
  amount: string;
  received_date: string;
  source: IncomeSource;
  comment: string;
  created_at: string;
}

export interface IncomeInput {
  amount: string;
  received_date: string;
  source: IncomeSource;
  comment?: string;
}

export interface SavingsEntry {
  id: string;
  period_id: string | null;
  amount: string;
  source: SavingsSource;
  comment: string;
  created_at: string;
}

export interface SavingsResponse {
  balance: string;
  entries: SavingsEntry[];
}

export interface LedgerDay {
  date: string;
  available: string;
  spent: string;
  remaining: string;
  mandatory_spent: string;
  is_future: boolean;
  status: LedgerStatus;
  debt_amount: string | null;
}

export interface PeriodInfo {
  id: string;
  year: number;
  month: number;
  start_date: string;
  end_date: string;
  day_number: number;
  days_in_month: number;
}

export interface DailyLimit {
  base_limit: string;
  carry_over_in: string;
  available: string;
  spent: string;
  remaining: string;
  projected_tomorrow: string;
}

export interface ActualBalance {
  income_total: string;
  expenses_total: string;
  savings_deposits: string;
  savings_withdrawals: string;
  balance: string;
  income_received: boolean;
}

export interface TodayResponse {
  date: string;
  period: PeriodInfo;
  daily_limit: DailyLimit;
  mandatory_spent_today: string;
  actual_balance: ActualBalance;
  savings_balance: string;
}

export interface RegisterInput {
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}
