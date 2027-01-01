import { access, copyFile, mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createArtifactPlan, createWritePlan } from './generate-product-pages.mjs';
import { applyApprovedContent, parseApprovedProductIds } from './product-content.mjs';
import { evaluateContentRelease } from './product-content-candidates.mjs';
import { auditProductIntegrity } from './product-integrity.mjs';
import { isIndexableProduct, normalizeProductRecord } from './product-source.mjs';
import { dataDirectory, filesystemPathToUrlPath, readJson, repositoryRoot, SITE_ORIGIN, urlPathToFilesystemPath } from './product-seo-utils.mjs';
import { validateProductSeo } from './validate-product-seo.mjs';

const finding = (productId, errorCode, evidence, suggestedAction, ownerApprovalRequired = true) => ({
  productId, severity: 'BLOCKER', errorCode, source: 'release preflight', evidence, suggestedAction, ownerApprovalRequired,
});
const deduplicate = (issues) => [...new Map(issues.map((issue) => [JSON.stringify(issue), issue])).values()];

export const prepareReleaseCatalog = ({
  products, urlMap, previousManifest, source, overrides = {}, approvedProductIds = [], candidatePackage, now = new Date(),
}) => {
  const sourceAudit = auditProductIntegrity(products, { source, urlMap, previousManifest, now });
  const issues = [...sourceAudit.issues];
  const preparedProducts = products.map((record) => {
    const product = normalizeProductRecord(record);
    if (!isIndexableProduct(product)) issues.push(finding(product.id, 'STABLE_PRODUCT_NOT_ELIGIBLE', { isActive: product.isActive, stockStatus: product.stockStatus }, 'Dừng batch để owner xử lý trạng thái; không âm thầm loại URL khỏi sitemap.'));
    try { return applyApprovedContent(product, overrides[product.id], { approvedProductIds, now }); }
    catch (error) {
      issues.push(finding(product.id, 'CONTENT_APPROVAL_INVALID', { issues: error.issues || [error.message] }, 'Owner rà soát đúng SKU, fingerprint, evidence và thời hạn duyệt.'));
      return product;
    }
  });
  const preparedAudit = auditProductIntegrity(preparedProducts, {
    source, urlMap, previousManifest, now, checkFreshness: false, includeContent: true,
  });
  issues.push(...preparedAudit.issues);
  const contentGate = evaluateContentRelease({ products: preparedProducts, urlMap, candidatePackage, overrides, approvedProductIds, now });
  for (const error of contentGate.errors) {
    const id = error.slice(0, error.indexOf(':')) || 'catalog';
    const code = error.includes('unresolved_content_review') ? 'CONTENT_EVIDENCE_INSUFFICIENT'
      : error.includes('not_owner_approved') ? 'CONTENT_APPROVAL_REQUIRED' : 'CONTENT_APPROVAL_INVALID';
    issues.push(finding(id, code, { error }, 'Giữ candidate ở DRAFT/NEEDS_CONTENT_REVIEW cho tới khi có approval hợp lệ.'));
  }
  const uniqueIssues = deduplicate(issues);
  return { products: preparedProducts, issues: uniqueIssues, releaseAllowed: !uniqueIssues.some((issue) => issue.severity === 'BLOCKER') };
};

const validateGeneratedLinks = async (root, filePaths) => {
  const errors = [];
  const checked = new Set();
  for (const relativePath of filePaths) {
    const html = await readFile(urlPathToFilesystemPath(relativePath, { root }), 'utf8');
    for (const [, href] of html.matchAll(/<a\b[^>]*\bhref=["']([^"']+)["']/giu)) {
      const url = new URL(href.replace(/&amp;/gu, '&'), `${SITE_ORIGIN}${relativePath}`);
      if (url.origin !== SITE_ORIGIN || checked.has(url.pathname)) continue;
      checked.add(url.pathname);
      const path = url.pathname.endsWith('/') ? `${url.pathname}index.html` : url.pathname;
      try { await access(urlPathToFilesystemPath(path, { root })); }
      catch { errors.push(`${relativePath}: broken internal link ${url.pathname}`); }
    }
  }
  return errors;
};

export const generateIsolatedReleaseCandidate = async (args) => {
  const { products, urlMap, previousManifest, source, overrides = {}, approvedProductIds = [], now = new Date() } = args;
  const prepared = prepareReleaseCatalog(args);
  const map = structuredClone(urlMap);
  const expectedById = new Map((previousManifest.products || []).map((entry) => [entry.id, { id: entry.id, slug: entry.slug, url: entry.url }]));
  for (const product of products) if (!expectedById.has(product.id)) expectedById.set(product.id, { id: product.id, ...map[product.id] });
  const expectedUrls = [...expectedById.values()];
  const outputRoot = await mkdtemp(join(tmpdir(), 'anhminh-seo-v5-release-attempt-'));
  let validatorErrors = [];
  let generatedHtmlFiles = 0;

  if (prepared.releaseAllowed) {
    const plan = createWritePlan(prepared.products, map);
    const artifacts = createArtifactPlan({
      allProducts: prepared.products, eligible: prepared.products, map,
      continuity: { currentCount: products.length, previousCount: previousManifest.products.length, addedCount: 0, removedCount: 0, overrideUsed: false },
      retired: [], dataWarnings: { integrityIssues: prepared.issues, sourceProvenance: source, releaseMode: true }, files: plan.files,
    });
    for (const [filePath, text] of [...plan.files, ...artifacts.files]) {
      const outputPath = urlPathToFilesystemPath(filesystemPathToUrlPath(filePath), { root: outputRoot });
      await mkdir(dirname(outputPath), { recursive: true });
      await writeFile(outputPath, text, 'utf8');
    }
    const supportFiles = new Set([
      'sitemap.xml', 'sitemap-static.xml', 'index.html', 'lien-he.html', 'tivi-cu-da-nang.html', 'sua-tivi.html',
      'other-products.html', 'san-pham-gia-dinh.html',
      'cam-nang/index.html', 'cam-nang/index.json', 'cam-nang/search.json',
      'assets/guides/guides.css', 'assets/guides/store.mjs', 'assets/guides/view.mjs', 'assets/guides/content.mjs',
      'styles.css', 'product-static.css', 'product-detail.js', 'product-static.js',
      'assets/v3/storefront.css', 'assets/v3/review.css', 'assets/v3/interactions.js',
      'assets/v3/product-card.js', 'assets/v3/branding/anh-minh.webp',
    ]);
    const staticSitemap = await readFile(join(repositoryRoot, 'sitemap-static.xml'), 'utf8');
    for (const [, loc] of staticSitemap.matchAll(/<loc>([^<]+)<\/loc>/gu)) {
      const url = new URL(loc);
      if (url.origin === SITE_ORIGIN) supportFiles.add(url.pathname === '/' ? 'index.html' : url.pathname.slice(1));
    }
    for (const file of supportFiles) {
      const target = urlPathToFilesystemPath(`/${file}`, { root: outputRoot });
      await mkdir(dirname(target), { recursive: true });
      await copyFile(urlPathToFilesystemPath(`/${file}`), target);
    }
    generatedHtmlFiles = plan.files.size;
    validatorErrors = await validateProductSeo({ root: outputRoot, mode: 'release', overrides, approvedProductIds, now });
    validatorErrors.push(...await validateGeneratedLinks(outputRoot, [...plan.files.keys()].map((path) => filesystemPathToUrlPath(path))));
    for (const error of validatorErrors) prepared.issues.push(finding('catalog', 'OUTPUT_VALIDATION_FAILED', { error }, 'Sửa generator hoặc nguồn tương ứng; không phát hành output lỗi.', false));
  }

  const status = !prepared.releaseAllowed || validatorErrors.length ? 'BLOCKED'
    : source.kind === 'test_fixture' ? 'FIXTURE_QA_PASS' : 'RELEASE_CANDIDATE';
  const report = {
    status, mode: 'RELEASE', outputRoot, source, productCount: products.length,
    expectedUrls, generatedHtmlFiles, validatorErrorCount: validatorErrors.length, validatorErrors,
    counts: Object.fromEntries(['BLOCKER', 'WARNING', 'INFO'].map((severity) => [severity, prepared.issues.filter((issue) => issue.severity === severity).length])),
    issues: prepared.issues,
    releaseValidator: prepared.releaseAllowed ? 'EXECUTED' : 'NOT_RUN_PREFLIGHT_BLOCKED',
    riskHandling: 'Block the entire release batch and preserve the complete expected-URL ledger; no partial sitemap, deletion, placeholder, noindex or redirect policy is applied to production.',
  };
  await writeFile(join(outputRoot, 'release-integrity-report.json'), `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  await writeFile(join(outputRoot, 'expected-product-urls.json'), `${JSON.stringify(expectedUrls, null, 2)}\n`, 'utf8');
  return report;
};

export const runLocalReleaseAttempt = async () => {
  const [catalog, urlMap, previousManifest, candidatePackage, overrides] = await Promise.all([
    readJson(join(dataDirectory, 'products.generated.json'), null),
    readJson(join(dataDirectory, 'product-url-map.generated.json'), null),
    readJson(join(dataDirectory, 'generated-products-manifest.json'), null),
    readJson(join(dataDirectory, 'product-content-candidates.json'), null),
    readJson(join(dataDirectory, 'product-overrides.json'), {}),
  ]);
  if (!Array.isArray(catalog?.products) || !urlMap || !Array.isArray(previousManifest?.products)) throw new Error('Thiếu source snapshot/map/manifest; không tạo release từ dữ liệu thiếu.');
  const now = new Date();
  const result = await generateIsolatedReleaseCandidate({
    products: catalog.products, urlMap, previousManifest, candidatePackage, overrides,
    approvedProductIds: parseApprovedProductIds(process.env.SEO_V5_APPROVED_CONTENT_IDS), now,
    source: { kind: 'local_snapshot', reference: 'data/seo/products.generated.json', verified: false, observedAt: now.toISOString() },
  });
  console.log(JSON.stringify({ outputRoot: result.outputRoot, status: result.status, productCount: result.productCount,
    expectedUrls: result.expectedUrls.length, generatedHtmlFiles: result.generatedHtmlFiles,
    counts: result.counts, validatorErrorCount: result.validatorErrorCount, releaseValidator: result.releaseValidator }, null, 2));
  return result;
};

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  runLocalReleaseAttempt().then((report) => { if (report.status === 'BLOCKED') process.exitCode = 1; })
    .catch((error) => { console.error(`Release candidate FAIL: ${error.message}`); process.exitCode = 1; });
}
