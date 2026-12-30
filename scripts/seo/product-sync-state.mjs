import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { readJson, stableHash, toRelativeProductUrl } from './product-seo-utils.mjs';
import { assertRevisionBaseline } from './release-v3.mjs';

export const isHome = p => p.category === 'san-pham-gia-dinh' || Boolean(p.subcategory);

export function assertIdentity(current, previous, retired = false) {
  if (!retired && (!current.brand || !current.model || !current.fullName || !current.images?.length
    || (!isHome(current) && !current.conditionType) || current.priceStatus === 'missing')) {
    throw new Error('Incomplete catalog record: ' + current.id);
  }
  if (!retired && isHome(current)) {
    const model = current.model.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (!new RegExp('(?:^|[^a-z0-9])' + model + '(?![a-z0-9])', 'i').test(current.fullName)) {
      throw new Error('Appliance model missing from title: ' + current.id);
    }
  }
  if (previous && ['brand', 'model'].some(key =>
    previous[key].trim().toUpperCase() !== current[key].trim().toUpperCase())) {
    throw new Error('Identity changed: ' + current.id);
  }
}

// V3 files stay immutable. Only the active catalog and its manifest advance on sync.
export async function readSyncState(dir) {
  const json = name => readJson(join(dir, name + '.json'));
  const revision = await json('products.release-v3');
  const pinned = await json('product-url-map.generated');
  const history = await readFile(join(dir, 'products.generated.json'), 'utf8');
  assertRevisionBaseline(revision, history, pinned);
  const ids = new Set(JSON.parse(history).products.map(p => p.id));
  if (revision.version !== 3 || revision.products.length !== ids.size
    || new Set(revision.products.map(p => p.id)).size !== ids.size
    || revision.products.some(p => !ids.has(p.id) || !pinned[p.id])) throw new Error('Invalid V3 identity set');

  const manifest = await json('generated-products-manifest');
  const products = await json('products.current');
  const map = await json('product-url-map.current');
  const dynamic = manifest?.version === 2;
  if (!manifest || (!dynamic && (manifest.version !== 1 || products || map))
    || (dynamic && (!products?.products || !map || !Array.isArray(manifest.retired)))) {
    throw new Error('Missing or inconsistent sync artifacts');
  }
  const activeMap = dynamic ? map : pinned;
  const catalog = dynamic ? products.products : revision.products;
  const entries = [...manifest.products, ...(manifest.retired || [])];
  const active = new Map(catalog.map(p => [p.id, p]));
  const stable = new Map(revision.products.map(p => [p.id, p]));
  const previous = new Map();
  if (active.size !== catalog.length || active.size !== manifest.products.length
    || Object.keys(activeMap).length !== active.size || new Set(entries.map(p => p.url)).size !== entries.length) {
    throw new Error('Duplicate or missing product/URL');
  }
  for (const item of entries) {
    const { id, slug, url } = item;
    const product = active.get(id);
    if (previous.has(id) || !/^[a-z0-9-]+$/.test(slug) || /^(index|trang-\d+)$/.test(slug)
      || url !== toRelativeProductUrl(slug) || (pinned[id] && pinned[id].url !== url)
      || (product && (activeMap[id]?.url !== url || activeMap[id]?.slug !== slug))
      || (!product && !item.model) || (product && dynamic && stableHash(product) !== item.sourceHash)) {
      throw new Error('Inconsistent manifest or URL: ' + id);
    }
    assertIdentity(product || item, stable.get(id), !product);
    previous.set(id, { ...item, brand: (product || item).brand, model: (product || item).model });
  }
  if (manifest.products.some(p => !active.has(p.id)) || [...ids].some(id => !previous.has(id))) {
    throw new Error('Missing product in stable URL registry');
  }
  return { manifest, previous, catalog, activeMap, dynamic };
}
