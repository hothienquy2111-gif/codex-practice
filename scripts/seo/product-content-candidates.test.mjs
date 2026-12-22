import test from 'node:test';
import assert from 'node:assert/strict';

const loadCandidateModule = async () => {
  try {
    return await import('./product-content-candidates.mjs');
  } catch {
    return null;
  }
};

const sourceUrl = 'https://www.lg.com/vn/tv-va-loa-thanh/tv-uhd-4k/43ua8055psa/';
const product = {
  id: 'lg-43ua8055psa-43-inch',
  fullName: 'Smart tivi LG UHD 4K 43 inch 2026',
  brand: 'LG',
  model: '43UA8055PSA',
  size: '43 inch',
  description: '',
};
const urlMap = {
  [product.id]: { slug: 'lg-43ua8055psa', url: '/san-pham/lg-43ua8055psa.html' },
};
const candidate = {
  productId: product.id,
  productUrl: urlMap[product.id].url,
  originalTitle: 'LG 43UA8055PSA - Anh Minh Store',
  originalMeta: 'LG 43UA8055PSA tại Anh Minh Store. Xem thông tin sản phẩm.',
  proposedTitle: 'LG 43UA8055PSA 43 inch UHD 4K Smart TV',
  proposedMeta: 'LG 43UA8055PSA là Smart TV UHD 4K 43 inch, dùng bộ xử lý alpha 7 4K Gen8. Hãy đối chiếu mã máy và khoảng đặt trước khi chọn.',
  proposedIntroduction: 'LG 43UA8055PSA có màn hình UHD 4K 43 inch và bộ xử lý alpha 7 4K Gen8. Khi so sánh mẫu này, hãy cân nhắc độ phân giải nguồn xem và kiểm tra kích thước vị trí lắp đặt.',
  verifiedFacts: [
    { fact: 'Màn hình 43 inch, độ phân giải UHD 4K.', sourceUrl },
    { fact: 'Bộ xử lý alpha 7 4K Gen8.', sourceUrl },
  ],
  sourceReferences: [sourceUrl],
  contentConfidence: 'high',
  ownerReviewStatus: 'DRAFT',
  reasonForChange: 'Mô tả nguồn trống; dự thảo dựa trên thông số model từ trang hãng.',
};
const candidatePackage = { version: 1, entries: [candidate] };

test('candidate validator accepts source-backed DRAFT content without granting approval', async () => {
  const module = await loadCandidateModule();
  assert.ok(module, 'candidate validation module must exist');
  const report = module.validateContentCandidatePackage({ products: [product], urlMap, candidatePackage });
  assert.equal(report.status, 'PASS');
  assert.equal(report.draftCount, 1);
  assert.equal(report.needsReviewCount, 0);
  assert.equal(report.errors.length, 0);
});

test('candidate preview applies DRAFT copy to an isolated product copy only', async () => {
  const module = await loadCandidateModule();
  assert.ok(module, 'candidate validation module must exist');
  assert.equal(typeof module.applyDraftContentCandidates, 'function');
  const sourceProduct = {
    ...product,
    price: '11.640.00',
    size: '55 inch',
    images: ['https://cdn.example.test/product.webp'],
    seoContent: { introduction: 'Source introduction' },
  };
  const preview = module.applyDraftContentCandidates([sourceProduct], candidatePackage);
  assert.notEqual(preview[0], sourceProduct);
  assert.notEqual(preview[0].seoContent, sourceProduct.seoContent);
  assert.equal(preview[0].seoTitle, candidate.proposedTitle);
  assert.equal(preview[0].seoDescription, candidate.proposedMeta);
  assert.equal(preview[0].seoContent.introduction, candidate.proposedIntroduction);
  assert.equal(preview[0].price, sourceProduct.price);
  assert.equal(preview[0].size, sourceProduct.size);
  assert.deepEqual(preview[0].images, sourceProduct.images);
  assert.equal(sourceProduct.seoTitle, undefined);
  assert.equal(sourceProduct.seoDescription, undefined);
  assert.equal(sourceProduct.seoContent.introduction, 'Source introduction');
});

test('candidate preview never applies content marked NEEDS_CONTENT_REVIEW', async () => {
  const module = await loadCandidateModule();
  assert.ok(module, 'candidate validation module must exist');
  const needsReview = {
    ...candidate,
    ownerReviewStatus: 'NEEDS_CONTENT_REVIEW',
    proposedTitle: undefined,
    proposedMeta: undefined,
    proposedIntroduction: undefined,
  };
  const sourceProduct = { ...product, seoTitle: 'Existing title' };
  const preview = module.applyDraftContentCandidates([sourceProduct], { version: 1, entries: [needsReview] });
  assert.notEqual(preview[0], sourceProduct);
  assert.equal(preview[0].seoTitle, 'Existing title');
  assert.equal(preview[0].seoDescription, undefined);
  assert.equal(preview[0].seoContent, undefined);
});

test('owner review markdown includes before/after, source, confidence and DRAFT guard', async () => {
  const module = await loadCandidateModule();
  assert.ok(module, 'candidate validation module must exist');
  assert.equal(typeof module.renderContentCandidateApprovalMarkdown, 'function');
  const markdown = module.renderContentCandidateApprovalMarkdown(candidatePackage);
  for (const text of [
    product.id,
    urlMap[product.id].url,
    candidate.originalTitle,
    candidate.originalMeta,
    candidate.proposedTitle,
    candidate.proposedMeta,
    candidate.proposedIntroduction,
    sourceUrl,
    'high',
    'DRAFT',
    'không phải bằng chứng phê duyệt',
  ]) assert.ok(markdown.includes(text), `approval package missing ${text}`);

  const needsReview = {
    ...candidate,
    productId: 'lg-43nu805bpsb-43-inch',
    ownerReviewStatus: 'NEEDS_CONTENT_REVIEW',
    proposedTitle: undefined,
    proposedMeta: undefined,
    proposedIntroduction: undefined,
  };
  const reviewMarkdown = module.renderContentCandidateApprovalMarkdown({ version: 1, entries: [needsReview] });
  assert.ok(reviewMarkdown.includes('Chưa tạo copy'));
  assert.ok(reviewMarkdown.includes(`[tham chiếu](${sourceUrl})`));
  assert.ok(reviewMarkdown.includes('NEEDS_CONTENT_REVIEW'));
});

test('candidate validator rejects duplicate meta descriptions after normalization', async () => {
  const module = await loadCandidateModule();
  assert.ok(module, 'candidate validation module must exist');
  const secondProduct = { ...product, id: 'lg-50ua8055psa-50-inch', model: '50UA8055PSA' };
  const secondUrlMap = {
    ...urlMap,
    [secondProduct.id]: { slug: 'lg-50ua8055psa', url: '/san-pham/lg-50ua8055psa.html' },
  };
  const secondCandidate = {
    ...candidate,
    productId: secondProduct.id,
    productUrl: secondUrlMap[secondProduct.id].url,
    proposedTitle: 'LG 50UA8055PSA 50 inch UHD 4K Smart TV',
  };
  const report = module.validateContentCandidatePackage({
    products: [product, secondProduct],
    urlMap: secondUrlMap,
    candidatePackage: { version: 1, entries: [candidate, secondCandidate] },
  });
  assert.equal(report.status, 'FAIL');
  assert.ok(report.errors.some((error) => error.includes('duplicate_meta')));
});

test('candidate validator rejects ID leakage, generic copy and clipped sentences', async () => {
  const module = await loadCandidateModule();
  assert.ok(module, 'candidate validation module must exist');
  const bad = {
    ...candidate,
    proposedMeta: `${product.id} Liên hệ Anh Minh Store để xác nhận giá, tình trạng và chính sách áp dụng.`,
    proposedIntroduction: 'Liên hệ Anh Minh Store để xác nhận giá, tình trạng và chính sách áp dụng... Thông tin mẫu',
  };
  const report = module.validateContentCandidatePackage({
    products: [product],
    urlMap,
    candidatePackage: { version: 1, entries: [bad] },
  });
  assert.equal(report.status, 'FAIL');
  assert.ok(report.errors.some((error) => error.includes('internal_id_or_slug')));
  assert.ok(report.errors.some((error) => error.includes('generic_meta')));
  assert.ok(report.errors.some((error) => error.includes('incomplete_sentence')));
});

test('candidate package cannot claim approval through status or metadata', async () => {
  const module = await loadCandidateModule();
  assert.ok(module, 'candidate validation module must exist');
  const forged = { ...candidate, ownerReviewStatus: 'approved', approvedBy: 'store-owner', approvalReference: 'ticket-1' };
  const report = module.validateContentCandidatePackage({
    products: [product],
    urlMap,
    candidatePackage: { version: 1, entries: [forged] },
  });
  assert.equal(report.status, 'FAIL');
  assert.ok(report.errors.some((error) => error.includes('approval_bypass')));
});

test('NEEDS_CONTENT_REVIEW entries remain explicit and are not treated as failing drafts', async () => {
  const module = await loadCandidateModule();
  assert.ok(module, 'candidate validation module must exist');
  const unresolved = {
    productId: product.id,
    productUrl: urlMap[product.id].url,
    originalTitle: 'LG 43UA8055PSA - Anh Minh Store',
    originalMeta: 'LG 43UA8055PSA tại Anh Minh Store. Xem thông tin sản phẩm.',
    sourceReferences: [],
    verifiedFacts: [],
    contentConfidence: 'low',
    ownerReviewStatus: 'NEEDS_CONTENT_REVIEW',
    reasonForChange: 'SKU hậu tố cần đối chiếu với trang hỗ trợ chính hãng.',
  };
  const report = module.validateContentCandidatePackage({
    products: [product],
    urlMap,
    candidatePackage: { version: 1, entries: [unresolved] },
  });
  assert.equal(report.status, 'PASS');
  assert.equal(report.draftCount, 0);
  assert.equal(report.needsReviewCount, 1);
});

test('release gate remains blocked by unapproved, unresolved or data-invalid candidates', async () => {
  const module = await loadCandidateModule();
  assert.ok(module, 'candidate validation module must exist');
  const report = module.evaluateContentRelease({
    candidatePackage,
    approvedProductIds: [],
    dataBlockers: ['QA55Q7FA: invalid price'],
    validatorErrors: ['catalog validator error'],
  });
  assert.equal(report.status, 'BLOCKED');
  assert.ok(report.errors.some((error) => error.includes('not_owner_approved')));
  assert.ok(report.errors.some((error) => error.includes('data_blocker')));
  assert.ok(report.errors.some((error) => error.includes('validator_error')));
});

test('release gate requires external allowlist and validated matching content approval', async () => {
  const module = await loadCandidateModule();
  const { contentSourceHash } = await import('./product-content.mjs');
  assert.ok(module, 'candidate validation module must exist');
  const report = module.evaluateContentRelease({
    candidatePackage,
    products: [product],
    urlMap,
    overrides: { [product.id]: { content: {
      status: 'approved', productId: product.id, sourceHash: contentSourceHash(product),
      provenance: 'Owner-reviewed fixture', sourceReferences: [sourceUrl],
      approvedBy: 'test owner', approvalReference: 'fixture:review',
      lastReviewedAt: new Date().toISOString().slice(0, 10), version: 1,
      seoTitle: candidate.proposedTitle, seoDescription: candidate.proposedMeta,
      introduction: candidate.proposedIntroduction,
    } } },
    approvedProductIds: [product.id],
    dataBlockers: [],
    validatorErrors: [],
  });
  assert.equal(report.status, 'PASS');
  assert.deepEqual(report.errors, []);
});
