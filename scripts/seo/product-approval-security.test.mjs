import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { isMeaningfulProductName, normalizeProductRecord, normalizePrice } from './product-source.mjs';
import * as content from './product-content.mjs';
import { evaluateContentRelease } from './product-content-candidates.mjs';

const now = new Date('2026-11-13T12:00:00Z');
const product = normalizeProductRecord({
  id: 'samsung-qa55test-55-inch', brand: 'Samsung', model: 'QA55TEST', size: '55 inch',
  fullName: 'Samsung QA55TEST 55 inch', type: 'Tivi mới', price: '10.000.000',
  description: 'Source facts for the test television.', updatedAt: '2026-11-12T00:00:00Z',
});
const sourceHash = createHash('sha256').update(JSON.stringify(product)).digest('hex');
const approved = {
  status: 'approved', productId: product.id, sourceHash,
  provenance: 'Owner product-sheet review for this fixture.',
  sourceReferences: ['https://manufacturer.example.test/QA55TEST'],
  approvedBy: 'fixture owner', approvalReference: 'fixture:review-1',
  lastReviewedAt: '2026-11-12', version: 1,
  seoTitle: 'Samsung QA55TEST 55 inch',
  seoDescription: 'Samsung QA55TEST is the 55 inch test television. This source-backed fixture description is used only to verify the release gate.',
  introduction: 'Source-backed approved test introduction.',
};
const apply = (copy = approved, source = product, ids = [product.id]) => content.applyApprovedContent(
  source, { content: copy }, { approvedProductIds: ids, now },
);

test('approval rejects expired or more-than-180-day-old review dates', () => {
  for (const copy of [
    { ...approved, lastReviewedAt: '2025-01-01' },
    { ...approved, expiresAt: '2026-11-12' },
    { ...approved, expiresAt: 'not-a-date' },
  ]) assert.throws(() => apply(copy), { code: 'SEO_CONTENT_OVERRIDE_INVALID' });
});

test('approval is bound to exact product ID and current source fingerprint', () => {
  assert.throws(() => apply({ ...approved, productId: 'another-product' }), { code: 'SEO_CONTENT_OVERRIDE_INVALID' });
  assert.throws(() => apply(approved, { ...product, size: '65 inch' }), { code: 'SEO_CONTENT_OVERRIDE_INVALID' });
  assert.equal(apply().seoContent.introduction, approved.introduction);
});

test('approval requires source URLs independently from approval metadata', () => {
  for (const sourceReferences of [undefined, [], ['not an evidence URL'], ['http://example.test/product']]) {
    assert.throws(() => apply({ ...approved, sourceReferences }), { code: 'SEO_CONTENT_OVERRIDE_INVALID' });
  }
  assert.equal(apply(approved, product, []).seoContent, undefined);
  assert.equal(apply(approved, product, ['wrong-id']).seoContent, undefined);
});

test('embedded draft or approval-looking source fields cannot bypass runtime allowlist', () => {
  const polluted = { ...product, seoTitle: 'Injected title', seoDescription: 'Injected meta', seoContent: { ...approved } };
  const result = content.applyApprovedContent(polluted, {}, { now });
  assert.equal(result.seoTitle, undefined);
  assert.equal(result.seoDescription, undefined);
  assert.equal(result.seoContent, undefined);
  assert.equal(polluted.seoTitle, 'Injected title');
});

test('contact words cannot conceal a malformed price', () => {
  assert.equal(normalizePrice('11.640.00 liên hệ').status, 'invalid');
  assert.equal(normalizePrice('Liên hệ 11.640.00').status, 'invalid');
  assert.equal(normalizePrice('Liên hệ').status, 'contact');
});

test('Vietnamese placeholder names and used condition are recognized with the letter đ', () => {
  assert.equal(isMeaningfulProductName('Sản phẩm đang cập nhật'), false);
  assert.equal(normalizeProductRecord({ type: 'Tivi đã qua sử dụng' }).conditionType, 'used');
});

test('release gate rejects bare allowlist approval without a validated content override', () => {
  const entry = {
    productId: product.id, productUrl: '/san-pham/samsung-qa55test.html',
    originalTitle: 'Original', originalMeta: 'Original meta', ownerReviewStatus: 'DRAFT',
    proposedTitle: approved.seoTitle, proposedMeta: approved.seoDescription,
    proposedIntroduction: approved.introduction, verifiedFacts: [{ fact: '55 inch.', sourceUrl: approved.sourceReferences[0] }],
    sourceReferences: approved.sourceReferences, contentConfidence: 'high', reasonForChange: 'Fixture review.',
  };
  const args = {
    products: [product], urlMap: { [product.id]: { slug: 'samsung-qa55test', url: entry.productUrl } },
    candidatePackage: { version: 1, entries: [entry] }, approvedProductIds: [product.id], now,
  };
  assert.equal(evaluateContentRelease(args).status, 'BLOCKED');
  assert.equal(evaluateContentRelease({ ...args, overrides: { [product.id]: { content: approved } } }).status, 'PASS');
  assert.equal(evaluateContentRelease({ ...args, overrides: { [product.id]: { content: { ...approved, introduction: 'Another draft.' } } } }).status, 'BLOCKED');
});

test('release gate rejects malformed candidate status even when ID is allowlisted', () => {
  assert.equal(evaluateContentRelease({
    candidatePackage: { version: 1, entries: [{ productId: product.id, ownerReviewStatus: 'approved' }] },
    approvedProductIds: [product.id],
  }).status, 'BLOCKED');
  assert.equal(evaluateContentRelease({ candidatePackage: null }).status, 'BLOCKED');
});
