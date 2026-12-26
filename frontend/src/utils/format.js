export function formatMoney(amount, currency = 'USD') {
  const n = Number(amount || 0);
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency, minimumFractionDigits: 2 }).format(n);
  } catch {
    return `${currency} ${n.toFixed(2)}`;
  }
}

export function formatDate(d) {
  if (!d) return '';
  const date = new Date(d + 'T00:00:00');
  if (Number.isNaN(date.getTime())) return d;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function initials(name = '') {
  return name.split(' ').filter(Boolean).slice(0, 2).map(p => p[0].toUpperCase()).join('') || '?';
}

export function categoryLabel(cat) {
  const map = { food: 'Food', groceries: 'Groceries', transport: 'Transport', accommodation: 'Accommodation', entertainment: 'Entertainment', shopping: 'Shopping', utilities: 'Utilities', general: 'General' };
  return map[cat] || 'General';
}

export const CATEGORIES = ['food','groceries','transport','accommodation','entertainment','shopping','utilities','general'];
export const CURRENCIES = ['USD','EUR','GBP','INR','CAD','AUD','SGD','MYR','JPY'];
