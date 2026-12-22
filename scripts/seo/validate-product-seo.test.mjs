import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { validateProductSeo } from './validate-product-seo.mjs';

test('validator results do not accumulate across calls', async () => {
  const first = await validateProductSeo();
  const firstCount = first.length;
  const second = await validateProductSeo();

  assert.equal(second.length, firstCount);
  assert.deepEqual(second, first);
  assert.notEqual(second, first);
  assert.equal(first.length, firstCount);
});

test('validator can target an isolated output root without reading repository artifacts', async () => {
  const root = await mkdtemp(join(tmpdir(), 'seo-v5-validator-'));
  try {
    assert.deepEqual(await validateProductSeo({ root }), ['Thiếu catalog/map/manifest SEO đã generate.']);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
