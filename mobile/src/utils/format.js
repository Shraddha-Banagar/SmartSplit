export function formatMoney(amount, currency = 'INR') {
  const n = Number(amount || 0);
  const abs = Math.abs(n).toFixed(2);
  return `${currency} ${n < 0 ? '-' : ''}${abs}`;
}

export function formatDate(value) {
  if (!value) return '';
  const d = new Date(value);
  if (isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function initials(name = '') {
  return name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() || '').join('') || '?';
}

export const CATEGORIES = [
  'general', 'food', 'groceries', 'travel', 'lodging', 'transport',
  'utilities', 'entertainment', 'shopping', 'health', 'other',
];
