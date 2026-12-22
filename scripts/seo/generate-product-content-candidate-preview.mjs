import { copyFile, mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { auditProductQuality } from './product-quality.mjs';
import { auditProductContent } from './product-content.mjs';
import {
  normalizePrice,
  normalizeProductRecord,
  isIndexableProduct,
} from './product-source.mjs';
import { createArtifactPlan, createWritePlan } from './generate-product-pages.mjs';
import {
  applyDraftContentCandidates,
  evaluateContentRelease,
  renderContentCandidateApprovalMarkdown,
  validateContentCandidatePackage,
} from './product-content-candidates.mjs';
import { validateProductSeo } from './validate-product-seo.mjs';
import { dataDirectory, isFilesystemPathWithin, readJson, repositoryRoot } from './product-seo-utils.mjs';

const readSourceProducts = async () => {
  const snapshot = await readJson(join(dataDirectory, 'products.generated.json'), null);
  if (!Array.isArray(snapshot?.products)) throw new Error('Thiếu local catalog snapshot; không gọi Supabase fallback.');
  return snapshot.products.map((record) => ({
    ...normalizeProductRecord(record),
    ...(record.seoTitle ? { seoTitle: record.seoTitle } : {}),
    ...(record.seoDescription ? { seoDescription: record.seoDescription } : {}),
    ...(record.seoContent ? { seoContent: structuredClone(record.seoContent) } : {}),
  }));
};

const getDataBlockers = (products, quality) => {
  const blockers = quality.identityIssues.map((issue) => issue.code === 'size_conflict'
    ? `${issue.productId}: xung đột kích thước ${issue.sizes.join('/') } inch cần owner xác nhận.`
    : `${issue.productId}: xung đột model (${(issue.evidence || []).map((claim) => `${claim.source}=${claim.model}`).join('; ')}) cần owner xác nhận.`);
  for (const product of products) {
    if (normalizePrice(product.price).status === 'invalid') blockers.push(`${product.id}: giá nguồn sai định dạng.`);
    if (normalizePrice(product.oldPrice).status === 'invalid') blockers.push(`${product.id}: giá cũ nguồn sai định dạng.`);
  }
  return blockers;
};

const mapOutputPath = (sourcePath, outputRoot) => {
  const source = resolve(sourcePath);
  if (!isFilesystemPathWithin(repositoryRoot, source)) throw new Error(`Output nguồn nằm ngoài repository: ${sourcePath}`);
  const relativePath = relative(repositoryRoot, source);
  const target = resolve(outputRoot, relativePath);
  const targetRelative = relative(outputRoot, target);
  if (targetRelative === '..' || targetRelative.startsWith(`..${sep}`) || isAbsolute(targetRelative)) {
    throw new Error(`Output candidate vượt thư mục tạm: ${sourcePath}`);
  }
  return target;
};

export const runContentCandidatePreview = async () => {
  const sourceProducts = await readSourceProducts();
  const urlMap = await readJson(join(dataDirectory, 'product-url-map.generated.json'), null);
  const previousManifest = await readJson(join(dataDirectory, 'generated-products-manifest.json'), null);
  const candidatePackage = await readJson(join(dataDirectory, 'product-content-candidates.json'), null);
  if (!urlMap || !Array.isArray(previousManifest?.products)) throw new Error('Thiếu URL map hoặc manifest local; không tự tạo URL mới.');

  const candidateValidation = validateContentCandidatePackage({ products: sourceProducts, urlMap, candidatePackage });
  if (candidateValidation.status !== 'PASS') {
    throw new Error(`Candidate package không hợp lệ:\n${candidateValidation.errors.join('\n')}`);
  }

  const previousById = new Map(previousManifest.products.map((entry) => [entry.id, entry]));
  const candidateProducts = applyDraftContentCandidates(sourceProducts, candidatePackage);
  const eligible = candidateProducts.filter(isIndexableProduct);
  const eligibleIds = new Set(eligible.map((product) => product.id));
  if (eligible.length !== sourceProducts.length || eligibleIds.size !== sourceProducts.length) {
    throw new Error('Candidate preview làm thay đổi tập product eligible; dừng trước khi ghi output.');
  }
  for (const product of eligible) {
    const current = urlMap[product.id];
    const previous = previousById.get(product.id);
    if (!current?.slug || !current?.url || current.slug !== previous?.slug || current.url !== previous?.url) {
      throw new Error(`${product.id}: URL/slug khác manifest hiện có; dừng để giữ stable URLs.`);
    }
  }

  const eligibleById = new Set(eligible.map((product) => product.id));
  const retired = previousManifest.products
    .filter((entry) => entry?.id && entry?.slug && !eligibleById.has(entry.id));
  if (retired.length) throw new Error(`Snapshot hiện thiếu ${retired.length} product từ manifest; không tạo archive trong preview.`);

  const continuity = {
    currentCount: eligible.length,
    previousCount: previousManifest.products.length,
    addedCount: 0,
    removedCount: 0,
    overrideUsed: false,
  };
  const { files: pageFiles, pageCount, brandHubCount, sizeHubCount, typeHubCount } = createWritePlan(eligible, urlMap);
  const sourceContentAudit = auditProductContent(sourceProducts);
  const quality = auditProductQuality(sourceProducts);
  const unresolvedCandidateIds = candidatePackage.entries
    .filter((entry) => entry.ownerReviewStatus === 'NEEDS_CONTENT_REVIEW')
    .map((entry) => entry.productId);
  const dataWarnings = {
    missingBrand: eligible.filter((product) => !product.brand).map((product) => product.id),
    missingModel: eligible.filter((product) => !product.model).map((product) => product.id),
    missingImage: eligible.filter((product) => !product.images.length).map((product) => product.id),
    missingPrice: eligible.filter((product) => ['missing', 'contact'].includes(product.priceStatus)).map((product) => product.id),
    missingDescription: sourceContentAudit.missingDescription,
    needsContentReview: sourceContentAudit.needsContentReview,
    genericMetaDescriptions: sourceContentAudit.genericDescriptions,
    duplicateDescriptions: sourceContentAudit.duplicateDescriptions,
    legacyDescriptionArtifacts: sourceContentAudit.legacyArtifacts,
    pendingEditorialContent: candidatePackage.entries.map((entry) => ({
      productId: entry.productId,
      status: entry.ownerReviewStatus,
      reason: entry.reasonForChange,
    })),
    unresolvedCandidateContent: unresolvedCandidateIds,
    imageIdentityReview: quality.images,
    skipped: [],
    candidatePreview: {
      source: 'local checked-in catalog snapshot; no live Supabase read',
      packageVersion: candidatePackage.version,
      draftAppliedInTemporaryOutput: candidateValidation.draftCount,
      needsContentReview: candidateValidation.needsReviewCount,
      approvalsGranted: 0,
    },
  };

  const artifactPlan = createArtifactPlan({
    allProducts: sourceProducts,
    eligible,
    map: urlMap,
    continuity,
    retired,
    dataWarnings,
    files: pageFiles,
  });
  const outputRoot = await mkdtemp(join(tmpdir(), 'anhminh-seo-v5-content-candidate-'));
  const plannedFiles = new Map([...pageFiles, ...artifactPlan.files]);
  for (const [sourcePath, content] of plannedFiles) {
    const outputPath = mapOutputPath(sourcePath, outputRoot);
    await mkdir(dirname(outputPath), { recursive: true });
    await writeFile(outputPath, content, 'utf8');
  }
  await copyFile(join(repositoryRoot, 'sitemap.xml'), join(outputRoot, 'sitemap.xml'));

  const validatorErrors = await validateProductSeo({ root: outputRoot });
  const dataBlockers = getDataBlockers(sourceProducts, quality);
  const releaseGate = evaluateContentRelease({
    candidatePackage,
    products: sourceProducts,
    urlMap,
    approvedProductIds: [],
    dataBlockers,
    validatorErrors,
  });
  const stableUrlsPreserved = eligible.every((product) => (
    artifactPlan.runtimeMap[product.id]?.url === urlMap[product.id]?.url
  ));
  const summary = {
    outputRoot,
    source: 'local catalog snapshot only; Supabase was not queried',
    products: sourceProducts.length,
    candidateValidation,
    draftCandidates: candidateValidation.draftCount,
    unresolvedCandidates: candidateValidation.needsReviewCount,
    stableProductUrlsPreserved: stableUrlsPreserved,
    htmlFiles: pageFiles.size,
    artifacts: artifactPlan.files.size + 1,
    pageCount,
    brandHubCount,
    sizeHubCount,
    typeHubCount,
    validatorErrorCount: validatorErrors.length,
    validatorErrors,
    dataBlockers,
    releaseGate,
  };
  if (!stableUrlsPreserved) throw new Error('URL map changed in candidate preview.');
  await writeFile(join(outputRoot, 'candidate-validation-summary.json'), `${JSON.stringify(summary, null, 2)}\n`, 'utf8');

  const approvalDocPath = join(repositoryRoot, 'docs', 'seo', 'SEO_V5_CONTENT_APPROVAL_PACKAGE.md');
  await writeFile(approvalDocPath, renderContentCandidateApprovalMarkdown(candidatePackage), 'utf8');
  console.log(JSON.stringify({ ...summary, approvalDocPath }, null, 2));
  return summary;
};

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  runContentCandidatePreview().catch((error) => {
    console.error(`SEO V5 candidate preview FAIL: ${error.message}`);
    process.exitCode = 1;
  });
}
