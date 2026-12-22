import { auditMetaDescription, normalizeMetaDescription, validateContentOverride } from './product-content.mjs';

const DRAFT = 'DRAFT';
const NEEDS_REVIEW = 'NEEDS_CONTENT_REVIEW';
const isText = (value) => typeof value === 'string' && value.trim().length > 0;
const isHttpsUrl = (value) => {
  try { return new URL(value).protocol === 'https:'; } catch { return false; }
};
const countOccurrences = (text, term) => {
  if (!term) return 0;
  return [...String(text).matchAll(new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'giu'))].length;
};
const isCompleteSentence = (value) => {
  const text = String(value || '').trim();
  return /[.!?]$/u.test(text) && !/(?:\.{2,}|…|:|,|\b(?:và|hoặc|nhưng|với|từ|theo))$/iu.test(text);
};
const add = (errors, id, code, detail = '') => errors.push(`${id || 'package'}:${code}${detail ? `:${detail}` : ''}`);

export const validateContentCandidatePackage = ({ products = [], urlMap = {}, candidatePackage = {} } = {}) => {
  candidatePackage = candidatePackage && typeof candidatePackage === 'object' && !Array.isArray(candidatePackage) ? candidatePackage : {};
  const errors = [];
  const productById = new Map(products.map((product) => [product.id, product]));
  const entries = Array.isArray(candidatePackage.entries) ? candidatePackage.entries : [];
  if (candidatePackage.version !== 1) add(errors, '', 'unsupported_version');
  if (!Array.isArray(candidatePackage.entries)) add(errors, '', 'entries_must_be_array');
  const seenIds = new Set();
  const seenMetas = new Set();
  let draftCount = 0;
  let needsReviewCount = 0;

  for (const entry of entries) {
    const id = String(entry?.productId || '');
    if (!id || seenIds.has(id)) add(errors, id, 'duplicate_or_missing_product_id');
    seenIds.add(id);
    const product = productById.get(id);
    const mapEntry = urlMap[id];
    if (!product) add(errors, id, 'unknown_product');
    if (!mapEntry?.url || entry?.productUrl !== mapEntry.url) add(errors, id, 'product_url_mismatch');
    for (const key of ['originalTitle', 'originalMeta', 'reasonForChange']) {
      if (!isText(entry?.[key])) add(errors, id, `missing_${key}`);
    }
    if (['approvedBy', 'approvalReference', 'approvedAt', 'publishedAt'].some((key) => Object.hasOwn(entry || {}, key))) {
      add(errors, id, 'approval_bypass', 'approval_metadata_is_not_authorization');
    }
    if (entry?.status && ![DRAFT, NEEDS_REVIEW].includes(entry.status)) {
      add(errors, id, 'approval_bypass', 'candidate_status_must_not_claim_approval');
    }

    const reviewStatus = entry?.ownerReviewStatus;
    if (reviewStatus === NEEDS_REVIEW) {
      needsReviewCount += 1;
      if (['proposedTitle', 'proposedMeta', 'proposedIntroduction'].some((key) => isText(entry?.[key]))) {
        add(errors, id, 'needs_review_must_not_present_publishable_copy');
      }
      continue;
    }
    if (reviewStatus !== DRAFT) {
      add(errors, id, 'invalid_owner_review_status');
      continue;
    }
    draftCount += 1;
    for (const key of ['proposedTitle', 'proposedMeta', 'proposedIntroduction']) {
      if (!isText(entry?.[key])) add(errors, id, `missing_${key}`);
    }
    if (isText(entry?.proposedTitle) && entry.proposedTitle.length > 70) add(errors, id, 'title_too_long');
    if (isText(entry?.proposedMeta) && (entry.proposedMeta.length < 100 || entry.proposedMeta.length > 180)) {
      add(errors, id, 'meta_length_out_of_range');
    }
    for (const key of ['proposedMeta', 'proposedIntroduction']) {
      if (isText(entry?.[key]) && !isCompleteSentence(entry[key])) add(errors, id, 'incomplete_sentence', key);
    }
    if (isText(entry?.proposedMeta)) {
      for (const issue of auditMetaDescription(entry.proposedMeta, id)) {
        add(errors, id, issue === 'generic_template' ? 'generic_meta' : 'internal_id_or_slug', issue);
      }
      if (mapEntry?.slug && entry.proposedMeta.toLowerCase().includes(mapEntry.slug.toLowerCase())) {
        add(errors, id, 'internal_id_or_slug', 'slug');
      }
      const normalizedMeta = normalizeMetaDescription(entry.proposedMeta);
      if (seenMetas.has(normalizedMeta)) add(errors, id, 'duplicate_meta');
      seenMetas.add(normalizedMeta);
    }
    const allCopy = [entry?.proposedTitle, entry?.proposedMeta, entry?.proposedIntroduction].join(' ');
    if (product?.model && countOccurrences(allCopy, product.model) > 3) add(errors, id, 'keyword_stuffing', 'model_repetition');
    if (countOccurrences(allCopy, 'tivi') > 5) add(errors, id, 'keyword_stuffing', 'tivi_repetition');

    const facts = Array.isArray(entry?.verifiedFacts) ? entry.verifiedFacts : [];
    const references = Array.isArray(entry?.sourceReferences) ? entry.sourceReferences : [];
    if (!facts.length || facts.some((fact) => !isText(fact?.fact) || !isHttpsUrl(fact?.sourceUrl))) {
      add(errors, id, 'verified_facts_need_https_sources');
    }
    if (!references.length || references.some((url) => !isHttpsUrl(url))) add(errors, id, 'invalid_source_references');
    if (facts.some((fact) => !references.includes(fact.sourceUrl))) add(errors, id, 'fact_source_not_in_references');
    if (!['high', 'medium'].includes(entry?.contentConfidence)) add(errors, id, 'invalid_draft_confidence');
  }

  return {
    status: errors.length ? 'FAIL' : 'PASS',
    candidateCount: entries.length,
    draftCount,
    needsReviewCount,
    errors,
  };
};

export const applyDraftContentCandidates = (products = [], candidatePackage = {}) => {
  const candidates = new Map(
    (Array.isArray(candidatePackage.entries) ? candidatePackage.entries : [])
      .filter((entry) => entry?.ownerReviewStatus === DRAFT)
      .map((entry) => [entry.productId, entry]),
  );
  return products.map((product) => {
    const candidate = candidates.get(product.id);
    if (!candidate) return { ...product };
    return {
      ...product,
      seoTitle: candidate.proposedTitle,
      seoDescription: candidate.proposedMeta,
      seoContent: {
        ...(product.seoContent || {}),
        introduction: candidate.proposedIntroduction,
      },
    };
  });
};

const escapeCell = (value) => String(value ?? '—')
  .replace(/\|/gu, '\\|')
  .replace(/\r?\n/gu, '<br>');

export const renderContentCandidateApprovalMarkdown = (candidatePackage = {}) => {
  const entries = Array.isArray(candidatePackage.entries) ? candidatePackage.entries : [];
  const draftCount = entries.filter((entry) => entry.ownerReviewStatus === DRAFT).length;
  const reviewCount = entries.filter((entry) => entry.ownerReviewStatus === NEEDS_REVIEW).length;
  const rows = entries.map((entry) => {
    const facts = (entry.verifiedFacts || [])
      .map((fact) => `${escapeCell(fact.fact)} ([nguồn](${escapeCell(fact.sourceUrl)}))`)
      .join('<br>') || 'Chưa đủ dữ liệu để đề xuất';
    const references = [...new Set([
      ...(entry.sourceReferences || []),
      ...(entry.verifiedFacts || []).map((fact) => fact.sourceUrl),
    ])]
      .map((url) => `[tham chiếu](${escapeCell(url)})`)
      .join('<br>') || 'Chưa có nguồn đủ để xác minh';
    const proposed = entry.ownerReviewStatus === NEEDS_REVIEW
      ? 'Chưa tạo copy; cần chủ cửa hàng xác minh trước.'
      : [
        `**Title:** ${escapeCell(entry.proposedTitle)}`,
        `**Meta:** ${escapeCell(entry.proposedMeta)}`,
        `**Mở đầu:** ${escapeCell(entry.proposedIntroduction)}`,
      ].join('<br>');
    return `| \`${escapeCell(entry.productId)}\`<br>[${escapeCell(entry.productUrl)}](${escapeCell(entry.productUrl)}) | **Title:** ${escapeCell(entry.originalTitle)}<br>**Meta:** ${escapeCell(entry.originalMeta)} | ${proposed} | **Dữ kiện:** ${facts}<br>**Tham chiếu:** ${references} | ${escapeCell(entry.contentConfidence)}<br>\`${escapeCell(entry.ownerReviewStatus)}\` | ${escapeCell(entry.reasonForChange)} |`;
  });
  return [
    '# SEO V5 ProMax - Gói duyệt nội dung sản phẩm',
    '',
    `Candidate package v${candidatePackage.version ?? 'unknown'}: **${entries.length} sản phẩm**, **${draftCount} bản nháp**, **${reviewCount} cần xác minh dữ liệu**.`,
    '',
    '> Tất cả nội dung trong tài liệu này chỉ là DRAFT để chủ cửa hàng xem xét. File này không phải bằng chứng phê duyệt và không được generator coi là quyền xuất bản. Chỉ product ID được owner duyệt riêng qua cơ chế allowlist runtime mới có thể phát hành.',
    '',
    '| Product ID / URL | Hiện tại | Đề xuất (DRAFT) | Dữ kiện và nguồn | Confidence / trạng thái | Lý do thay đổi / việc cần chủ duyệt |',
    '|---|---|---|---|---|---|',
    ...rows,
    '',
  ].join('\n');
};

export const evaluateContentRelease = ({
  candidatePackage = {},
  approvedProductIds = [],
  products = [],
  urlMap = {},
  overrides = {},
  now = new Date(),
  dataBlockers = [],
  validatorErrors = [],
} = {}) => {
  const errors = [];
  const validation = validateContentCandidatePackage({ products, urlMap, candidatePackage });
  for (const error of validation.errors) add(errors, '', 'candidate_package_invalid', error);
  const approved = approvedProductIds instanceof Set ? approvedProductIds : new Set(Array.isArray(approvedProductIds) ? approvedProductIds : []);
  const productById = new Map(products.map((product) => [product.id, product]));
  for (const entry of Array.isArray(candidatePackage?.entries) ? candidatePackage.entries : []) {
    if (!entry || typeof entry !== 'object') { add(errors, '', 'candidate_package_invalid', 'entry must be an object'); continue; }
    if (entry.ownerReviewStatus === NEEDS_REVIEW) add(errors, entry.productId, 'unresolved_content_review');
    if (entry.ownerReviewStatus === DRAFT && !approved.has(entry.productId)) add(errors, entry.productId, 'not_owner_approved');
    if (entry.ownerReviewStatus === DRAFT && approved.has(entry.productId)) {
      const content = overrides[entry.productId]?.content;
      const issues = validateContentOverride(content, entry.productId, { product: productById.get(entry.productId), now });
      if (issues.length) add(errors, entry.productId, 'invalid_content_approval', issues.join('; '));
      else if (content.seoTitle !== entry.proposedTitle || content.seoDescription !== entry.proposedMeta
        || content.introduction !== entry.proposedIntroduction) add(errors, entry.productId, 'candidate_approval_mismatch');
    }
  }
  for (const blocker of dataBlockers) add(errors, '', 'data_blocker', blocker);
  for (const validationError of validatorErrors) add(errors, '', 'validator_error', validationError);
  return { status: errors.length ? 'BLOCKED' : 'PASS', errors };
};
