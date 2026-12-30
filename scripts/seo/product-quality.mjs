const normalizeModel = (value = '') => String(value).toUpperCase().replace(/[^A-Z0-9]/g, '');

const extractSizes = (value = '') => [...String(value).matchAll(/(?:^|[^0-9])(\d{2,3})\s*(?:inch(?:es)?|["”])/gi)]
  .map((match) => Number(match[1]))
  .filter((value) => Number.isInteger(value));

const modelParts = (value = '') => {
  const model = normalizeModel(value);
  const prefixed = model.match(/^([A-Z]{1,4})(\d{2,3})([A-Z0-9]{2,})$/);
  if (prefixed) return { prefix: prefixed[1], size: Number(prefixed[2]), suffix: prefixed[3] };
  const numeric = model.match(/^(\d{2,3})([A-Z][A-Z0-9]{2,})$/);
  if (numeric) return { prefix: '', size: Number(numeric[1]), suffix: numeric[2] };
  return null;
};

const modelSizeVariants = (value = '', expectedModel = '') => {
  const parts = modelParts(expectedModel);
  if (!parts) return [];
  const path = String(value).toUpperCase().replace(/[^A-Z0-9]/g, '');
  const pattern = new RegExp(`${parts.prefix}(\\d{2,3})${parts.suffix}`, 'g');
  return [...path.matchAll(pattern)].map((match) => ({
    model: `${parts.prefix}${match[1]}${parts.suffix}`,
    size: Number(match[1]),
  }));
};

const imageSizes = (value = '') => [...String(value).matchAll(/(?:^|[-_/])(\d{2,3})-inch(?:[-_/]|$)/gi)]
  .map((match) => Number(match[1]));

// c6f2b3d: product-url-map.js and both matching san-pham pages predate V3.
export const legacyModels = new Map([
  ['toshiba-32v35rp-43-inch', { model: '43V35RP', size: '43 inch', url: '/san-pham/toshiba-43v35rp.html', evidence: 'c6f2b3d' }],
  ['toshiba-50c350lp-55-inch', { model: '55C350LP', size: '55 inch', url: '/san-pham/toshiba-55c350lp.html', evidence: 'c6f2b3d' }],
]);

export const auditProductQuality = (products = [], urlMap) => {
  const identityIssues = [];
  const images = [];

  for (const product of products) {
    const appliance=product.category==='san-pham-gia-dinh'||Boolean(product.subcategory);
    const sizeClaims = [
      ...extractSizes(product.id).map((size) => ({ source: 'id', size })),
      ...extractSizes(product.size).map((size) => ({ source: 'size', size })),
      ...extractSizes(product.fullName).map((size) => ({ source: 'fullName', size })),
      ...(!appliance && modelParts(product.model) ? [{ source: 'model', size: modelParts(product.model).size }] : []),
      ...(product.specifications || []).flatMap((group) => (group.rows || [])
        .filter((row) => /màn hình|screen size/i.test(row.label || ''))
        .flatMap((row) => extractSizes(row.value).map((size) => ({ source: `spec:${row.label}`, size })))),
    ];
    const sizes = [...new Set(sizeClaims.map(({ size }) => size))].sort((left, right) => left - right);
    if (sizes.length > 1) {
      identityIssues.push({
        productId: product.id,
        code: 'size_conflict',
        severity: 'BLOCKER',
        sizes,
        evidence: sizeClaims,
      });
    }

    const identityModels = [{ source: 'model', model: normalizeModel(product.model) }];
    for (const match of String(product.fullName || '').toUpperCase().matchAll(/\b(?:[A-Z]{1,4})?\d{2,3}[A-Z][A-Z0-9]*(?:-[A-Z0-9]+)?\b/gu)) {
      if (!appliance && modelParts(match[0])) identityModels.push({ source: 'fullName', model: normalizeModel(match[0]) });
    }
    const idModel = String(product.id || '').match(/^[a-z]+-(.+)-\d{2,3}-inch(?:-copy(?:-\d+)?)?$/i)?.[1];
    const legacy = legacyModels.get(product.id);
    if (legacy) {
      if (product.model !== legacy.model || product.size !== legacy.size || product.brand !== 'Toshiba'
        || (urlMap && (urlMap[product.id]?.url !== legacy.url
          || '/san-pham/' + urlMap[product.id]?.slug + '.html' !== legacy.url))) {
        identityIssues.push({ productId: product.id, code: 'model_conflict', severity: 'BLOCKER', sizes,
          evidence: [...identityModels, { source: legacy.evidence, model: legacy.model }] });
      }
    } else if (idModel) identityModels.push({ source: 'id', model: normalizeModel(idModel) });
    for (const group of product.specifications || []) {
      for (const row of group.rows || []) {
        if (/^(?:model|mã (?:sản phẩm|model|máy))$/iu.test(row.label || '')) {
          identityModels.push({ source: `spec:${row.label}`, model: normalizeModel(row.value) });
        }
      }
    }
    const expected = normalizeModel(product.model);
    const equivalent = (model) => model === expected || ['UA', 'KD'].some((prefix) => model === `${prefix}${expected}` || expected === `${prefix}${model}`);
    if (expected && identityModels.some(({ model }) => model && !equivalent(model))) {
      identityIssues.push({ productId: product.id, code: 'model_conflict', severity: 'BLOCKER', sizes, evidence: identityModels });
    }

    const expectedModel = normalizeModel(product.model);
    const expectedSize = extractSizes(product.size)[0] || extractSizes(product.fullName)[0] || null;
    for (const imageUrl of product.images || []) {
      let pathname = String(imageUrl);
      try { pathname = new URL(imageUrl).pathname; } catch {}
      let decodedPath = pathname;
      try { decodedPath = decodeURIComponent(pathname); } catch {}
      const modelVariants = appliance?[]:modelSizeVariants(decodedPath, product.model);
      const observedModels = [...new Set(modelVariants.map(({ model }) => model))];
      const observedSizes = [...new Set(imageSizes(decodedPath))];
      const wrongModel = expectedModel && observedModels.length > 0 && !observedModels.includes(expectedModel);
      const wrongSize = expectedSize && observedSizes.some((size) => size !== expectedSize);
      if (wrongModel || wrongSize) {
        images.push({
          productId: product.id,
          status: 'SUSPECT',
          severity: 'NEEDS_REVIEW',
          imageUrl,
          imageUrls: [imageUrl],
          expectedModel: product.model || '',
          observedModels,
          expectedSize,
          observedSizes,
        });
      }
    }
  }

  const uniqueImages = new Map();
  for (const issue of images) {
    const key = [issue.productId, issue.expectedModel, issue.observedModels.join(','), issue.expectedSize, issue.observedSizes.join(',')].join('|');
    const existing = uniqueImages.get(key);
    if (existing) existing.imageUrls.push(issue.imageUrl);
    else uniqueImages.set(key, issue);
  }

  return { identityIssues, images: [...uniqueImages.values()] };
};
