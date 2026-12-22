import { auditProductQuality } from './product-quality.mjs';
import { normalizePrice, normalizeProductRecord, normalizeText } from './product-source.mjs';
import { auditMetaDescription, normalizeMetaDescription } from './product-content.mjs';
import { buildDescription } from './product-seo-utils.mjs';

const plain = (value) => normalizeText(value).replace(/đ/g, 'd');
const conditionClaims = (value) => {
  const text = plain(value);
  return [
    /(?:tivi moi|tv moi|^moi$|^new$)/u.test(text) ? 'new' : '',
    /(?:tivi cu|tv cu|da qua su dung|^cu$|^used$)/u.test(text) ? 'used' : '',
  ].filter(Boolean);
};
const validInstant = (value) => {
  if (typeof value !== 'string') return false;
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/u);
  if (!match || !Number.isFinite(Date.parse(value))) return false;
  const [, year, month, day, hour, minute, second] = match.map(Number);
  return month >= 1 && month <= 12 && day >= 1 && day <= new Date(Date.UTC(year, month, 0)).getUTCDate()
    && hour <= 23 && minute <= 59 && second <= 59;
};

export const auditProductIntegrity = (products = [], {
  source, urlMap, previousManifest, now = new Date(), checkFreshness = true, includeContent = false,
} = {}) => {
  const issues = [];
  const sourceReference = source?.reference || 'catalog';
  const add = (productId, severity, errorCode, evidence, suggestedAction, ownerApprovalRequired = true, origin = sourceReference) => {
    issues.push({ productId: productId || 'catalog', severity, errorCode, source: origin, evidence, suggestedAction, ownerApprovalRequired });
  };
  const currentTime = new Date(now).getTime();
  if (checkFreshness) {
    const fresh = validInstant(source?.observedAt) && Date.parse(source.observedAt) <= currentTime
      && currentTime - Date.parse(source.observedAt) <= 86_400_000;
    if (!source?.verified || !['public_catalog', 'test_fixture'].includes(source.kind) || !fresh) {
      add('catalog', 'BLOCKER', 'SOURCE_FRESHNESS_UNVERIFIED', {
        kind: source?.kind || 'unknown', observedAt: source?.observedAt || null,
        verified: source?.verified === true,
      }, 'Đọc public catalog hợp lệ hoặc thu thập xác nhận hiện hành; timestamp snapshot không chứng minh giá/tồn kho live.');
    }
    if (source?.kind === 'test_fixture') add('catalog', 'INFO', 'TEST_FIXTURE_NOT_RELEASE', { kind: source.kind }, 'Chỉ dùng fixture để QA generator; không phát hành fixture.', false);
  }

  const ids = new Map();
  const skus = new Map();
  const models = new Map();
  const urls = new Map();
  const metas = new Map();
  const quality = auditProductQuality(products, urlMap);
  for (const issue of quality.identityIssues) {
    add(issue.productId, 'BLOCKER', issue.code.toUpperCase(), issue.evidence || { sizes: issue.sizes }, 'Đối chiếu tem model, tên và thông số; chỉ sửa field sau khi owner xác nhận.');
  }
  for (const issue of quality.images) {
    add(issue.productId, 'WARNING', 'IMAGE_IDENTITY_REQUIRES_REVIEW', {
      expectedModel: issue.expectedModel, observedModels: issue.observedModels,
      expectedSize: issue.expectedSize, observedSizes: issue.observedSizes, imageUrls: issue.imageUrls,
      pixelVerdict: 'INSUFFICIENT_EVIDENCE',
    }, 'Đối chiếu pixels/ảnh máy thật; filename chỉ là tín hiệu, không tự thay ảnh.');
  }

  for (const product of products) {
    const id = product.id;
    ids.set(id, [...(ids.get(id) || []), product]);
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/u.test(String(id || ''))) {
      add(id, 'BLOCKER', 'INVALID_PRODUCT_ID', { id }, 'Cần ID nguồn hợp lệ; không tự đổi stable URL.');
    }
    if (product.sku) skus.set(String(product.sku).trim().toUpperCase(), [...(skus.get(String(product.sku).trim().toUpperCase()) || []), id]);
    if (product.model) {
      const key = [plain(product.brand), String(product.model).toUpperCase().replace(/[^A-Z0-9]/g, ''), product.conditionType || normalizeProductRecord(product).conditionType].join('|');
      models.set(key, [...(models.get(key) || []), id]);
    }

    const price = normalizePrice(product.price);
    const oldPrice = normalizePrice(product.oldPrice ?? product.old_price);
    if (price.status === 'invalid') add(id, 'BLOCKER', 'PRICE_REQUIRES_OWNER_CONFIRMATION', { rawPrice: product.price }, 'Owner xác nhận giá bán hiện hành; không suy ra từ chuỗi sai.');
    if (oldPrice.status === 'invalid') add(id, 'BLOCKER', 'OLD_PRICE_INVALID', { rawOldPrice: product.oldPrice ?? product.old_price }, 'Xác minh giá cũ nguồn trước khi render.');
    if (price.status === 'valid' && oldPrice.status === 'valid' && oldPrice.value <= price.value) {
      add(id, 'BLOCKER', 'OLD_PRICE_NOT_ABOVE_CURRENT', { current: price.value, old: oldPrice.value }, 'Owner xác nhận giá bán và giá cũ; không tự đổi số.');
    }
    if (Object.hasOwn(product, 'priceValue') && product.priceValue !== price.value) {
      add(id, price.status === 'valid' ? 'BLOCKER' : 'WARNING', 'UNTRUSTED_DERIVED_PRICE', {
        rawPrice: product.price, derivedPrice: product.priceValue, parsedPrice: price.value,
      }, 'Bỏ giá trị suy ra cũ trong bộ nhớ và chỉ dùng strict parser; không tạo Offer khi giá nguồn invalid.', false);
    }

    const claims = [
      ...conditionClaims(product.type).map((value) => ({ source: 'type', value })),
      ...conditionClaims(product.condition).map((value) => ({ source: 'condition', value })),
      ...(product.conditionType ? [{ source: 'conditionType', value: product.conditionType }] : []),
    ];
    if (new Set(claims.map((claim) => claim.value)).size > 1 || claims.some((claim) => !['new', 'used'].includes(claim.value))) {
      add(id, 'BLOCKER', 'CONDITION_CONFLICT', claims, 'Xác minh phân loại mới/đã qua sử dụng; không dùng trạng thái tồn kho làm condition.');
    }
    if (product.isActive && !product.stockStatus) add(id, 'INFO', 'STOCK_NOT_INFERRED_FROM_ACTIVE', { isActive: true, stockStatus: product.stockStatus || '' }, 'Giữ availability trống khi chưa có nguồn tồn kho đã xác minh.', false);

    const updatedAt = product.updatedAt ?? product.updated_at;
    if (!updatedAt) add(id, 'WARNING', 'SOURCE_TIMESTAMP_MISSING', { updatedAt: null }, 'Bổ sung thời điểm nguồn; không giả timestamp.', false);
    else if (!validInstant(updatedAt) || Date.parse(updatedAt) > currentTime) {
      add(id, 'BLOCKER', 'SOURCE_TIMESTAMP_INVALID', { updatedAt }, 'Xác minh timestamp nguồn, không tự chuẩn hóa một ngày không hợp lệ.');
    }

    if (urlMap) {
      const entry = urlMap[id];
      if (!entry || !/^[a-z0-9-]+$/u.test(entry.slug || '') || entry.url !== `/san-pham/${entry.slug}.html`) {
        add(id, 'BLOCKER', 'INVALID_URL_MAP', { entry }, 'Khôi phục URL map đã được xác minh.', false);
      } else urls.set(entry.url, [...(urls.get(entry.url) || []), id]);
    }
    if (includeContent) {
      const description = product.seoDescription || buildDescription(product);
      const contentIssues = auditMetaDescription(description, id);
      if (contentIssues.length) add(id, 'BLOCKER', 'CONTENT_REVIEW_REQUIRED', { issues: contentIssues }, 'Owner duyệt nội dung có nguồn trước khi release.');
      const meta = normalizeMetaDescription(description);
      metas.set(meta, [...(metas.get(meta) || []), id]);
    }
  }
  for (const [id, records] of ids) if (records.length > 1) add(id, 'BLOCKER', 'DUPLICATE_PRODUCT_ID', { count: records.length }, 'Điều tra nguồn ID trùng; không dedupe hoặc merge tự động.');
  for (const [sku, productIds] of skus) if (productIds.length > 1) {
    for (const id of productIds) add(id, 'BLOCKER', 'DUPLICATE_SKU', { sku, productIds }, 'Owner xác nhận SKU/variant; không tự merge sản phẩm.');
  }
  for (const [modelKey, productIds] of models) if (new Set(productIds).size > 1) {
    for (const id of productIds) add(id, 'WARNING', 'SHARED_MODEL_REQUIRES_REVIEW', { modelKey, productIds }, 'Kiểm tra đây là nhiều máy/variant hợp lệ hay record sao chép.');
  }
  for (const [url, productIds] of urls) if (productIds.length > 1) {
    for (const id of productIds) add(id, 'BLOCKER', 'DUPLICATE_STABLE_URL', { url, productIds }, 'Bảo toàn mapping một URL cho một ID.', false);
  }
  for (const [meta, productIds] of metas) if (productIds.length > 1) {
    for (const id of productIds) add(id, 'BLOCKER', 'DUPLICATE_META', { normalizedMeta: meta, productIds }, 'Biên tập riêng theo thông tin có nguồn và lấy owner approval.');
  }
  if (previousManifest) {
    for (const previous of previousManifest.products || []) {
      if (!ids.has(previous.id)) add(previous.id, 'BLOCKER', 'STABLE_PRODUCT_MISSING', { previous }, 'Giữ URL và ID; dừng release toàn bộ batch thay vì âm thầm loại khỏi sitemap.');
      else if (urlMap && (urlMap[previous.id]?.url !== previous.url || urlMap[previous.id]?.slug !== previous.slug)) {
        add(previous.id, 'BLOCKER', 'STABLE_URL_CHANGED', { previous, proposed: urlMap[previous.id] }, 'Khôi phục slug/canonical hiện hữu.', false);
      }
    }
    const previousIds = new Set((previousManifest.products || []).map((entry) => entry.id));
    for (const product of products) if (!previousIds.has(product.id)) {
      add(product.id, 'BLOCKER', 'NEW_PRODUCT_REQUIRES_APPROVAL', { productId: product.id }, 'Owner duyệt sản phẩm/URL mới riêng trước khi đưa vào batch release.');
    }
  }
  const counts = Object.fromEntries(['BLOCKER', 'WARNING', 'INFO'].map((severity) => [severity, issues.filter((issue) => issue.severity === severity).length]));
  return { status: counts.BLOCKER ? 'BLOCKED' : 'PASS', productCount: products.length, counts, issues };
};
