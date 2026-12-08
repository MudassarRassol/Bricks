const test = require('node:test');
const assert = require('node:assert/strict');
const {
  computeTrolleyRange,
  calculateBrickQuote,
  normalizePkPhoneToWa,
  validatePriceRange,
  isSafeHttpUrl,
  escapeHtml,
} = require('../server/utils/brickMath');

test('computeTrolleyRange calculates min and max trolley prices accurately', () => {
  const awwal = computeTrolleyRange(16, 18, 12000);
  assert.equal(awwal.minTrolleyPrice, 192000);
  assert.equal(awwal.maxTrolleyPrice, 216000);

  const doem = computeTrolleyRange(12, 14, 12000);
  assert.equal(doem.minTrolleyPrice, 144000);
  assert.equal(doem.maxTrolleyPrice, 168000);
});

test('calculateBrickQuote handles brick count and rounds up trolleys', () => {
  const exact = calculateBrickQuote({
    mode: 'bricks',
    amount: 12000,
    minPrice: 16,
    maxPrice: 18,
    trolleySize: 12000,
  });
  assert.equal(exact.valid, true);
  assert.equal(exact.bricksCount, 12000);
  assert.equal(exact.trolleysRounded, 1);
  assert.equal(exact.minTotal, 192000);
  assert.equal(exact.maxTotal, 216000);

  const partial = calculateBrickQuote({
    mode: 'bricks',
    amount: 15000,
    minPrice: 16,
    maxPrice: 18,
    trolleySize: 12000,
  });
  assert.equal(partial.trolleysExact, 1.25);
  assert.equal(partial.trolleysRounded, 2);
  assert.equal(partial.minTotal, 240000);
  assert.equal(partial.maxTotal, 270000);
});

test('calculateBrickQuote handles trolley mode', () => {
  const quote = calculateBrickQuote({
    mode: 'trolleys',
    amount: 2,
    minPrice: 12,
    maxPrice: 14,
    trolleySize: 12000,
  });
  assert.equal(quote.bricksCount, 24000);
  assert.equal(quote.trolleysRounded, 2);
  assert.equal(quote.minTotal, 288000);
  assert.equal(quote.maxTotal, 336000);
});

test('normalizePkPhoneToWa formats local and international Pakistani numbers', () => {
  assert.equal(normalizePkPhoneToWa('0340-7083883'), '923407083883');
  assert.equal(normalizePkPhoneToWa('+92 319 3556293'), '923193556293');
});

test('validatePriceRange enforces numeric positive min <= max', () => {
  assert.equal(validatePriceRange(16, 18).valid, true);
  assert.equal(validatePriceRange(20, 18).valid, false);
  assert.equal(validatePriceRange(-5, 10).valid, false);
  assert.equal(validatePriceRange('abc', 18).valid, false);
});

test('isSafeHttpUrl rejects javascript and data schemes', () => {
  assert.equal(isSafeHttpUrl('https://maps.app.goo.gl/rKDQ12jRdFebJdJ16'), true);
  assert.equal(isSafeHttpUrl('/assets/logo.svg', true), true);
  assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
  assert.equal(isSafeHttpUrl('data:text/html,<script>alert(1)</script>'), false);
});

test('escapeHtml neutralizes HTML injection characters', () => {
  assert.equal(escapeHtml('<script>"test" & \'x\'</script>'), '&lt;script&gt;&quot;test&quot; &amp; &#39;x&#39;&lt;/script&gt;');
});
