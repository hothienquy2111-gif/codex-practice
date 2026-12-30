import test from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { repositoryRoot, SITE_ORIGIN, stableHash } from './product-seo-utils.mjs';
import { validateProductSeo } from './validate-product-seo.mjs';

test('scheduled sync evolves independently of the pinned V3 release', async t => {
  const root = await mkdtemp(join(tmpdir(), 'seo-sync-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const read = path => readFile(join(root, path), 'utf8');
  const json = async name => JSON.parse(await read('data/seo/' + name + '.json'));
  const map = () => json('product-url-map.current');
  const page = async id => read((await map())[id].url);
  const urls = async () => [...(await read('sitemap-products.xml')).matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  const fingerprint = async () => {
    const hashes = {};
    for (const path of (await readdir(root, { recursive: true })).sort()) {
      if (/\.(html|json|js|xml)$/.test(path)) hashes[path] = stableHash(await read(path));
    }
    return stableHash(hashes);
  };
  for (const path of ['scripts/seo', 'scripts/v3/shell.mjs', 'assets/v3/product-card.js', 'assets/v3/appliances.js', 'index.html', 'sitemap.xml',
    'data/seo/products.generated.json', 'data/seo/products.release-v3.json', 'data/seo/product-url-map.generated.json']) {
    await cp(join(repositoryRoot, path), join(root, path), { recursive: true });
  }
  const pinned = await json('product-url-map.generated');
  const pinnedManifest = Object.entries(pinned).map(([id, entry]) => ({ id, ...entry }));
  await writeFile(join(root, 'data/seo/generated-products-manifest.json'), JSON.stringify({ version: 1, products: pinnedManifest }));
  await writeFile(join(root, 'supabase-config.js'),
    'const SUPABASE_URL="https://fixture.supabase.co";const SUPABASE_PUBLISHABLE_KEY="sb_publishable_fixture";');
  const rows = (await json('products.release-v3')).products.map(p => ({ ...p, is_active: true, full_name: p.fullName }));
  const { runGeneration } = await import(pathToFileURL(join(root, 'scripts/seo/generate-product-pages.mjs')));
  let extra = 0;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url.host, 'fixture.supabase.co');
    assert.equal(options.method || 'GET', 'GET');
    const start = Number(options.headers.Range.split('-')[0]);
    const part = rows.slice(start, start + 100);
    return Response.json(part, { headers: { 'Content-Range': start + '-' + (start + part.length - 1) + '/' + (rows.length + extra) } });
  });
  const target = rows.find(p => p.model === '40A4Q');
  const original = structuredClone(rows);
  const fixture = n => ({
    id: 'fixture-' + n, model: 'FIX-' + n, full_name: 'Tivi 55 inch FIX-' + n, brand: 'Fixture',
    type: 'Tivi mới', size: '55 inch', price: '8.200.000', is_active: true,
    images: ['https://example.org/product.webp'], description: 'Tivi FIX-' + n + ' 55 inch.',
    updated_at: '2025-01-01T00:00:00Z',
  });
  await t.test('01: unchanged release input generates and validates all stable URLs', async () => {
    await runGeneration();
    assert.deepEqual(await map(), pinned);
    assert.deepEqual(await validateProductSeo({ root }), []);
  });
  await t.test('02: Hisense price changes without refreshing history', async () => {
    target.price = '3.123.000';
    target.old_price = '3.500.000';
    target.price_reference = {kind:'market',checked:new Date().toISOString().slice(0,10),source:'https://example.org/not-public'};
    await runGeneration();
    assert.match(await page(target.id), /3\.123\.000/);
    const html = await page(target.id);
    assert.match(html, /am-discount">-11%/);
    assert.match(html, /"price":\s*3123000\b/);
    assert.doesNotMatch(html, /not-public|"price":\s*3500000\b/);
    delete target.price_reference;
    delete target.old_price;
    assert.deepEqual((await json('products.release-v3')).products.map(p => p.price), original.map(p => p.price));
  });
  await t.test('03: simultaneous changes propagate to linked cards', async () => {
    rows[0].price = '1.111.111';
    rows[1].price = '1.222.222';
    await runGeneration();
    const hub = await read('san-pham/index.html');
    assert.match(hub, /1\.111\.111/);
    assert.match(hub, /1\.222\.222/);
    assert.deepEqual(await validateProductSeo({ root }), []);
  });
  await t.test('04: new TV creates a linked static product', async () => {
    rows.push(fixture(0));
    await runGeneration();
    assert.match(await page('fixture-0'), /FIX-0/);
    rows.push({ ...target, id: 'new-id-same-model' });
    await assert.rejects(runGeneration, /Duplicate brand\/model/);
    rows.pop();
    assert.deepEqual(await validateProductSeo({ root }), []);
  });
  await t.test('05: washer and refrigerator have no TV size hubs or TV warranty', async () => {
    for (const [type, size] of [['Máy giặt', '10 kg'], ['Tủ lạnh', '400 lít']]) {
      for (let i = 0; i < 3; i++) {
        const p = fixture(rows.length);
        rows.push({ ...p, category: 'san-pham-gia-dinh', type, subcategory: type==='Máy giặt'?'may-giat':'tu-lanh', size,
          full_name: type + ' ' + p.model, description: type + ' ' + size + ' ' + p.model });
      }
    const last = rows.at(-1);
    last.full_name += 'X';
    await assert.rejects(runGeneration, /Appliance model missing/);
    last.full_name = last.full_name.slice(0,-1);
    last.test_only = true;
    await assert.rejects(runGeneration, /Test product/);
    delete last.test_only;
    }
    await runGeneration();
    assert.doesNotMatch(await read('sitemap-product-hubs.xml'), /10-kg|400-lit/);
    for (const p of rows.slice(-6)) {
      assert.doesNotMatch(await page(p.id), /<dt>Bảo hành|Bảo hành 2 năm/);
      assert.ok(!(await read('tivi/tivi-moi.html')).includes((await map())[p.id].url));
    }
  });
  await t.test('06: new brand, used product, correct condition', async () => {
    rows.push({ ...fixture(1), brand: 'Another', type: 'Tivi cũ' });
    await runGeneration();
    assert.match(await page('fixture-1'), /schema.org\/UsedCondition/);
  });
  await t.test('07: paginated catalog beyond 500, with no release size cap', async () => {
    while (rows.length < 501) rows.push(fixture(rows.length));
    await runGeneration();
    assert.equal((await urls()).length, rows.length);
    assert.deepEqual(await validateProductSeo({ root }), []);
  });
  await t.test('08: existing canonicals are unchanged after growth', async () => {
    const next = await map();
    for (const [id, entry] of Object.entries(pinned)) assert.deepEqual(next[id], entry);
  });
  await t.test('09: no duplicate sitemap entries', async () => {
    assert.equal(new Set(await urls()).size, rows.length);
  });
  await t.test('10: source price equals visible price and Offer', async () => {
    const html = await page(target.id);
    assert.ok(html.includes(target.price));
    assert.match(html, /"price":3123000/);
    assert.doesNotMatch(html, /"availability"|"review"|"shippingDetails"|"hasMerchantReturnPolicy"|"aggregateRating"/);
  });
  await t.test('11: retirement is noindex, reserves the slug and supports restoration', async () => {
    const removed = rows.pop();
    const path = (await map())[removed.id].url;
    await runGeneration();
    assert.ok(!(await urls()).includes(SITE_ORIGIN + path));
    assert.equal((await map())[removed.id], undefined);
    assert.match(await read(path), /noindex,follow/);
    rows.push({ ...removed, full_name: removed.full_name + ' UHD' });
    await runGeneration();
    assert.equal((await map())[removed.id].url, path);
  });
  await t.test('12: partial fetch, bad identity, duplicate ID and malformed price never replace output', async () => {
    const before = await fingerprint();
    extra = 1;
    await assert.rejects(runGeneration, /thiếu trang|incomplete/);
    extra = 0;
    rows.push(target);
    await assert.rejects(runGeneration, /ID trùng/);
    rows.pop();
    const { model, price } = target;
    target.model = 'WRONG';
    await assert.rejects(runGeneration, /Identity changed/);
    target.model = model;
    target.price = '11.640.00';
    await assert.rejects(runGeneration, /sai định dạng/);
    target.price = price;
    assert.equal(await fingerprint(), before);
  });
  await t.test('13: V3 identity and copy reconciliation survives live sync', async () => {
    const current = await json('products.current');
    const at = model => current.products.find(p => p.model === model);
    assert.equal(at('50NU7400K').size, '50 inch');
    assert.equal(at('QA55Q7FA').priceValue, 11640000);
    assert.doesNotMatch(at('75C6K').images.join(), /1783396395157/);
    for (const model of ['65C6K', '75C6K', 'L43MB-AUSEA']) {
      const { description, features, specifications } = at(model);
      assert.doesNotMatch(JSON.stringify({ description, features, specifications }), /65C6KS|75C6KS|AFSEA/i);
    }
  });
  await t.test('14: repeat run is byte-stable', async () => {
    const before = await fingerprint();
    await runGeneration();
    assert.equal(await fingerprint(), before);
  });
  await t.test('15: only SEO artifacts, no transactional actions or Admin files', async () => {
    assert.doesNotMatch(await page(target.id), /add-to-cart|data-checkout|data-quick-order|BuyAction/);
    const allowed = /^(?:san-pham|thuong-hieu|gia-dung|tivi|assets|data|scripts|index\.html|sitemap(?:-products|-product-hubs)?\.xml|product-url-map\.js|supabase-config\.js)$/;
    assert.deepEqual((await readdir(root)).filter(name => !allowed.test(name)), []);
  });
});
