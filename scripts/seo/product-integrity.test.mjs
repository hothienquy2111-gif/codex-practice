import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeProductRecord } from './product-source.mjs';
import { auditProductQuality } from './product-quality.mjs';

const load = () => import('./product-integrity.mjs');
const now = new Date('2026-11-13T12:00:00Z');
const product = normalizeProductRecord({
  id: 'lg-55test-55-inch', model: '55TEST', brand: 'LG', size: '55 inch', fullName: 'LG 55TEST 55 inch',
  type: 'Tivi mới', price: '10.000.000', old_price: '', description: 'Unique verified source description.',
  updated_at: '2026-11-12T00:00:00Z',
});
const map = { [product.id]: { slug: 'lg-55test', url: '/san-pham/lg-55test.html' } };
const source = { kind: 'public_catalog', reference: 'https://example.test/public-catalog', observedAt: now.toISOString(), verified: true };

test('integrity findings retain product ID, severity, provenance, evidence and owner action', async () => {
  const { auditProductIntegrity } = await load();
  const result = auditProductIntegrity([{ ...product, price: '11.640.00', size: '65 inch' }], { source, urlMap: map, now });
  assert.ok(result.issues.some((x) => x.errorCode === 'PRICE_REQUIRES_OWNER_CONFIRMATION'));
  assert.ok(result.issues.some((x) => x.errorCode === 'SIZE_CONFLICT'));
  for (const issue of result.issues) {
    for (const key of ['productId', 'severity', 'errorCode', 'source', 'evidence', 'suggestedAction', 'ownerApprovalRequired']) {
      assert.ok(Object.hasOwn(issue, key), `missing ${key}`);
    }
    assert.ok(['BLOCKER', 'WARNING', 'INFO'].includes(issue.severity));
  }
});

test('identity compares model screen size and SKU suffix as well as visible size claims', () => {
  const sizes = auditProductQuality([{ ...product, model: '65TEST' }]);
  assert.ok(sizes.identityIssues.some((x) => x.code === 'size_conflict'));
  const suffix = auditProductQuality([{ ...product, id: 'lg-55tesx-55-inch' }]);
  assert.ok(suffix.identityIssues.some((x) => x.code === 'model_conflict'));
  const name = auditProductQuality([{ ...product, fullName: 'LG 55TESX 55 inch' }]);
  assert.ok(name.identityIssues.some((x) => x.code === 'model_conflict'));
});

test('duplicate IDs, exact SKUs, condition contradictions and URL drift are detected', async () => {
  const { auditProductIntegrity } = await load();
  const duplicate = auditProductIntegrity([product, product], { source, urlMap: map, now });
  assert.ok(duplicate.issues.some((x) => x.errorCode === 'DUPLICATE_PRODUCT_ID'));
  const sku = auditProductIntegrity([{ ...product, sku: 'SKU1' }, { ...product, id: 'second', sku: 'SKU1' }], { source, now });
  assert.ok(sku.issues.some((x) => x.errorCode === 'DUPLICATE_SKU'));
  const condition = auditProductIntegrity([{ ...product, condition: 'Đã qua sử dụng' }], { source, urlMap: map, now });
  assert.ok(condition.issues.some((x) => x.errorCode === 'CONDITION_CONFLICT'));
  const drift = auditProductIntegrity([product], { source, urlMap: map, previousManifest: { products: [{ id: product.id, slug: 'old-url', url: '/san-pham/old-url.html' }] }, now });
  assert.ok(drift.issues.some((x) => x.errorCode === 'STABLE_URL_CHANGED'));
});

test('snapshot timestamp never certifies current business price or stock', async () => {
  const { auditProductIntegrity } = await load();
  const result = auditProductIntegrity([{ ...product, isActive: true, stockStatus: '' }], {
    source: { kind: 'local_snapshot', reference: 'data/seo/products.generated.json', observedAt: now.toISOString(), verified: false }, now,
  });
  assert.ok(result.issues.some((x) => x.errorCode === 'SOURCE_FRESHNESS_UNVERIFIED' && x.severity === 'BLOCKER'));
  assert.ok(result.issues.some((x) => x.errorCode === 'STOCK_NOT_INFERRED_FROM_ACTIVE'));
  const future = auditProductIntegrity([{ ...product, updatedAt: '2099-01-01T00:00:00Z' }], { source, now });
  assert.ok(future.issues.some((x) => x.errorCode === 'SOURCE_TIMESTAMP_INVALID'));
  const impossible = auditProductIntegrity([{ ...product, updatedAt: '2026-02-30T00:00:00Z' }], { source, now });
  assert.ok(impossible.issues.some((x) => x.errorCode === 'SOURCE_TIMESTAMP_INVALID'));
});
