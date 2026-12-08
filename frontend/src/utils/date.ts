import { format } from 'date-fns';
import { ru } from 'date-fns/locale';

export interface MonthRef {
  year: number;
  month: number; // 1..12
}

export interface DateParts {
  year: number;
  month: number;
  day: number;
}

const WEEKDAYS_RU = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];

/** Возвращает компоненты даты/времени в указанной IANA-таймзоне. */
function partsInTz(date: Date, timeZone: string) {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const map: Record<string, string> = {};
  formatter.formatToParts(date).forEach((part) => {
    if (part.type !== 'literal') {
      map[part.type] = part.value;
    }
  });
  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    hour: Number(map.hour),
    minute: Number(map.minute),
    second: Number(map.second),
  };
}

/** Текущая дата пользователя в его таймзоне: YYYY-MM-DD. */
export function todayInTz(timeZone: string): string {
  return formatDateParts(partsInTz(new Date(), timeZone));
}

function formatDateParts(parts: DateParts): string {
  return `${parts.year}-${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}`;
}

/** Локальная дата (в таймзоне пользователя) для ISO-момента. */
export function localDateOf(iso: string, timeZone: string): string {
  return formatDateParts(partsInTz(new Date(iso), timeZone));
}

/** Локальное время (в таймзоне пользователя) для ISO-момента: YYYY-MM-DDTHH:mm. */
export function localWallTimeOf(iso: string, timeZone: string): string {
  const p = partsInTz(new Date(iso), timeZone);
  return `${formatDateParts(p)}T${String(p.hour).padStart(2, '0')}:${String(p.minute).padStart(2, '0')}`;
}

/** Текущее локальное время пользователя: YYYY-MM-DDTHH:mm. */
export function nowWallTimeInTz(timeZone: string): string {
  const p = partsInTz(new Date(), timeZone);
  return `${formatDateParts(p)}T${String(p.hour).padStart(2, '0')}:${String(p.minute).padStart(2, '0')}`;
}

function tzOffsetMs(timeZone: string, date: Date): number {
  const p = partsInTz(date, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - date.getTime();
}

/**
 * Преобразует «настенное» время в таймзоне пользователя в UTC ISO-строку.
 * Двухпроходный расчёт корректно обрабатывает переходы на летнее время.
 */
export function wallTimeToIso(wallTime: string, timeZone: string): string {
  const [datePart, timePart = '00:00'] = wallTime.split('T');
  const [year, month, day] = datePart.split('-').map(Number);
  const [hour, minute] = timePart.split(':').map(Number);
  const utcGuess = Date.UTC(year, month - 1, day, hour, minute, 0);
  let result = utcGuess;
  for (let i = 0; i < 2; i += 1) {
    const offset = tzOffsetMs(timeZone, new Date(result));
    result = utcGuess - offset;
  }
  return new Date(result).toISOString();
}

/** Проверяет, что «настенное» время в будущем. */
export function isFutureWallTime(wallTime: string, timeZone: string): boolean {
  return new Date(wallTimeToIso(wallTime, timeZone)).getTime() > Date.now();
}

export function parseDateParts(date: string): DateParts {
  const [year, month, day] = date.split('-').map(Number);
  return { year, month, day };
}

export function monthStartEnd(year: number, month: number): { start: string; end: string } {
  const start = `${year}-${String(month).padStart(2, '0')}-01`;
  const lastDay = daysInMonth(year, month);
  const end = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
  return { start, end };
}

export function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

export function addMonths(year: number, month: number, delta: number): MonthRef {
  const index = year * 12 + (month - 1) + delta;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

export function compareMonths(a: MonthRef, b: MonthRef): number {
  return a.year * 12 + a.month - (b.year * 12 + b.month);
}

export function monthFromDate(date: string): MonthRef {
  const { year, month } = parseDateParts(date);
  return { year, month };
}

export function formatDateRu(date: string): string {
  const { year, month, day } = parseDateParts(date);
  return format(new Date(year, month - 1, day), 'd MMMM yyyy', { locale: ru });
}

export function formatDateShortRu(date: string): string {
  const { year, month, day } = parseDateParts(date);
  return format(new Date(year, month - 1, day), 'd MMM', { locale: ru });
}

export function formatMonthRu(year: number, month: number): string {
  const label = format(new Date(year, month - 1, 1), 'LLLL yyyy', { locale: ru });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function formatWeekdayRu(date: string): string {
  const { year, month, day } = parseDateParts(date);
  return WEEKDAYS_RU[new Date(year, month - 1, day).getDay()];
}

export function formatDateTimeRu(iso: string, timeZone: string): string {
  const p = partsInTz(new Date(iso), timeZone);
  return format(
    new Date(p.year, p.month - 1, p.day, p.hour, p.minute),
    'd MMMM, HH:mm',
    { locale: ru },
  );
}

export function formatTimeRu(iso: string, timeZone: string): string {
  const p = partsInTz(new Date(iso), timeZone);
  return `${String(p.hour).padStart(2, '0')}:${String(p.minute).padStart(2, '0')}`;
}

export const WEEKDAY_LABELS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

export const TIMEZONES = [
  { value: 'Europe/Kaliningrad', label: 'Калининград (UTC+2)' },
  { value: 'Europe/Moscow', label: 'Москва (UTC+3)' },
  { value: 'Europe/Samara', label: 'Самара (UTC+4)' },
  { value: 'Asia/Yekaterinburg', label: 'Екатеринбург (UTC+5)' },
  { value: 'Asia/Omsk', label: 'Омск (UTC+6)' },
  { value: 'Asia/Krasnoyarsk', label: 'Красноярск (UTC+7)' },
  { value: 'Asia/Irkutsk', label: 'Иркутск (UTC+8)' },
  { value: 'Asia/Yakutsk', label: 'Якутск (UTC+9)' },
  { value: 'Asia/Vladivostok', label: 'Владивосток (UTC+10)' },
  { value: 'Asia/Magadan', label: 'Магадан (UTC+11)' },
  { value: 'Asia/Kamchatka', label: 'Камчатка (UTC+12)' },
  { value: 'UTC', label: 'UTC' },
];

export function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });
    return true;
  } catch {
    return false;
  }
}
