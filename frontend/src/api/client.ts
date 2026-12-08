import axios from 'axios';
import { mockAdapter } from './mockAdapter';
import { clearSession, getSession } from './db';

/**
 * HTTP-клиент приложения.
 *
 * Сейчас запросы обслуживает mockAdapter (localStorage + бизнес-логика ТЗ),
 * поэтому фронтенд полностью работает без бэкенда. Для перехода на реальный
 * API достаточно убрать `adapter` и указать VITE_API_URL в baseURL:
 * контракты эндпоинтов и типы уже совпадают с ТЗ.
 */
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? '/api/v1',
  adapter: import.meta.env.VITE_API_URL ? undefined : mockAdapter,
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  const session = getSession();
  if (session) {
    config.headers.set('Authorization', `Bearer ${session.accessToken}`);
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const url: string = error?.config?.url ?? '';
    if (
      error?.response?.status === 401 &&
      getSession() &&
      !url.startsWith('/auth/')
    ) {
      clearSession();
      window.dispatchEvent(new Event('cashration:unauthorized'));
    }
    return Promise.reject(error);
  },
);

export function apiErrorMessage(error: unknown, fallback = 'Что-то пошло не так'): string {
  if (axios.isAxiosError(error)) {
    const detail = error.response?.data?.detail;
    if (typeof detail === 'string' && detail) {
      return detail;
    }
    if (!error.response) {
      return 'Нет соединения с сервером';
    }
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}
