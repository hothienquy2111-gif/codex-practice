import test from 'node:test';
import assert from 'node:assert/strict';
import * as qualityModule from './product-quality.mjs';

const makeProduct = (overrides = {}) => ({
  id: 'samsung-50nu7400k-50-inch',
  brand: 'Samsung',
  model: '50NU7400K',
  size: '55 inch',
  fullName: 'Smart Tivi Samsung 4K 50 inch',
  specifications: [{ group: 'Tổng quan', rows: [{ label: 'Kích cỡ màn hình', value: '50 inch' }] }],
  images: [],
  ...overrides,
});

test('product quality audit blocks conflicting explicit screen sizes', () => {
  assert.equal(typeof qualityModule.auditProductQuality, 'function');
  const result = qualityModule.auditProductQuality([makeProduct()]);
  assert.equal(result.identityIssues.length, 1);
  assert.equal(result.identityIssues[0].productId, 'samsung-50nu7400k-50-inch');
  assert.equal(result.identityIssues[0].code, 'size_conflict');
  assert.equal(result.identityIssues[0].severity, 'BLOCKER');
  assert.deepEqual(result.identityIssues[0].sizes, [50, 55]);
});

test('product quality audit flags image model and size mismatch for owner review', () => {
  const result = qualityModule.auditProductQuality([makeProduct({
    id: 'samsung-qa55q7fa-55-inch',
    model: 'QA55Q7FA',
    size: '55 inch',
    fullName: 'Smart Tivi Samsung QLED 4K 55 inch',
    specifications: [],
    images: ['https://cdn.example.test/samsung-qa43q7fa-43-inch/qa43q7fa-front.jpg'],
  })]);
  assert.equal(result.images.length, 1);
  assert.equal(result.images[0].status, 'SUSPECT');
  assert.equal(result.images[0].severity, 'NEEDS_REVIEW');
  assert.equal(result.images[0].expectedModel, 'QA55Q7FA');
  assert.equal(result.images[0].observedModels[0], 'QA43Q7FA');
  assert.equal(result.images[0].expectedSize, 55);
  assert.equal(result.images[0].observedSizes[0], 43);
});

test('matching image identity and non-specific filenames do not produce false alarms', () => {
  const result = qualityModule.auditProductQuality([
    makeProduct({
      size: '50 inch',
      fullName: 'Smart Tivi Samsung 50 inch',
      specifications: [{ group: 'Tổng quan', rows: [{ label: 'Kích cỡ màn hình', value: '50 inch' }] }],
      images: ['https://cdn.example.test/50nu7400k/front.webp'],
    }),
    makeProduct({
      id: 'generic-product',
      model: '',
      size: '',
      fullName: 'Generic television',
      specifications: [],
      images: ['https://cdn.example.test/catalog/tv-front.webp'],
    }),
  ]);
  assert.deepEqual(result.identityIssues, []);
  assert.deepEqual(result.images, []);
});
