import { useCallback } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as api from './endpoints';
import type {
  CategoryInput,
  IncomeInput,
  TransactionFilters,
  TransactionInput,
  UserSettings,
} from '../types';

export const qk = {
  today: ['today'] as const,
  settings: ['settings'] as const,
  categories: (includeArchived: boolean) => ['categories', includeArchived] as const,
  ledger: (from: string, to: string) => ['ledger', from, to] as const,
  transactions: (filters: TransactionFilters) => ['transactions', filters] as const,
  incomes: (from?: string, to?: string) => ['incomes', from, to] as const,
  savings: ['savings'] as const,
  currentPeriod: ['periods', 'current'] as const,
  periods: (year?: number) => ['periods', year] as const,
};

/** Инвалидирует всё, что зависит от денег/леджера. */
function useInvalidateMoney() {
  const queryClient = useQueryClient();
  return useCallback(() => {
    ['today', 'ledger', 'transactions', 'incomes', 'savings', 'periods'].forEach((key) => {
      queryClient.invalidateQueries({ queryKey: [key] });
    });
  }, [queryClient]);
}

// ---------------------------------------------------------------------------
// Запросы
// ---------------------------------------------------------------------------

export function useToday() {
  return useQuery({ queryKey: qk.today, queryFn: api.getToday });
}

export function useSettings() {
  return useQuery({ queryKey: qk.settings, queryFn: api.getSettings });
}

export function useCategories(includeArchived = false) {
  return useQuery({
    queryKey: qk.categories(includeArchived),
    queryFn: () => api.getCategories(includeArchived),
  });
}

export function useLedger(from: string, to: string, enabled = true) {
  return useQuery({
    queryKey: qk.ledger(from, to),
    queryFn: () => api.getLedger(from, to),
    enabled,
    placeholderData: (previous) => previous,
  });
}

export function useTransactions(filters: TransactionFilters = {}, enabled = true) {
  return useQuery({
    queryKey: qk.transactions(filters),
    queryFn: () => api.getTransactions(filters),
    enabled,
  });
}

export function useIncomes(from?: string, to?: string) {
  return useQuery({
    queryKey: qk.incomes(from, to),
    queryFn: () => api.getIncomes(from, to),
    placeholderData: (previous) => previous,
  });
}

export function useSavings() {
  return useQuery({ queryKey: qk.savings, queryFn: api.getSavings });
}

export function useCurrentPeriod() {
  return useQuery({ queryKey: qk.currentPeriod, queryFn: api.getCurrentPeriod });
}

export function usePeriods(year?: number) {
  return useQuery({ queryKey: qk.periods(year), queryFn: () => api.getPeriods(year) });
}

// ---------------------------------------------------------------------------
// Мутации
// ---------------------------------------------------------------------------

export function useUpdateSettings() {
  const queryClient = useQueryClient();
  const invalidateMoney = useInvalidateMoney();
  return useMutation({
    mutationFn: (input: Partial<Pick<UserSettings, 'base_limit' | 'savings_target' | 'timezone'>>) =>
      api.updateSettings(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: qk.settings });
      invalidateMoney();
    },
  });
}

export function useCreateCategory() {
  const queryClient = useQueryClient();
  const invalidateMoney = useInvalidateMoney();
  return useMutation({
    mutationFn: (input: CategoryInput) => api.createCategory(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      invalidateMoney();
    },
  });
}

export function useUpdateCategory() {
  const queryClient = useQueryClient();
  const invalidateMoney = useInvalidateMoney();
  return useMutation({
    mutationFn: ({
      id,
      input,
    }: {
      id: string;
      input: Partial<CategoryInput & { archived: boolean }>;
    }) => api.updateCategory(id, input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      invalidateMoney();
    },
  });
}

export function useCreateTransaction() {
  const invalidateMoney = useInvalidateMoney();
  return useMutation({
    mutationFn: (input: TransactionInput) => api.createTransaction(input),
    onSuccess: invalidateMoney,
  });
}

export function useUpdateTransaction() {
  const invalidateMoney = useInvalidateMoney();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: Partial<TransactionInput> }) =>
      api.updateTransaction(id, input),
    onSuccess: invalidateMoney,
  });
}

export function useDeleteTransaction() {
  const invalidateMoney = useInvalidateMoney();
  return useMutation({
    mutationFn: (id: string) => api.deleteTransaction(id),
    onSuccess: invalidateMoney,
  });
}

export function useCreateIncome() {
  const invalidateMoney = useInvalidateMoney();
  return useMutation({
    mutationFn: (input: IncomeInput) => api.createIncome(input),
    onSuccess: invalidateMoney,
  });
}

export function useUpdateIncome() {
  const invalidateMoney = useInvalidateMoney();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: Partial<IncomeInput> }) =>
      api.updateIncome(id, input),
    onSuccess: invalidateMoney,
  });
}

export function useDeleteIncome() {
  const invalidateMoney = useInvalidateMoney();
  return useMutation({
    mutationFn: (id: string) => api.deleteIncome(id),
    onSuccess: invalidateMoney,
  });
}

export function useDepositSavings() {
  const invalidateMoney = useInvalidateMoney();
  return useMutation({
    mutationFn: ({ amount, comment }: { amount: string; comment?: string }) =>
      api.depositSavings(amount, comment),
    onSuccess: invalidateMoney,
  });
}

export function useWithdrawSavings() {
  const invalidateMoney = useInvalidateMoney();
  return useMutation({
    mutationFn: ({ amount, comment }: { amount: string; comment?: string }) =>
      api.withdrawSavings(amount, comment),
    onSuccess: invalidateMoney,
  });
}
