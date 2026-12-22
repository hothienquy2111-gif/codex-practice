import test from 'node:test';
import assert from 'node:assert/strict';
import * as contentModule from './product-content.mjs';
import { buildDescription } from './product-seo-utils.mjs';

const baseProduct = { id: 'samsung-qa55q7fa-55-inch', brand: 'Samsung', model: 'QA55Q7FA', size: '55 inch', fullName: 'Samsung QA55Q7FA 55 inch' };

const approvedOverride = {
  content: {
    status: 'approved',
    productId: baseProduct.id,
    sourceHash: contentModule.contentSourceHash(baseProduct),
    sourceReferences: ['https://manufacturer.example.test/QA55Q7FA'],
    provenance: ['owner-verified product sheet'],
    approvedBy: 'test owner',
    approvalReference: 'owner-review:test-fixture',
    lastReviewedAt: new Date().toISOString().slice(0, 10),
    version: 1,
    seoTitle: 'Samsung QA55Q7FA QLED 4K 55 inch',
    seoDescription: 'Thông tin Samsung QA55Q7FA QLED 4K 55 inch. Liên hệ xác nhận giá và tình trạng bán.',
    introduction: 'Samsung QA55Q7FA là mẫu QLED 4K 55 inch theo thông tin đã xác minh.',
    benefits: ['Kích thước 55 inch'],
    considerations: ['Đối chiếu vị trí đặt tivi trước khi chọn.'],
    faqs: [{ question: 'Màn hình bao nhiêu inch?', answer: '55 inch theo nguồn đã xác minh.' }],
    imageAlt: 'Tivi Samsung QA55Q7FA 55 inch',
    internalLinks: [{ label: 'Tivi 55 inch', href: '/tivi/55-inch.html' }],
  },
};

test('unapproved editorial overrides never replace catalog page content', () => {
  assert.equal(typeof contentModule.applyApprovedContent, 'function');
  for (const status of ['draft', 'needs_fact_check', 'needs_review']) {
    const result = contentModule.applyApprovedContent(baseProduct, {
      content: { status, seoTitle: 'Draft title', introduction: 'Draft copy' },
    });
    assert.deepEqual(result, baseProduct);
  }
});

test('approval metadata alone cannot authorize editorial content', () => {
  const result = contentModule.applyApprovedContent(baseProduct, approvedOverride);
  assert.deepEqual(result, baseProduct);
});

test('runtime approval IDs are parsed as exact trimmed IDs', () => {
  assert.deepEqual(contentModule.parseApprovedProductIds(' tv-one, ,tv-two ,tv-one '), new Set(['tv-one', 'tv-two']));
});

test('an explicit product approval allowlist permits validated editorial content', () => {
  const result = contentModule.applyApprovedContent(baseProduct, approvedOverride, {
    approvedProductIds: new Set([baseProduct.id]),
  });
  assert.equal(result.seoTitle, approvedOverride.content.seoTitle);
  assert.equal(result.seoDescription, approvedOverride.content.seoDescription);
  assert.equal(result.seoContent.status, 'approved');
  assert.deepEqual(result.seoContent.provenance, ['owner-verified product sheet']);
  assert.equal(result.seoContent.introduction, approvedOverride.content.introduction);
  assert.deepEqual(result.seoContent.benefits, ['Kích thước 55 inch']);
  assert.equal(result.seoContent.faqs[0].question, 'Màn hình bao nhiêu inch?');
  assert.equal(result.seoContent.internalLinks[0].href, '/tivi/55-inch.html');
});

test('allowlisted approved content without provenance, review date, or version is rejected', () => {
  assert.throws(() => contentModule.applyApprovedContent(baseProduct, {
    content: { status: 'approved', seoTitle: 'Unsafe approved title' },
  }, { approvedProductIds: [baseProduct.id] }), { code: 'SEO_CONTENT_OVERRIDE_INVALID' });
});

test('approved content requires reviewer trace and rejects future review dates', () => {
  for (const content of [
    { ...approvedOverride.content, approvedBy: '', approvalReference: '' },
    { ...approvedOverride.content, lastReviewedAt: '2099-12-31' },
  ]) {
    assert.throws(() => contentModule.applyApprovedContent(baseProduct, { content }, {
      approvedProductIds: [baseProduct.id],
    }), { code: 'SEO_CONTENT_OVERRIDE_INVALID' });
  }
});

test('approved editorial overrides reject external links', () => {
  for (const href of ['https://example.com', '//example.com/path', '/\\\\example.com/path', '/safe\npath', '/../outside', '/%2e%2e/outside']) {
    assert.throws(() => contentModule.applyApprovedContent(baseProduct, {
      content: { ...approvedOverride.content, internalLinks: [{ label: 'External', href }] },
    }, { approvedProductIds: [baseProduct.id] }), { code: 'SEO_CONTENT_OVERRIDE_INVALID' });
  }
});

test('approved SEO descriptions cannot publish truncated copy or internal product IDs', () => {
  for (const seoDescription of [
    'Màn hình sắc nét... Thông tin mẫu Samsung 55 inch.',
    `Thông tin mẫu ${baseProduct.id} đã được cập nhật.`,
  ]) {
    assert.throws(() => contentModule.applyApprovedContent(baseProduct, {
      content: { ...approvedOverride.content, seoDescription },
    }, { approvedProductIds: [baseProduct.id] }), { code: 'SEO_CONTENT_OVERRIDE_INVALID' });
  }
});

test('long source descriptions are preserved intact without ellipsis or internal IDs', () => {
  const source = `Samsung ${'QLED information '.repeat(18)}supports this model.`;
  const description = buildDescription({ ...baseProduct, description: source });
  assert.equal(description, source);
  assert.equal(description.includes('...'), false);
  assert.equal(description.includes(baseProduct.id), false);
});

test('missing descriptions use model facts without leaking internal IDs', () => {
  const description = buildDescription({ ...baseProduct, description: '' });
  assert.match(description, /Samsung QA55Q7FA 55 inch/);
  assert.match(description, /xác nhận/iu);
  assert.equal(description.includes(baseProduct.id), false);
});

test('content audit queues missing, duplicate, and legacy truncated source descriptions', () => {
  assert.equal(typeof contentModule.auditProductContent, 'function');
  const result = contentModule.auditProductContent([
    { id: 'tv-empty', description: '' },
    { id: 'tv-one', description: 'Mô tả dùng chung cho nhiều sản phẩm.' },
    { id: 'tv-two', description: 'Mô tả dùng chung cho nhiều sản phẩm.' },
    { id: 'tv-old', description: 'Nội dung cũ... Thông tin mẫu tv-old.' },
  ]);
  assert.deepEqual(result.missingDescription, ['tv-empty']);
  assert.deepEqual(result.needsContentReview, [{
    productId: 'tv-empty',
    status: 'NEEDS_CONTENT_REVIEW',
    reason: 'missing_source_description',
  }]);
  assert.deepEqual(result.duplicateDescriptions, [['tv-one', 'tv-two']]);
  assert.deepEqual(result.legacyArtifacts, ['tv-old']);
});

test('generated meta descriptions reject internal catalog IDs and clipped identity suffixes', () => {
  assert.equal(typeof contentModule.auditMetaDescription, 'function');
  assert.deepEqual(contentModule.auditMetaDescription('Màn hình sắc nét... Thông tin mẫu tv-55-inch.', 'tv-55-inch'), [
    'internal_product_id',
    'truncated_identity_suffix',
  ]);
  assert.deepEqual(contentModule.auditMetaDescription('Tivi 55 inch. Liên hệ để xác nhận giá.', 'tv-55-inch'), []);
  assert.deepEqual(contentModule.auditMetaDescription('Mô tả… Mã mẫu TV-55-inch.', 'tv-55-inch'), [
    'internal_product_id',
    'truncated_identity_suffix',
  ]);
});

test('generic fallback meta descriptions are explicitly flagged for content review', () => {
  assert.deepEqual(contentModule.auditMetaDescription(
    'Samsung QA55Q7FA 55 inch. Liên hệ Anh Minh Store để xác nhận giá, tình trạng và chính sách áp dụng.',
    baseProduct.id,
  ), ['generic_template']);
  assert.deepEqual(contentModule.auditMetaDescription(
    'Samsung QA55Q7FA là tivi QLED 4K 55 inch, phù hợp phòng khách có khoảng xem rộng.',
    baseProduct.id,
  ), []);
});

test('schema description must equal the escaped visible product introduction', () => {
  assert.equal(typeof contentModule.hasProductDescriptionParity, 'function');
  assert.equal(contentModule.hasProductDescriptionParity('Chất lượng &amp; kích thước 55 inch.', 'Chất lượng & kích thước 55 inch.'), true);
  assert.equal(contentModule.hasProductDescriptionParity('Mô tả trang.', 'Mô tả khác trong schema.'), false);
});
