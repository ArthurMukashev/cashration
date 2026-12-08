import { api } from './client';
import type {
  AuthResponse,
  Category,
  CategoryInput,
  IncomeEntry,
  IncomeInput,
  LedgerDay,
  LoginInput,
  Period,
  RegisterInput,
  SavingsResponse,
  TodayResponse,
  Transaction,
  TransactionFilters,
  TransactionInput,
  User,
  UserSettings,
} from '../types';

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

export async function login(input: LoginInput): Promise<AuthResponse> {
  const { data } = await api.post<AuthResponse>('/auth/token/', input);
  return data;
}

export async function register(input: RegisterInput): Promise<AuthResponse> {
  const { data } = await api.post<AuthResponse>('/auth/register/', input);
  return data;
}

export async function loginDemo(): Promise<AuthResponse> {
  const { data } = await api.post<AuthResponse>('/auth/demo/');
  return data;
}

export async function logout(): Promise<void> {
  await api.post('/auth/logout/');
}

export async function me(): Promise<User> {
  const { data } = await api.get<User>('/auth/me/');
  return data;
}

// ---------------------------------------------------------------------------
// Настройки
// ---------------------------------------------------------------------------

export async function getSettings(): Promise<UserSettings> {
  const { data } = await api.get<UserSettings>('/settings/');
  return data;
}

export async function updateSettings(
  input: Partial<Pick<UserSettings, 'base_limit' | 'savings_target' | 'timezone'>>,
): Promise<UserSettings> {
  const { data } = await api.patch<UserSettings>('/settings/', input);
  return data;
}

// ---------------------------------------------------------------------------
// Категории
// ---------------------------------------------------------------------------

export async function getCategories(includeArchived = false): Promise<Category[]> {
  const { data } = await api.get<Category[]>('/categories/', {
    params: includeArchived ? { include_archived: 'true' } : undefined,
  });
  return data;
}

export async function createCategory(input: CategoryInput): Promise<Category> {
  const { data } = await api.post<Category>('/categories/', input);
  return data;
}

export async function updateCategory(
  id: string,
  input: Partial<CategoryInput & { archived: boolean }>,
): Promise<Category> {
  const { data } = await api.patch<Category>(`/categories/${id}/`, input);
  return data;
}

// ---------------------------------------------------------------------------
// Транзакции
// ---------------------------------------------------------------------------

export async function getTransactions(filters: TransactionFilters = {}): Promise<Transaction[]> {
  const { data } = await api.get<Transaction[]>('/transactions/', { params: filters });
  return data;
}

export async function createTransaction(input: TransactionInput): Promise<Transaction> {
  const { data } = await api.post<Transaction>('/transactions/', input);
  return data;
}

export async function updateTransaction(
  id: string,
  input: Partial<TransactionInput>,
): Promise<Transaction> {
  const { data } = await api.patch<Transaction>(`/transactions/${id}/`, input);
  return data;
}

export async function deleteTransaction(id: string): Promise<void> {
  await api.delete(`/transactions/${id}/`);
}

// ---------------------------------------------------------------------------
// Доходы
// ---------------------------------------------------------------------------

export async function getIncomes(from?: string, to?: string): Promise<IncomeEntry[]> {
  const { data } = await api.get<IncomeEntry[]>('/incomes/', { params: { from, to } });
  return data;
}

export async function createIncome(input: IncomeInput): Promise<IncomeEntry> {
  const { data } = await api.post<IncomeEntry>('/incomes/', input);
  return data;
}

export async function updateIncome(
  id: string,
  input: Partial<IncomeInput>,
): Promise<IncomeEntry> {
  const { data } = await api.patch<IncomeEntry>(`/incomes/${id}/`, input);
  return data;
}

export async function deleteIncome(id: string): Promise<void> {
  await api.delete(`/incomes/${id}/`);
}

// ---------------------------------------------------------------------------
// Дашборд, леджер, периоды
// ---------------------------------------------------------------------------

export async function getToday(): Promise<TodayResponse> {
  const { data } = await api.get<TodayResponse>('/today/');
  return data;
}

export async function getLedger(from: string, to: string): Promise<LedgerDay[]> {
  const { data } = await api.get<LedgerDay[]>('/ledger/', { params: { from, to } });
  return data;
}

export async function getCurrentPeriod(): Promise<Period & { label: string }> {
  const { data } = await api.get<Period & { label: string }>('/periods/current/');
  return data;
}

export async function getPeriods(year?: number): Promise<Period[]> {
  const { data } = await api.get<Period[]>('/periods/', { params: year ? { year } : undefined });
  return data;
}

// ---------------------------------------------------------------------------
// Копилка
// ---------------------------------------------------------------------------

export async function getSavings(): Promise<SavingsResponse> {
  const { data } = await api.get<SavingsResponse>('/savings/');
  return data;
}

export async function depositSavings(amount: string, comment?: string): Promise<SavingsResponse> {
  const { data } = await api.post<SavingsResponse>('/savings/deposit/', { amount, comment });
  return data;
}

export async function withdrawSavings(amount: string, comment?: string): Promise<SavingsResponse> {
  const { data } = await api.post<SavingsResponse>('/savings/withdraw/', { amount, comment });
  return data;
}
