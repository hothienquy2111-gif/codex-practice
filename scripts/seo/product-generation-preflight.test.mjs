import test from 'node:test';
import assert from 'node:assert/strict';
import { assertCatalogGenerationSafe, assertUniqueSeoDescriptions } from './generate-product-pages.mjs';

const product = (overrides = {}) => ({
  id: 'samsung-qa55q7fa-55-inch',
  brand: 'Samsung',
  model: 'QA55Q7FA',
  size: '55 inch',
  fullName: 'Tivi Samsung QA55Q7FA 55 inch',
  specifications: [],
  images: [],
  price: '11.640.000',
  oldPrice: '',
  ...overrides,
});

test('generation preflight blocks malformed price before a write plan can be built', () => {
  assert.throws(() => assertCatalogGenerationSafe([product({ price: '11.640.00' })]), /giá bán sai định dạng/iu);
});

test('generation preflight blocks an old price that is not greater than current price', () => {
  assert.throws(() => assertCatalogGenerationSafe([product({ oldPrice: '10.000.000' })]), /giá cũ không cao hơn giá bán/iu);
});

test('generation preflight blocks conflicting product identity without guessing a correction', () => {
  assert.throws(() => assertCatalogGenerationSafe([product({
    id: 'samsung-50nu7400k-50-inch',
    model: '50NU7400K',
    size: '55 inch',
    fullName: 'Tivi Samsung 50 inch',
    specifications: [{ group: 'Thông tin', rows: [{ label: 'Kích cỡ màn hình', value: '50 inch' }] }],
  })]), /identity cần owner xác minh/iu);
});

test('generation preflight blocks duplicate descriptions instead of appending IDs to fake uniqueness', () => {
  assert.throws(() => assertUniqueSeoDescriptions([
    product({ id: 'tv-first', description: 'Một mô tả chung.' }),
    product({ id: 'tv-second', description: 'Một mô tả chung.' }),
  ]), /meta description trùng/iu);
});

test('generation preflight blocks generic contact-only meta descriptions', () => {
  assert.throws(() => assertUniqueSeoDescriptions([
    product({ description: '' }),
  ]), /meta description.*chung chung/iu);
});

test('generation preflight detects descriptions duplicated after normalization', () => {
  assert.throws(() => assertUniqueSeoDescriptions([
    product({ id: 'tv-first', description: 'Hình ảnh sắc nét và màu sắc sống động.' }),
    product({ id: 'tv-second', description: 'HINH ANH SAC NET va mau sac song dong' }),
  ]), /meta description trùng/iu);
});

test('approved product descriptions can resolve duplicate source copy without ID suffixes', () => {
  assert.doesNotThrow(() => assertUniqueSeoDescriptions([
    product({ id: 'tv-first', description: 'Một mô tả chung.' }),
    product({ id: 'tv-second', seoDescription: 'Mô tả riêng có thông tin và nhu cầu đã được duyệt.' }),
  ]));
});
