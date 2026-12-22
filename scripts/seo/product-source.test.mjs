import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeProductRecord } from './product-source.mjs';

test('normalized catalog records preserve distinct price quality states', () => {
  const cases = [
    ['11.640.000', 'valid'],
    ['Liên hệ', 'contact'],
    ['', 'missing'],
    ['11.640.00', 'invalid'],
  ];
  for (const [price, expected] of cases) {
    assert.equal(normalizeProductRecord({ id: 'tv-1', price }).priceStatus, expected);
  }
});
