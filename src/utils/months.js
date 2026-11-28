const MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

const SHORT_MONTH_NAMES = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

export function parseMonthKey(monthKey) {
  const [yearStr, monthStr] = String(monthKey).split('-');
  return {
    year: Number(yearStr),
    month: Number(monthStr), // 1..12
  };
}

export function formatMonthKey(year, month) {
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function addMonths(monthKey, delta) {
  const { year, month } = parseMonthKey(monthKey);
  const total = year * 12 + (month - 1) + delta;
  const newYear = Math.floor(total / 12);
  const newMonth = ((total % 12) + 12) % 12 + 1;
  return formatMonthKey(newYear, newMonth);
}

export function diffMonths(fromMonthKey, toMonthKey) {
  const from = parseMonthKey(fromMonthKey);
  const to = parseMonthKey(toMonthKey);
  return (to.year - from.year) * 12 + (to.month - from.month);
}

export function formatMonthLabel(monthKey) {
  const { year, month } = parseMonthKey(monthKey);
  return `${MONTH_NAMES[month - 1]} ${year}`;
}

export function formatShortMonthLabel(monthKey) {
  const { year, month } = parseMonthKey(monthKey);
  return `${SHORT_MONTH_NAMES[month - 1]}/${year}`;
}

export function formatCurrency(value) {
  const num = Number(value) || 0;
  return num.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

/**
 * Splits a BRL amount into integer currency part ("R$ 1.235" / "-R$ 413") and cents (",25")
 * for refined fintech display typography.
 */
export function splitCurrencyParts(value) {
  const formatted = formatCurrency(value);
  const commaIdx = formatted.lastIndexOf(',');
  if (commaIdx === -1) {
    return { main: formatted, cents: '' };
  }
  return {
    main: formatted.slice(0, commaIdx),
    cents: formatted.slice(commaIdx),
  };
}

export function parseCurrencyInput(raw) {
  if (typeof raw === 'number') return raw;
  const cleaned = String(raw || '')
    .trim()
    .replace(/R\$\s?/gi, '')
    .replace(/\./g, '')
    .replace(',', '.');
  const parsed = parseFloat(cleaned);
  return Number.isFinite(parsed) ? Math.max(0, Math.round(parsed * 100) / 100) : 0;
}

export function formatInputNumber(value) {
  return (Number(value) || 0).toFixed(2).replace('.', ',');
}
