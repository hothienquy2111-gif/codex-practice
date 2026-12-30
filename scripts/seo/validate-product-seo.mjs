import { readSyncState } from './product-sync-state.mjs';
import { access, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildTitle, readJson, repositoryRoot, SITE_ORIGIN, toAbsoluteProductUrl, urlPathToFilesystemPath } from './product-seo-utils.mjs';
import { normalizeProductRecord, validatePriceRepresentations } from './product-source.mjs';
import { auditProductQuality } from './product-quality.mjs';
import { applyApprovedContent, auditMetaDescription, auditProductContent, hasProductDescriptionParity, normalizeMetaDescription } from './product-content.mjs';
const extract = (source, pattern) => source.match(pattern)?.[1]?.trim() || '';
const getJsonLd = (source) => [...source.matchAll(/<script\s+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].map((match) => JSON.parse(match[1]));

export const validateProductSeo = async ({ root = repositoryRoot, mode = 'audit', overrides = {}, approvedProductIds = [], now = new Date() } = {}) => {
  const errors = [];
  const warnings = [];
  const dataDirectory = join(root, 'data', 'seo');
  const productDirectory = join(root, 'san-pham');
  const mapPath = join(dataDirectory, 'product-url-map.generated.json');
  const snapshotPath = join(dataDirectory, 'products.generated.json');
  const manifestPath = join(dataDirectory, 'generated-products-manifest.json');
  const reportPath = join(dataDirectory, 'product-data-quality-report.json');
  const catalog = await readJson(snapshotPath, null);
  let map = await readJson(mapPath, null);
  const manifest = await readJson(manifestPath, null);
  const report = await readJson(reportPath, null);
  if (!catalog?.products || !map || !manifest?.products) return ['Thiếu catalog/map/manifest SEO đã generate.'];

  let products = catalog.products;
  if (root === repositoryRoot || manifest.version === 2) {
    const state = await readSyncState(dataDirectory);
    products = state.catalog;
    map = state.activeMap;
  }
  const quality = auditProductQuality(products, map);
  const contentQuality = auditProductContent(products);
  for (const issue of quality.identityIssues) {
    const evidence = issue.code === 'size_conflict' ? `${issue.sizes.join('/') } inch`
      : (issue.evidence || []).map((claim) => `${claim.source}=${claim.model}`).join('; ');
    errors.push(`${issue.productId}: product identity conflict (${issue.code}: ${evidence}).`);
  }
  if (quality.images.length) warnings.push(`${quality.images.length} nhóm ảnh có dấu hiệu sai model/kích thước, cần owner review.`);
  if (contentQuality.missingDescription.length) warnings.push(`${contentQuality.missingDescription.length} sản phẩm thiếu mô tả nguồn; không tự dựng copy quảng cáo.`);
  if (contentQuality.duplicateDescriptions.length) warnings.push(`${contentQuality.duplicateDescriptions.length} nhóm mô tả nguồn bị trùng, cần biên tập riêng theo intent.`);
  if (contentQuality.genericDescriptions.length) warnings.push(`${contentQuality.genericDescriptions.length} sản phẩm có mô tả meta theo mẫu chung, cần biên tập riêng.`);
  const ids = new Set(products.map((product) => product.id));
  const urls = products.map((product) => map[product.id]?.url).filter(Boolean);
  if (urls.length !== products.length) errors.push('Không phải mọi product eligible đều có URL map.');
  if (new Set(urls).size !== urls.length) errors.push('Phát hiện canonical URL trùng.');
  if (manifest.products.length !== products.length) errors.push('Manifest không khớp catalog eligible.');
  if (!report?.continuity) {
    errors.push('Báo cáo data quality thiếu catalog continuity evidence.');
  } else {
    if (report.continuity.currentCount !== products.length) errors.push('Continuity currentCount không khớp catalog eligible.');
    if (report.continuity.previousCount < 0 || report.continuity.removedCount < 0 || report.continuity.addedCount < 0) errors.push('Continuity metrics không hợp lệ.');
    if (report.continuity.overrideUsed && !report.continuity.overrideReason) errors.push('Continuity override thiếu lý do audit.');
    if (!report.continuity.overrideUsed && Object.hasOwn(report.continuity, 'overrideReason')) errors.push('Continuity report không được giữ override reason khi override không dùng.');
  }

  const titles = new Set();
  const descriptions = new Set();
  for (const product of products) {
    if (mode === 'release') {
      try {
        const authorized = applyApprovedContent(product, overrides[product.id], { approvedProductIds, now });
        if (JSON.stringify(product.seoContent) !== JSON.stringify(authorized.seoContent)
          || product.seoDescription !== authorized.seoDescription
          || product.seoTitle && product.seoTitle !== (authorized.seoTitle || buildTitle(authorized))) {
          errors.push(`${product.id}: nội dung editorial chưa có approval hợp lệ trong release output.`);
        }
      } catch (error) { errors.push(`${product.id}: approval release không hợp lệ (${error.code || error.message}).`); }
    }
    const entry = map[product.id];
    if (!entry?.slug || !/^\/san-pham\/[a-z0-9-]+\.html$/.test(entry.url || '')) {
      errors.push(`${product.id}: slug hoặc canonical path không hợp lệ.`);
      continue;
    }
    const pagePath = urlPathToFilesystemPath(entry.url, { root });
    try { await access(pagePath); } catch { errors.push(`${product.id}: thiếu file static ${entry.url}.`); continue; }
    const source = await readFile(pagePath, 'utf8');
    const title = extract(source, /<title>([\s\S]*?)<\/title>/i);
    const description = extract(source, /<meta\s+name=["']description["']\s+content=["']([\s\S]*?)["']\s*\/?\s*>/i);
    const canonical = extract(source, /<link\s+rel=["']canonical["']\s+href=["']([^"']+)["']/i);
    const h1s = source.match(/<h1\b/gi) || [];
    if (!title) errors.push(`${entry.url}: thiếu title.`);
    if (titles.has(title)) errors.push(`${entry.url}: title trùng.`);
    titles.add(title);
    if (!description) errors.push(`${entry.url}: thiếu meta description.`);
    const descriptionIssues = auditMetaDescription(description, product.id);
    if (descriptionIssues.includes('internal_product_id')) errors.push(`${entry.url}: meta description chứa product ID nội bộ.`);
    if (descriptionIssues.includes('truncated_identity_suffix')) errors.push(`${entry.url}: meta description bị cắt rồi ghép identity.`);
    if (descriptionIssues.includes('generic_template')) errors.push(`${entry.url}: meta description quá chung chung.`);
    const normalizedDescription = normalizeMetaDescription(description);
    if (descriptions.has(normalizedDescription)) errors.push(`${entry.url}: meta description trùng.`);
    descriptions.add(normalizedDescription);
    if (/<meta\s+name="robots"\s+content="[^"]*noindex/i.test(source)) errors.push(entry.url + ': noindex trong sitemap.');
    if (canonical !== toAbsoluteProductUrl(entry.slug)) errors.push(`${entry.url}: canonical không khớp map.`);
    if (canonical.includes('github.io')) errors.push(`${entry.url}: canonical dùng GitHub Pages host.`);
    const expectedHeading = product.model && !product.fullName.includes(product.model)
      ? `${product.fullName} ${product.model}`
      : product.fullName;
    const h1 = extract(source, /<h1>([\s\S]*?)<\/h1>/i);
    if (h1s.length !== 1 || h1 !== expectedHeading) errors.push(`${entry.url}: H1 product identity không hợp lệ.`);
    if (!source.includes('lang="vi"') || !source.includes('name="viewport"')) errors.push(`${entry.url}: thiếu raw HTML locale/viewport.`);
    if (!source.includes('id="product-static-data"')) errors.push(`${entry.url}: thiếu payload progressive enhancement.`);
    if (product.model) {
      if (![title, h1, source].every((value) => value.includes(product.model))) errors.push(`${entry.url}: model không hiện diện trong title/H1/body.`);
    }
    let graphs;
    try { graphs = getJsonLd(source); } catch { errors.push(`${entry.url}: JSON-LD không parse được.`); continue; }
    const graph = graphs.flatMap((item) => item?.['@graph'] || []);
    const productSchema = graph.find((item) => item?.['@type'] === 'Product');
    const breadcrumb = graph.find((item) => item?.['@type'] === 'BreadcrumbList');
    if (!productSchema) errors.push(`${entry.url}: thiếu Product schema.`);
    if (productSchema && (productSchema.name !== product.fullName || productSchema.sku !== product.id
      || productSchema.url !== canonical || JSON.stringify(productSchema.image || []) !== JSON.stringify(product.images || []))) {
      errors.push(`${entry.url}: Product identity/image/schema không khớp catalog hiển thị.`);
    }
    const expectedCondition = normalizeProductRecord(product).conditionType;
    const expectedSchemaCondition = expectedCondition === 'new' ? 'https://schema.org/NewCondition'
      : expectedCondition === 'used' ? 'https://schema.org/UsedCondition' : undefined;
    if (product.conditionType !== expectedCondition || productSchema?.itemCondition !== expectedSchemaCondition) {
      errors.push(`${entry.url}: Product.itemCondition không khớp phân loại mới/cũ của nguồn.`);
    }
    if (productSchema?.offers && Object.hasOwn(productSchema.offers, 'availability')) {
      errors.push(`${entry.url}: Offer.availability chưa được nguồn tồn kho xác minh.`);
    }
    if (!breadcrumb) errors.push(`${entry.url}: thiếu Breadcrumb schema.`);
    const visibleProductDescription = extract(source, /class=["']product-seo-description["']>([\s\S]*?)<\/p>/i);
    if (!visibleProductDescription) errors.push(`${entry.url}: thiếu mô tả sản phẩm hiển thị.`);
    else if (!hasProductDescriptionParity(visibleProductDescription, productSchema?.description)) {
      errors.push(`${entry.url}: Product.description không khớp nội dung mô tả hiển thị.`);
    }
    if (product.model && productSchema?.model !== product.model) errors.push(`${entry.url}: schema.model không khớp catalog.`);
    if (JSON.stringify(graph).includes('aggregateRating') || JSON.stringify(graph).includes('reviewCount')) errors.push(`${entry.url}: có rating/review không được xác minh.`);
    const displayedPrice = extract(source, /class=["']product-seo-price["'][^>]*>[\s\S]*?<strong>([\s\S]*?)<\/strong>/i);
    const priceIssues = validatePriceRepresentations({
      sourcePrice: product.price,
      displayPrice: displayedPrice,
      offerPrice: productSchema?.offers?.price,
    });
    if (priceIssues.includes('invalid_source_price')) errors.push(`${entry.url}: giá nguồn sai định dạng.`);
    if (priceIssues.includes('display_price_mismatch')) errors.push(`${entry.url}: giá hiển thị không khớp giá nguồn chuẩn hóa.`);
    if (priceIssues.includes('offer_price_mismatch')) errors.push(`${entry.url}: Offer.price không khớp giá nguồn chuẩn hóa.`);
    if (priceIssues.includes('display_price_without_source')) errors.push(`${entry.url}: hiển thị giá số khi nguồn không có giá hợp lệ.`);
    if (priceIssues.includes('offer_price_without_source')) errors.push(`${entry.url}: có Offer khi nguồn không có giá hợp lệ.`);
    if (productSchema?.offers && productSchema.offers.priceCurrency !== 'VND') errors.push(`${entry.url}: Offer.priceCurrency không phải VND.`);
  }

  const productSitemap = await readFile(join(root, 'sitemap-products.xml'), 'utf8');
  const productLocs = [...productSitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
  const expectedLocs = new Set(products.map((product) => toAbsoluteProductUrl(map[product.id].slug)));
  if (new Set(productLocs).size !== productLocs.length || productLocs.length !== expectedLocs.size || productLocs.some((loc) => !expectedLocs.has(loc))) errors.push('sitemap-products.xml không khớp chính xác canonical products.');
  if (productLocs.some((loc) => loc.includes('product-detail.html') || loc.includes('github.io'))) errors.push('sitemap-products.xml còn legacy/GitHub Pages URL.');
  for (const retired of report?.retired || []) {
    if (!retired?.slug || !retired?.url) { errors.push('Báo cáo retirement thiếu slug hoặc URL.'); continue; }
      const retiredPath = urlPathToFilesystemPath(retired.url, { root });
    try {
      const source = await readFile(retiredPath, 'utf8');
      if (!source.includes('name="robots" content="noindex,follow"')) errors.push(`${retired.url}: archive product phải noindex,follow.`);
      if (productLocs.includes(toAbsoluteProductUrl(retired.slug))) errors.push(`${retired.url}: archive product không được còn trong sitemap.`);
      if (map[retired.id]) errors.push(`${retired.url}: archive product không được còn trong runtime URL map.`);
    } catch { errors.push(`${retired.url}: thiếu static archive page cho product retired.`); }
  }

  const indexPages = [];
  for (let page = 1; ; page += 1) {
    const path = page === 1 ? join(productDirectory, 'index.html') : join(productDirectory, `trang-${page}.html`);
    try { await access(path); indexPages.push(await readFile(path, 'utf8')); } catch { break; }
  }
  if (!indexPages.length) errors.push('Thiếu static product index.');
  const indexLinks = new Set(indexPages.flatMap((source) => [...source.matchAll(/href=["'](\/san-pham\/[a-z0-9-]+\.html)["']/g)].map((match) => match[1])));
  for (const url of urls) if (!indexLinks.has(url)) errors.push(`${url}: orphan, không có link từ static product index.`);
  if (indexPages.some((source) => source.includes('product-detail.html?id='))) errors.push('Static product index còn link legacy query URL.');

  const sitemapIndex = await readFile(join(root, 'sitemap.xml'), 'utf8');
  if (!sitemapIndex.includes(`${SITE_ORIGIN}/sitemap-product-hubs.xml`)) errors.push('sitemap.xml chưa chứa sitemap-product-hubs.xml.');
  const runtimeMap = await readFile(join(root, 'product-url-map.js'), 'utf8');
  if (!runtimeMap.includes('AnhMinhProductUrlMap') || runtimeMap.includes('sb_secret_')) errors.push('Runtime product URL map thiếu hoặc lộ secret.');
  if (manifest.version === 2) {
    const payload = runtimeMap.match(/Object\.freeze\(([\s\S]+)\);/)?.[1];
    if (!payload || JSON.stringify(JSON.parse(payload)) !== JSON.stringify(map)) errors.push('Runtime map mismatch.');
  }
  if (ids.size !== products.length) errors.push('Catalog SEO có product ID trùng.');
  if (warnings.length) console.warn(`SEO V5 product warnings: ${warnings.join(' | ')}`);
  return errors;
};

const escapeForSearch = (value = '') => String(value).replace(/[&<>'"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[char]);

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const result = await validateProductSeo();
  if (result.length) {
    console.error(`SEO V5 product validation FAIL (${result.length} lỗi):\n${result.map((error) => `- ${error}`).join('\n')}`);
    process.exitCode = 1;
  } else {
    console.log('SEO V5 product validation PASS: static pages, schema, sitemap và crawl links hợp lệ.');
  }
}
