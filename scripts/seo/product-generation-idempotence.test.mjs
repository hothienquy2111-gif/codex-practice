import test from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { createArtifactPlan, createWritePlan } from './generate-product-pages.mjs';
import { repositoryRoot } from './product-seo-utils.mjs';

const product = {
  id: 'samsung-qa55q7fa-55-inch',
  fullName: 'Tivi Samsung QA55Q7FA 55 inch',
  brand: 'Samsung',
  model: 'QA55Q7FA',
  size: '55 inch',
  type: 'Tivi mới',
  conditionType: 'new',
  condition: '',
  warranty: '',
  price: '11.640.000',
  oldPrice: '',
  description: 'Mô tả đã xác minh cho fixture test.',
  features: [],
  images: [],
  specifications: [],
};

const makePlan = () => {
  const products = [product];
  const map = { [product.id]: { slug: 'samsung-qa55q7fa', url: '/san-pham/samsung-qa55q7fa.html' } };
  const pages = createWritePlan(products, map);
  const artifacts = createArtifactPlan({
    allProducts: products,
    eligible: products,
    map,
    continuity: { previousCount: 1, currentCount: 1, addedCount: 0, removedCount: 0 },
    retired: [],
    dataWarnings: { missingBrand: [], missingModel: [], missingImage: [], missingPrice: [], skipped: [] },
    files: pages.files,
  });
  return [...pages.files, ...artifacts.files];
};

test('static product generation plan is deterministic for identical input', () => {
  assert.equal(typeof createWritePlan, 'function');
  const first = makePlan();
  const second = makePlan();
  assert.deepEqual(first, second);
});

test('size hubs merge case variants by canonical URL and report both TV-type hubs', () => {
  const products = [
    ['tv-a', '32 inch', 'new'],
    ['tv-b', '32 Inch', 'new'],
    ['tv-c', '32 inch', 'new'],
    ['tv-d', '32 Inch', 'used'],
    ['tv-e', '32 inch', 'used'],
    ['tv-f', '32 Inch', 'used'],
  ].map(([id, size, conditionType], index) => ({
    ...product,
    id,
    brand: `Brand ${index}`,
    model: `MODEL${index}`,
    fullName: `Tivi MODEL${index} ${size}`,
    size,
    conditionType,
    type: conditionType === 'new' ? 'Tivi mới' : 'Tivi cũ',
    description: `Mô tả riêng đã xác minh cho MODEL${index}.`,
  }));
  const map = Object.fromEntries(products.map((item) => [item.id, {
    slug: item.id,
    url: `/san-pham/${item.id}.html`,
  }]));
  const plan = createWritePlan(products, map);
  const sizeHub = plan.files.get(join(repositoryRoot, 'tivi', '32-inch.html'));

  assert.equal(plan.sizeHubCount, 1);
  assert.equal(plan.typeHubCount, 2);
  assert.ok(sizeHub);
  for (const item of products) assert.ok(sizeHub.includes(`/san-pham/${item.id}.html`), `${item.id} must remain in the merged size hub`);
});
