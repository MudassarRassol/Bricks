function toFinitePositiveNumber(val, fallback = 0) {
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0) return fallback;
  return num;
}

function validatePriceRange(minPrice, maxPrice) {
  const min = Number(minPrice);
  const max = Number(maxPrice);
  if (!Number.isFinite(min) || !Number.isFinite(max)) {
    return { valid: false, error: 'Prices must be valid numbers.' };
  }
  if (min <= 0 || max <= 0) {
    return { valid: false, error: 'Prices must be greater than zero.' };
  }
  if (min > max) {
    return { valid: false, error: 'Minimum price cannot be greater than maximum price.' };
  }
  if (max > 1000000) {
    return { valid: false, error: 'Price per brick is out of range.' };
  }
  return { valid: true, min, max };
}

function computeTrolleyRange(minPrice, maxPrice, trolleySize = 12000) {
  const size = toFinitePositiveNumber(trolleySize, 12000) || 12000;
  const min = toFinitePositiveNumber(minPrice, 0);
  const max = toFinitePositiveNumber(maxPrice, 0);
  return {
    trolleySize: size,
    minTrolleyPrice: Math.round(min * size),
    maxTrolleyPrice: Math.round(max * size),
  };
}

function calculateBrickQuote({ mode = 'bricks', amount, minPrice, maxPrice, trolleySize = 12000 }) {
  const size = Math.max(1, Math.round(toFinitePositiveNumber(trolleySize, 12000) || 12000));
  const rawAmount = Number(amount);
  if (!Number.isFinite(rawAmount) || rawAmount <= 0) {
    return {
      valid: false,
      bricksCount: 0,
      trolleysExact: 0,
      trolleysRounded: 0,
      minTotal: 0,
      maxTotal: 0,
    };
  }

  const bricksCount = mode === 'trolleys'
    ? Math.round(rawAmount * size)
    : Math.round(rawAmount);

  const trolleysExact = bricksCount / size;
  const trolleysRounded = Math.ceil(trolleysExact);
  const minTotal = Math.round(bricksCount * toFinitePositiveNumber(minPrice, 0));
  const maxTotal = Math.round(bricksCount * toFinitePositiveNumber(maxPrice, 0));

  return {
    valid: true,
    bricksCount,
    trolleysExact: Number(trolleysExact.toFixed(2)),
    trolleysRounded,
    minTotal,
    maxTotal,
  };
}

function normalizePkPhoneToWa(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('92')) return digits;
  if (digits.startsWith('0') && digits.length >= 10) {
    return '92' + digits.slice(1);
  }
  if (digits.startsWith('3') && digits.length === 10) {
    return '92' + digits;
  }
  return digits;
}

function isSafeHttpUrl(url, allowRelative = true) {
  const str = String(url || '').trim();
  if (!str) return true;
  if (allowRelative && str.startsWith('/') && !str.startsWith('//')) {
    return true;
  }
  try {
    const parsed = new URL(str);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function sanitizeString(value, maxLength = 500) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLength);
}

function escapeHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

module.exports = {
  toFinitePositiveNumber,
  validatePriceRange,
  computeTrolleyRange,
  calculateBrickQuote,
  normalizePkPhoneToWa,
  isSafeHttpUrl,
  sanitizeString,
  escapeHtml,
};
