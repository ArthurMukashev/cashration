import type { AxiosAdapter, AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { AxiosError } from 'axios';
import { ApiError } from './errors';
import {
  authenticateUser,
  buildToday,
  categoryDto,
  clearSession,
  ensureCurrentPeriod,
  ensurePeriodForDate,
  ensurePeriodsThrough,
  getSession,
  incomeDto,
  ledgerRange,
  loadDb,
  loginDemo,
  nextMonthStart,
  periodDto,
  recalculateCarryChain,
  registerUser,
  requestContext,
  requireSettings,
  saveDb,
  savingsBalanceCents,
  savingsDto,
  sessionUser,
  setSession,
  settingsDto,
  transactionDto,
  userPeriods,
} from './db';
import { formatMonthRu, isValidTimeZone, localDateOf, monthStartEnd, todayInTz } from '../utils/date';
import { centsToString, parseCents } from '../utils/money';
import type { SavingsResponse } from '../types';

type Query = Record<string, string | undefined>;

interface HandlerRequest {
  id: string;
  query: Query;
  body: Record<string, unknown>;
  config: InternalAxiosRequestConfig;
}

interface Route {
  method: string;
  pattern: RegExp;
  handler: (request: HandlerRequest) => unknown | Promise<unknown>;
}

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function requireString(value: unknown, message: string): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new ApiError(400, message, 'validation_error');
  }
  return value.trim();
}

function requireAmount(value: unknown, allowZero = false): number {
  const cents = parseCents(typeof value === 'number' ? value : String(value ?? ''));
  if (!Number.isFinite(cents) || cents < 0 || (!allowZero && cents === 0)) {
    throw new ApiError(
      400,
      allowZero ? 'Сумма не может быть отрицательной' : 'Сумма должна быть больше 0',
      'invalid_amount',
    );
  }
  return cents;
}

function requireDate(value: unknown): string {
  const date = requireString(value, 'Укажите дату');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new ApiError(400, 'Дата должна быть в формате YYYY-MM-DD', 'invalid_date');
  }
  const [year, month, day] = date.split('-').map(Number);
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    throw new ApiError(400, 'Некорректная дата', 'invalid_date');
  }
  return date;
}

function requireOccurredAt(value: unknown): string {
  const raw = requireString(value, 'Укажите дату и время траты');
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) {
    throw new ApiError(400, 'Некорректные дата и время', 'invalid_datetime');
  }
  if (date.getTime() > Date.now() + 60_000) {
    throw new ApiError(400, 'Нельзя добавить транзакцию в будущем', 'future_transaction');
  }
  return date.toISOString();
}

function requireIncomeSource(value: unknown): 'salary' | 'bonus' | 'other' {
  if (value === 'salary' || value === 'bonus' || value === 'other') {
    return value;
  }
  throw new ApiError(400, 'Неизвестный источник дохода', 'invalid_source');
}

function findUserCategory(ctx: ReturnType<typeof requestContext>, id: string) {
  const category = ctx.db.categories.find(
    (item) => item.id === id && item.user_id === ctx.user.id,
  );
  if (!category) {
    throw new ApiError(404, 'Категория не найдена', 'not_found');
  }
  return category;
}

function findUserTransaction(ctx: ReturnType<typeof requestContext>, id: string) {
  const transaction = ctx.db.transactions.find(
    (item) => item.id === id && item.user_id === ctx.user.id,
  );
  if (!transaction) {
    throw new ApiError(404, 'Транзакция не найдена', 'not_found');
  }
  return transaction;
}

function findUserIncome(ctx: ReturnType<typeof requestContext>, id: string) {
  const income = ctx.db.incomes.find((item) => item.id === id && item.user_id === ctx.user.id);
  if (!income) {
    throw new ApiError(404, 'Доход не найден', 'not_found');
  }
  return income;
}

function savingsResponse(userId: string, db: ReturnType<typeof loadDb>): SavingsResponse {
  const entries = db.savings
    .filter((item) => item.user_id === userId)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map(savingsDto);
  return {
    balance: centsToString(savingsBalanceCents(db, userId)),
    entries,
  };
}

const routes: Route[] = [
  // -----------------------------------------------------------------------
  // Аутентификация
  // -----------------------------------------------------------------------
  {
    method: 'post',
    pattern: /^\/auth\/register\/$/,
    handler: async ({ body }) => {
      const email = requireString(body.email, 'Укажите email');
      const password = requireString(body.password, 'Укажите пароль');
      const user = await registerUser(email, password);
      const session = getSession();
      return { access: session?.accessToken ?? '', user };
    },
  },
  {
    method: 'post',
    pattern: /^\/auth\/token\/$/,
    handler: async ({ body }) => {
      const email = requireString(body.email, 'Укажите email');
      const password = requireString(body.password, 'Укажите пароль');
      const user = await authenticateUser(email, password);
      const session = getSession();
      return { access: session?.accessToken ?? '', user };
    },
  },
  {
    method: 'post',
    pattern: /^\/auth\/demo\/$/,
    handler: async () => {
      const user = await loginDemo();
      const session = getSession();
      return { access: session?.accessToken ?? '', user };
    },
  },
  {
    method: 'post',
    pattern: /^\/auth\/token\/refresh\/$/,
    handler: () => {
      const session = getSession();
      if (!session) {
        throw new ApiError(401, 'Сессия истекла', 'not_authenticated');
      }
      session.accessToken = `mock.${crypto.randomUUID()}.${Date.now().toString(36)}`;
      setSession(session);
      return { access: session.accessToken };
    },
  },
  {
    method: 'post',
    pattern: /^\/auth\/logout\/$/,
    handler: () => {
      clearSession();
      return { detail: 'ok' };
    },
  },
  {
    method: 'get',
    pattern: /^\/auth\/me\/$/,
    handler: () => sessionUser(),
  },

  // -----------------------------------------------------------------------
  // Настройки
  // -----------------------------------------------------------------------
  {
    method: 'get',
    pattern: /^\/settings\/$/,
    handler: () => {
      const ctx = requestContext();
      return {
        ...settingsDto(ctx.settings),
        effective_from: nextMonthStart(ctx.settings.timezone),
      };
    },
  },
  {
    method: 'patch',
    pattern: /^\/settings\/$/,
    handler: ({ body }) => {
      const ctx = requestContext();
      if (body.base_limit !== undefined) {
        const cents = requireAmount(body.base_limit);
        ctx.settings.base_limit_cents = cents;
      }
      if (body.savings_target !== undefined) {
        ctx.settings.savings_target_cents = requireAmount(body.savings_target, true);
      }
      if (body.timezone !== undefined) {
        const timezone = requireString(body.timezone, 'Укажите часовой пояс');
        if (!isValidTimeZone(timezone)) {
          throw new ApiError(400, 'Неизвестный часовой пояс', 'invalid_timezone');
        }
        ctx.settings.timezone = timezone;
        recalculateCarryChain(ctx.db, ctx.user.id);
      }
      saveDb(ctx.db);
      return {
        ...settingsDto(ctx.settings),
        effective_from: nextMonthStart(ctx.settings.timezone),
      };
    },
  },

  // -----------------------------------------------------------------------
  // Категории
  // -----------------------------------------------------------------------
  {
    method: 'get',
    pattern: /^\/categories\/$/,
    handler: ({ query }) => {
      const ctx = requestContext();
      const includeArchived = query.include_archived === 'true';
      return ctx.db.categories
        .filter((item) => item.user_id === ctx.user.id)
        .filter((item) => includeArchived || !item.archived)
        .sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name))
        .map(categoryDto);
    },
  },
  {
    method: 'post',
    pattern: /^\/categories\/$/,
    handler: ({ body }) => {
      const ctx = requestContext();
      const name = requireString(body.name, 'Укажите название категории');
      const maxOrder = ctx.db.categories
        .filter((item) => item.user_id === ctx.user.id)
        .reduce((max, item) => Math.max(max, item.sort_order), -1);
      const category = {
        id: crypto.randomUUID(),
        user_id: ctx.user.id,
        name,
        color:
          typeof body.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(body.color)
            ? body.color
            : '#64748b',
        icon: typeof body.icon === 'string' && body.icon.trim() ? body.icon.trim() : '🏷️',
        affects_limit: body.affects_limit !== false,
        is_system: false,
        archived: false,
        sort_order: maxOrder + 1,
      };
      ctx.db.categories.push(category);
      saveDb(ctx.db);
      return categoryDto(category);
    },
  },
  {
    method: 'patch',
    pattern: /^\/categories\/([^/]+)\/$/,
    handler: ({ id, body }) => {
      const ctx = requestContext();
      const category = findUserCategory(ctx, id);
      if (body.name !== undefined) {
        category.name = requireString(body.name, 'Укажите название категории');
      }
      if (body.color !== undefined && typeof body.color === 'string') {
        category.color = /^#[0-9a-fA-F]{6}$/.test(body.color) ? body.color : category.color;
      }
      if (body.icon !== undefined && typeof body.icon === 'string') {
        category.icon = body.icon.trim() || category.icon;
      }
      if (body.affects_limit !== undefined) {
        category.affects_limit = Boolean(body.affects_limit);
        recalculateCarryChain(ctx.db, ctx.user.id);
      }
      if (body.archived !== undefined) {
        category.archived = Boolean(body.archived);
      }
      saveDb(ctx.db);
      return categoryDto(category);
    },
  },
  {
    method: 'delete',
    pattern: /^\/categories\/([^/]+)\/$/,
    handler: ({ id }) => {
      const ctx = requestContext();
      const category = findUserCategory(ctx, id);
      category.archived = true;
      saveDb(ctx.db);
      return categoryDto(category);
    },
  },

  // -----------------------------------------------------------------------
  // Транзакции
  // -----------------------------------------------------------------------
  {
    method: 'get',
    pattern: /^\/transactions\/$/,
    handler: ({ query }) => {
      const ctx = requestContext();
      const timezone = ctx.settings.timezone;
      const from = query.from;
      const to = query.to;
      const categoryId = query.category;
      const affectsLimit =
        query.affects_limit === undefined ? undefined : query.affects_limit === 'true';

      return ctx.db.transactions
        .filter((item) => item.user_id === ctx.user.id)
        .filter((item) => {
          const date = localDateOf(item.occurred_at, timezone);
          if (from && date < from) {
            return false;
          }
          if (to && date > to) {
            return false;
          }
          if (categoryId && item.category_id !== categoryId) {
            return false;
          }
          if (affectsLimit !== undefined) {
            const category = ctx.db.categories.find((c) => c.id === item.category_id);
            if ((category?.affects_limit ?? true) !== affectsLimit) {
              return false;
            }
          }
          return true;
        })
        .sort((a, b) => b.occurred_at.localeCompare(a.occurred_at))
        .map((item) => transactionDto(ctx.db, item));
    },
  },
  {
    method: 'post',
    pattern: /^\/transactions\/$/,
    handler: ({ body }) => {
      const ctx = requestContext();
      const categoryId = requireString(body.category_id, 'Выберите категорию');
      const category = findUserCategory(ctx, categoryId);
      if (category.archived) {
        throw new ApiError(400, 'Категория архивирована', 'category_archived');
      }
      const amount = requireAmount(body.amount);
      const occurredAt = requireOccurredAt(body.occurred_at);
      const transaction = {
        id: crypto.randomUUID(),
        user_id: ctx.user.id,
        category_id: category.id,
        amount_cents: amount,
        occurred_at: occurredAt,
        comment: typeof body.comment === 'string' ? body.comment.slice(0, 500) : '',
        created_at: new Date().toISOString(),
      };
      ctx.db.transactions.push(transaction);
      ensurePeriodForDate(ctx.db, ctx.user.id, localDateOf(occurredAt, ctx.settings.timezone));
      recalculateCarryChain(ctx.db, ctx.user.id);
      saveDb(ctx.db);
      return transactionDto(ctx.db, transaction);
    },
  },
  {
    method: 'patch',
    pattern: /^\/transactions\/([^/]+)\/$/,
    handler: ({ id, body }) => {
      const ctx = requestContext();
      const transaction = findUserTransaction(ctx, id);
      if (body.category_id !== undefined) {
        const category = findUserCategory(ctx, requireString(body.category_id, 'Выберите категорию'));
        if (category.archived) {
          throw new ApiError(400, 'Категория архивирована', 'category_archived');
        }
        transaction.category_id = category.id;
      }
      if (body.amount !== undefined) {
        transaction.amount_cents = requireAmount(body.amount);
      }
      if (body.occurred_at !== undefined) {
        transaction.occurred_at = requireOccurredAt(body.occurred_at);
      }
      if (body.comment !== undefined) {
        transaction.comment = typeof body.comment === 'string' ? body.comment.slice(0, 500) : '';
      }
      ensurePeriodForDate(
        ctx.db,
        ctx.user.id,
        localDateOf(transaction.occurred_at, ctx.settings.timezone),
      );
      recalculateCarryChain(ctx.db, ctx.user.id);
      saveDb(ctx.db);
      return transactionDto(ctx.db, transaction);
    },
  },
  {
    method: 'delete',
    pattern: /^\/transactions\/([^/]+)\/$/,
    handler: ({ id }) => {
      const ctx = requestContext();
      const transaction = findUserTransaction(ctx, id);
      ctx.db.transactions = ctx.db.transactions.filter((item) => item.id !== transaction.id);
      recalculateCarryChain(ctx.db, ctx.user.id);
      saveDb(ctx.db);
      return { detail: 'deleted' };
    },
  },

  // -----------------------------------------------------------------------
  // Доходы
  // -----------------------------------------------------------------------
  {
    method: 'get',
    pattern: /^\/incomes\/$/,
    handler: ({ query }) => {
      const ctx = requestContext();
      return ctx.db.incomes
        .filter((item) => item.user_id === ctx.user.id)
        .filter((item) => {
          if (query.from && item.received_date < query.from) {
            return false;
          }
          if (query.to && item.received_date > query.to) {
            return false;
          }
          return true;
        })
        .sort((a, b) => b.received_date.localeCompare(a.received_date))
        .map(incomeDto);
    },
  },
  {
    method: 'post',
    pattern: /^\/incomes\/$/,
    handler: ({ body }) => {
      const ctx = requestContext();
      const amount = requireAmount(body.amount);
      const receivedDate = requireDate(body.received_date);
      const source = requireIncomeSource(body.source);
      const period = ensurePeriodForDate(ctx.db, ctx.user.id, receivedDate);
      const income = {
        id: crypto.randomUUID(),
        user_id: ctx.user.id,
        period_id: period.id,
        amount_cents: amount,
        received_date: receivedDate,
        source,
        comment: typeof body.comment === 'string' ? body.comment.slice(0, 500) : '',
        created_at: new Date().toISOString(),
      };
      ctx.db.incomes.push(income);
      saveDb(ctx.db);
      return incomeDto(income);
    },
  },
  {
    method: 'patch',
    pattern: /^\/incomes\/([^/]+)\/$/,
    handler: ({ id, body }) => {
      const ctx = requestContext();
      const income = findUserIncome(ctx, id);
      if (body.amount !== undefined) {
        income.amount_cents = requireAmount(body.amount);
      }
      if (body.received_date !== undefined) {
        const receivedDate = requireDate(body.received_date);
        const period = ensurePeriodForDate(ctx.db, ctx.user.id, receivedDate);
        income.received_date = receivedDate;
        income.period_id = period.id;
      }
      if (body.source !== undefined) {
        income.source = requireIncomeSource(body.source);
      }
      if (body.comment !== undefined) {
        income.comment = typeof body.comment === 'string' ? body.comment.slice(0, 500) : '';
      }
      saveDb(ctx.db);
      return incomeDto(income);
    },
  },
  {
    method: 'delete',
    pattern: /^\/incomes\/([^/]+)\/$/,
    handler: ({ id }) => {
      const ctx = requestContext();
      const income = findUserIncome(ctx, id);
      ctx.db.incomes = ctx.db.incomes.filter((item) => item.id !== income.id);
      saveDb(ctx.db);
      return { detail: 'deleted' };
    },
  },

  // -----------------------------------------------------------------------
  // Дашборд и леджер
  // -----------------------------------------------------------------------
  {
    method: 'get',
    pattern: /^\/today\/$/,
    handler: () => {
      const ctx = requestContext();
      const today = buildToday(ctx.db, ctx.user.id);
      saveDb(ctx.db);
      return today;
    },
  },
  {
    method: 'get',
    pattern: /^\/ledger\/$/,
    handler: ({ query }) => {
      const ctx = requestContext();
      const today = todayInTz(ctx.settings.timezone);
      const [year, month] = today.split('-').map(Number);
      const fallback = monthStartEnd(year, month);
      const from = query.from ?? fallback.start;
      const to = query.to ?? fallback.end;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) {
        throw new ApiError(400, 'Некорректный диапазон дат', 'invalid_range');
      }
      if (from > to) {
        throw new ApiError(400, 'Начало диапазона позже конца', 'invalid_range');
      }
      const days = ledgerRange(ctx.db, ctx.user.id, from, to);
      saveDb(ctx.db);
      return days;
    },
  },

  // -----------------------------------------------------------------------
  // Периоды
  // -----------------------------------------------------------------------
  {
    method: 'get',
    pattern: /^\/periods\/current\/$/,
    handler: () => {
      const ctx = requestContext();
      const { period } = ensureCurrentPeriod(ctx.db, ctx.user.id);
      saveDb(ctx.db);
      return {
        ...periodDto(period),
        label: formatMonthRu(period.year, period.month),
      };
    },
  },
  {
    method: 'get',
    pattern: /^\/periods\/$/,
    handler: ({ query }) => {
      const ctx = requestContext();
      const settings = requireSettings(ctx.db, ctx.user.id);
      const today = todayInTz(settings.timezone);
      const [year, month] = today.split('-').map(Number);
      ensurePeriodsThrough(ctx.db, ctx.user.id, year, month);
      saveDb(ctx.db);
      const yearFilter = query.year ? Number(query.year) : undefined;
      return userPeriods(ctx.db, ctx.user.id)
        .filter((period) => (yearFilter ? period.year === yearFilter : true))
        .sort((a, b) => b.year * 12 + b.month - (a.year * 12 + a.month))
        .map(periodDto);
    },
  },

  // -----------------------------------------------------------------------
  // Копилка
  // -----------------------------------------------------------------------
  {
    method: 'get',
    pattern: /^\/savings\/$/,
    handler: () => {
      const ctx = requestContext();
      return savingsResponse(ctx.user.id, ctx.db);
    },
  },
  {
    method: 'post',
    pattern: /^\/savings\/deposit\/$/,
    handler: ({ body }) => {
      const ctx = requestContext();
      const amount = requireAmount(body.amount);
      const { period } = ensureCurrentPeriod(ctx.db, ctx.user.id);
      ctx.db.savings.push({
        id: crypto.randomUUID(),
        user_id: ctx.user.id,
        period_id: period.id,
        amount_cents: amount,
        source: 'manual_deposit',
        comment: typeof body.comment === 'string' ? body.comment.slice(0, 500) : '',
        created_at: new Date().toISOString(),
      });
      saveDb(ctx.db);
      return savingsResponse(ctx.user.id, ctx.db);
    },
  },
  {
    method: 'post',
    pattern: /^\/savings\/withdraw\/$/,
    handler: ({ body }) => {
      const ctx = requestContext();
      const amount = requireAmount(body.amount);
      const balance = savingsBalanceCents(ctx.db, ctx.user.id);
      if (amount > balance) {
        throw new ApiError(400, 'Недостаточно средств в копилке', 'insufficient_funds');
      }
      const { period } = ensureCurrentPeriod(ctx.db, ctx.user.id);
      ctx.db.savings.push({
        id: crypto.randomUUID(),
        user_id: ctx.user.id,
        period_id: period.id,
        amount_cents: -amount,
        source: 'manual_withdraw',
        comment: typeof body.comment === 'string' ? body.comment.slice(0, 500) : '',
        created_at: new Date().toISOString(),
      });
      saveDb(ctx.db);
      return savingsResponse(ctx.user.id, ctx.db);
    },
  },

  // -----------------------------------------------------------------------
  // Health
  // -----------------------------------------------------------------------
  {
    method: 'get',
    pattern: /^\/health\/$/,
    handler: () => ({ status: 'ok' }),
  },
];

function parseBody(data: unknown): Record<string, unknown> {
  if (!data) {
    return {};
  }
  if (typeof data === 'string') {
    try {
      const parsed = JSON.parse(data);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  if (typeof data === 'object') {
    return data as Record<string, unknown>;
  }
  return {};
}

function buildResponse(
  data: unknown,
  config: InternalAxiosRequestConfig,
  status = 200,
): AxiosResponse {
  return {
    data,
    status,
    statusText: status === 200 ? 'OK' : String(status),
    headers: {},
    config,
  };
}

export const mockAdapter: AxiosAdapter = async (config) => {
  await delay(120 + Math.random() * 160);

  const rawUrl = config.url ?? '';
  const normalized = rawUrl.replace(/^\/api\/v1/, '');
  const [path, search = ''] = normalized.split('?');
  const query: Query = {};
  new URLSearchParams(search).forEach((value, key) => {
    query[key] = value;
  });
  const params = (config.params ?? {}) as Record<string, unknown>;
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      query[key] = String(value);
    }
  });

  const method = (config.method ?? 'get').toLowerCase();
  const body = parseBody(config.data);

  for (const route of routes) {
    if (route.method !== method) {
      continue;
    }
    const match = route.pattern.exec(path);
    if (!match) {
      continue;
    }
    try {
      const data = await route.handler({
        id: match[1] ?? '',
        query,
        body,
        config,
      });
      return buildResponse(data, config);
    } catch (error) {
      if (error instanceof ApiError) {
        const response = buildResponse(
          { detail: error.message, code: error.code },
          config,
          error.status,
        );
        throw new AxiosError(
          error.message,
          error.code,
          config,
          null,
          response,
        );
      }
      throw error;
    }
  }

  const response = buildResponse(
    { detail: `Эндпоинт ${method.toUpperCase()} ${path} не найден`, code: 'not_found' },
    config,
    404,
  );
  throw new AxiosError('Not found', 'not_found', config, null, response);
};
