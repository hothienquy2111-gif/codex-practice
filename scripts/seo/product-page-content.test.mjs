import test from 'node:test';
import assert from 'node:assert/strict';
import { applyApprovedContent, contentSourceHash } from './product-content.mjs';
import { buildProductPage } from './generate-product-pages.mjs';

const productId = 'samsung-qa55q7fa-55-inch';
const rawProduct = {
  id: productId,
  brand: 'Samsung',
  model: 'QA55Q7FA',
  size: '55 inch',
  fullName: 'Tivi Samsung QA55Q7FA 55 inch',
  type: 'Tivi cũ',
  condition: 'Còn hàng',
  conditionType: 'used',
  warranty: '2 năm',
  price: '11.640.000',
  oldPrice: '',
  description: 'Mô tả nguồn đầy đủ của sản phẩm.',
  features: [],
  images: [],
  specifications: [{ group: 'Thông tin', rows: [
    { label: 'Bảo hành', value: '2 năm' },
    { label: 'Tình trạng', value: 'Còn hàng' },
    { label: 'Độ phân giải', value: '4K' },
  ] }],
};
const override = {
  content: {
    status: 'approved',
    productId,
    sourceHash: contentSourceHash(rawProduct),
    sourceReferences: ['https://manufacturer.example.test/QA55Q7FA'],
    provenance: ['owner-verified product sheet'],
    approvedBy: 'test owner',
    approvalReference: 'owner-review:test-page-fixture',
    lastReviewedAt: new Date().toISOString().slice(0, 10),
    version: 1,
    seoTitle: 'Samsung QA55Q7FA QLED 4K 55 inch',
    seoDescription: 'Samsung QA55Q7FA 55 inch. Liên hệ xác nhận giá và tình trạng sản phẩm.',
    introduction: 'Nội dung đã duyệt: tivi QLED 55 inch phù hợp nhu cầu xem tại gia.',
    benefits: ['Màn hình QLED 55 inch'],
    considerations: ['Đo vị trí đặt tivi trước khi chọn.'],
    faqs: [{ question: 'Kích thước màn hình là bao nhiêu?', answer: '55 inch theo nguồn đã xác minh.' }],
    internalLinks: [{ label: 'Xem tivi 55 inch', href: '/tivi/55-inch.html' }],
  },
};

test('approved editorial content reaches static HTML and Product schema without unapproved inventory claims', () => {
  const product = applyApprovedContent(rawProduct, override, { approvedProductIds: [productId] });
  const map = { [productId]: { slug: 'samsung-qa55q7fa', url: '/san-pham/samsung-qa55q7fa.html' }, brandHubs: {} };
  const html = buildProductPage(product, [product], map);
  const jsonLd = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/i)[1]);
  const graph = jsonLd['@graph'];
  const webPage = graph.find((item) => item['@type'] === 'WebPage');
  const productSchema = graph.find((item) => item['@type'] === 'Product');

  assert.match(html, /<title>Samsung QA55Q7FA QLED 4K 55 inch<\/title>/);
  assert.match(html, /Nội dung đã duyệt: tivi QLED 55 inch phù hợp nhu cầu xem tại gia\./);
  assert.match(html, /Màn hình QLED 55 inch/);
  assert.match(html, /Đo vị trí đặt tivi trước khi chọn\./);
  assert.match(html, /Kích thước màn hình là bao nhiêu\?/);
  assert.match(html, /href="\/tivi\/55-inch\.html"/);
  assert.equal(productSchema.description, override.content.introduction);
  assert.equal(webPage.description, override.content.seoDescription);
  assert.doesNotMatch(html, /<dd>Còn hàng<\/dd>/);
  assert.doesNotMatch(html, /Còn hàng|tel:0905111223/);
  assert.doesNotMatch(html, /2 năm/);
  assert.match(html, /<dt>Tình trạng<\/dt><dd>Tivi cũ<\/dd>/);
  assert.match(html, /<dd>4K<\/dd>/);
});

test('draft editorial content does not replace source copy in generated page', () => {
  const product = applyApprovedContent(rawProduct, {
    content: { status: 'draft', introduction: 'Copy chưa được duyệt.' },
  });
  const html = buildProductPage(product, [product], { [productId]: { slug: 'samsung-qa55q7fa', url: '/san-pham/samsung-qa55q7fa.html' }, brandHubs: {} });
  assert.match(html, /Mô tả nguồn đầy đủ của sản phẩm\./);
  assert.doesNotMatch(html, /Copy chưa được duyệt\./);
});

test('only approved warranty content is rendered in product HTML and schema', () => {
  const approvedWarranty = {
    content: {
      ...override.content,
      warranty: 'Bảo hành 6 tháng theo chính sách đã xác nhận.',
    },
  };
  const product = applyApprovedContent(rawProduct, approvedWarranty, { approvedProductIds: [productId] });
  const html = buildProductPage(product, [product], { [productId]: { slug: 'samsung-qa55q7fa', url: '/san-pham/samsung-qa55q7fa.html' }, brandHubs: {} });
  assert.match(html, /Bảo hành 6 tháng theo chính sách đã xác nhận\./);
});
