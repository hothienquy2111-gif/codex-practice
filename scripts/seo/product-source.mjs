import { readFile } from 'node:fs/promises';

const PRODUCT_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;
const REQUEST_TIMEOUT_MS = 20_000;
const PAGE_SIZE = 1_000;

const extractConstant = (source, name) => {
  const pattern = new RegExp(`(?:const|let|var)\\s+${name}\\s*=\\s*(["'])(.*?)\\1\\s*;`);
  return source.match(pattern)?.[2]?.trim() || '';
};

const decodeJwtPayload = (token) => {
  const payload = token.split('.')[1];
  if (!payload) return null;
  try {
    return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
};

const assertPublicKey = (key) => {
  if (!key || key.includes('YOUR_SUPABASE')) throw new Error('Thiếu public/publishable Supabase key.');
  if (key.startsWith('sb_secret_')) throw new Error('Từ chối secret Supabase key.');
  if (decodeJwtPayload(key)?.role === 'service_role') throw new Error('Từ chối service-role key.');
  if (!key.startsWith('sb_publishable_') && decodeJwtPayload(key)?.role !== 'anon') {
    throw new Error('Key không được nhận diện là publishable/anon.');
  }
};

export const normalizeText = (value = '') => String(value)
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/đ/g, 'd')
  .replace(/\s+/g, ' ')
  .trim();

export const isMeaningfulProductName = (value = '') => {
  const normalized = normalizeText(value);
  return Boolean(normalized)
    && !normalized.includes('dang cap nhat')
    && !normalized.includes('san pham dang cap nhat');
};

export const normalizeExternalUrl = (value = '') => {
  try {
    const url = new URL(String(value || '').trim());
    return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
  } catch {
    return '';
  }
};

export const normalizePrice = (value = '') => {
  const source = String(value ?? '').trim();
  if (!source) return { status: 'missing', value: null };
  if (/^lien he[.!]?$/u.test(normalizeText(source))) return { status: 'contact', value: null };

  const amount = source.replace(/\s*[đ₫]\s*$/iu, '').trim();
  const isPlainInteger = /^\d+$/.test(amount);
  const isGroupedVnd = /^\d{1,3}(?:\.\d{3})+$/.test(amount);
  if (!isPlainInteger && !isGroupedVnd) return { status: 'invalid', value: null };

  const digits = amount.replace(/\./g, '');
  const price = Number(digits);
  if (!Number.isSafeInteger(price) || price <= 0) return { status: 'invalid', value: null };
  return { status: 'valid', value: price };
};

export const parsePrice = (value = '') => normalizePrice(value).value;

export const formatPrice = (value) => {
  if (!Number.isSafeInteger(value) || value <= 0) return '';
  return new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 }).format(value);
};

export const validatePriceRepresentations = ({ sourcePrice, displayPrice, offerPrice } = {}) => {
  const source = normalizePrice(sourcePrice);
  const display = normalizePrice(displayPrice);
  const issues = [];

  if (source.status === 'invalid') issues.push('invalid_source_price');
  if (source.status === 'valid') {
    if (display.status !== 'valid' || display.value !== source.value) issues.push('display_price_mismatch');
    if (offerPrice !== source.value) issues.push('offer_price_mismatch');
  } else {
    if (display.status === 'valid') issues.push('display_price_without_source');
    if (offerPrice !== null && offerPrice !== undefined) issues.push('offer_price_without_source');
  }
  return issues;
};

const normalizeImages = (product = {}) => {
  const candidates = Array.isArray(product.images) && product.images.length
    ? product.images
    : product.image ? [product.image] : [];
  return [...new Set(candidates.map(normalizeExternalUrl).filter(Boolean))];
};

const normalizeSpecifications = (specifications) => {
  if (!Array.isArray(specifications)) return [];
  return specifications.map((group) => ({
    group: String(group?.group || group?.title || '').trim(),
    rows: Array.isArray(group?.rows) ? group.rows.map((row) => ({
      label: String(row?.label || row?.name || '').trim(),
      value: Array.isArray(row?.value)
        ? row.value.map((item) => String(item || '').trim()).filter(Boolean).join(', ')
        : String(row?.value || '').trim(),
    })).filter((row) => row.label && row.value) : [],
  })).filter((group) => group.group && group.rows.length);
};

const conditionFromType = (type = '') => {
  const normalized = normalizeText(type);
  if (normalized.includes('tivi moi') || normalized.includes('tv moi')) return 'new';
  if (normalized.includes('tivi cu') || normalized.includes('tv cu') || normalized.includes('da qua su dung')) return 'used';
  return '';
};

export const normalizeProductRecord = (product = {}) => {
  const id = String(product.id || '').trim();
  const fullName = String(product.full_name || product.fullName || product.name || product.model || '').trim();
  const brand = String(product.brand || '').trim();
  const model = String(product.model || '').trim();
  const type = String(product.type || '').trim();
  const stockStatus = String(product.stock_status || product.stockStatus || '').trim().toLowerCase();
  const isActive = product.is_active !== false && product.isActive !== false;
  const images = normalizeImages(product);
  const description = String(product.description || '').replace(/\s+/g, ' ').trim();
  const features = Array.isArray(product.features)
    ? product.features.map((value) => String(value || '').trim()).filter(Boolean)
    : [];

  return {
    id,
    fullName,
    brand,
    model,
    size: String(product.size || product.capacity_or_size || product.capacityOrSize || '').trim(),
    type,
    condition: String(product.condition || '').trim(),
    conditionType: product.subcategory || product.category==='san-pham-gia-dinh'
      ? ({'hang moi':'new','moi':'new','hang cu':'used','da qua su dung':'used'})[normalizeText(String(product.condition||''))] || ''
      : conditionFromType(type),
    category: String(product.category || '').trim(),
    subcategory: String(product.subcategory || '').trim(),
    price: String(product.price ?? '').trim(),
    priceValue: parsePrice(product.price),
    priceStatus: normalizePrice(product.price).status,
    oldPrice: String(product.old_price ?? product.oldPrice ?? '').trim(),
    ...(product.price_reference ? {price_reference:{kind:product.price_reference.kind,checked:product.price_reference.checked}} : {}),
    description,
    features,
    images,
    warranty: String(product.warranty || '').trim(),
    specifications: normalizeSpecifications(product.specifications),
    isActive,
    stockStatus,
    updatedAt: String(product.updated_at || product.updatedAt || '').trim(),
  };
};

export const isIndexableProduct = (product) => (
  PRODUCT_ID_PATTERN.test(product.id)
  && product.isActive
  && product.stockStatus !== 'hidden'
  && isMeaningfulProductName(product.fullName)
);

export const fetchPublicProducts = async ({ configPath } = {}) => {
  const configSource = await readFile(configPath, 'utf8');
  const supabaseUrl = extractConstant(configSource, 'SUPABASE_URL');
  const publicKey = extractConstant(configSource, 'SUPABASE_PUBLISHABLE_KEY') || extractConstant(configSource, 'SUPABASE_ANON_KEY');
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(supabaseUrl)) throw new Error('Supabase URL không hợp lệ.');
  assertPublicKey(publicKey);

  const endpoint = new URL('/rest/v1/products', supabaseUrl);
  endpoint.searchParams.set('select', '*');
  endpoint.searchParams.set('is_active', 'eq.true');
  endpoint.searchParams.set('order', 'id.asc');
  const fetchPage = async (from, to) => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const response = await fetch(endpoint, {
        headers: { Accept: 'application/json', apikey: publicKey, Authorization: `Bearer ${publicKey}`, Prefer: 'count=exact', Range: `${from}-${to}` },
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`Public catalog trả HTTP ${response.status}.`);
      return response;
    } finally {
      clearTimeout(timeout);
    }
  };
  const firstResponse = await fetchPage(0, PAGE_SIZE - 1);
  const totalMatch = (firstResponse.headers.get('content-range') || '').match(/\/(\d+)$/);
  if (!totalMatch) throw new Error('Public catalog không trả exact count.');
  const total = Number.parseInt(totalMatch[1], 10);
  const rows = await firstResponse.json();
  if (!Array.isArray(rows)) throw new Error('Public catalog không trả danh sách hợp lệ.');
  const checkRange = (response, start, page) => {
    const expected = start + '-' + (start + page.length - 1) + '/' + total;
    if (!page.length || response.headers.get('content-range') !== expected) {
      throw new Error('Public catalog incomplete or count changed during pagination.');
    }
  };
  checkRange(firstResponse, 0, rows);
  while (rows.length < total) {
    const from = rows.length;
    const response = await fetchPage(from, Math.min(from + PAGE_SIZE - 1, total - 1));
    const page = await response.json();
    if (!Array.isArray(page) || !page.length) throw new Error('Public catalog bị thiếu trang; dừng để giữ output cũ.');
    checkRange(response, from, page);
    rows.push(...page);
  }
  if (rows.length !== total) throw new Error('Public catalog không đầy đủ; dừng để giữ output cũ.');
  if (rows.some(row => row?.is_active !== true || !row.full_name?.trim() || !Object.hasOwn(row, 'price'))) {
    throw new Error('Incomplete or non-public catalog row.');
  }
  if (rows.some(row => row?.test_only === true || row?.is_demo === true ||
      /^(?:TEST_ONLY|DEMO)(?:[-_ ]|$)/i.test(row?.id || ''))) {
    throw new Error('Test product in public catalog; refusing SEO publication.');
  }
  const ids = new Set();
  const records = rows.map(normalizeProductRecord).sort((left, right) => left.id.localeCompare(right.id, 'en'));
  for (const product of records) {
    if (!PRODUCT_ID_PATTERN.test(product.id)) throw new Error('Catalog có product ID không hợp lệ; dừng để giữ output cũ.');
    if (ids.has(product.id)) throw new Error('Catalog có product ID trùng; dừng để giữ output cũ.');
    ids.add(product.id);
  }
  return records;
};
