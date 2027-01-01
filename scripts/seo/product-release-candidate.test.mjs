import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { normalizeProductRecord } from './product-source.mjs';
import { contentSourceHash } from './product-content.mjs';
import { repositoryRoot } from './product-seo-utils.mjs';
import { validateProductSeo } from './validate-product-seo.mjs';
import { createWritePlan } from './generate-product-pages.mjs';
import * as generator from './generate-product-pages.mjs';

const load = () => import('./generate-product-release-candidate.mjs');
const now = new Date('2026-11-13T12:00:00Z');
const make = (size, type = 'Tivi mới') => normalizeProductRecord({
  id: `fixture-qa${size}test-${size}-inch`, brand: 'Fixture', model: `QA${size}TEST`, size: `${size} inch`,
  fullName: `Fixture QA${size}TEST ${size} inch`, type, price: '10.000.000',
  description: `Fixture QA${size}TEST has a ${size} inch screen. This text is synthetic test data, never a storefront product.`,
  updatedAt: '2026-11-12T00:00:00Z',
});
const products = [make(43), make(55), make(65, 'Tivi cũ')];
const map = Object.fromEntries(products.map((p) => [p.id, { slug: `fixture-${p.model.toLowerCase()}`, url: `/san-pham/fixture-${p.model.toLowerCase()}.html` }]));
const manifest = { products: products.map((p) => ({ id: p.id, ...map[p.id] })) };
const source = { kind: 'test_fixture', verified: true, reference: 'https://fixture.example.test/catalog', observedAt: now.toISOString() };
const emptyPackage = { version: 1, entries: [] };
const fixtureArgs = { products, urlMap: map, previousManifest: manifest, source, candidatePackage: emptyPackage, now };

test('valid fixture generates complete isolated pages and is never labelled a real release candidate', async () => {
  const { generateIsolatedReleaseCandidate } = await load();
  const result = await generateIsolatedReleaseCandidate(fixtureArgs);
  assert.equal(result.status, 'FIXTURE_QA_PASS');
  assert.deepEqual(result.validatorErrors, []);
  assert.equal(result.productCount, products.length);
  assert.notEqual(result.outputRoot, repositoryRoot);
  const guideLanding = await readFile(join(result.outputRoot, 'cam-nang/index.html'), 'utf8');
  assert.match(guideLanding, /href="https:\/\/www\.anhminhstore\.io\.vn\/cam-nang\/"/);
  const html = await readFile(join(result.outputRoot, map[products[2].id].url.slice(1)), 'utf8');
  assert.ok(html.includes('https://schema.org/UsedCondition'));
  assert.equal(html.includes('https://schema.org/InStock'), false);
});

test('local 107-product snapshot blocks release, preserves every URL and emits no release HTML', async () => {
  const { generateIsolatedReleaseCandidate } = await load();
  const read = async (name) => JSON.parse(await readFile(join(repositoryRoot, 'data/seo', name), 'utf8'));
  const [catalog, urlMap, candidatePackage] = await Promise.all([
    read('products.generated.json'), read('product-url-map.generated.json'),
    process.env.SEO_TEST_CANDIDATES
      ? readFile(process.env.SEO_TEST_CANDIDATES, 'utf8').then(JSON.parse)
      : emptyPackage,
  ]);
  // This regression replays the archived release, not the latest dynamic manifest.
  const previousManifest = { products: Object.entries(urlMap).map(([id, entry]) => ({ id, ...entry })) };
  const before = JSON.stringify({ catalog, urlMap, previousManifest, candidatePackage });
  const result = await generateIsolatedReleaseCandidate({
    products: catalog.products, urlMap, previousManifest, candidatePackage, now,
    source: { kind: 'local_snapshot', verified: false, reference: 'local snapshot', observedAt: now.toISOString() },
  });
  assert.equal(result.status, 'BLOCKED');
  assert.equal(result.expectedUrls.length, 107);
  assert.equal(result.generatedHtmlFiles, 0);
  assert.ok(result.issues.some((x) => x.errorCode === 'PRICE_REQUIRES_OWNER_CONFIRMATION'));
  assert.ok(result.issues.some((x) => x.errorCode === 'SIZE_CONFLICT'));
  assert.equal((await readdir(result.outputRoot)).some((p) => p.endsWith('.html') || p === 'san-pham'), false);
  assert.equal(JSON.stringify({ catalog, urlMap, previousManifest, candidatePackage }), before);
});

test('release strips editorial fields carried in a source snapshot', async () => {
  const { generateIsolatedReleaseCandidate } = await load();
  const contaminated = products.map((p) => ({ ...p, seoTitle: 'INJECTED DRAFT', seoDescription: 'INJECTED DRAFT', seoContent: { status: 'approved', introduction: 'INJECTED DRAFT' } }));
  const result = await generateIsolatedReleaseCandidate({ ...fixtureArgs, products: contaminated });
  assert.equal(result.status, 'FIXTURE_QA_PASS');
  const html = await readFile(join(result.outputRoot, map[products[0].id].url.slice(1)), 'utf8');
  assert.equal(html.includes('INJECTED DRAFT'), false);
});

test('missing stable product blocks the whole batch instead of removing its URL', async () => {
  const { generateIsolatedReleaseCandidate } = await load();
  const result = await generateIsolatedReleaseCandidate({ ...fixtureArgs, products: products.slice(1) });
  assert.equal(result.status, 'BLOCKED');
  assert.equal(result.expectedUrls.length, 3);
  assert.equal(result.generatedHtmlFiles, 0);
  assert.ok(result.issues.some((x) => x.errorCode === 'STABLE_PRODUCT_MISSING'));
});

test('post-generation link validation blocks approved copy that points to a missing page', async () => {
  const { generateIsolatedReleaseCandidate } = await load();
  const p = products[0];
  const content = {
    productId: p.id, status: 'approved', sourceHash: contentSourceHash(p),
    sourceReferences: ['https://manufacturer.example.test/qa43test'], provenance: 'Fixture facts',
    approvedBy: 'fixture owner', approvalReference: 'fixture:approval', version: 1, lastReviewedAt: '2026-11-12',
    introduction: 'Approved fixture introduction.', internalLinks: [{ label: 'Missing page', href: '/missing-fixture-page.html' }],
  };
  const result = await generateIsolatedReleaseCandidate({
    ...fixtureArgs, overrides: { [p.id]: { content } }, approvedProductIds: [p.id],
  });
  assert.equal(result.status, 'BLOCKED');
  assert.ok(result.validatorErrors.some((x) => x.includes('missing-fixture-page')));
});

test('output validator catches price, identity, condition, availability and review tampering', async () => {
  const { generateIsolatedReleaseCandidate } = await load();
  const result = await generateIsolatedReleaseCandidate(fixtureArgs);
  const p = products[2];
  const path = join(result.outputRoot, map[p.id].url.slice(1));
  const html = await readFile(path, 'utf8');
  const encoded = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/u)[1];
  const schema = JSON.parse(encoded);
  const node = schema['@graph'].find((entry) => entry['@type'] === 'Product');
  node.name = 'Wrong product';
  node.offers.price = 1;
  node.offers.availability = 'https://schema.org/InStock';
  node.itemCondition = 'https://schema.org/NewCondition';
  node.aggregateRating = { ratingValue: 5, reviewCount: 999 };
  await writeFile(path, html.replace(encoded, JSON.stringify(schema)), 'utf8');
  const errors = await validateProductSeo({ root: result.outputRoot, mode: 'release', now });
  for (const code of ['identity/image', 'Offer.price', 'itemCondition', 'availability', 'rating/review']) {
    assert.ok(errors.some((error) => error.includes(code)), `missing detection: ${code}`);
  }
});

test('hub renderer does not display malformed source price and preflight reports all defects', () => {
  const bad = { ...products[0], price: '11.640.00', size: '55 inch' };
  const plan = createWritePlan([bad], structuredClone(map));
  assert.equal([...plan.files.values()].some((text) => text.includes('11.640.00')), false);
  assert.throws(() => generator.assertCatalogGenerationSafe([bad]), (error) => (
    error.issues.some((issue) => issue.errorCode === 'SIZE_CONFLICT')
    && error.issues.some((issue) => issue.errorCode === 'PRICE_REQUIRES_OWNER_CONFIRMATION')
  ));
});

test('existing URL cannot be changed by a slug override', () => {
  assert.equal(typeof generator.buildMap, 'function');
  assert.throws(() => generator.buildMap(products, structuredClone(map), { [products[0].id]: { slug: 'changed-url' } }), /stable URL/iu);
});
