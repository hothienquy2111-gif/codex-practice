import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { dataDirectory, repositoryRoot, readJson, getBrandSlug } from './product-seo-utils.mjs';
import { fetchPublicProducts, isIndexableProduct } from './product-source.mjs';
import { auditProductQuality } from './product-quality.mjs';

const revision = join(dataDirectory, 'products.release-v3.json');
const targets = new Map([
  ['samsung-50nu7400k-50-inch-copy', '50NU7400K'],
  ['samsung-qa55q7fa-55-inch', 'QA55Q7FA'],
  ['tcl-75c6k-75-inch', '75C6K'],
  ['tcl-65c6k-65-inch', '65C6K'],
  ['xioami-l43mb-ausea-43-inch', 'L43MB-AUSEA'],
]);
const digest = value => createHash('sha256').update(value).digest('hex');
const check = (ok, id) => { if (!ok) throw new Error('V3 reconciliation required: ' + id); };

// Normalize checkout line endings only; retain all other JSON formatting.
const historyDigest = history => digest(history.replaceAll('\r\n', '\n'));

export function assertRevisionBaseline(snapshot, history, map) {
  check(snapshot?.historyHash === historyDigest(history) && snapshot.mapHash === digest(JSON.stringify(map)), 'baseline');
}

// Shared corrections are identity-bound. Frozen price/gallery counts apply only to historical replay.
export function reconcileProduct(product, historical = false) {
  const { id } = product;
  const model = targets.get(id);
  if (!model) return product;
  check(product?.model === model, id);
  if (model === '50NU7400K') {
    check(product.size === '50 inch', id);
    if (!product.description) product.description = product.fullName + ' ' + model + '. ' +
      product.type + ' tại Anh Minh Store Đà Nẵng. Xem ảnh máy và thông số trước khi chọn mua.';
  }
  if (historical && model === 'QA55Q7FA') check(product.priceValue === 11640000, id);
  if (model === '75C6K') check((!historical || product.images.length === 4) && !product.images.some(url => url.includes('1783396395157')), id);
  const conflict = copyConflict(model);
  if (conflict?.test(product.description)) product.description = product.fullName + ' ' + model + '.';
  if (conflict) {
    product.features = product.features.filter(text => !conflict.test(text));
    product.specifications = product.specifications.map(group => ({
      ...group, rows: group.rows.filter(row => !conflict.test(String(row.value))),
    })).filter(group => group.rows.length);
  }
  return product;
}

const copyConflict = model => ({ '75C6K': /75C6KS/i, '65C6K': /65C6KS/i, 'L43MB-AUSEA': /AFSEA|FHD|Full HD/i }[model]);

export function assertReconciledCopy({ id }, html) {
  const conflict = copyConflict(targets.get(id));
  check(!conflict?.test(html.replace(/<section class="product-seo-related"[\s\S]*?<\/section>/g, '').replace(/https?:[^" ]+/g, '')), id + ' copy');
}

export async function generateRevision(capture = false) {
  const { assertCatalogGenerationSafe, buildProductPage } = await import('./generate-product-pages.mjs');
  const map = await readJson(join(dataDirectory, 'product-url-map.generated.json'));
  const history = await readFile(join(dataDirectory, 'products.generated.json'), 'utf8');
  const stable = JSON.parse(history).products;
  let snapshot = await readJson(revision, null);
  if (capture) {
    check(!snapshot, 'revision exists');
    const live = await fetchPublicProducts({ configPath: join(repositoryRoot, 'supabase-config.js') });
    const products = stable.map(old => live.find(p => p.id === old.id));
    check(products.every(p => p && isIndexableProduct(p)), 'missing stable product');
    snapshot = { version: 3, source: 'public_catalog', observedAt: new Date().toISOString(),
      historyHash: historyDigest(history), mapHash: digest(JSON.stringify(map)),
      deferred: live.filter(p => !map[p.id]).map(p => p.id), products };
  }
  assertRevisionBaseline(snapshot, history, map);
  const products = structuredClone(snapshot.products);
  check(products.length === 107 && stable.every(p => products.some(x => x.id === p.id)), 'ID set');
  // Explicit historical release verification checks the pinned inputs against the current public catalog.
  const live = await fetchPublicProducts({ configPath: join(repositoryRoot, 'supabase-config.js') });
  for (const product of products) {
    const current = live.find(p => p.id === product.id);
    check(current && JSON.stringify(current) === JSON.stringify(product), 'catalog changed: ' + product.id);
  }
  assertCatalogGenerationSafe(products, { source: {
    kind: 'public_catalog', verified: true, observedAt: new Date().toISOString(),
  } });
  check(!auditProductQuality(products, map).identityIssues.length, 'identity');
  map.brandHubs = Object.fromEntries(products.map(p => [p.brand, '/thuong-hieu/' + getBrandSlug(p.brand) + '.html']));
  const pages = [];
  for (const [id, model] of targets) {
    const product = products.find(x => x.id === id);
    check(product?.model === model, id);
    reconcileProduct(product, true);
    const html = buildProductPage(product, products, map);
    assertReconciledCopy(product, html);
    pages.push([join(repositoryRoot, map[id].url.slice(1)), html]);
  }
  if (capture) await writeFile(revision, JSON.stringify(snapshot, null, 2) + '\n', { flag: 'wx' });
  for (const [path, html] of pages) await writeFile(path, html);
  console.log(snapshot.observedAt, snapshot.deferred, digest(JSON.stringify(pages.map(([, html]) => html))));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await generateRevision(process.argv.includes('--capture'));
}
