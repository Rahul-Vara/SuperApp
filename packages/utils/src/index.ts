export function formatCurrency(amount: number, currency = 'INR', locale = 'en-IN'): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatNumber(value: number, locale = 'en-IN'): string {
  return new Intl.NumberFormat(locale).format(value);
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

export function formatShortDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function getErrorMessage(error: unknown, fallback = 'An unexpected error occurred'): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === 'string' && error.trim()) return error;
  return fallback;
}

let fallbackRefCounter = 0;

export function generateTempRef(prefix = 'SA'): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    const token = globalThis.crypto.randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase();
    return `${prefix}-${token}`;
  }
  fallbackRefCounter += 1;
  const seq = `${Date.now().toString(36)}${fallbackRefCounter.toString(36)}`.toUpperCase();
  return `${prefix}-${seq.slice(-8)}`;
}

