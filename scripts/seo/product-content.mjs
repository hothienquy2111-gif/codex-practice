import { createHash } from 'node:crypto';
import { normalizeProductRecord } from './product-source.mjs';

const APPROVED_STATUSES = new Set(['approved', 'published']);
const PENDING_STATUSES = new Set(['draft', 'needs_fact_check', 'needs_review']);
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
export const CONTENT_APPROVAL_MAX_AGE_DAYS = 180;
export const contentSourceHash = (product) => createHash('sha256')
  .update(JSON.stringify(normalizeProductRecord(product))).digest('hex');
const validDate = (value) => {
  if (!DATE_ONLY.test(String(value || ''))) return null;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? date : null;
};
const isEvidenceUrl = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch { return false; }
};

const isNonEmptyString = (value) => typeof value === 'string' && Boolean(value.trim());
const isStringArray = (value) => Array.isArray(value) && value.every(isNonEmptyString);
const isSafeInternalPath = (value) => {
  if (!/^\/(?!\/)/.test(value) || /[\\\u0000-\u001f\u007f]/u.test(value)) return false;
  const pathname = value.split(/[?#]/, 1)[0];
  let decodedPath;
  try { decodedPath = decodeURIComponent(pathname); } catch { return false; }
  return !decodedPath.startsWith('//')
    && !decodedPath.includes('\\')
    && !decodedPath.split('/').some((segment) => segment === '.' || segment === '..');
};

export const validateContentOverride = (content, productId = '', { product, now = new Date() } = {}) => {
  const issues = [];
  if (!content || typeof content !== 'object' || Array.isArray(content)) return ['content must be an object'];
  if (!APPROVED_STATUSES.has(content.status)) issues.push('status must be approved or published');
  if (!productId || content.productId !== productId) issues.push('productId must match the exact source product');
  if (!/^[a-f0-9]{64}$/.test(String(content.sourceHash || ''))
    || product && content.sourceHash !== contentSourceHash(product)) issues.push('sourceHash must match the current source product');
  if (!Array.isArray(content.sourceReferences) || !content.sourceReferences.length
    || !content.sourceReferences.every(isEvidenceUrl)) issues.push('sourceReferences must contain HTTPS evidence URLs');
  if (!(isNonEmptyString(content.provenance) || isStringArray(content.provenance) && content.provenance.length)) {
    issues.push('provenance is required');
  }
  if (!isNonEmptyString(content.approvedBy)) issues.push('approvedBy is required');
  if (!isNonEmptyString(content.approvalReference)) issues.push('approvalReference is required');
  const reviewedDate = validDate(content.lastReviewedAt);
  const today = validDate(new Date(now).toISOString().slice(0, 10));
  if (!reviewedDate || reviewedDate > today) {
    issues.push('lastReviewedAt must be a valid YYYY-MM-DD date');
  }
  if (reviewedDate && today - reviewedDate > CONTENT_APPROVAL_MAX_AGE_DAYS * 86_400_000) {
    issues.push('content approval is stale; owner must review it again');
  }
  if (content.expiresAt !== undefined) {
    const expiresAt = validDate(content.expiresAt);
    if (!expiresAt || expiresAt <= today || reviewedDate && expiresAt < reviewedDate) issues.push('content approval has expired or has an invalid expiry date');
  }
  if (!Number.isSafeInteger(content.version) || content.version < 1) issues.push('version must be a positive integer');
  for (const key of ['seoTitle', 'seoDescription', 'introduction', 'imageAlt', 'warranty']) {
    if (content[key] !== undefined && !isNonEmptyString(content[key])) issues.push(`${key} must be a non-empty string`);
  }
  if (isNonEmptyString(content.seoDescription)
    && auditMetaDescription(content.seoDescription, productId).length) {
    issues.push('seoDescription must not contain an internal product ID or clipped identity suffix');
  }
  for (const key of ['benefits', 'considerations']) {
    if (content[key] !== undefined && !isStringArray(content[key])) issues.push(`${key} must be an array of non-empty strings`);
  }
  if (content.faqs !== undefined && (!Array.isArray(content.faqs) || content.faqs.some((faq) => (
    !faq || !isNonEmptyString(faq.question) || !isNonEmptyString(faq.answer)
  )))) issues.push('faqs must contain question and answer strings');
  if (content.internalLinks !== undefined && (!Array.isArray(content.internalLinks) || content.internalLinks.some((link) => (
    !link || !isNonEmptyString(link.label) || !isNonEmptyString(link.href)
    || !isSafeInternalPath(link.href)
  )))) issues.push('internalLinks must use site-relative paths');
  return issues;
};

export const parseApprovedProductIds = (value = '') => new Set(
  String(value).split(',').map((productId) => productId.trim()).filter(Boolean),
);

export const stripUnapprovedEditorialContent = (product) => {
  const { seoTitle, seoDescription, seoContent, ...source } = product;
  return source;
};

export const applyApprovedContent = (product, override, { approvedProductIds = [], now = new Date() } = {}) => {
  const sourceProduct = stripUnapprovedEditorialContent(product);
  const content = override?.content;
  if (!content || PENDING_STATUSES.has(content.status) || !APPROVED_STATUSES.has(content.status)) return sourceProduct;
  const explicitlyApproved = approvedProductIds instanceof Set
    ? approvedProductIds.has(product.id)
    : Array.isArray(approvedProductIds) && approvedProductIds.includes(product.id);
  if (!explicitlyApproved) return sourceProduct;
  const issues = validateContentOverride(content, product.id, { product: sourceProduct, now });
  if (issues.length) {
    const error = new Error(`SEO content override không hợp lệ: ${issues.join('; ')}`);
    error.code = 'SEO_CONTENT_OVERRIDE_INVALID';
    error.issues = issues;
    throw error;
  }

  const { seoTitle, seoDescription, ...curated } = content;
  return {
    ...sourceProduct,
    ...(seoTitle ? { seoTitle } : {}),
    ...(seoDescription ? { seoDescription } : {}),
    seoContent: structuredClone(curated),
  };
};

export const auditProductContent = (products = []) => {
  const missingDescription = [];
  const legacyArtifacts = [];
  const genericDescriptions = [];
  const needsContentReview = [];
  const groups = new Map();

  for (const product of products) {
    const description = String(product.description || '').replace(/\s+/g, ' ').trim();
    if (!description) {
      missingDescription.push(product.id);
      needsContentReview.push({
        productId: product.id,
        status: 'NEEDS_CONTENT_REVIEW',
        reason: 'missing_source_description',
      });
      continue;
    }
    const normalized = normalizeMetaDescription(description);
    groups.set(normalized, [...(groups.get(normalized) || []), product.id]);
    const descriptionIssues = auditMetaDescription(product.seoDescription || description, product.id);
    if (descriptionIssues.includes('generic_template')) {
      genericDescriptions.push(product.id);
      needsContentReview.push({
        productId: product.id,
        status: 'NEEDS_CONTENT_REVIEW',
        reason: 'generic_meta_description',
      });
    }
    if (descriptionIssues.some((issue) => issue !== 'generic_template')) {
      legacyArtifacts.push(product.id);
    }
  }

  const duplicateDescriptions = [...groups.values()]
    .filter((ids) => ids.length > 1)
    .map((ids) => ids.sort((left, right) => String(left).localeCompare(String(right), 'en')))
    .sort((left, right) => String(left[0]).localeCompare(String(right[0]), 'en'));
  return {
    missingDescription: missingDescription.sort((left, right) => String(left).localeCompare(String(right), 'en')),
    duplicateDescriptions,
    genericDescriptions: genericDescriptions.sort((left, right) => String(left).localeCompare(String(right), 'en')),
    needsContentReview: needsContentReview.sort((left, right) => left.productId.localeCompare(right.productId, 'en')),
    legacyArtifacts: legacyArtifacts.sort((left, right) => String(left).localeCompare(String(right), 'en')),
  };
};

export const normalizeMetaDescription = (description) => String(description || '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/đ/g, 'd')
  .replace(/[^a-z0-9]+/g, ' ')
  .trim();

export const auditMetaDescription = (description, productId) => {
  const issues = [];
  const value = String(description || '');
  if (productId && value.toLocaleLowerCase('en').includes(String(productId).toLocaleLowerCase('en'))) {
    issues.push('internal_product_id');
  }
  if (/(?:\.{3,}|…|⋯)\s*(?:Thông tin mẫu|Mã sản phẩm|Mã mẫu|Model)(?:\s|:|#|$)/iu.test(value)) {
    issues.push('truncated_identity_suffix');
  }
  const normalized = normalizeMetaDescription(value);
  const genericTail = 'lien he anh minh store de xac nhan gia tinh trang va chinh sach ap dung';
  if (normalized.endsWith(genericTail) && normalized.slice(0, -genericTail.length).trim().length > 0) {
    issues.push('generic_template');
  }
  return issues;
};

const decodeHtmlText = (value = '') => String(value)
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"')
  .replace(/&#39;/g, "'")
  .replace(/&amp;/g, '&');

export const hasProductDescriptionParity = (visibleDescription, schemaDescription) => (
  decodeHtmlText(visibleDescription) === String(schemaDescription || '')
);
