import { assertIdentity, isHome, readSyncState } from './product-sync-state.mjs';
import { assertReconciledCopy, reconcileProduct } from './release-v3.mjs';
import cards from '../../assets/v3/product-card.js';
import home from '../../assets/v3/appliances.js';
import { top, bottom, navigationScript, backLink } from '../v3/shell.mjs';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { fetchPublicProducts, formatPrice, isIndexableProduct, normalizePrice, parsePrice } from './product-source.mjs';
import { assertCatalogContinuity, logCatalogContinuity } from './product-catalog-guard.mjs';
import { auditProductQuality } from './product-quality.mjs';
import { auditProductIntegrity } from './product-integrity.mjs';
import {
  applyApprovedContent, auditMetaDescription, auditProductContent,
  normalizeMetaDescription, parseApprovedProductIds,
} from './product-content.mjs';
import {
  SITE_ORIGIN, slugify, buildDescription, buildSlugBase, buildTitle, dataDirectory, escapeHtml,
  filesystemPathToUrlPath, getBrandSlug, getSizeSlug, isFilesystemPathWithin,
  productDirectory, readJson, repositoryRoot, safeJson,
  stableHash, toAbsoluteProductUrl, toRelativeProductUrl,
} from './product-seo-utils.mjs';

const PAGE_SIZE = 24;
const HUB_THRESHOLD = 3;
const GENERATED_HEADER = '<!-- GENERATED FILE: DO NOT EDIT MANUALLY. Run node scripts/seo/run-product-seo.mjs -->';
const configPath = join(repositoryRoot, 'supabase-config.js');
const mapPath = join(dataDirectory, 'product-url-map.generated.json');
const snapshotPath = join(dataDirectory, 'products.generated.json');
const manifestPath = join(dataDirectory, 'generated-products-manifest.json');
const reportPath = join(dataDirectory, 'product-data-quality-report.json');
const overridesPath = join(dataDirectory, 'product-overrides.json');

const xmlEscape = (value = '') => String(value).replace(/[&<>'"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&apos;', '"': '&quot;' })[char]);
const byName = (left, right) => left.fullName.localeCompare(right.fullName, 'vi');

const productTitle = (product) => product.seoTitle || buildTitle(product);
const productDescription = product => {
  if (product.seoDescription || !isHome(product)) return product.seoDescription || buildDescription(product);
  const info=home.info(product);
  const details=home.fields[info.type].slice(1).map(k=>home.value(product,k)).filter(v=>v&&v.length<=52);
  const facts=[productHeading(product)];
  for(const value of [info.metric,...details]) {
    if(value&&!facts.join(' ').includes(value)&&facts.join(' · ').length+value.length<151)facts.push(value);
  }
  return facts.length>1?facts.join(' · '):buildDescription(product);
};
export const assertUniqueSeoDescriptions = (products) => {
  const descriptions = new Map();
  for (const product of products) {
    const description = productDescription(product);
    if (!description) throw new Error(`${product.id}: thiếu meta description.`);
    const descriptionIssues = auditMetaDescription(description, product.id);
    if (descriptionIssues.includes('generic_template')) {
      throw new Error(`${product.id}: meta description quá chung chung; cần nội dung riêng đã được duyệt.`);
    }
    if (descriptionIssues.some((issue) => issue !== 'generic_template')) {
      throw new Error(`${product.id}: meta description chứa ID nội bộ hoặc đoạn cắt không hợp lệ.`);
    }
    const key = normalizeMetaDescription(description);
    const duplicate = descriptions.get(key);
    if (duplicate) throw new Error(`Meta description trùng giữa ${duplicate} và ${product.id}; cần nội dung đã duyệt.`);
    descriptions.set(key, product.id);
  }
  return true;
};
const productHeading = (product) => {
  const model = String(product.model || '').trim();
  if (!model || product.fullName.includes(model)) return product.fullName;
  return `${product.fullName} ${model}`;
};

const assignUniqueTitles = (products) => {
  const groups = new Map();
  products.forEach((product) => {
    const title = productTitle(product);
    groups.set(title, [...(groups.get(title) || []), product]);
  });
  return products.map((product) => {
    const defaultTitle = productTitle(product);
    if (product.seoTitle || (groups.get(defaultTitle) || []).length === 1) return { ...product, seoTitle: defaultTitle };
    const factualIdentity = [product.fullName, product.model].filter(Boolean).join(' ');
    return { ...product, seoTitle: `${factualIdentity} - Anh Minh Store` };
  });
};

export const buildMap = (products, existingMap, overrides) => {
  const map = { ...existingMap };
  const claimed = new Map();
  Object.entries(map).forEach(([id, entry]) => {
    if (entry?.slug) claimed.set(entry.slug, id);
  });

  for (const product of products) {
    const override = overrides[product.id] || {};
    const stableExisting = map[product.id]?.slug;
    if (stableExisting && override.slug && override.slug !== stableExisting) {
      throw new Error(`${product.id}: không được thay stable URL bằng slug override.`);
    }
    let slug = String(override.slug || stableExisting || buildSlugBase(product)).trim();
    const owner = claimed.get(slug);
    if (owner && owner !== product.id) {
      const suffix = String(product.id).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
      slug = `${slug}-${suffix}`.slice(0, 110).replace(/-+$/g, '');
    }
    let uniqueSlug = slug;
    let counter = 2;
    while (claimed.has(uniqueSlug) && claimed.get(uniqueSlug) !== product.id) {
      uniqueSlug = `${slug}-${counter}`;
      counter += 1;
    }
    claimed.set(uniqueSlug, product.id);
    map[product.id] = { slug: uniqueSlug, url: toRelativeProductUrl(uniqueSlug) };
  }
  return map;
};

const getRelatedProducts = (product, products) => products
  .filter((candidate) => candidate.id !== product.id && isHome(candidate)===isHome(product) && (!isHome(product)||home.info(candidate).type===home.info(product).type))
  .map((candidate) => {
    let score = 0;
    if (candidate.brand && candidate.brand === product.brand) score += 50;
    if (candidate.size && candidate.size === product.size) score += 20;
    if (candidate.type && candidate.type === product.type) score += 12;
    const price = parsePrice(product.price);
    const candidatePrice = parsePrice(candidate.price);
    if (price && candidatePrice && Math.max(price, candidatePrice) / Math.min(price, candidatePrice) <= 1.3) score += 8;
    return { candidate, score };
  })
  .sort((left, right) => right.score - left.score || byName(left.candidate, right.candidate))
  .slice(0, 6)
  .map(({ candidate }) => candidate);

const specificationProperties = (product) => {
  const rows = product.specifications.flatMap((group) => group.rows)
    .filter((row) => !/(?:bảo hành|warranty|tình trạng|tồn kho|availability|stock)/iu.test(row.label))
    .slice(0, 12);
  const direct = [
    product.size ? { name: isHome(product)?home.info(product).label:'Kích thước', value: product.size } : null,
    product.type ? { name: 'Loại sản phẩm', value: product.type } : null,
    (!isHome(product) && product.seoContent?.warranty) ? { name: 'Bảo hành', value: product.seoContent.warranty } : null,
  ].filter(Boolean);
  return [...direct, ...rows.map((row) => ({ name: row.label, value: row.value }))].slice(0, 14);
};

const renderPrice = (product) => {
  const price = normalizePrice(product.price);
  if (price.status !== 'valid') return '<p class="product-seo-contact-note">Liên hệ Anh Minh Store để được tư vấn giá và tình trạng sản phẩm.</p>';
  const oldPriceMarkup=cards.referenceHtml(product,true);
  return `<div class="product-seo-price"><span>Giá bán</span><strong>${formatPrice(price.value)}</strong>${oldPriceMarkup}</div>`;
};

const renderSpecs = (product) => {
  const condition = cards.publicConditionFor(product);
  const identity = [
    ['Thương hiệu', product.brand], ['Model', product.model], [isHome(product)?home.info(product).label:'Kích thước', product.size], ['Loại sản phẩm', product.type], ['Tình trạng', condition], ['Bảo hành', (!isHome(product) && product.seoContent?.warranty)],
  ].filter(([, value]) => value);
  const identityMarkup = identity.map(([label, value]) => `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`).join('');
  const detailed = product.specifications.map((group) => {
    const rows = group.rows.filter((row) => !/(?:bảo hành|warranty|tình trạng|tồn kho|availability|stock)/iu.test(row.label));
    if (!rows.length) return '';
    return `
    <section class="product-seo-spec-group">
      <h2>${escapeHtml(group.group)}</h2>
      <dl>${rows.map((row) => `<div><dt>${escapeHtml(row.label)}</dt><dd>${escapeHtml(row.value)}</dd></div>`).join('')}</dl>
    </section>`;
  }).join('');
  return `<section class="product-seo-specs" aria-labelledby="product-specs-title"><h2 id="product-specs-title">Thông tin sản phẩm</h2><dl>${identityMarkup}</dl>${detailed}</section>`;
};

const renderGallery = (product) => {
  if (!product.images.length) return '<div class="product-seo-image-placeholder">Ảnh sản phẩm đang được cập nhật</div>';
  const [primary, ...secondary] = product.images;
  const images = [primary, ...secondary].slice(0, 6);
  const label = product.seoContent?.imageAlt || product.model || product.fullName;
  return `<figure class="product-seo-gallery" data-static-gallery><img class="product-seo-gallery__main" data-static-gallery-main src="${escapeHtml(primary)}" alt="${escapeHtml(label)}" width="700" height="467" fetchpriority="high" decoding="async" />${images.length > 1 ? `<figcaption><ul>${images.map((image, index) => `<li><button type="button" data-static-gallery-thumb data-image="${escapeHtml(image)}" data-alt="${escapeHtml(`${label} góc nhìn ${index + 1}`)}"${index === 0 ? ' aria-current="true"' : ''} aria-label="Xem ${escapeHtml(`${label} góc nhìn ${index + 1}`)}"><img src="${escapeHtml(image)}" alt="" width="160" height="108" loading="lazy" decoding="async" /></button></li>`).join('')}</ul></figcaption>` : ''}</figure>`;
};

const renderApprovedSections = (product) => {
  const content = product.seoContent;
  if (!content || !['approved', 'published'].includes(content.status)) return '';
  const considerations = content.considerations?.length
    ? `<section class="product-seo-considerations"><h2>Điều nên cân nhắc</h2><ul>${content.considerations.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul></section>`
    : '';
  const faqs = content.faqs?.length
    ? `<section class="product-seo-faq"><h2>Câu hỏi thường gặp</h2>${content.faqs.map((faq) => `<details><summary>${escapeHtml(faq.question)}</summary><p>${escapeHtml(faq.answer)}</p></details>`).join('')}</section>`
    : '';
  const internalLinks = content.internalLinks?.length
    ? `<nav class="product-seo-editorial-links" aria-label="Nội dung liên quan"><ul>${content.internalLinks.map((link) => `<li><a href="${escapeHtml(link.href)}">${escapeHtml(link.label)}</a></li>`).join('')}</ul></nav>`
    : '';
  return `${considerations}${faqs}${internalLinks}`;
};

const cardAttributes = p => `data-am-highlights="${escapeHtml(JSON.stringify(cards.highlights(p,home)))}" data-am-category="${escapeHtml(p.category || '')}" data-am-subcategory="${escapeHtml(p.subcategory || '')}" data-am-condition="${escapeHtml(cards.publicConditionFor(p))}"${cards.reference(p)?.kind==='legacy'?` data-am-old="${escapeHtml(p.oldPrice)}"`:cards.reference(p)?` data-am-old="${escapeHtml(p.oldPrice)}" data-am-ref="${p.price_reference.kind}" data-am-checked="${p.price_reference.checked}"`:''}`;

const renderRelated = (product, related, map) => {
  if (!related.length) return '';
  return `<section class="product-seo-related" aria-labelledby="related-products-title"><h2 id="related-products-title">Sản phẩm liên quan</h2><ul>${related.map((item) => `<li ${cardAttributes(item)}><a href="${escapeHtml(map[item.id].url)}">${item.images?.[0] ? `<img src="${escapeHtml(item.images[0])}" alt="" width="320" height="240" loading="lazy" decoding="async" />` : ''}${escapeHtml(item.fullName)}</a>${item.model ? `<span>${escapeHtml(item.model)}</span>` : ''}${parsePrice(item.price) ? `<strong>${formatPrice(parsePrice(item.price))}</strong>` : ''}</li>`).join('')}</ul></section>`;
};

const buildSchema = (product, map) => {
  const url = toAbsoluteProductUrl(map[product.id].slug);
  const description = productDescription(product);
  const visibleProductDescription = product.seoContent?.introduction || product.description || description;
  const productSchema = {
    '@type': 'Product', '@id': `${url}#product`, name: product.fullName, description: visibleProductDescription, sku: product.id, url,
    ...(product.images.length ? { image: product.images } : {}),
    ...(product.brand ? { brand: { '@type': 'Brand', name: product.brand } } : {}),
    ...(product.model ? { model: product.model } : {}),
    ...(product.category ? { category: isHome(product)?home.info(product).type:product.category } : {}),
    ...(specificationProperties(product).length ? { additionalProperty: specificationProperties(product).map((property) => ({ '@type': 'PropertyValue', ...property })) } : {}),
  };
  const price = parsePrice(product.price);
  if (price) {
    productSchema.offers = { '@type': 'Offer', url, priceCurrency: 'VND', price, seller: { '@id': `${SITE_ORIGIN}/#organization` } };
  }
  if (product.conditionType === 'new') productSchema.itemCondition = 'https://schema.org/NewCondition';
  if (product.conditionType === 'used') productSchema.itemCondition = 'https://schema.org/UsedCondition';
  return { '@context': 'https://schema.org', '@graph': [
    { '@type': 'WebPage', '@id': `${url}#webpage`, url, name: productTitle(product), description, isPartOf: { '@id': `${SITE_ORIGIN}/#website` }, mainEntity: { '@id': `${url}#product` }, inLanguage: 'vi-VN' },
    productSchema,
    { '@type': 'BreadcrumbList', '@id': `${url}#breadcrumb`, itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: `${SITE_ORIGIN}/` },
      { '@type': 'ListItem', position: 2, name: 'Sản phẩm', item: `${SITE_ORIGIN}/san-pham/` },
      ...(product.brand && map.brandHubs?.[product.brand] ? [{ '@type': 'ListItem', position: 3, name: product.brand, item: `${SITE_ORIGIN}${map.brandHubs[product.brand]}` }] : []),
      { '@type': 'ListItem', position: product.brand && map.brandHubs?.[product.brand] ? 4 : 3, name: product.fullName, item: url },
    ] },
  ] };
};

const staticShell = ({ title, description, canonical, body, schema, payload = null, robots = 'index,follow,max-image-preview:large' }) => `${GENERATED_HEADER}
<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'self'; base-uri 'self'; object-src 'none'; script-src 'self'${payload ? ' https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/dist/umd/supabase.js' : ''}; script-src-attr 'none'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' https://urmpvtwmjsdptvhuains.supabase.co data: blob:; connect-src 'self' https://urmpvtwmjsdptvhuains.supabase.co wss://urmpvtwmjsdptvhuains.supabase.co; frame-src https://maps.google.com https://www.google.com; form-action 'self'" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}" />
  <meta name="robots" content="${robots}" />
  <link rel="canonical" href="${escapeHtml(canonical)}" />
  <link rel="icon" href="/favicon.ico" media="(prefers-color-scheme: light)" />
  <link rel="icon" type="image/png" sizes="48x48" href="/assets/favicon-am-48.png" media="(prefers-color-scheme: light)" />
  <link rel="icon" type="image/png" sizes="32x32" href="/assets/favicon-am-32.png" media="(prefers-color-scheme: light)" />
  <link rel="icon" type="image/png" sizes="48x48" href="/assets/favicon-am-white-48.png" media="(prefers-color-scheme: dark)" />
  <link rel="icon" type="image/png" sizes="32x32" href="/assets/favicon-am-white-32.png" media="(prefers-color-scheme: dark)" />
  <meta property="og:type" content="product" />
  <meta property="og:title" content="${escapeHtml(title)}" />
  <meta property="og:description" content="${escapeHtml(description)}" />
  <meta property="og:url" content="${escapeHtml(canonical)}" />
  ${payload?.images?.[0] ? `<meta property="og:image" content="${escapeHtml(payload.images[0])}" /><meta property="og:image:alt" content="${escapeHtml(payload.seoContent?.imageAlt || payload.model || payload.fullName)}" />` : ''}
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(title)}" />
  <meta name="twitter:description" content="${escapeHtml(description)}" />
  ${payload?.images?.[0] ? `<meta name="twitter:image" content="${escapeHtml(payload.images[0])}" />` : ''}
  <link rel="stylesheet" href="/styles.css?v=r04premium" />
  <link rel="stylesheet" href="/product-static.css" />${payload ? '<link rel="stylesheet" href="/chatbot.css" />' : ''}
  <link rel="stylesheet" href="/assets/v3/storefront.css?v=r0410" />
  <link rel="stylesheet" href="/assets/v3/review.css?v=features1" />
  ${navigationScript}
  <link rel="stylesheet" href="/assets/v3/appliances.css?v=features1" />
  <script src="/assets/v3/appliances.js?v=2"></script>
  <script src="/assets/v3/product-card.js?v=security1"></script>
  <script defer src="/assets/v3/interactions.js?v=features1"></script>
  <script type="application/ld+json">${safeJson(schema)}</script>
</head>
<body class="product-seo-page">
  ${top}
  ${backLink}
  ${body}
  ${bottom}
  ${payload ? `<script id="product-static-data" type="application/json">${safeJson(payload)}</script><div class="floating-contact" aria-label="Liên hệ nhanh">
      <a href="/lien-he.html" data-contact-choice="product">Gọi ngay</a>
      <a href="#" data-zalo-choice>Zalo</a>
    </div>

    <button class="back-to-top" type="button" aria-label="Lên đầu trang">↑</button><script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/dist/umd/supabase.js" integrity="sha384-8iyj9fdzaHyaEbnrpV+/XO7DfQDpyCLUCXjvf8ZUSCdo2V6Tl2aFEkgp+PKsaN+p" crossorigin="anonymous" defer></script><script src="/supabase-config.js" defer></script><script src="/assets/v3/catalog-client.js?v=security1" defer></script><script src="/product-url-map.js" defer></script><script src="/script.js?v=security1" defer></script><script src="/product-detail.js?v=security1" defer></script><script src="/product-static.js" defer></script><script src="/chatbot.js?v=security1" defer></script>` : ''}
</body>
</html>
`.replace(/^[ \t]+$/gm, '');

export const buildProductPage = (product, products, map) => {
  if (auditProductQuality([product], map).identityIssues.some(i => i.code === 'model_conflict')) {
    throw new Error('Unresolved model or mapping: ' + product.id);
  }
  const price = normalizePrice(product.price);
  product = { ...product, priceValue: price.value, priceStatus: price.status };
  const relativeUrl = map[product.id].url;
  const canonical = `${SITE_ORIGIN}${relativeUrl}`;
  const title = productTitle(product);
  const description = productDescription(product);
  const related = getRelatedProducts(product, products);
  const breadcrumb = `<nav class="product-seo-breadcrumb" aria-label="Breadcrumb"><a href="/">Trang chủ</a><span>/</span><a href="/san-pham/">Sản phẩm</a>${product.brand && map.brandHubs?.[product.brand] ? `<span>/</span><a href="${escapeHtml(map.brandHubs[product.brand])}">${escapeHtml(product.brand)}</a>` : ''}<span>/</span><span aria-current="page">${escapeHtml(product.fullName)}</span></nav>`;
  const highlights = product.seoContent?.benefits?.length ? product.seoContent.benefits : product.features;
  const highlightsMarkup = highlights.length ? `<section class="product-seo-highlights"><h2>Điểm nổi bật</h2><ul>${highlights.map((feature) => `<li>${escapeHtml(feature)}</li>`).join('')}</ul></section>` : '';
  const introduction = product.seoContent?.introduction || product.description || description;
  const body = `<main class="product-seo-main"><article class="product-seo-product">${breadcrumb}<div class="product-seo-layout"><div class="product-seo-gallery-column">${renderGallery(product)}</div><header class="product-seo-identity"><p class="product-seo-brand-label">${escapeHtml(product.brand || 'Sản phẩm')}</p>${product.model ? `<p class="product-seo-model">Model: ${escapeHtml(product.model)}</p>` : ''}<h1>${escapeHtml(productHeading(product))}</h1>${renderPrice(product)}<p class="product-seo-description">${escapeHtml(introduction)}</p><div class="product-seo-actions"><a href="/lien-he.html">Liên hệ tư vấn</a><a href="/lien-he.html">Nhắn Anh Minh Store</a></div></header></div>${renderSpecs(product)}${highlightsMarkup}${renderApprovedSections(product)}${applianceLinks(map,product)}${renderRelated(product, related, map)}</article></main>`;
  const staticPayload = { id: product.id, fullName: product.fullName, model: product.model, images: product.images,
    category: product.category, subcategory: product.subcategory, condition: cards.publicConditionFor(product),
    size: product.size, type: product.type, brand: product.brand, description: introduction,
    ...(cards.reference(product)?{price_reference:product.price_reference,oldPrice:product.oldPrice}:{}), price: formatPrice(price.value), priceValue: price.value, priceStatus: price.status };
  return staticShell({ title, description, canonical, body, schema: buildSchema(product, map), payload: staticPayload });
};

const buildRetiredProductPage = (entry) => {
  const canonical = toAbsoluteProductUrl(entry.slug);
  const title = 'Sản phẩm không còn hiển thị - Anh Minh Store';
  const description = 'Mẫu sản phẩm này hiện không còn hiển thị trong catalog công khai. Liên hệ Anh Minh Store để được tư vấn sản phẩm phù hợp.';
  const body = `<main class="product-seo-main"><article class="product-seo-hub"><nav class="product-seo-breadcrumb" aria-label="Breadcrumb"><a href="/">Trang chủ</a><span>/</span><a href="/san-pham/">Sản phẩm</a><span>/</span><span aria-current="page">Sản phẩm không còn hiển thị</span></nav><h1>Sản phẩm không còn hiển thị</h1><p>${escapeHtml(description)}</p><div class="product-seo-actions"><a href="/san-pham/">Xem sản phẩm hiện có</a><a href="tel:0905111223">Gọi tư vấn</a></div></article></main>`;
  const schema = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'WebPage', '@id': `${canonical}#webpage`, url: canonical, name: title, description, isPartOf: { '@id': `${SITE_ORIGIN}/#website` }, inLanguage: 'vi-VN' },
    { '@type': 'BreadcrumbList', '@id': `${canonical}#breadcrumb`, itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Trang chủ', item: `${SITE_ORIGIN}/` }, { '@type': 'ListItem', position: 2, name: 'Sản phẩm', item: `${SITE_ORIGIN}/san-pham/` }] },
  ] };
  return staticShell({ title, description, canonical, body, schema, robots: 'noindex,follow' });
};

const buildHubPage = ({ title, description, canonicalPath, products, map, page = 1, pageCount = 1 }) => {
  const canonical = `${SITE_ORIGIN}${canonicalPath}`;
  const list = products.map((product) => `<li ${cardAttributes(product)} data-am-type="${escapeHtml(product.type || '')}" data-am-size="${escapeHtml(product.size || '')}" data-am-warranty="${escapeHtml((!isHome(product) && product.seoContent?.warranty) || '')}"><a href="${escapeHtml(map[product.id].url)}">${product.images?.[0] ? `<img src="${escapeHtml(product.images[0])}" alt="" loading="lazy" width="320" height="215">` : ''}<span>${escapeHtml(product.brand)}</span>${escapeHtml(product.fullName)}</a>${product.model ? `<small>${escapeHtml(product.model)}</small>` : ''}${parsePrice(product.price) ? `<strong>${formatPrice(parsePrice(product.price))}</strong>` : ''}</li>`).join('');
  const pages = pageCount > 1 ? `<nav class="product-seo-pagination" aria-label="Phân trang">${Array.from({ length: pageCount }, (_, index) => { const number = index + 1; const href = number === 1 ? '/san-pham/' : `/san-pham/trang-${number}.html`; return `<a href="${href}"${number === page ? ' aria-current="page"' : ''}>${number}</a>`; }).join('')}</nav>` : '';
  const body = `<main class="product-seo-main"><article class="product-seo-hub"><nav class="product-seo-breadcrumb" aria-label="Breadcrumb"><a href="/">Trang chủ</a><span>/</span><span aria-current="page">${escapeHtml(title)}</span></nav><h1>${escapeHtml(title)}</h1><p>${escapeHtml(description)}</p><ul class="product-seo-list">${list}</ul>${canonicalPath==='/san-pham/'?applianceLinks(map):''}${pages}</article></main>`;
  const schema = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'CollectionPage', '@id': `${canonical}#webpage`, url: canonical, name: title, description, isPartOf: { '@id': `${SITE_ORIGIN}/#website` }, inLanguage: 'vi-VN' },
    { '@type': 'BreadcrumbList', '@id': `${canonical}#breadcrumb`, itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Trang chủ', item: `${SITE_ORIGIN}/` }, { '@type': 'ListItem', position: 2, name: title, item: canonical }] },
    { '@type': 'ItemList', itemListElement: products.map((product, index) => ({ '@type': 'ListItem', position: index + 1, url: `${SITE_ORIGIN}${map[product.id].url}`, name: product.fullName })) },
  ] };
  return staticShell({ title: `${title} - Anh Minh Store`, description, canonical, body, schema });
};

function applianceLinks(map,product) {
  const hubs=(map.homeHubs||[]).filter(h=>!product||h.items.includes(product));
  return hubs.length?'<nav aria-label="Danh mục gia dụng">'+hubs.map(h=>`<a href="${h.path}">${escapeHtml(h.title)}</a>`).join(' · ')+'</nav>':'';
}
export function applianceHubs(products) {
  const groups=new Map(),seen=new Set(),result=[];
  for(const p of products.filter(isHome)){
    const {type,metric}=home.info(p);
    if(!Object.hasOwn(home.schemas,p.subcategory)||!metric||type==='Gia dụng khác')continue;
    const door=home.value(p,'Kiểu cửa');
    for(const label of ['',p.brand,metric,door].filter(x=>x!==undefined&&x!==null)){
      const title=[type,label].filter(Boolean).join(' ');
      const path='/gia-dung/'+slugify(title)+'.html';
      if(!groups.has(path))groups.set(path,{title,path,items:[]});
      const group=groups.get(path);
      if(!group.items.includes(p))group.items.push(p);
    }
  }
  for(const h of groups.values()){
    const key=JSON.stringify(h.items.map(p=>p.id).sort());
    if(h.items.length<HUB_THRESHOLD||seen.has(key))continue;
    const facts=new Set(h.items.flatMap(p=>[home.info(p).metric,home.value(p,'Kiểu cửa'),home.value(p,'Kiểu tủ'),home.value(p,'Inverter')]).filter(Boolean));
    if(facts.size<2)continue;
    seen.add(key);
    h.description=h.title+' tại Anh Minh Store. Đối chiếu '+h.items.length+' mẫu theo thông số đã công bố: '+[...facts].slice(0,5).join(', ')+'.';
    result.push(h);
  }
  return result;
}

export const createWritePlan = (products, map) => {
  const files = new Map();
  const pages = products.length ? Math.ceil(products.length / PAGE_SIZE) : 0;
  const brandHubs = {};
  const brands = new Map();
  products.forEach((product) => { if (product.brand) brands.set(product.brand, [...(brands.get(product.brand) || []), product]); });
  for (const [brand, brandProducts] of brands) {
    if (brandProducts.length < HUB_THRESHOLD) continue;
    brandHubs[brand] = `/thuong-hieu/${getBrandSlug(brand)}.html`;
  }
  map.brandHubs = brandHubs;
  map.homeHubs=applianceHubs(products);
  for(const h of map.homeHubs)files.set(join(repositoryRoot,h.path.slice(1)),buildHubPage({
    title:h.title,description:h.description,canonicalPath:h.path,products:h.items.slice().sort(byName),map
  }));
  products.forEach((product) => files.set(join(productDirectory, `${map[product.id].slug}.html`), buildProductPage(product, products, map)));
  for (let index = 0; index < pages; index += 1) {
    const page = index + 1;
    const pageProducts = products.slice(index * PAGE_SIZE, (index + 1) * PAGE_SIZE);
    const path = page === 1 ? join(productDirectory, 'index.html') : join(productDirectory, `trang-${page}.html`);
    files.set(path, buildHubPage({ title: page === 1 ? 'Sản phẩm tivi và điện tử' : `Sản phẩm tivi và điện tử - Trang ${page}`, description: 'Danh sách sản phẩm công khai tại Anh Minh Store. Chọn mẫu phù hợp để xem thông tin, hình ảnh và tư vấn.', canonicalPath: page === 1 ? '/san-pham/' : `/san-pham/trang-${page}.html`, products: pageProducts, map, page, pageCount: pages }));
  }
  for (const [brand, brandProducts] of brands) {
    const path = brandHubs[brand];
    if (!path) continue;
    files.set(join(repositoryRoot, path.slice(1)), buildHubPage({ title: brandProducts.some(isHome) ? `Sản phẩm ${brand}` : `Tivi ${brand}`, description: `Các sản phẩm ${brand} công khai tại Anh Minh Store. Xem model, hình ảnh, thông tin và tư vấn chọn sản phẩm phù hợp.`, canonicalPath: path, products: brandProducts.sort(byName), map }));
  }
  const sizeGroups = new Map();
  products.forEach((product) => {
    if (isHome(product) || !product.size) return;
    sizeGroups.set(product.size, [...(sizeGroups.get(product.size) || []), product]);
  });
  const sizeProductsBySlug = new Map();
  const qualifyingSizeSlugs = new Set();
  for (const [size, sizeProducts] of sizeGroups) {
    const sizeSlug = getSizeSlug(size);
    sizeProductsBySlug.set(sizeSlug, [...(sizeProductsBySlug.get(sizeSlug) || []), ...sizeProducts]);
    if (sizeProducts.length >= HUB_THRESHOLD) qualifyingSizeSlugs.add(sizeSlug);
  }
  for (const sizeSlug of qualifyingSizeSlugs) {
    const sizeProducts = sizeProductsBySlug.get(sizeSlug);
    const size = sizeProducts[0].size;
    const path = `/tivi/${sizeSlug}.html`;
    files.set(join(repositoryRoot, path.slice(1)), buildHubPage({ title: `Tivi ${size}`, description: `Các mẫu tivi ${size} công khai tại Anh Minh Store. Xem thông tin model, giá khi có và tư vấn lựa chọn phù hợp.`, canonicalPath: path, products: sizeProducts.sort(byName), map }));
  }
  let typeHubCount = 0;
  for (const [key, title] of [['new', 'Tivi mới'], ['used', 'Tivi cũ']]) {
    const typeProducts = products.filter((product) => !isHome(product) && product.conditionType === key);
    if (typeProducts.length < HUB_THRESHOLD) continue;
    const path = key === 'new' ? '/tivi/tivi-moi.html' : '/tivi/tivi-cu.html';
    files.set(join(repositoryRoot, path.slice(1)), buildHubPage({ title, description: `${title} công khai tại Anh Minh Store. Xem model, hình ảnh, thông tin và tư vấn chọn sản phẩm phù hợp.`, canonicalPath: path, products: typeProducts.sort(byName), map }));
    typeHubCount += 1;
  }
  return {
    files,
    pageCount: pages,
    brandHubCount: Object.keys(brandHubs).length,
    sizeHubCount: qualifyingSizeSlugs.size,
    typeHubCount,
  };
};

export const assertCatalogGenerationSafe = (allProducts, { source, now = new Date() } = {}) => {
  const quality = auditProductQuality(allProducts);
  const integrity = auditProductIntegrity(allProducts, { source, checkFreshness: Boolean(source), now });
  const blockers = integrity.issues.filter((issue) => issue.severity === 'BLOCKER');
  if (blockers.length) {
    const labels = {
      SIZE_CONFLICT: 'Product identity cần owner xác minh', MODEL_CONFLICT: 'Product identity cần owner xác minh',
      PRICE_REQUIRES_OWNER_CONFIRMATION: 'giá bán sai định dạng', OLD_PRICE_INVALID: 'giá cũ sai định dạng',
      OLD_PRICE_NOT_ABOVE_CURRENT: 'giá cũ không cao hơn giá bán',
    };
    const error = new Error(`Catalog không an toàn; dừng trước khi ghi output:\n${blockers.map((issue) => `${issue.productId}: ${labels[issue.errorCode] || issue.errorCode}`).join('\n')}`);
    error.code = 'SEO_CATALOG_INTEGRITY_BLOCKED';
    error.issues = blockers;
    throw error;
  }
  return { ...quality, integrityIssues: integrity.issues };
};

const buildProductSitemap = (products, map) => ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">', ...products.map((product) => ['  <url>', `    <loc>${xmlEscape(toAbsoluteProductUrl(map[product.id].slug))}</loc>`, product.updatedAt ? `    <lastmod>${xmlEscape(product.updatedAt)}</lastmod>` : '', '  </url>'].filter(Boolean).join('\n')), '</urlset>', ''].join('\n');
const buildHubSitemap = (files) => ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">', ...[...files.keys()].filter((filePath) => !isFilesystemPathWithin(productDirectory, filePath) || /(?:index|trang-\d+)\.html$/i.test(filePath)).map((filePath) => {
  const relativeUrl = filesystemPathToUrlPath(filePath);
  return `  <url>\n    <loc>${xmlEscape(`${SITE_ORIGIN}${relativeUrl.endsWith('/index.html') ? relativeUrl.slice(0, -10) : relativeUrl}`)}</loc>\n  </url>`;
}), '</urlset>', ''].join('\n');

export const createArtifactPlan = ({ allProducts, eligible, map, continuity, retired, dataWarnings, files, initializeOverrides = false }) => {
  const manifest = { version: 1, products: eligible.map((product) => ({ id: product.id, slug: map[product.id].slug, url: map[product.id].url, sourceHash: stableHash(product) })).sort((left, right) => left.id.localeCompare(right.id, 'en')) };
  const runtimeMap = Object.fromEntries(eligible.map((product) => [product.id, map[product.id]]));
  const artifacts = new Map([
    [snapshotPath, `${JSON.stringify({ version: 1, products: eligible }, null, 2)}\n`],
    [mapPath, `${JSON.stringify(runtimeMap, null, 2)}\n`],
    [manifestPath, `${JSON.stringify(manifest, null, 2)}\n`],
    [reportPath, `${JSON.stringify({ discovered: allProducts.length, eligible: eligible.length, generated: eligible.length, continuity, retired: retired.map(({ id, slug, url }) => ({ id, slug, url })), ...dataWarnings }, null, 2)}\n`],
    [join(repositoryRoot, 'product-url-map.js'), `${GENERATED_HEADER}\nwindow.AnhMinhProductUrlMap = Object.freeze(${safeJson(runtimeMap)});\n`],
    [join(repositoryRoot, 'sitemap-products.xml'), buildProductSitemap(eligible, map)],
    [join(repositoryRoot, 'sitemap-product-hubs.xml'), buildHubSitemap(files)],
  ]);
  if (initializeOverrides) artifacts.set(overridesPath, '{\n}\n');
  return { files: artifacts, manifest, runtimeMap };
};

const readExisting = async path => {
  try { return (await readFile(path, 'utf8')).replaceAll('\r\n', '\n'); }
  catch (error) { if (error.code !== 'ENOENT') throw error; return null; }
};

// Source timestamps can also change on internal edits that do not affect the public page.
async function preserveDates(products, map, files) {
  const xml = await readExisting(join(repositoryRoot, 'sitemap-products.xml')) || '';
  const dates = new Map([...xml.matchAll(/<loc>([^<]+)<\/loc>\s*<lastmod>([^<]+)<\/lastmod>/g)]
    .map(([, url, date]) => [url, date]));
  const dated = [];
  for (const product of products) {
    const { slug } = map[product.id];
    const prior = dates.get(toAbsoluteProductUrl(slug));
    const path = join(productDirectory, slug + '.html');
    dated.push(prior && prior !== product.updatedAt && await readExisting(path) === files.get(path)
      ? { ...product, updatedAt: prior } : product);
  }
  return buildProductSitemap(dated, map);
}

// A hub may drop below threshold or pagination can shrink. Never retain stale prices.
async function retireMissingHubs(files) {
  const old = await readExisting(join(repositoryRoot, 'sitemap-product-hubs.xml')) || '';
  for (const [, url] of old.matchAll(/<loc>([^<]+)<\/loc>/g)) {
    const { origin, pathname } = new URL(url);
    if (origin !== SITE_ORIGIN || !/^\/(?:(?:thuong-hieu|gia-dung|tivi)\/[a-z0-9-]+|san-pham\/trang-\d+)\.html$/.test(pathname)) continue;
    const path = join(repositoryRoot, pathname.slice(1));
    if (files.has(path)) continue;
    const html = await readExisting(path);
    if (!html?.startsWith(GENERATED_HEADER)) throw new Error('Not a generated hub: ' + pathname);
    files.set(path, staticShell({
      title: 'Danh mục sản phẩm - Anh Minh Store', description: 'Xem danh sách sản phẩm hiện có.',
      canonical: url, body: '<main><h1>Danh mục sản phẩm</h1><a href="/san-pham/">Xem sản phẩm</a></main>',
      robots: 'noindex,follow', schema: {},
    }));
  }
}

const writeAtomically = async (path, content) => {
  await mkdir(dirname(path), { recursive: true });
  if (await readExisting(path) === content) return;
  const temp = `${path}.tmp-${process.pid}`;
  await writeFile(temp, content, 'utf8');
  await rename(temp, path);
};

export const runGeneration = async () => {
  const state = await readSyncState(dataDirectory);
  const allProducts = await fetchPublicProducts({ configPath });
  // A retired model still owns its URL. Resolve an ID change before generating another.
  const identityKey = p => JSON.stringify([p.brand, p.model].map(v => v.trim().toUpperCase()));
  const identities = new Map([...state.previous].map(([id, p]) => [identityKey(p), id]));
  for (const product of allProducts) {
    if (!product.isActive || product.stockStatus === 'hidden') continue;
    assertIdentity(product, state.previous.get(product.id));
    const key = identityKey(product);
    if (identities.has(key) && identities.get(key) !== product.id) {
      throw new Error('Duplicate brand/model: ' + identities.get(key) + ' and ' + product.id);
    }
    identities.set(key, product.id);
    if (!isIndexableProduct(product)) throw new Error('Invalid public product: ' + product.id);
    reconcileProduct(product);
  }
  const quality = assertCatalogGenerationSafe(allProducts, { source: {
    kind: 'public_catalog', reference: 'public products REST via publishable/anon access',
    observedAt: new Date().toISOString(), verified: true,
  } });
  const previousMap = Object.fromEntries([...state.previous].map(([id, { slug, url }]) => [id, { slug, url }]));
  const overrides = await readJson(overridesPath, {});
  const contentAudit = auditProductContent(allProducts);
  const approvedContentIds = parseApprovedProductIds(process.env.SEO_V5_APPROVED_CONTENT_IDS);
  const eligible = assignUniqueTitles(allProducts
    .map((product) => applyApprovedContent(product, overrides[product.id], { approvedProductIds: approvedContentIds }))
    .filter(isIndexableProduct));
  // Distinguish shared copy using only published facts. Never synthesize editorial approval.
  const shared = new Set(contentAudit.duplicateDescriptions.flat());
  for (const product of eligible) {
    if (!product.seoDescription && (!product.description || shared.has(product.id))) {
      product.seoDescription = [productHeading(product), product.type, product.description]
        .filter(Boolean).join('. ');
    }
  }
  assertUniqueSeoDescriptions(eligible);
  const previousManifest = state.manifest;
  const continuity = assertCatalogContinuity({
    previousProducts: previousManifest.products,
    currentProducts: eligible,
    env: process.env,
  });
  logCatalogContinuity(continuity);
  const map = buildMap(eligible, previousMap, overrides);
  const identity = auditProductQuality(eligible, map).identityIssues;
  if (identity.length) throw new Error('Mapping conflict: ' + identity.map(i => i.productId).join(', '));
  for (const { id } of eligible) {
    if (!/^[a-z0-9-]+$/.test(map[id].slug) || /^(index|trang-\d+)$/.test(map[id].slug)) throw new Error('Invalid or reserved slug: ' + id);
  }
  const urls = new Set(eligible.map((product) => map[product.id]?.url));
  if (urls.size !== eligible.length) throw new Error('Slug/canonical trùng; dừng trước khi ghi output.');
  const { files, pageCount, brandHubCount, sizeHubCount, typeHubCount } = createWritePlan(eligible, map);
  for (const product of eligible) {
    assertReconciledCopy(product, files.get(join(productDirectory, map[product.id].slug + '.html')));
  }
  const eligibleIds = new Set(eligible.map((product) => product.id));
  const retired = [...state.previous.values()].filter((entry) => entry?.id && entry?.slug && !eligibleIds.has(entry.id) && /^[a-z0-9-]+$/.test(entry.slug));
  retired.forEach((entry) => files.set(join(productDirectory, `${entry.slug}.html`), buildRetiredProductPage(entry)));
  const titles = new Set();
  for (const product of eligible) { const title = productTitle(product); if (titles.has(title)) throw new Error('Title SEO trùng sau khi chuẩn hóa; dừng trước khi ghi output.'); titles.add(title); }
  const editorialQueue = Object.entries(overrides)
    .filter(([productId, override]) => override?.content && (
      !['approved', 'published'].includes(override.content.status) || !approvedContentIds.has(productId)
    ))
    .map(([productId, override]) => {
      const claimsApproved = ['approved', 'published'].includes(override.content.status);
      return {
        productId,
        status: claimsApproved ? 'NEEDS_CONTENT_REVIEW' : (override.content.status || 'DRAFT'),
        reason: claimsApproved ? 'explicit_runtime_approval_required' : 'content_not_approved',
      };
    });
  const needsContentReview = [
    ...contentAudit.needsContentReview,
    ...editorialQueue.filter((entry) => entry.status === 'NEEDS_CONTENT_REVIEW'),
  ].sort((left, right) => left.productId.localeCompare(right.productId, 'en') || left.reason.localeCompare(right.reason, 'en'));
  const dataWarnings = {
    missingBrand: eligible.filter((product) => !product.brand).map((product) => product.id),
    missingModel: eligible.filter((product) => !product.model).map((product) => product.id),
    missingImage: eligible.filter((product) => !product.images.length).map((product) => product.id),
    missingPrice: eligible.filter((product) => ['missing', 'contact'].includes(product.priceStatus)).map((product) => product.id),
    missingDescription: contentAudit.missingDescription,
    needsContentReview,
    genericMetaDescriptions: contentAudit.genericDescriptions,
    duplicateDescriptions: contentAudit.duplicateDescriptions,
    legacyDescriptionArtifacts: contentAudit.legacyArtifacts,
    pendingEditorialContent: editorialQueue
      .sort((left, right) => left.productId.localeCompare(right.productId, 'en')),
    imageIdentityReview: quality.images,
    integrityIssues: quality.integrityIssues,
    skipped: allProducts.filter((product) => !isIndexableProduct(product)).map((product) => product.id),
  };
  const initializeOverrides = !(await readJson(overridesPath, null));
  // Preserve the last membership transition as evidence on a no-op run.
  const previousReport = await readJson(reportPath, null);
  const evidence = state.dynamic && !continuity.addedCount && !continuity.removedCount
    && previousReport?.continuity?.currentCount === eligible.length ? previousReport.continuity : continuity;
  const { files: artifacts, manifest } = createArtifactPlan({
    allProducts, eligible, map, continuity: evidence, retired, dataWarnings, files, initializeOverrides,
  });
  // The original .generated files are inputs to the V3 history checksums, never sync targets.
  for (const path of [snapshotPath, mapPath]) {
    artifacts.set(path.replace('.generated.json', '.current.json'), artifacts.get(path));
    artifacts.delete(path);
  }
  manifest.version = 2;
  manifest.retired = retired.map(({ id, slug, url, brand, model }) => ({ id, slug, url, brand, model }));
  artifacts.set(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
  artifacts.set(join(repositoryRoot, 'sitemap-products.xml'), await preserveDates(eligible, map, files));
  await retireMissingHubs(files);
  for (const [path, content] of [...files, ...artifacts]) await writeAtomically(path, content);
  console.log(JSON.stringify({ discovered: allProducts.length, eligible: eligible.length, generated: eligible.length, continuity, retired: retired.length, skipped: dataWarnings.skipped.length, sitemapUrls: eligible.length, productIndexPages: pageCount, brandHubs: brandHubCount, sizeHubs: sizeHubCount, typeHubs: typeHubCount, merchantFeedEligible: 0, warnings: Object.fromEntries(Object.entries(dataWarnings).filter(([key]) => key !== 'skipped').map(([key, value]) => [key, value.length])) }, null, 2));
};

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  runGeneration().catch((error) => { console.error(`SEO product generation FAIL: ${error.message}`); process.exitCode = 1; });
}
