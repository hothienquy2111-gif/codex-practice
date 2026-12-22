import test from 'node:test';
import assert from 'node:assert/strict';
import * as priceModule from './product-source.mjs';

const { parsePrice } = priceModule;

test('strict price parsing accepts observed VND formats', () => {
  assert.equal(parsePrice('11.640.000'), 11640000);
  assert.equal(parsePrice('4.799.000đ'), 4799000);
  assert.equal(parsePrice('11640000'), 11640000);
});

test('strict price parsing rejects malformed, negative, and zero prices', () => {
  assert.equal(parsePrice('11.640.00'), null);
  assert.equal(parsePrice('1,2,3'), null);
  assert.equal(parsePrice('-500'), null);
  assert.equal(parsePrice('0'), null);
});

test('contact and missing prices are not treated as numeric offers', () => {
  assert.equal(parsePrice('Liên hệ'), null);
  assert.equal(parsePrice(''), null);
});

test('price normalization distinguishes invalid input from contact and missing values', () => {
  assert.equal(typeof priceModule.normalizePrice, 'function');
  assert.deepEqual(priceModule.normalizePrice('11.640.000'), { status: 'valid', value: 11640000 });
  assert.deepEqual(priceModule.normalizePrice('Liên hệ'), { status: 'contact', value: null });
  assert.deepEqual(priceModule.normalizePrice(''), { status: 'missing', value: null });
  assert.deepEqual(priceModule.normalizePrice('11.640.00'), { status: 'invalid', value: null });
  assert.deepEqual(priceModule.normalizePrice(0), { status: 'invalid', value: null });
  assert.equal(priceModule.normalizeProductRecord({ price: 0, old_price: 0 }).priceStatus, 'invalid');
  assert.equal(priceModule.normalizeProductRecord({ price: 0, old_price: 0 }).oldPrice, '0');
});

test('normalized VND display is derived from the parsed integer', () => {
  assert.equal(typeof priceModule.formatPrice, 'function');
  assert.equal(priceModule.formatPrice(11640000), '11.640.000');
});

test('catalog, visible display, and Offer price must share one normalized value', () => {
  assert.equal(typeof priceModule.validatePriceRepresentations, 'function');
  assert.deepEqual(priceModule.validatePriceRepresentations({
    sourcePrice: '11.640.000',
    displayPrice: '11.640.000',
    offerPrice: 11640000,
  }), []);
  assert.deepEqual(priceModule.validatePriceRepresentations({
    sourcePrice: '11.640.000',
    displayPrice: '11.640.00',
    offerPrice: 1164000,
  }), ['display_price_mismatch', 'offer_price_mismatch']);
  assert.ok(priceModule.validatePriceRepresentations({
    sourcePrice: '11.640.00',
    displayPrice: '11.640.00',
    offerPrice: 1164000,
  }).includes('invalid_source_price'));
});
