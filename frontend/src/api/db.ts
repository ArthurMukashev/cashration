import { ApiError } from './errors';
import type {
  ActualBalance,
  Category,
  DailyLimit,
  IncomeEntry,
  LedgerDay,
  LedgerStatus,
  Period,
  SavingsEntry,
  TodayResponse,
  Transaction,
  User,
  UserSettings,
} from '../types';
import { daysInMonth, localDateOf, monthStartEnd, todayInTz } from '../utils/date';
import { centsToString } from '../utils/money';

// ---------------------------------------------------------------------------
// Схема mock-БД (localStorage). Внутренние суммы — целые копейки.
// ---------------------------------------------------------------------------

export interface DbUser {
  id: string;
  email: string;
  password_hash: string;
  created_at: string;
}

export interface DbSettings {
  user_id: string;
  base_limit_cents: number;
  savings_target_cents: number;
  timezone: string;
  currency: string;
}

export interface DbCategory {
  id: string;
  user_id: string;
  name: string;
  color: string;
  icon: string;
  affects_limit: boolean;
  is_system: boolean;
  archived: boolean;
  sort_order: number;
}

export interface DbPeriod {
  id: string;
  user_id: string;
  year: number;
  month: number;
  start_date: string;
  end_date: string;
  base_limit_cents: number;
  savings_target_cents: number;
  initial_carry_over_cents: number;
  status: 'active' | 'closed';
}

export interface DbTransaction {
  id: string;
  user_id: string;
  category_id: string;
  amount_cents: number;
  occurred_at: string;
  comment: string;
  created_at: string;
}

export interface DbIncome {
  id: string;
  user_id: string;
  period_id: string;
  amount_cents: number;
  received_date: string;
  source: 'salary' | 'bonus' | 'other';
  comment: string;
  created_at: string;
}

export interface DbSavingsEntry {
  id: string;
  user_id: string;
  period_id: string | null;
  amount_cents: number;
  source: 'monthly_target' | 'manual_deposit' | 'manual_withdraw';
  comment: string;
  created_at: string;
}

export interface Db {
  version: 1;
  users: DbUser[];
  settings: DbSettings[];
  categories: DbCategory[];
  periods: DbPeriod[];
  transactions: DbTransaction[];
  incomes: DbIncome[];
  savings: DbSavingsEntry[];
}

export interface Session {
  userId: string;
  email: string;
  accessToken: string;
}

const DB_KEY = 'cashration_db_v1';
const SESSION_KEY = 'cashration_session_v1';
const DEMO_EMAIL = 'demo@cashration.local';
const DEMO_PASSWORD = 'demo1234';

const MONTH_NAMES = [
  'январь', 'февраль', 'март', 'апрель', 'май', 'июнь',
  'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь',
];

// ---------------------------------------------------------------------------
// Низкоуровневый доступ к localStorage
// ---------------------------------------------------------------------------

export function emptyDb(): Db {
  return {
    version: 1,
    users: [],
    settings: [],
    categories: [],
    periods: [],
    transactions: [],
    incomes: [],
    savings: [],
  };
}

export function loadDb(): Db {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (!raw) {
      return emptyDb();
    }
    const parsed = JSON.parse(raw) as Db;
    if (!parsed || parsed.version !== 1) {
      return emptyDb();
    }
    return { ...emptyDb(), ...parsed };
  } catch {
    return emptyDb();
  }
}

export function saveDb(db: Db): void {
  localStorage.setItem(DB_KEY, JSON.stringify(db));
}

export function getSession(): Session | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}

export function setSession(session: Session): void {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function clearSession(): void {
  localStorage.removeItem(SESSION_KEY);
}

// ---------------------------------------------------------------------------
// Пользователи и аутентификация
// ---------------------------------------------------------------------------

export async function hashPassword(email: string, password: string): Promise<string> {
  const data = new TextEncoder().encode(
    `${email.trim().toLowerCase()}::${password}::cashration-v1`,
  );
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function makeAccessToken(): string {
  return `mock.${crypto.randomUUID()}.${Date.now().toString(36)}`;
}

function assignDefaultCategories(db: Db, userId: string): void {
  const definitions: Array<Omit<DbCategory, 'id' | 'user_id'>> = [
    { name: 'Бензин', color: '#f59e0b', icon: '⛽', affects_limit: false, is_system: true, archived: false, sort_order: 0 },
    { name: 'Сигареты', color: '#78716c', icon: '🚬', affects_limit: false, is_system: true, archived: false, sort_order: 1 },
    { name: 'Продукты', color: '#16a34a', icon: '🛒', affects_limit: false, is_system: true, archived: false, sort_order: 2 },
    { name: 'Коммуналка', color: '#0ea5e9', icon: '🏠', affects_limit: false, is_system: true, archived: false, sort_order: 3 },
    { name: 'Лекарства', color: '#ef4444', icon: '💊', affects_limit: false, is_system: true, archived: false, sort_order: 4 },
    { name: 'Кофе', color: '#b45309', icon: '☕', affects_limit: true, is_system: true, archived: false, sort_order: 5 },
    { name: 'Такси', color: '#eab308', icon: '🚕', affects_limit: true, is_system: true, archived: false, sort_order: 6 },
    { name: 'Доставка', color: '#f97316', icon: '🛵', affects_limit: true, is_system: true, archived: false, sort_order: 7 },
    { name: 'Кафе', color: '#ec4899', icon: '🍽️', affects_limit: true, is_system: true, archived: false, sort_order: 8 },
    { name: 'Развлечения', color: '#8b5cf6', icon: '🎬', affects_limit: true, is_system: true, archived: false, sort_order: 9 },
    { name: 'Одежда', color: '#06b6d4', icon: '👕', affects_limit: true, is_system: true, archived: false, sort_order: 10 },
    { name: 'Подписки', color: '#6366f1', icon: '🔁', affects_limit: true, is_system: true, archived: false, sort_order: 11 },
  ];
  definitions.forEach((definition) => {
    db.categories.push({ ...definition, id: crypto.randomUUID(), user_id: userId });
  });
}

function createUserRecord(
  db: Db,
  email: string,
  passwordHash: string,
): { user: DbUser; settings: DbSettings } {
  const now = new Date().toISOString();
  const user: DbUser = {
    id: crypto.randomUUID(),
    email: email.trim().toLowerCase(),
    password_hash: passwordHash,
    created_at: now,
  };
  db.users.push(user);

  const settings: DbSettings = {
    user_id: user.id,
    base_limit_cents: 100000,
    savings_target_cents: 0,
    timezone: 'Europe/Moscow',
    currency: 'RUB',
  };
  db.settings.push(settings);
  assignDefaultCategories(db, user.id);
  return { user, settings };
}

export async function registerUser(email: string, password: string): Promise<User> {
  const normalizedEmail = email.trim().toLowerCase();
  if (!EMAIL_RE.test(normalizedEmail)) {
    throw new ApiError(400, 'Введите корректный email', 'invalid_email');
  }
  if (password.length < 8) {
    throw new ApiError(400, 'Пароль должен содержать минимум 8 символов', 'weak_password');
  }

  const db = loadDb();
  if (db.users.some((user) => user.email === normalizedEmail)) {
    throw new ApiError(400, 'Пользователь с таким email уже зарегистрирован', 'email_taken');
  }

  const passwordHash = await hashPassword(normalizedEmail, password);
  const { user } = createUserRecord(db, normalizedEmail, passwordHash);
  saveDb(db);
  setSession({ userId: user.id, email: user.email, accessToken: makeAccessToken() });
  return { id: user.id, email: user.email };
}

export async function authenticateUser(email: string, password: string): Promise<User> {
  const db = loadDb();
  const normalizedEmail = email.trim().toLowerCase();
  const user = db.users.find((item) => item.email === normalizedEmail);
  if (!user) {
    throw new ApiError(401, 'Неверный email или пароль', 'invalid_credentials');
  }
  const passwordHash = await hashPassword(normalizedEmail, password);
  if (passwordHash !== user.password_hash) {
    throw new ApiError(401, 'Неверный email или пароль', 'invalid_credentials');
  }
  setSession({ userId: user.id, email: user.email, accessToken: makeAccessToken() });
  return { id: user.id, email: user.email };
}

export function sessionUser(): User {
  const session = getSession();
  if (!session) {
    throw new ApiError(401, 'Требуется авторизация', 'not_authenticated');
  }
  const db = loadDb();
  const user = db.users.find((item) => item.id === session.userId);
  if (!user) {
    clearSession();
    throw new ApiError(401, 'Сессия недействительна', 'not_authenticated');
  }
  return { id: user.id, email: user.email };
}

function requireUserRecord(db: Db): DbUser {
  const session = getSession();
  if (!session) {
    throw new ApiError(401, 'Требуется авторизация', 'not_authenticated');
  }
  const user = db.users.find((item) => item.id === session.userId);
  if (!user) {
    clearSession();
    throw new ApiError(401, 'Сессия недействительна', 'not_authenticated');
  }
  return user;
}

export function requireSettings(db: Db, userId: string): DbSettings {
  const settings = db.settings.find((item) => item.user_id === userId);
  if (!settings) {
    throw new ApiError(500, 'Настройки пользователя не найдены', 'settings_missing');
  }
  return settings;
}

// ---------------------------------------------------------------------------
// Демо-аккаунт
// ---------------------------------------------------------------------------

export async function loginDemo(): Promise<User> {
  const db = loadDb();
  let user = db.users.find((item) => item.email === DEMO_EMAIL);
  if (!user) {
    const passwordHash = await hashPassword(DEMO_EMAIL, DEMO_PASSWORD);
    const created = createUserRecord(db, DEMO_EMAIL, passwordHash);
    user = created.user;
    const settings = requireSettings(db, user.id);
    settings.savings_target_cents = 1000000;
    settings.base_limit_cents = 100000;
    saveDb(db);
  }

  const userId = user.id;
  const settings = requireSettings(db, userId);
  const today = todayInTz(settings.timezone);
  const { year, month, day: todayDay } = parseDate(today);
  ensurePeriodsThrough(db, userId, year, month);

  const hasData =
    db.transactions.some((item) => item.user_id === userId) ||
    db.incomes.some((item) => item.user_id === userId);

  if (!hasData) {
    seedDemoData(db, userId, year, month, today, todayDay);
  }

  saveDb(db);
  setSession({ userId, email: user.email, accessToken: makeAccessToken() });
  return { id: user.id, email: user.email };
}

function seedDemoData(
  db: Db,
  userId: string,
  year: number,
  month: number,
  today: string,
  todayDay: number,
): void {
  void today;
  const categories = db.categories.filter((item) => item.user_id === userId && !item.archived);
  const byName = (name: string) => categories.find((item) => item.name === name);

  const incomeDay = Math.min(5, todayDay);
  const incomeDate = `${year}-${String(month).padStart(2, '0')}-${String(incomeDay).padStart(2, '0')}`;
  const currentPeriod = db.periods.find(
    (item) => item.user_id === userId && item.year === year && item.month === month,
  );

  if (currentPeriod) {
    db.incomes.push({
      id: crypto.randomUUID(),
      user_id: userId,
      period_id: currentPeriod.id,
      amount_cents: 4000000,
      received_date: incomeDate,
      source: 'salary',
      comment: 'Зарплата за месяц',
      created_at: new Date().toISOString(),
    });
  }

  const now = Date.now();
  const addTransaction = (
    categoryName: string,
    rubles: number,
    daysAgo: number,
    comment: string,
    hoursAgo = 3,
  ) => {
    const category = byName(categoryName);
    if (!category) {
      return;
    }
    db.transactions.push({
      id: crypto.randomUUID(),
      user_id: userId,
      category_id: category.id,
      amount_cents: Math.round(rubles * 100),
      occurred_at: new Date(now - daysAgo * 86400000 - hoursAgo * 3600000).toISOString(),
      comment,
      created_at: new Date().toISOString(),
    });
  };

  addTransaction('Кофе', 340, 0, 'Утренний кофе');
  if (todayDay > 1) {
    addTransaction('Такси', 690, 1, 'Дорога на работу');
  }
  if (todayDay > 2) {
    addTransaction('Доставка', 1290, 2, 'Ужин');
    addTransaction('Бензин', 3500, 2, 'Заправка', 5);
  }
  if (todayDay > 3) {
    addTransaction('Кафе', 1750, 3, 'Обед с коллегами');
  }
  if (todayDay > 4) {
    addTransaction('Продукты', 2840, 4, 'Продукты на неделю', 6);
    addTransaction('Развлечения', 990, 4, 'Кино', 7);
  }
}

// ---------------------------------------------------------------------------
// Периоды и дневной леджер
// ---------------------------------------------------------------------------

function parseDate(date: string): { year: number; month: number; day: number } {
  const [year, month, day] = date.split('-').map(Number);
  return { year, month, day };
}

function monthIndex(year: number, month: number): number {
  return year * 12 + (month - 1);
}

export function userPeriods(db: Db, userId: string): DbPeriod[] {
  return db.periods
    .filter((item) => item.user_id === userId)
    .sort((a, b) => monthIndex(a.year, a.month) - monthIndex(b.year, b.month));
}

function findPeriod(db: Db, userId: string, year: number, month: number): DbPeriod | undefined {
  return db.periods.find(
    (item) => item.user_id === userId && item.year === year && item.month === month,
  );
}

interface LedgerComputation {
  days: Array<{
    date: string;
    available: number;
    spent: number;
    mandatory: number;
    remaining: number;
  }>;
  carryOut: number;
}

function computeLedger(db: Db, period: DbPeriod, timeZone: string): LedgerComputation {
  const categories = new Map(db.categories.map((item) => [item.id, item]));
  const byDate = new Map<string, { spent: number; mandatory: number }>();

  db.transactions
    .filter((item) => item.user_id === period.user_id)
    .forEach((item) => {
      const date = localDateOf(item.occurred_at, timeZone);
      if (date < period.start_date || date > period.end_date) {
        return;
      }
      const bucket = byDate.get(date) ?? { spent: 0, mandatory: 0 };
      const category = categories.get(item.category_id);
      if (category && category.affects_limit) {
        bucket.spent += item.amount_cents;
      } else {
        bucket.mandatory += item.amount_cents;
      }
      byDate.set(date, bucket);
    });

  const days: LedgerComputation['days'] = [];
  let carry = period.initial_carry_over_cents;
  const total = daysInMonth(period.year, period.month);
  for (let day = 1; day <= total; day += 1) {
    const date = `${period.year}-${String(period.month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const bucket = byDate.get(date) ?? { spent: 0, mandatory: 0 };
    const available = period.base_limit_cents + carry;
    const remaining = available - bucket.spent;
    days.push({ date, available, spent: bucket.spent, mandatory: bucket.mandatory, remaining });
    carry = remaining;
  }
  return { days, carryOut: carry };
}

function createPeriod(
  db: Db,
  userId: string,
  year: number,
  month: number,
  initialCarryOver: number,
  status: 'active' | 'closed' = 'active',
  chargeSavingsTarget = true,
): DbPeriod {
  const existing = findPeriod(db, userId, year, month);
  if (existing) {
    return existing;
  }
  const settings = requireSettings(db, userId);
  const { start, end } = monthStartEnd(year, month);

  db.periods.forEach((item) => {
    if (
      item.user_id === userId &&
      item.status === 'active' &&
      monthIndex(item.year, item.month) < monthIndex(year, month)
    ) {
      item.status = 'closed';
    }
  });

  const period: DbPeriod = {
    id: crypto.randomUUID(),
    user_id: userId,
    year,
    month,
    start_date: start,
    end_date: end,
    base_limit_cents: settings.base_limit_cents,
    savings_target_cents: settings.savings_target_cents,
    initial_carry_over_cents: initialCarryOver,
    status,
  };
  db.periods.push(period);

  if (chargeSavingsTarget && settings.savings_target_cents > 0) {
    db.savings.push({
      id: crypto.randomUUID(),
      user_id: userId,
      period_id: period.id,
      amount_cents: settings.savings_target_cents,
      source: 'monthly_target',
      comment: `Автопополнение за ${MONTH_NAMES[month - 1]} ${year}`,
      created_at: new Date().toISOString(),
    });
  }

  return period;
}

export function ensurePeriodsThrough(db: Db, userId: string, year: number, month: number): void {
  const settings = requireSettings(db, userId);
  const existing = userPeriods(db, userId);
  if (existing.length === 0) {
    createPeriod(db, userId, year, month, 0);
    return;
  }

  // Пересчитываем переносы по цепочке периодов: правка/удаление траты
  // в прошлом месяце должна менять входящий перенос всех следующих.
  recalculateCarryChain(db, userId);

  const targetIndex = monthIndex(year, month);
  const last = existing[existing.length - 1];
  let cursor = monthIndex(last.year, last.month);
  if (cursor >= targetIndex) {
    return;
  }

  let carry = computeLedger(db, last, settings.timezone).carryOut;
  while (cursor < targetIndex) {
    cursor += 1;
    const cursorYear = Math.floor(cursor / 12);
    const cursorMonth = (cursor % 12) + 1;
    const period = createPeriod(db, userId, cursorYear, cursorMonth, carry);
    carry = computeLedger(db, period, settings.timezone).carryOut;
  }
}

/**
 * Последовательно пересчитывает `initial_carry_over_cents` у всех периодов
 * пользователя. Нужно после изменения трат, категорий (флаг лимита) и
 * часового пояса, чтобы сдача корректно переходила между месяцами.
 */
export function recalculateCarryChain(db: Db, userId: string): void {
  const settings = requireSettings(db, userId);
  let carry = 0;
  userPeriods(db, userId).forEach((period) => {
    period.initial_carry_over_cents = carry;
    carry = computeLedger(db, period, settings.timezone).carryOut;
  });
}


export function ensurePeriodForDate(db: Db, userId: string, date: string): DbPeriod {
  const { year, month } = parseDate(date);
  const existing = userPeriods(db, userId);
  const targetIndex = monthIndex(year, month);

  if (existing.length === 0) {
    return createPeriod(db, userId, year, month, 0);
  }

  const first = existing[0];
  if (targetIndex < monthIndex(first.year, first.month)) {
    return createPeriod(db, userId, year, month, 0, 'closed', false);
  }
  ensurePeriodsThrough(db, userId, year, month);
  const found = findPeriod(db, userId, year, month);
  if (!found) {
    throw new ApiError(500, 'Не удалось открыть период', 'period_open_failed');
  }
  return found;
}

export function ensureCurrentPeriod(
  db: Db,
  userId: string,
): { period: DbPeriod; today: string; timezone: string } {
  const settings = requireSettings(db, userId);
  const today = todayInTz(settings.timezone);
  const { year, month } = parseDate(today);
  ensurePeriodsThrough(db, userId, year, month);
  const period = findPeriod(db, userId, year, month);
  if (!period) {
    throw new ApiError(500, 'Не удалось открыть текущий период', 'period_open_failed');
  }
  return { period, today, timezone: settings.timezone };
}

function statusFor(remaining: number, isFuture: boolean): LedgerStatus {
  if (isFuture) {
    return 'projected';
  }
  if (remaining > 0) {
    return 'positive';
  }
  if (remaining === 0) {
    return 'zero';
  }
  return 'debt';
}

function ledgerDayDto(day: LedgerComputation['days'][number], today: string): LedgerDay {
  const isFuture = day.date > today;
  const status = statusFor(day.remaining, isFuture);
  return {
    date: day.date,
    available: centsToString(day.available),
    spent: centsToString(day.spent),
    remaining: centsToString(day.remaining),
    mandatory_spent: centsToString(day.mandatory),
    is_future: isFuture,
    status,
    debt_amount: status === 'debt' ? centsToString(-day.remaining) : null,
  };
}

export function ledgerRange(db: Db, userId: string, from: string, to: string): LedgerDay[] {
  const settings = requireSettings(db, userId);
  const today = todayInTz(settings.timezone);
  const toParts = parseDate(to);
  ensurePeriodsThrough(db, userId, toParts.year, toParts.month);

  const periods = userPeriods(db, userId).filter(
    (period) => period.end_date >= from && period.start_date <= to,
  );

  const result: LedgerDay[] = [];
  periods.forEach((period) => {
    const computation = computeLedger(db, period, settings.timezone);
    computation.days.forEach((day) => {
      if (day.date >= from && day.date <= to) {
        result.push(ledgerDayDto(day, today));
      }
    });
  });
  return result.sort((a, b) => a.date.localeCompare(b.date));
}

function actualBalanceForPeriod(db: Db, period: DbPeriod, timeZone: string): ActualBalance {
  const incomes = db.incomes.filter((item) => item.period_id === period.id);
  const incomeTotal = incomes.reduce((sum, item) => sum + item.amount_cents, 0);

  const expenses = db.transactions.filter((item) => {
    if (item.user_id !== period.user_id) {
      return false;
    }
    const date = localDateOf(item.occurred_at, timeZone);
    return date >= period.start_date && date <= period.end_date;
  });
  const expensesTotal = expenses.reduce((sum, item) => sum + item.amount_cents, 0);

  const savings = db.savings.filter((item) => item.period_id === period.id);
  const deposits = savings
    .filter((item) => item.amount_cents > 0)
    .reduce((sum, item) => sum + item.amount_cents, 0);
  const withdrawals = savings
    .filter((item) => item.amount_cents < 0)
    .reduce((sum, item) => sum + Math.abs(item.amount_cents), 0);
  const savingsNet = deposits - withdrawals;

  return {
    income_total: centsToString(incomeTotal),
    expenses_total: centsToString(expensesTotal),
    savings_deposits: centsToString(deposits),
    savings_withdrawals: centsToString(withdrawals),
    balance: centsToString(incomeTotal - expensesTotal - savingsNet),
    income_received: incomes.length > 0,
  };
}

export function savingsBalanceCents(db: Db, userId: string): number {
  return db.savings
    .filter((item) => item.user_id === userId)
    .reduce((sum, item) => sum + item.amount_cents, 0);
}

export function buildToday(db: Db, userId: string): TodayResponse {
  const { period, today, timezone } = ensureCurrentPeriod(db, userId);
  const computation = computeLedger(db, period, timezone);
  const todayIndex = computation.days.findIndex((day) => day.date === today);
  const todayEntry = todayIndex >= 0 ? computation.days[todayIndex] : computation.days[computation.days.length - 1];
  const previousRemaining =
    todayIndex <= 0
      ? period.initial_carry_over_cents
      : computation.days[todayIndex - 1].remaining;

  const dailyLimit: DailyLimit = {
    base_limit: centsToString(period.base_limit_cents),
    carry_over_in: centsToString(previousRemaining),
    available: centsToString(todayEntry.available),
    spent: centsToString(todayEntry.spent),
    remaining: centsToString(todayEntry.remaining),
    projected_tomorrow: centsToString(todayEntry.remaining + period.base_limit_cents),
  };

  const { day } = parseDate(today);
  return {
    date: today,
    period: {
      id: period.id,
      year: period.year,
      month: period.month,
      start_date: period.start_date,
      end_date: period.end_date,
      day_number: day,
      days_in_month: daysInMonth(period.year, period.month),
    },
    daily_limit: dailyLimit,
    mandatory_spent_today: centsToString(todayEntry.mandatory),
    actual_balance: actualBalanceForPeriod(db, period, timezone),
    savings_balance: centsToString(savingsBalanceCents(db, userId)),
  };
}

// ---------------------------------------------------------------------------
// DTO-преобразования для API
// ---------------------------------------------------------------------------

export function categoryDto(category: DbCategory): Category {
  return {
    id: category.id,
    name: category.name,
    color: category.color,
    icon: category.icon,
    affects_limit: category.affects_limit,
    is_system: category.is_system,
    archived: category.archived,
    sort_order: category.sort_order,
  };
}

export function transactionDto(db: Db, transaction: DbTransaction): Transaction {
  const category = db.categories.find((item) => item.id === transaction.category_id);
  return {
    id: transaction.id,
    category: category
      ? categoryDto(category)
      : {
          id: transaction.category_id,
          name: 'Без категории',
          color: '#94a3b8',
          icon: '❔',
          affects_limit: true,
          is_system: false,
          archived: true,
          sort_order: 0,
        },
    amount: centsToString(transaction.amount_cents),
    occurred_at: transaction.occurred_at,
    comment: transaction.comment,
    created_at: transaction.created_at,
  };
}

export function incomeDto(income: DbIncome): IncomeEntry {
  return {
    id: income.id,
    period_id: income.period_id,
    amount: centsToString(income.amount_cents),
    received_date: income.received_date,
    source: income.source,
    comment: income.comment,
    created_at: income.created_at,
  };
}

export function savingsDto(entry: DbSavingsEntry): SavingsEntry {
  return {
    id: entry.id,
    period_id: entry.period_id,
    amount: centsToString(entry.amount_cents),
    source: entry.source,
    comment: entry.comment,
    created_at: entry.created_at,
  };
}

export function periodDto(period: DbPeriod): Period {
  return {
    id: period.id,
    year: period.year,
    month: period.month,
    start_date: period.start_date,
    end_date: period.end_date,
    base_limit: centsToString(period.base_limit_cents),
    savings_target: centsToString(period.savings_target_cents),
    initial_carry_over: centsToString(period.initial_carry_over_cents),
    status: period.status,
  };
}

export function settingsDto(settings: DbSettings): UserSettings {
  return {
    base_limit: centsToString(settings.base_limit_cents),
    savings_target: centsToString(settings.savings_target_cents),
    timezone: settings.timezone,
    currency: settings.currency,
  };
}

// ---------------------------------------------------------------------------
// Контекст запроса
// ---------------------------------------------------------------------------

export interface RequestContext {
  db: Db;
  user: DbUser;
  settings: DbSettings;
}

export function requestContext(): RequestContext {
  const db = loadDb();
  const user = requireUserRecord(db);
  const settings = requireSettings(db, user.id);
  return { db, user, settings };
}

export const DEMO_CREDENTIALS = {
  email: DEMO_EMAIL,
  password: DEMO_PASSWORD,
};

/** Первое число следующего месяца в таймзоне пользователя. */
export function nextMonthStart(timeZone: string): string {
  const today = todayInTz(timeZone);
  const [year, month] = today.split('-').map(Number);
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;
  return `${nextYear}-${String(nextMonth).padStart(2, '0')}-01`;
}
