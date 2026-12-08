/**
 * Денежные утилиты.
 *
 * Внутри mock-БД все суммы хранятся в копейках (целые числа), поэтому
 * арифметика не подвержена ошибкам плавающей точки. На границе API суммы
 * отдаются строками с двумя знаками после запятой, как требует ТЗ.
 */

/** Парсит сумму (рубли) в копейки с округлением ROUND_HALF_UP. */
export function parseCents(value: string | number): number {
  const raw = String(value).trim().replace(/\s/g, '').replace(',', '.');
  if (!/^-?\d+(\.\d*)?$/.test(raw) || raw === '' || raw === '-') {
    return Number.NaN;
  }
  const negative = raw.startsWith('-');
  const absolute = negative ? raw.slice(1) : raw;
  const [intPart, fracPart = ''] = absolute.split('.');
  const whole = Number(intPart || '0');
  const fraction = (fracPart + '000').slice(0, 3);
  let cents = whole * 100 + Number(fraction.slice(0, 2));
  if (Number(fraction[2]) >= 5) {
    cents += 1;
  }
  return negative ? -cents : cents;
}

/** Копейки → строка для API ("1000.00"). */
export function centsToString(cents: number): string {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(Math.round(cents));
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
}

/** Строка API → копейки. */
export function stringToCents(value: string | number): number {
  return parseCents(value);
}

const formatter = new Intl.NumberFormat('ru-RU', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Форматирует сумму в рублях: "1 234,50 ₽". */
export function formatMoney(value: string | number): string {
  const numeric = typeof value === 'string' ? Number(value) : value;
  if (Number.isNaN(numeric)) {
    return '— ₽';
  }
  return `${formatter.format(numeric)} ₽`;
}

/** Форматирует сумму из копеек. */
export function formatCents(cents: number): string {
  return formatMoney(cents / 100);
}

/** Форматирует сумму со знаком "+" для положительных значений. */
export function formatSignedMoney(value: string | number): string {
  const numeric = typeof value === 'string' ? Number(value) : value;
  const formatted = formatMoney(numeric);
  return numeric > 0 ? `+${formatted}` : formatted;
}

/** Копейки → значение для input (без разделителей, точка). */
export function centsToInput(cents: number): string {
  return (cents / 100).toFixed(2);
}
