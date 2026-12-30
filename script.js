const OFFICIAL_CONTACT_NUMBERS = Object.freeze(['0905111223', '0774111223']);

const CONTACT_CHOICES = {
  repair: {
    title: 'Liên hệ sửa chữa tivi',
    globalTitle: 'Sửa chữa tivi',
    description: 'Chọn số kỹ thuật/sửa chữa để Anh Minh Store kiểm tra và tư vấn nhanh hơn.',
    globalDescription: 'Liên hệ kỹ thuật Anh Minh để kiểm tra, sửa chữa hoặc bảo hành sản phẩm.',
    zaloNumbers: OFFICIAL_CONTACT_NUMBERS,
    callNumbers: OFFICIAL_CONTACT_NUMBERS,
  },
  sales: {
    title: 'Tư vấn thu hư đổi mới',
    globalTitle: 'Tư vấn mua bán',
    description: 'Chọn số tư vấn mua bán/thu đổi để Anh Minh Store hỗ trợ nhanh hơn.',
    globalDescription: 'Liên hệ Anh Minh Store để được tư vấn mua tivi mới, tivi cũ hoặc sản phẩm phù hợp ngân sách.',
    zaloNumbers: OFFICIAL_CONTACT_NUMBERS,
    callNumbers: OFFICIAL_CONTACT_NUMBERS,
  },
};

const ZALO_CHOICES = [CONTACT_CHOICES.repair, CONTACT_CHOICES.sales];

let lastZaloChoiceTrigger = null;

const getZaloChoiceModal = () => {
  let modal = document.querySelector('.zalo-choice-modal');
  if (modal) return modal;

  modal = document.createElement('div');
  modal.className = 'zalo-choice-modal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-labelledby', 'zalo-choice-title');
  modal.setAttribute('aria-describedby', 'zalo-choice-subtitle');
  modal.innerHTML = `
    <div class="zalo-choice-modal__backdrop" data-zalo-choice-close></div>
    <div class="zalo-choice-modal__dialog" role="document" tabindex="-1">
      <button class="zalo-choice-modal__close" type="button" aria-label="Đóng cửa sổ liên hệ" data-zalo-choice-close>×</button>
      <div class="zalo-choice-modal__header">
        <h2 id="zalo-choice-title">Bạn muốn nhắn Zalo về nội dung nào?</h2>
        <p id="zalo-choice-subtitle">Chọn đúng nhu cầu để Anh Minh Store hỗ trợ nhanh hơn.</p>
      </div>
      <div class="zalo-choice-grid"></div>
    </div>`;
  document.body.appendChild(modal);
  return modal;
};

const renderContactChoiceCard = (choice, useGlobalCopy = false) => `
  <article class="zalo-choice-card">
    <h3>${useGlobalCopy ? choice.globalTitle : choice.title}</h3>
    <p>${useGlobalCopy ? choice.globalDescription : choice.description}</p>
    <div class="zalo-choice-actions">
      ${choice.callNumbers.map((number) => `<a class="zalo-choice-button zalo-choice-button--call" href="tel:${number}">Gọi ${number}</a>`).join('')}
    </div>
    <div class="zalo-choice-actions zalo-choice-actions--secondary">
      ${choice.zaloNumbers.map((number) => `<a class="zalo-choice-button zalo-choice-button--zalo" href="https://zalo.me/${number}" target="_blank" rel="noopener noreferrer">Nhắn Zalo ${number}</a>`).join('')}
    </div>
  </article>`;

const renderZaloChoiceModal = (mode) => {
  const modal = getZaloChoiceModal();
  const title = modal.querySelector('#zalo-choice-title');
  const subtitle = modal.querySelector('#zalo-choice-subtitle');
  const grid = modal.querySelector('.zalo-choice-grid');
  title.textContent = 'Liên hệ Anh Minh Store';
  subtitle.textContent = 'Hỗ trợ mua bán, sửa chữa, bảo hành và thu hư đổi mới tivi.';
  grid.classList.remove('zalo-choice-grid--single');
  grid.innerHTML = OFFICIAL_CONTACT_NUMBERS.map((number) => `
    <article class="zalo-choice-card">
      <h3>${number}</h3>
      <div class="zalo-choice-actions">
        <a class="zalo-choice-button zalo-choice-button--call" href="tel:${number}">Gọi ngay</a>
        <a class="zalo-choice-button zalo-choice-button--zalo" href="https://zalo.me/${number}" target="_blank" rel="noopener noreferrer">Nhắn Zalo</a>
      </div>
    </article>`).join('');
  return modal;
};

const closeZaloChoiceModal = () => {
  const modal = document.querySelector('.zalo-choice-modal');
  if (!modal) return;
  modal.classList.remove('is-open');
  document.body.classList.remove('zalo-choice-modal-open');
  if (lastZaloChoiceTrigger && typeof lastZaloChoiceTrigger.focus === 'function') {
    lastZaloChoiceTrigger.focus({ preventScroll: true });
  }
};

const openZaloChoiceModal = (trigger, mode) => {
  const modal = renderZaloChoiceModal(mode);
  lastZaloChoiceTrigger = trigger || document.activeElement;
  modal.classList.add('is-open');
  document.body.classList.add('zalo-choice-modal-open');
  window.requestAnimationFrame(() => {
    const dialog = modal.querySelector('.zalo-choice-modal__dialog');
    if (!dialog) return;
    dialog.scrollTop = 0;
    dialog.focus({ preventScroll: true });
  });
};

document.addEventListener('click', (event) => {
  const contactChoiceTrigger = event.target.closest('[data-contact-choice]');
  if (contactChoiceTrigger) {
    event.preventDefault();
    event.stopPropagation();
    openZaloChoiceModal(contactChoiceTrigger, contactChoiceTrigger.dataset.contactChoice);
    return;
  }

  const zaloTrigger = event.target.closest('[data-zalo-choice]');
  if (zaloTrigger) {
    event.preventDefault();
    event.stopPropagation();
    openZaloChoiceModal(zaloTrigger, zaloTrigger.dataset.zaloChoice);
    return;
  }

  if (event.target.closest('[data-zalo-choice-close]')) {
    event.preventDefault();
    closeZaloChoiceModal();
  }
}, true);

document.addEventListener('keydown', (event) => {
  const modal = document.querySelector('.zalo-choice-modal.is-open');
  if (!modal) return;

  if (event.key === 'Escape') {
    event.preventDefault();
    closeZaloChoiceModal();
    return;
  }

  if (event.key !== 'Tab') return;
  const focusable = Array.from(modal.querySelectorAll('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'));
  if (!focusable.length) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
});

const dom = {
  siteHeader: document.querySelector('.site-header'),
  menuWrap: document.querySelector('.menu-wrap'),
  hamburger: document.querySelector('.hamburger'),
  dropdownLinks: document.querySelectorAll('[data-menu-link]'),
  navLinks: document.querySelectorAll('.nav-link, [data-menu-link]'),
  hashLinks: document.querySelectorAll('a[href^="#"]'),
  sections: document.querySelectorAll('.section-anchor[id]'),
  carousel: document.querySelector('[data-carousel]'),
  productGrid: document.querySelector('[data-product-grid]'),
  featuredLoadMoreButton: document.querySelector('[data-load-more="featured"]'),
  sizeOptions: document.querySelector('.size-options'),
  featuredSelectedSize: document.querySelector('.selected-size span'),
  searchForm: document.querySelector('[data-search-form]') || document.querySelector('.search-box'),
  searchInput: document.querySelector('#search-input'),
  searchClear: document.querySelector('[data-search-clear]'),
  searchSuggestions: document.querySelector('[data-search-suggestions]'),
  backToTop: document.querySelector('.back-to-top'),
  mobileCall: document.querySelector('[data-call-button]'),
  brandList: document.querySelector('[data-brand-list]'),
  oldTvSeriesBlock: document.querySelector('[data-old-tv-series-block]'),
  oldTvSeriesOptions: document.querySelector('[data-old-tv-series-options]'),
  oldTvSeriesTitle: document.querySelector('[data-old-tv-series-title]'),
  oldTvSeriesStatus: document.querySelector('[data-old-tv-series-status]'),
  newTvSeriesBlock: document.querySelector('[data-new-tv-series-block]'),
  newTvSeriesOptions: document.querySelector('[data-new-tv-series-options]'),
  newTvSeriesTitle: document.querySelector('[data-new-tv-series-title]'),
  newTvSeriesStatus: document.querySelector('[data-new-tv-series-status]'),
  otherProductsMenus: document.querySelectorAll('[data-other-products-menu]'),
  otherProductsToggles: document.querySelectorAll('[data-other-products-toggle]'),
  brandLogoImages: document.querySelectorAll('.brand-logo-box img'),
  serviceIconImages: document.querySelectorAll('[data-service-icon]'),
  productFilterLinks: document.querySelectorAll('[data-product-filter]'),
  usedTvSizeRow: document.querySelector('[data-old-tv-size-row]'),
  usedTvBrandRow: document.querySelector('[data-old-tv-brand-row]'),
  usedTvGrid: document.querySelector('[data-used-tv-grid]'),
  usedTvCount: document.querySelector('[data-used-tv-count]'),
  usedTvEmpty: document.querySelector('[data-used-tv-empty]'),
  usedTvLoadMoreButton: document.querySelector('[data-load-more="oldTv"]'),
  newTvSizeRow: document.querySelector('[data-new-tv-size-row]'),
  newTvBrandRow: document.querySelector('[data-new-tv-brand-row]'),
  newTvGrid: document.querySelector('[data-new-tv-grid]'),
  newTvCount: document.querySelector('[data-new-tv-count]'),
  newTvEmpty: document.querySelector('[data-new-tv-empty]'),
  newTvLoadMoreButton: document.querySelector('[data-load-more="newTv"]'),
};

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const PUBLIC_PRODUCTS_EMPTY_MESSAGE = 'Chưa có sản phẩm phù hợp. Vui lòng liên hệ Anh Minh Store để được tư vấn.';
let productIds = new Set();
let activeSize = dom.featuredSelectedSize?.textContent?.trim() === 'Tất cả' ? '' : dom.featuredSelectedSize?.textContent?.trim() || '';
let activeBrand = '';
let activeType = '';
let featuredSelectedBrand = '';
let featuredSelectedSize = activeSize;
let productsReady = false;
let searchSuggestionsState = [];
let searchSuggestionsIndex = -1;
let searchSuggestionsTimer = null;
let searchSuggestionsRequestId = 0;

const initialSearchQuery = new URLSearchParams(window.location.search || '').get('search')?.trim() || '';

const mobileSearchMedia = window.matchMedia('(max-width: 767px)');
const MOBILE_SEARCH_TOP_THRESHOLD = 40;
const MOBILE_SEARCH_HIDE_THRESHOLD = 12;
const MOBILE_SEARCH_SHOW_THRESHOLD = 8;
let mobileSearchInputFocused = false;
let mobileSearchScrollIntent = 0;
let mobileSearchIgnoreScrollUntil = 0;

const isMobileSearchViewport = () => mobileSearchMedia.matches;

const setMobileSearchVisibility = (isVisible) => {
  if (!dom.siteHeader) return;
  if (!isMobileSearchViewport()) {
    dom.siteHeader.classList.remove('mobile-search-hidden');
    mobileSearchScrollIntent = 0;
    return;
  }

  const shouldShow = Boolean(
    isVisible
    || mobileSearchInputFocused
    || dom.menuWrap?.classList.contains('is-open')
    || Math.max(0, window.scrollY || 0) <= MOBILE_SEARCH_TOP_THRESHOLD,
  );
  const nextHidden = !shouldShow;
  const wasHidden = dom.siteHeader.classList.contains('mobile-search-hidden');
  dom.siteHeader.classList.toggle('mobile-search-hidden', nextHidden);
  if (wasHidden !== nextHidden) {
    mobileSearchIgnoreScrollUntil = performance.now() + 240;
  }
};

const syncMobileSearchForViewport = () => {
  mobileSearchScrollIntent = 0;
  setMobileSearchVisibility(true);
};

if (dom.searchInput) {
  dom.searchInput.addEventListener('focus', () => {
    mobileSearchInputFocused = true;
    mobileSearchScrollIntent = 0;
    setMobileSearchVisibility(true);
  });

  dom.searchInput.addEventListener('blur', () => {
    mobileSearchInputFocused = false;
    mobileSearchScrollIntent = 0;
  });
}

dom.searchForm?.addEventListener('pointerdown', () => {
  mobileSearchScrollIntent = 0;
  setMobileSearchVisibility(true);
}, { passive: true });

if (typeof mobileSearchMedia.addEventListener === 'function') {
  mobileSearchMedia.addEventListener('change', syncMobileSearchForViewport);
} else if (typeof mobileSearchMedia.addListener === 'function') {
  mobileSearchMedia.addListener(syncMobileSearchForViewport);
}

setMobileSearchVisibility(true);


const BRAND_LOGO_WIDTH = 48;
const BRAND_LOGO_HEIGHT = 48;
const BRAND_DATA = window.AnhMinhCard.brands;
const TV_SERIES_BY_BRAND = {
  Samsung: [
    { label: 'Crystal UHD', aliases: ['crystal uhd', 'crystal', 'crystal 4k'] },
    { label: 'QLED', aliases: ['qled', 'quantum dot'] },
    { label: 'Neo QLED / Mini LED', aliases: ['neo qled', 'neo quantum', 'mini led', 'neo led'] },
    { label: 'OLED', aliases: ['oled'] },
    { label: 'Lifestyle TV', aliases: ['lifestyle', 'the frame', 'the serif', 'the sero', 'the terrace'] },
    { label: 'The Frame', aliases: ['the frame'] },
    { label: 'The Serif', aliases: ['the serif'] },
    { label: 'The Sero', aliases: ['the sero'] },
    { label: 'UHD / 4K UHD', aliases: ['uhd', '4k uhd', 'ultra hd'] },
    { label: 'HD / Full HD', aliases: ['hd', 'full hd', 'fhd', 'h series', 'h5000', 'h5000f', 'ls32h5000f', '32h5000f'] },
    { label: 'LED', aliases: ['led'] },
  ],
  LG: [
    { label: 'OLED', aliases: ['oled'] },
    { label: 'QNED', aliases: ['qned'] },
    { label: 'NanoCell', aliases: ['nanocell', 'nano cell'] },
    { label: 'UHD / 4K UHD', aliases: ['uhd', '4k uhd', 'ultra hd'] },
    { label: 'LED', aliases: ['led'] },
    { label: 'webOS', aliases: ['webos', 'web os'] },
    { label: 'StanbyME', aliases: ['stanbyme', 'stanby me'] },
  ],
  Sony: [
    { label: 'OLED', aliases: ['oled'] },
    { label: 'Mini LED', aliases: ['mini led'] },
    { label: 'Full Array LED', aliases: ['full array led', 'full array'] },
    { label: 'BRAVIA XR', aliases: ['bravia xr', 'cognitive processor xr', 'xr cognitive', 'processor xr'] },
    { label: 'BRAVIA', aliases: ['bravia'] },
    { label: 'Google TV', aliases: ['google tv', 'google tivi'] },
    { label: 'UHD / 4K UHD', aliases: ['uhd', '4k uhd', 'ultra hd'] },
    { label: 'LED', aliases: ['led'] },
  ],
  Toshiba: [
    { label: 'Z Series', aliases: ['z series', 'z670', 'z770'] },
    { label: 'M Series', aliases: ['m series', 'm550', 'm650'] },
    { label: 'C Series', aliases: ['c series', 'c350', 'c350lp', '50c350', '55c350', '65c350', '75c350', '50c350lp', '55c350lp', '65c350lp', '75c350lp', 'c450'] },
    { label: 'V Series', aliases: ['v series', 'v35', 'v35rp', '32v35', '43v35', '32v35rp', '43v35rp'] },
    { label: 'QLED', aliases: ['qled'] },
    { label: 'REGZA', aliases: ['regza'] },
    { label: 'Google TV', aliases: ['google tv'] },
    { label: 'Android TV', aliases: ['android tv'] },
    { label: 'UHD / 4K UHD', aliases: ['uhd', '4k uhd', 'ultra hd'] },
    { label: 'LED', aliases: ['led'] },
  ],
  Hisense: [
    { label: 'ULED', aliases: ['uled'] },
    { label: 'ULED Mini LED', aliases: ['uled mini led', 'mini led'] },
    { label: 'QLED', aliases: ['qled', 'quantum dot'] },
    { label: 'Laser TV', aliases: ['laser tv', 'laser'] },
    { label: 'U Series', aliases: ['u series', 'u6', 'u7', 'u8'] },
    { label: 'A Series', aliases: ['a series', 'a4', 'a6'] },
    { label: 'UHD / 4K UHD', aliases: ['uhd', '4k uhd', 'ultra hd'] },
    { label: 'Google TV', aliases: ['google tv'] },
    { label: 'VIDAA', aliases: ['vidaa'] },
  ],
  TCL: [
    { label: 'QLED', aliases: ['qled', 'quantum dot'] },
    { label: 'Mini LED', aliases: ['mini led'] },
    { label: 'C Series', aliases: ['c series', 'c645', 'c745', 'c755', 'c845'] },
    { label: 'P Series', aliases: ['p series', 'p635', 'p735', 'p745'] },
    { label: 'S Series', aliases: ['s series', 's5400', 's5500'] },
    { label: 'Google TV', aliases: ['google tv'] },
    { label: 'Android TV', aliases: ['android tv'] },
    { label: 'UHD / 4K UHD', aliases: ['uhd', '4k uhd', 'ultra hd'] },
    { label: 'LED', aliases: ['led'] },
  ],
  Panasonic: [
    { label: 'OLED', aliases: ['oled'] },
    { label: 'LED', aliases: ['led'] },
    { label: 'UHD / 4K UHD', aliases: ['uhd', '4k uhd', 'ultra hd'] },
    { label: 'Android TV', aliases: ['android tv'] },
    { label: 'Google TV', aliases: ['google tv'] },
    { label: 'MX Series', aliases: ['mx series', 'mx'] },
    { label: 'LX Series', aliases: ['lx series', 'lx'] },
    { label: 'JX Series', aliases: ['jx series', 'jx'] },
  ],
  Sharp: [
    { label: 'AQUOS', aliases: ['aquos'] },
    { label: 'QLED', aliases: ['qled'] },
    { label: 'Android TV', aliases: ['android tv'] },
    { label: 'Google TV', aliases: ['google tv'] },
    { label: 'UHD / 4K UHD', aliases: ['uhd', '4k uhd', 'ultra hd'] },
    { label: 'LED', aliases: ['led'] },
  ],
  Xiaomi: [
    { label: 'Xiaomi Smart Display S Mini LED', aliases: ['smart display s mini led', 'smart display mini led', 'smart display', 's mini led 98', 'l98mc-stwn', 'l98mc'] },
    { label: 'Xiaomi S Pro Mini LED', aliases: ['s pro mini led', 'xiaomi s pro mini led', 's pro', 'l75mb-ssea', 'l65mb-ssea', 'l55mb-ssea', 'l75mb', 'l65mb', 'l55mb'] },
    { label: 'Xiaomi S Mini LED', aliases: ['s mini led', 'xiaomi s mini led', 's mini led 2026', 'mini led 2026', 'l75mc-ssea', 'l65mc-ssea', 'l55mc-ssea', 'l75mc', 'l65mc', 'l55mc'] },
    { label: 'Xiaomi TV A Pro', aliases: ['a pro', 'tv a pro', 'xiaomi tv a pro', 'qled a pro', 'l75mb-apsea', 'l65mb-apsea', 'l55mb-apsea', 'l43mb-apsea'] },
    { label: 'Xiaomi TV A', aliases: ['tv a', 'xiaomi tv a', 'a series', 'xiaomi a', 'l32mb-apsea', 'l65mb-asea', 'l55mb-asea', 'l43mb-ausea', 'l43mb-afsea'] },
    { label: 'Xiaomi TV P1', aliases: ['p1', 'tv p1'] },
    { label: 'Mini LED', aliases: ['mini led'] },
    { label: 'QLED', aliases: ['qled'] },
    { label: 'UHD / 4K UHD', aliases: ['uhd', '4k uhd', 'ultra hd'] },
    { label: 'HD / Full HD', aliases: ['hd', 'full hd', 'fhd'] },
    { label: 'Google TV', aliases: ['google tv', 'google tivi'] },
    { label: 'Android TV', aliases: ['android tv'] },
  ],
  Casper: [
    { label: 'Casper Smart TV', aliases: ['smart tv', 'casper smart'] },
    { label: 'Android TV', aliases: ['android tv'] },
    { label: 'Google TV', aliases: ['google tv'] },
    { label: 'QLED', aliases: ['qled'] },
    { label: 'UHD / 4K UHD', aliases: ['uhd', '4k uhd', 'ultra hd'] },
    { label: 'HD / Full HD', aliases: ['hd', 'full hd', 'fhd'] },
    { label: 'LED', aliases: ['led'] },
  ],
  Coocaa: [
    { label: 'Coocaa Smart TV', aliases: ['smart tv', 'coocaa smart'] },
    { label: 'S Series', aliases: ['s series', 's3', 's6', 's7'] },
    { label: 'Y Series', aliases: ['y series', 'y72'] },
    { label: 'QLED', aliases: ['qled'] },
    { label: 'UHD / 4K UHD', aliases: ['uhd', '4k uhd', 'ultra hd'] },
    { label: 'Google TV', aliases: ['google tv'] },
    { label: 'Android TV', aliases: ['android tv'] },
    { label: 'LED', aliases: ['led'] },
  ],
  Skyworth: [
    { label: 'Skyworth Smart TV', aliases: ['smart tv', 'skyworth smart'] },
    { label: 'QLED', aliases: ['qled'] },
    { label: 'OLED', aliases: ['oled'] },
    { label: 'UHD / 4K UHD', aliases: ['uhd', '4k uhd', 'ultra hd'] },
    { label: 'Google TV', aliases: ['google tv'] },
    { label: 'Android TV', aliases: ['android tv'] },
    { label: 'SUE Series', aliases: ['sue', 'sue series'] },
    { label: 'G Series', aliases: ['g series', 'g3a'] },
  ],
  Philips: [
    { label: 'Ambilight', aliases: ['ambilight'] },
    { label: 'OLED', aliases: ['oled'] },
    { label: 'The One', aliases: ['the one'] },
    { label: 'Performance Series', aliases: ['performance series'] },
    { label: 'UHD / 4K UHD', aliases: ['uhd', '4k uhd', 'ultra hd'] },
    { label: 'Google TV', aliases: ['google tv'] },
    { label: 'Android TV', aliases: ['android tv'] },
    { label: 'LED', aliases: ['led'] },
  ],
  Hitachi: [
    { label: 'Hitachi Smart TV', aliases: ['smart tv', 'hitachi smart'] },
    { label: 'Android TV', aliases: ['android tv'] },
    { label: 'Google TV', aliases: ['google tv'] },
    { label: 'QLED', aliases: ['qled'] },
    { label: 'UHD / 4K UHD', aliases: ['uhd', '4k uhd', 'ultra hd'] },
    { label: 'LED', aliases: ['led'] },
  ],
};

const GENERAL_TV_SERIES_OPTIONS = [
  { label: 'Crystal UHD', aliases: ['crystal uhd', 'crystal', 'crystal 4k'] },
  { label: 'QLED', aliases: ['qled', 'quantum dot'] },
  { label: 'Neo QLED', aliases: ['neo qled', 'neo quantum'] },
  { label: 'OLED', aliases: ['oled'] },
  { label: 'Mini LED', aliases: ['mini led', 'uled mini led'] },
  { label: 'QNED', aliases: ['qned'] },
  { label: 'NanoCell', aliases: ['nanocell', 'nano cell', 'nano'] },
  { label: 'LED', aliases: ['led'] },
  { label: 'UHD / 4K UHD', aliases: ['uhd', '4k uhd', 'ultra hd'] },
  { label: 'Google TV', aliases: ['google tv'] },
  { label: 'Android TV', aliases: ['android tv'] },
  { label: 'Smart TV', aliases: ['smart tv', 'smart tivi'] },
];
const FILTER_ALL_VALUE = 'all';
const FILTER_ALL_LABEL = 'Tất cả';
const TV_SERIES_ALL_LABEL = 'Tất cả dòng';
const BRAND_ALL_LABEL = 'Tất cả hãng';
const PRODUCTS_BATCH_SIZES = Object.freeze({
  featured: 12,
  newTv: 20,
  oldTv: 20,
});
const visibleCounts = {
  featured: PRODUCTS_BATCH_SIZES.featured,
  newTv: PRODUCTS_BATCH_SIZES.newTv,
  oldTv: PRODUCTS_BATCH_SIZES.oldTv,
};

const FILTER_EMPTY_MESSAGE = 'Chưa có sản phẩm thuộc hãng này. Vui lòng chọn hãng khác hoặc liên hệ Anh Minh Store.';

const escapeHtml = (value = '') =>
  String(value).replace(/[&<>'"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[char]);

const formatProductCardSize = (size = '') =>
  String(size)
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\binch\b/gi, 'inch');

const PRODUCT_STOCK_STATUS = {
  available: 'Đang bán',
  sold: 'Đã bán',
  coming_soon: 'Hàng sắp về',
  hidden: 'Tạm ẩn',
};

const normalizeStockStatus = (value = '') => {
  const normalized = String(value || '').trim().toLowerCase();
  return Object.prototype.hasOwnProperty.call(PRODUCT_STOCK_STATUS, normalized) ? normalized : 'available';
};

const getProductStockStatusLabel = (value = '') => PRODUCT_STOCK_STATUS[normalizeStockStatus(value)] || PRODUCT_STOCK_STATUS.available;

const isPublicStockStatus = (value = '') => {
  const status = normalizeStockStatus(value);
  return status !== 'sold' && status !== 'hidden';
};

const normalizeProduct = (product = {}, index = 0) => {
  const fallbackId = `san-pham-${index + 1}`;
  const id = String(product.id || fallbackId).trim();

  if (productIds.has(id)) {
    console.warn(`Sản phẩm trùng id: ${id}`);
  }
  productIds.add(id);

  return {
    id,
    brand: String(product.brand || '').trim(),
    model: product.model || 'Tivi đang cập nhật',
    name: product.name || '',
    fullName: product.fullName || product.full_name || product.name || product.model || 'Tivi đang cập nhật',
    full_name: product.full_name || product.fullName || product.name || product.model || 'Tivi đang cập nhật',
    size: product.size || 'Liên hệ tư vấn',
    capacityOrSize: product.capacityOrSize || product.capacity_or_size || product.size || 'Liên hệ tư vấn',
    capacity_or_size: product.capacity_or_size || product.capacityOrSize || product.size || 'Liên hệ tư vấn',
    type: product.type || 'Tivi',
    category: product.category || '',
    subcategory: product.subcategory || '',
    updated_at: product.updated_at,
    series: product.series || '',
    line: product.line || '',
    tv_line: product.tv_line || '',
    product_line: product.product_line || '',
    condition: product.condition || 'Liên hệ kiểm tra tình trạng',
    warranty: product.warranty || '',
    features: Array.isArray(product.features) && product.features.length ? product.features : [],
    oldPrice: product.oldPrice || product.old_price || '',
    price_reference: product.price_reference,
    price: product.price || 'Giá đang cập nhật',
    image: product.image || product.image_url || product.imageUrl || (Array.isArray(product.image_urls) ? product.image_urls[0] : '') || (Array.isArray(product.imageUrls) ? product.imageUrls[0] : ''),
    images: Array.isArray(product.images) ? product.images : (Array.isArray(product.image_urls) ? product.image_urls : (Array.isArray(product.imageUrls) ? product.imageUrls : [])),
    badge: product.badge || 'Tư vấn',
    description: product.description || 'Vui lòng liên hệ Anh Minh Store để được tư vấn chi tiết.',
    overview: product.overview || '',
    specifications: product.specifications || product.specs || '',
    searchableText: product.searchableText || product.searchable_text || '',
    sortOrder: Number(product.sort_order ?? product.sortOrder ?? index),
    isFeatured: Boolean(product.is_featured ?? product.isFeatured ?? false),
    isActive: Boolean(product.is_active ?? product.isActive ?? true),
    stockStatus: normalizeStockStatus(product.stock_status ?? product.stockStatus),
    categoryStickerMode: product.categoryStickerMode ?? product.category_sticker_mode ?? 'auto',
    category_sticker_mode: product.category_sticker_mode ?? product.categoryStickerMode ?? 'auto',
    promoStickerMode: product.promoStickerMode ?? product.promo_sticker_mode ?? 'none',
    promo_sticker_mode: product.promo_sticker_mode ?? product.promoStickerMode ?? 'none',
    customStickerUrl: product.customStickerUrl ?? product.custom_sticker_url ?? '',
    custom_sticker_url: product.custom_sticker_url ?? product.customStickerUrl ?? '',
  };
};


const COMPARE_STORAGE_KEY = 'anhMinhCompareProducts';
const COMPARE_MAX_PRODUCTS = 3;

const safeReadJsonArray = (key) => {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(key) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    return [];
  }
};

const safeWriteJsonArray = (key, value) => {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    return false;
  }
};

const getCompareProductId = (product = {}) => String(product.id || product.product_id || product.model || product.fullName || product.full_name || '').trim();

const getProductImageForStorage = (product = {}) => {
  if (product.image) return product.image;
  if (product.image_url) return product.image_url;
  if (product.imageUrl) return product.imageUrl;
  if (Array.isArray(product.images) && product.images[0]) return product.images[0];
  if (Array.isArray(product.image_urls) && product.image_urls[0]) return product.image_urls[0];
  if (Array.isArray(product.imageUrls) && product.imageUrls[0]) return product.imageUrls[0];
  return '';
};

const buildComparableProduct = (product = {}) => {
  const id = getCompareProductId(product);
  const fullName = product.fullName || product.full_name || product.name || product.model || 'Tivi đang cập nhật';
  const detailUrl = product.detail_url || product.detailUrl || (id ? getProductCardDetailUrl({ id }) : 'index.html#san-pham');
  return {
    id,
    full_name: fullName,
    fullName,
    brand: product.brand || '',
    model: product.model || '',
    size: product.size || '',
    type: product.type || '',
    price: product.price || 'Giá đang cập nhật',
    original_price: product.original_price || product.originalPrice || product.old_price || product.oldPrice || '',
    oldPrice: product.oldPrice || product.old_price || product.original_price || product.originalPrice || '',
    price_reference: product.price_reference,
    warranty: product.warranty || '',
    condition: window.AnhMinhCard?.publicConditionFor?.(product) || '',
    status: product.status || product.stockStatus || product.stock_status || '',
    overview: product.overview || product.description || '',
    features: Array.isArray(product.features) ? product.features.slice(0, 4) : product.features || '',
    operating_system: product.operating_system || product.operatingSystem || product.os || '',
    production_year: product.production_year || product.productionYear || product.year || '',
    origin: product.origin || product.made_in || product.madeIn || '',
    image_url: getProductImageForStorage(product),
    detail_url: detailUrl,
  };
};

const showCompareToast = (message) => {
  if (!message) return;
  let toast = document.querySelector('[data-compare-toast]');
  if (!toast) {
    toast = document.createElement('div');
    toast.className = 'compare-toast';
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    toast.dataset.compareToast = 'true';
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.add('is-visible');
  window.clearTimeout(showCompareToast.timer);
  showCompareToast.timer = window.setTimeout(() => toast.classList.remove('is-visible'), 2400);
};

const getCompareProducts = () => safeReadJsonArray(COMPARE_STORAGE_KEY).filter((item) => getCompareProductId(item));
const isProductInCompare = (productId) => getCompareProducts().some((item) => item.id === String(productId));

const updateCompareButtons = (root = document) => {
  root.querySelectorAll('[data-compare-product-id]').forEach((button) => {
    const productId = button.dataset.compareProductId || '';
    const isSelected = isProductInCompare(productId);
    button.classList.toggle('is-selected', isSelected);
    button.setAttribute('aria-pressed', String(isSelected));
    const productLabel = button.dataset.compareProductLabel || 'sản phẩm';
    button.textContent = isSelected ? 'Đã chọn' : 'So sánh';
    button.setAttribute('aria-label', isSelected ? `Xoá ${productLabel} khỏi so sánh` : `Thêm ${productLabel} vào so sánh`);
  });
};

const setCompareProducts = (items) => {
  const normalized = [];
  items.forEach((item) => {
    const comparable = buildComparableProduct(item);
    if (!comparable.id || normalized.some((existing) => existing.id === comparable.id)) return;
    normalized.push(comparable);
  });
  safeWriteJsonArray(COMPARE_STORAGE_KEY, normalized.slice(0, COMPARE_MAX_PRODUCTS));
  document.dispatchEvent(new CustomEvent('anhminh:compare-updated'));
  return normalized;
};

const addProductToCompare = (product) => {
  const comparable = buildComparableProduct(product);
  if (!comparable.id) return { added: false, reason: 'missing' };
  const items = getCompareProducts();
  if (items.some((item) => item.id === comparable.id)) {
    updateCompareBar();
    showCompareToast('Đã thêm vào danh sách so sánh.');
    return { added: false, reason: 'duplicate' };
  }
  if (items.length >= COMPARE_MAX_PRODUCTS) {
    showCompareToast('Bạn có thể so sánh tối đa 3 sản phẩm.');
    return { added: false, reason: 'limit' };
  }
  setCompareProducts([comparable, ...items]);
  showCompareToast('Đã thêm vào danh sách so sánh.');
  return { added: true };
};

const removeProductFromCompare = (productId) => {
  const nextItems = getCompareProducts().filter((item) => item.id !== String(productId));
  setCompareProducts(nextItems);
  showCompareToast('Đã xoá khỏi danh sách so sánh.');
};

const clearCompareProducts = () => {
  setCompareProducts([]);
  showCompareToast('Đã xoá khỏi danh sách so sánh.');
};

const toggleProductCompare = (product) => {
  const comparable = buildComparableProduct(product);
  if (!comparable.id) return { added: false, reason: 'missing' };
  if (isProductInCompare(comparable.id)) {
    removeProductFromCompare(comparable.id);
    return { added: false, removed: true };
  }
  return addProductToCompare(product);
};

const getCompareBar = () => {
  let bar = document.querySelector('[data-compare-bar]');
  if (bar) return bar;
  bar = document.createElement('aside');
  bar.className = 'compare-bar';
  bar.dataset.compareBar = 'true';
  bar.setAttribute('aria-live', 'polite');
  bar.innerHTML = `
    <p data-compare-bar-count>Đang so sánh: 0 sản phẩm</p>
    <div class="compare-bar__actions">
      <a class="btn btn--primary compare-bar__view" href="/compare.html">Xem so sánh</a>
      <button class="btn btn--secondary compare-bar__clear" type="button" data-compare-clear>Xoá tất cả</button>
    </div>`;
  document.body.appendChild(bar);
  bar.querySelector('[data-compare-clear]')?.addEventListener('click', clearCompareProducts);
  return bar;
};

const updateCompareBar = () => {
  const items = getCompareProducts();
  const bar = getCompareBar();
  const count = bar.querySelector('[data-compare-bar-count]');
  if (count) count.textContent = `Đang so sánh: ${items.length} sản phẩm`;
  bar.classList.toggle('is-visible', items.length > 0);
};

const renderComparePage = () => {
  const root = document.querySelector('[data-compare-page]');
  if (!root) return;
  const items = getCompareProducts();
  if (!items.length) {
    root.innerHTML = `
      <div class="compare-empty">
        <p>Bạn chưa chọn sản phẩm nào để so sánh.</p>
      </div>`;
    return;
  }

  const renderValue = (value) => {
    if (Array.isArray(value)) return value.filter(Boolean).map((item) => escapeHtml(item)).join('<br>') || '—';
    return value ? escapeHtml(value) : '—';
  };
  const rows = [
    ['Hình ảnh', (item) => item.image_url ? `<img class="compare-product-image" src="${escapeHtml(item.image_url)}" alt="${escapeHtml(item.full_name || item.fullName || 'Tivi so sánh')}" loading="lazy" decoding="async" />` : '<span class="compare-image-placeholder">Ảnh đang cập nhật</span>'],
    ['Tên sản phẩm', (item) => renderValue(item.full_name || item.fullName)],
    ['Hãng', (item) => renderValue(item.brand)],
    ['Model', (item) => renderValue(item.model)],
    ['Kích thước', (item) => renderValue(item.size)],
    ['Loại sản phẩm', (item) => renderValue(item.type)],
    ['Giá bán', (item) => renderValue(item.price) + window.AnhMinhCard.referenceHtml(item,true)],
    ['Bảo hành', (item) => renderValue(window.AnhMinhCard.warrantyFor(item))],
    ...(items.some(item => item.condition) ? [['Tình trạng', (item) => renderValue(item.condition)]] : []),
    ['Công nghệ nổi bật / tổng quan nếu có', (item) => renderValue(item.features || item.overview)],
    ['Hệ điều hành nếu có', (item) => renderValue(item.operating_system)],
    ['Năm sản xuất nếu có', (item) => renderValue(item.production_year)],
    ['Xuất xứ nếu có', (item) => renderValue(item.origin)],
    ['Link xem chi tiết', (item) => `<a class="btn btn--secondary compare-detail-link" href="${escapeHtml(item.detail_url || createProductDetailUrl(item))}">Xem chi tiết</a>`],
  ];

  root.innerHTML = `
    <div class="compare-page-actions">
      <a class="btn btn--secondary" href="index.html#san-pham">Thêm sản phẩm khác</a>
      <button class="btn btn--secondary" type="button" data-compare-clear-page>Xoá tất cả</button>
    </div>
    <div class="compare-table-wrap" tabindex="0" aria-label="Bảng so sánh tivi">
      <table class="compare-table" style="--compare-product-count: ${items.length}">
        <colgroup>
          <col class="compare-table__criteria-col">
          ${items.map(() => '<col class="compare-table__product-col">').join('')}
        </colgroup>
        <thead>
          <tr>
            <th scope="col">Tiêu chí</th>
            ${items.map((item) => `<th scope="col">${escapeHtml(item.full_name || item.fullName || 'Sản phẩm')}</th>`).join('')}
          </tr>
        </thead>
        <tbody>
          ${rows.map(([label, render]) => `<tr><th scope="row">${escapeHtml(label)}</th>${items.map((item) => `<td>${render(item)}</td>`).join('')}</tr>`).join('')}
          <tr>
            <th scope="row">Thao tác</th>
            ${items.map((item) => `<td><button class="btn btn--secondary" type="button" data-compare-remove="${escapeHtml(item.id)}" aria-label="Xoá ${escapeHtml(item.full_name || item.fullName || 'sản phẩm')} khỏi so sánh">Xoá khỏi so sánh</button></td>`).join('')}
          </tr>
        </tbody>
      </table>
    </div>
    <div class="compare-card-list">
      ${items.map((item) => `
        <article class="compare-mobile-card">
          <div class="compare-mobile-card__image">${item.image_url ? `<img src="${escapeHtml(item.image_url)}" alt="${escapeHtml(item.full_name || item.fullName || 'Tivi so sánh')}" loading="lazy" decoding="async" />` : '<span>Ảnh đang cập nhật</span>'}</div>
          <h2>${escapeHtml(item.full_name || item.fullName || 'Sản phẩm')}</h2>
          <p><strong>Hãng:</strong> ${renderValue(item.brand)}</p>
          <p><strong>Model:</strong> ${renderValue(item.model)}</p>
          <p><strong>Kích thước:</strong> ${renderValue(item.size)}</p>
          <p><strong>Loại:</strong> ${renderValue(item.type)}</p>
          <p><strong>Giá bán:</strong> ${renderValue(item.price)} ${window.AnhMinhCard.referenceHtml(item,true)}</p>
          <p><strong>Bảo hành:</strong> ${renderValue(window.AnhMinhCard.warrantyFor(item))}</p>
          ${item.condition ? `<p><strong>Tình trạng:</strong> ${renderValue(item.condition)}</p>` : ''}
          <a class="btn btn--primary" href="${escapeHtml(item.detail_url || createProductDetailUrl(item))}">Xem chi tiết</a>
          <button class="btn btn--secondary" type="button" data-compare-remove="${escapeHtml(item.id)}">Xoá khỏi so sánh</button>
        </article>`).join('')}
    </div>`;
};

window.AnhMinhCompare = {
  add: addProductToCompare,
  remove: removeProductFromCompare,
  clear: clearCompareProducts,
  get: getCompareProducts,
  updateBar: updateCompareBar,
  updateButtons: updateCompareButtons,
  renderPage: renderComparePage,
  buildProduct: buildComparableProduct,
};

document.addEventListener('anhminh:compare-updated', () => {
  updateCompareBar();
  updateCompareButtons();
  renderComparePage();
});

document.addEventListener('click', (event) => {
  const removeButton = event.target.closest('[data-compare-remove]');
  if (removeButton) {
    event.preventDefault();
    removeProductFromCompare(removeButton.dataset.compareRemove);
    return;
  }
  const clearPageButton = event.target.closest('[data-compare-clear-page]');
  if (clearPageButton) {
    event.preventDefault();
    clearCompareProducts();
  }
});

window.addEventListener('storage', (event) => {
  if (event.key === COMPARE_STORAGE_KEY) {
    updateCompareBar();
    updateCompareButtons();
    renderComparePage();
  }
});

window.addEventListener('DOMContentLoaded', () => {
  updateCompareBar();
  renderComparePage();
});

let products = [];
let campaignProducts = [];

// Validate the raw public query result before defaults can hide its origin or visibility.
const isPublishedRow = row => Boolean(row?.id && row.is_active === true &&
  !row.is_hidden && !row.is_draft && !row.is_test && !row.is_demo && !row.test_only &&
  ![row.source,row.data_source,row.status,row.product_status,row.visibility,row.stock_status,row.stockStatus]
    .some(value => /^(demo|mock|fixture|test[_-]?only|draft|hidden|inactive|private|archived|unpublished|sold)$/i.test(String(value ?? '').trim())));

const publishProductsForChatbot = () => {
  window.anhMinhProducts = products;
  window.siteProducts = products;
  window.currentProducts = products;
};

const normalizeSourceProducts = (sourceProducts = []) => {
  productIds = new Set();
  return sourceProducts.map(normalizeProduct).sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
};

publishProductsForChatbot();

const getBrandNameFromLogo = (image) => image.alt.replace(/^Logo\s+/i, '').trim();
const normalizeFilterValue = (value = '') => String(value).trim();
const isAllFilter = (value = '') => {
  const normalizedValue = normalizeText(normalizeFilterValue(value));
  return ['', FILTER_ALL_VALUE, normalizeText(FILTER_ALL_LABEL), normalizeText(BRAND_ALL_LABEL), normalizeText(TV_SERIES_ALL_LABEL)].includes(normalizedValue);
};
const normalizeFilterSelection = (value = '') => (isAllFilter(value) ? FILTER_ALL_VALUE : normalizeFilterValue(value));
const normalizeBrand = (value = '') => normalizeFilterValue(value).toLowerCase();
const getBrandInitial = (brandName = '') => normalizeFilterValue(brandName).charAt(0).toUpperCase() || 'T';
const normalizeVietnameseText = (value = '') => String(value)
  .trim()
  .toLowerCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/đ/g, 'd')
  .replace(/\s+/g, ' ');

const normalizeText = normalizeVietnameseText;

const stringifySearchPart = (value) => {
  if (value === null || value === undefined) return '';
  if (Array.isArray(value)) return value.map(stringifySearchPart).join(' ');
  if (typeof value === 'object') return Object.values(value).map(stringifySearchPart).join(' ');
  return String(value);
};

const getProductSearchText = (product = {}) => [
  product.brand,
  product.model,
  product.fullName,
  product.full_name,
  product.name,
  product.size,
  product.type,
  product.series,
  product.line,
  product.tv_line,
  product.product_line,
  product.badge,
  product.price,
  product.oldPrice,
  product.old_price,
  product.features,
  product.description,
  product.overview,
  product.specifications,
  product.searchableText,
]
  .map(stringifySearchPart)
  .join(' ');

const normalizeSearchText = (value = '') => normalizeText(value)
  .replace(/[^a-z0-9]+/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();

if (initialSearchQuery && dom.searchInput) {
  dom.searchInput.value = initialSearchQuery;
  searchTerm = normalizeSearchText(initialSearchQuery);
  if (dom.searchClear) dom.searchClear.hidden = false;
  if (dom.featuredSelectedSize) dom.featuredSelectedSize.textContent = `Tìm: ${initialSearchQuery}`;
}

const normalizeModelCode = (value = '') => normalizeText(value)
  .replace(/[\s\-_.\/]+/g, '')
  .replace(/[^a-z0-9]/g, '');

const SEARCH_KNOWN_BRANDS = [
  'samsung',
  'lg',
  'sony',
  'tcl',
  'toshiba',
  'hisense',
  'xiaomi',
  'coocaa',
  'casper',
  'sharp',
  'panasonic',
  'aqua',
  'skyworth',
  'ffalcon',
  'philips',
];

const SEARCH_MODEL_STOP_TOKENS = new Set([
  '4k', '8k', 'uhd', 'fhd', 'hd', 'qled', 'oled', 'miniled', 'led',
  'tivi', 'tv', 'television', 'smart', 'google', 'android', 'ai', 'inch',
]);

const SEARCH_MODEL_CONTEXT_TOKENS = new Set([
  'tim', 'mua', 'gia', 're', 'san', 'pham', 'model', 'ma', 'mau', 'dong', 'hang',
  'tivi', 'tv', 'television', 'smart', 'inch',
]);

const SEARCH_TV_SIZE_TOKENS = new Set([
  '24', '27', '28', '32', '40', '42', '43', '48', '49', '50', '55', '58',
  '60', '65', '70', '75', '77', '82', '83', '85', '86', '98', '100', '110', '115',
]);

const canonicalizeSearchText = (value = '') => normalizeSearchText(value)
  .replace(/\bqd\s+mini\s+led\b/g, 'qd miniled')
  .replace(/\bmini\s+led\b/g, 'miniled')
  .replace(/\bq\s+led\b/g, 'qled')
  .replace(/\bfull\s+hd\b/g, 'fhd')
  .replace(/\bultra\s+hd\b/g, '4k')
  .replace(/\b(?:uhd|4k)\b/g, '4k')
  .replace(/\b(?:television|tv)\b/g, 'tivi')
  .replace(/\s+/g, ' ')
  .trim();

const SEARCH_TECHNOLOGY_LABELS = Object.freeze({
  'qled': 'QLED',
  'mini-led': 'Mini LED',
  'qd-mini-led': 'QD-Mini LED',
  'oled': 'OLED',
  'led': 'LED',
  '4k-uhd': '4K/UHD',
  'full-hd': 'Full HD',
  'hd': 'HD',
});

const getProductTechnologyTaxonomy = (product = {}) => {
  const officialName = normalizeSearchText([
    product.category,
    product.subcategory,
    product.fullName,
    product.full_name,
    product.name,
  ].map(stringifySearchPart).join(' '));
  const compactName = officialName.replace(/\s+/g, '');
  const technologies = new Set();
  const hasQdMiniLed = compactName.includes('qdminiled');
  const hasMiniLed = !hasQdMiniLed && compactName.includes('miniled');
  const hasQled = !hasQdMiniLed && !hasMiniLed && compactName.includes('qled');
  const hasOled = !hasQdMiniLed && !hasMiniLed && !hasQled && compactName.includes('oled');

  if (hasQdMiniLed) technologies.add('qd-mini-led');
  else if (hasMiniLed) technologies.add('mini-led');
  else if (hasQled) technologies.add('qled');
  else if (hasOled) technologies.add('oled');
  else if (/\bled\b/.test(officialName)) technologies.add('led');

  if (/\b(?:4k|uhd|ultra hd)\b/.test(officialName)) technologies.add('4k-uhd');
  if (/\b(?:full hd|fhd)\b/.test(officialName)) technologies.add('full-hd');
  else if (/\bhd\b/.test(officialName) && !technologies.has('4k-uhd')) technologies.add('hd');
  return [...technologies];
};

const getTechnologyQueryIntent = (query = '') => {
  const normalizedQuery = normalizeSearchText(query);
  const compactQuery = normalizedQuery.replace(/\s+/g, '');
  const technologies = [];
  if (compactQuery.includes('qdminiled')) technologies.push('qd-mini-led');
  else if (compactQuery.includes('miniled')) technologies.push('mini-led');
  else if (compactQuery.includes('qled')) technologies.push('qled');
  else if (compactQuery.includes('oled')) technologies.push('oled');
  else if (/\bled\b/.test(normalizedQuery)) technologies.push('led');

  if (/\b(?:full hd|fhd)\b/.test(normalizedQuery)) technologies.push('full-hd');
  else if (/\b(?:4k|uhd|ultra hd)\b/.test(normalizedQuery)) technologies.push('4k-uhd');
  else if (/\bhd\b/.test(normalizedQuery)) technologies.push('hd');
  return [...new Set(technologies)];
};

const getEditDistance = (left = '', right = '') => {
  const a = String(left);
  const b = String(right);
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let row = 1; row <= a.length; row += 1) {
    const current = [row];
    for (let column = 1; column <= b.length; column += 1) {
      const substitutionCost = a[row - 1] === b[column - 1] ? 0 : 1;
      current[column] = Math.min(
        current[column - 1] + 1,
        previous[column] + 1,
        previous[column - 1] + substitutionCost,
      );
    }
    previous = current;
  }
  return previous[b.length];
};

const getAllowedTypoDistance = (token = '') => {
  if (token.length >= 9) return 2;
  if (token.length >= 5) return 1;
  return 0;
};

const getKnownBrandIntent = (tokens = []) => {
  for (const token of tokens) {
    if (!/^[a-z]+$/.test(token)) continue;
    const exactBrand = SEARCH_KNOWN_BRANDS.find((brand) => brand === token);
    if (exactBrand) return { token, brand: exactBrand, exact: true };
  }

  for (const token of tokens) {
    const allowedDistance = getAllowedTypoDistance(token);
    if (!allowedDistance || !/^[a-z]+$/.test(token)) continue;
    const fuzzyBrand = SEARCH_KNOWN_BRANDS.find((brand) => (
      Math.abs(brand.length - token.length) <= allowedDistance
      && getEditDistance(token, brand) <= allowedDistance
    ));
    if (fuzzyBrand) return { token, brand: fuzzyBrand, exact: false };
  }

  return null;
};

const getSearchIntent = (query = '') => {
  const normalizedQuery = normalizeSearchText(query);
  const rawTokens = normalizedQuery.split(' ').filter(Boolean);
  const canonicalQuery = canonicalizeSearchText(normalizedQuery);
  const tokens = canonicalQuery.split(' ').filter(Boolean);
  const brandIntent = getKnownBrandIntent(rawTokens);
  const modelTriggerIndexes = rawTokens
    .map((token, index) => ({ token, index }))
    .filter(({ token }) => (
      /[a-z]/.test(token)
      && /\d/.test(token)
      && !SEARCH_MODEL_STOP_TOKENS.has(token)
    ))
    .map(({ index }) => index);

  const inferredSizeTokens = rawTokens
    .map((token) => token.match(/^(\d{2,3})[a-z]/)?.[1] || '')
    .filter((token) => SEARCH_TV_SIZE_TOKENS.has(token));
  const sizeTokens = [...new Set([
    ...tokens.filter((token) => SEARCH_TV_SIZE_TOKENS.has(token)),
    ...inferredSizeTokens,
  ])];

  const modelCodes = [];
  if (modelTriggerIndexes.length) {
    const searchableModelTokens = rawTokens.filter((token) => (
      token !== brandIntent?.token
      && !SEARCH_MODEL_CONTEXT_TOKENS.has(token)
      && !SEARCH_MODEL_STOP_TOKENS.has(token)
    ));
    const fullCode = normalizeModelCode(searchableModelTokens.join(''));
    if (fullCode) modelCodes.push(fullCode);

    modelTriggerIndexes.forEach((triggerIndex) => {
      const prefixTokens = rawTokens.slice(0, triggerIndex + 1).filter((token) => (
        token !== brandIntent?.token
        && !SEARCH_MODEL_CONTEXT_TOKENS.has(token)
        && !SEARCH_MODEL_STOP_TOKENS.has(token)
      ));
      const prefixCode = normalizeModelCode(prefixTokens.join(''));
      const triggerCode = normalizeModelCode(rawTokens[triggerIndex]);
      if (prefixCode) modelCodes.push(prefixCode);
      if (triggerCode) modelCodes.push(triggerCode);
    });
  }

  return {
    normalizedQuery,
    canonicalQuery,
    tokens,
    brandIntent,
    sizeTokens,
    isModelQuery: modelCodes.length > 0,
    modelCodes: [...new Set(modelCodes)].sort((a, b) => b.length - a.length),
    technologyIntent: getTechnologyQueryIntent(query),
  };
};

const getProductSearchFields = (product = {}) => {
  const brand = normalizeSearchText(product.brand);
  const model = normalizeSearchText(product.model);
  const fullName = normalizeSearchText([product.fullName, product.full_name, product.name].map(stringifySearchPart).join(' '));
  const size = normalizeSearchText(product.size);
  const type = normalizeSearchText(product.type);
  const series = normalizeSearchText([product.series, product.line, product.tv_line, product.product_line].map(stringifySearchPart).join(' '));
  const badge = normalizeSearchText(product.badge);
  const price = normalizeSearchText([product.price, product.oldPrice, product.old_price].map(stringifySearchPart).join(' '));
  const detail = normalizeSearchText([
    product.features,
    product.description,
    product.overview,
    product.specifications,
    product.searchableText,
  ].map(stringifySearchPart).join(' '));

  return {
    brand,
    model,
    modelCode: normalizeModelCode(product.model),
    fullName,
    size,
    type,
    series,
    badge,
    price,
    detail,
    canonicalBrand: canonicalizeSearchText(product.brand),
    canonicalFullName: canonicalizeSearchText([product.fullName, product.full_name, product.name].map(stringifySearchPart).join(' ')),
    canonicalSize: canonicalizeSearchText(product.size),
    canonicalDocument: canonicalizeSearchText([
      product.brand,
      product.model,
      product.fullName,
      product.full_name,
      product.name,
      product.size,
      product.type,
      product.series,
      product.line,
      product.tv_line,
      product.product_line,
      product.badge,
      product.features,
      product.description,
      product.overview,
      product.specifications,
      product.searchableText,
    ].map(stringifySearchPart).join(' ')),
    image: Boolean(product.image || (Array.isArray(product.images) && product.images.length)),
  };
};

const getSearchTokens = (query = '') => normalizeSearchText(query).split(' ').filter(Boolean);

const scoreModelSearchProduct = (product = {}, fields = {}, intent = {}) => {
  if (!fields.modelCode || !intent.modelCodes?.length) return 0;

  if (intent.brandIntent && fields.canonicalBrand !== intent.brandIntent.brand) return 0;
  const productSizeTokens = new Set(getSearchTokens(fields.canonicalSize));
  if (intent.sizeTokens.some((size) => !productSizeTokens.has(size))) return 0;

  let bestScore = 0;
  intent.modelCodes.forEach((modelCode) => {
    let tierScore = 0;
    if (fields.modelCode === modelCode) tierScore = 60000;
    else if (fields.modelCode.startsWith(modelCode)) tierScore = 50000;
    else if (fields.modelCode.includes(modelCode)) tierScore = 40000;
    if (tierScore) bestScore = Math.max(bestScore, tierScore + Math.min(modelCode.length, 24) * 20);
  });

  if (!bestScore) return 0;
  if (intent.brandIntent) bestScore += intent.brandIntent.exact ? 3000 : 2200;
  if (intent.sizeTokens.length) bestScore += 1400;
  if (fields.image) bestScore += 18;
  if (product.isFeatured) bestScore += 12;
  bestScore += Math.max(0, 10 - Math.min(Number(product.sortOrder) || 0, 10));
  return bestScore;
};

const getNaturalTokenMatch = (token = '', fields = {}) => {
  const brandTokens = getSearchTokens(fields.canonicalBrand);
  const documentTokens = getSearchTokens(fields.canonicalDocument);

  if (SEARCH_TV_SIZE_TOKENS.has(token)) {
    return getSearchTokens(fields.canonicalSize).includes(token) ? { matched: true, score: 1500, kind: 'size' } : { matched: false, score: 0 };
  }

  if (brandTokens.includes(token)) return { matched: true, score: 1800, kind: 'brand-exact' };
  if (documentTokens.includes(token)) return { matched: true, score: 800, kind: 'text-exact' };

  if (token.length >= 3 && documentTokens.some((word) => word.startsWith(token))) {
    return { matched: true, score: 620, kind: 'text-prefix' };
  }

  const allowedDistance = getAllowedTypoDistance(token);
  if (!allowedDistance || !/^[a-z]+$/.test(token)) return { matched: false, score: 0 };

  if (brandTokens.some((word) => (
    Math.abs(word.length - token.length) <= allowedDistance
    && getEditDistance(token, word) <= allowedDistance
  ))) {
    return { matched: true, score: 1450, kind: 'brand-typo' };
  }

  if (token.length >= 6 && documentTokens.some((word) => (
    /^[a-z]+$/.test(word)
    && Math.abs(word.length - token.length) <= allowedDistance
    && getEditDistance(token, word) <= allowedDistance
  ))) {
    return { matched: true, score: 360, kind: 'text-typo' };
  }

  return { matched: false, score: 0 };
};

const scoreSearchProduct = (product = {}, query = '') => {
  const intent = getSearchIntent(query);
  if (!intent.normalizedQuery) return 0;
  const fields = getProductSearchFields(product);
  const productTechnologies = new Set(getProductTechnologyTaxonomy(product));
  if (intent.technologyIntent.some((technology) => !productTechnologies.has(technology))) return 0;
  if (intent.isModelQuery) return scoreModelSearchProduct(product, fields, intent);

  const tokenMatches = intent.tokens.map((token) => getNaturalTokenMatch(token, fields));
  if (!tokenMatches.length || tokenMatches.some((match) => !match.matched)) return 0;

  let score = 1000 + tokenMatches.reduce((total, match) => total + match.score, 0);
  const matchKinds = new Set(tokenMatches.map((match) => match.kind));
  const hasBrandMatch = matchKinds.has('brand-exact') || matchKinds.has('brand-typo');
  const hasSizeMatch = matchKinds.has('size');

  if (hasBrandMatch && hasSizeMatch) score += 12000;
  else if (hasSizeMatch) score += 7000;
  else if (hasBrandMatch) score += 5000;
  if (intent.technologyIntent.length) score += 16000;

  if (fields.canonicalFullName === intent.canonicalQuery) score += 8000;
  else if (fields.canonicalFullName.startsWith(intent.canonicalQuery)) score += 5200;
  else if (fields.canonicalFullName.includes(intent.canonicalQuery)) score += 4200;
  else if (fields.canonicalDocument.includes(intent.canonicalQuery)) score += 2400;

  if (fields.image) score += 18;
  if (product.isFeatured) score += 12;
  score += Math.max(0, 10 - Math.min(Number(product.sortOrder) || 0, 10));
  return score;
};

const getRankedSearchProducts = (query, sourceProducts = products) => {
  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedQuery) return [];

  return sourceProducts
    .filter((product) => isPublicProduct(product))
    .map((product) => ({ product, score: scoreSearchProduct(product, normalizedQuery) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (Boolean(b.product.isFeatured) !== Boolean(a.product.isFeatured)) return Number(Boolean(b.product.isFeatured)) - Number(Boolean(a.product.isFeatured));
      const imageA = Boolean(a.product.image || (Array.isArray(a.product.images) && a.product.images.length));
      const imageB = Boolean(b.product.image || (Array.isArray(b.product.images) && b.product.images.length));
      if (imageB !== imageA) return Number(imageB) - Number(imageA);
      return (a.product.sortOrder || 0) - (b.product.sortOrder || 0);
    })
    .map(({ product }) => product);
};

const getSearchSuggestions = (query, sourceProducts = products, limit = 4) => getRankedSearchProducts(query, sourceProducts).slice(0, limit);

const getSearchSuggestionLimit = () => (mobileSearchMedia.matches ? 6 : 8);

const renderSearchSuggestionCard = (product, index) => {
  const brand = product.brand || 'Anh Minh Store';
  const model = product.model || product.fullName || product.name || 'Đang cập nhật';
  const fullName = product.fullName || product.full_name || product.name || model;
  const size = product.size || 'Liên hệ tư vấn';
  const price = product.price || 'Giá đang cập nhật';
  const type = normalizeProductType(product);
  const image = product.image || (Array.isArray(product.images) ? product.images[0] : '');
  const thumb = image
    ? `<div class="search-suggestion-card__media">
        <img class="search-suggestion-card__image" src="${escapeHtml(image)}" alt="${escapeHtml(fullName)}" loading="lazy" decoding="async" />
        <div class="search-suggestion-card__fallback" aria-hidden="true">Ảnh sản phẩm đang cập nhật</div>
      </div>`
    : `<div class="search-suggestion-card__media search-suggestion-card__media--placeholder" aria-hidden="true"><div class="search-suggestion-card__image search-suggestion-card__image--placeholder">Ảnh sản phẩm đang cập nhật</div></div>`;

  return `<a class="search-suggestion-card" href="${createProductDetailUrl(product)}" data-search-suggestion data-suggestion-index="${index}" role="option" tabindex="-1" aria-label="Xem chi tiết ${escapeHtml(fullName)}">
    ${thumb}
    <div class="search-suggestion-card__body">
      <div class="search-suggestion-card__meta">
        <strong>${escapeHtml(brand)}</strong>
        <span>${escapeHtml(model)}</span>
      </div>
      <h3>${escapeHtml(fullName)}</h3>
      <p>${escapeHtml(size)} • ${escapeHtml(type)}</p>
      <div class="search-suggestion-card__price">${escapeHtml(price)} ${window.AnhMinhCard.referenceHtml(product)}</div>
    </div>
  </a>`;
};

const bindSearchSuggestionImageFallbacks = (root) => {
  root?.querySelectorAll('.search-suggestion-card__image').forEach((image) => {
    image.addEventListener('error', () => {
      image.closest('.search-suggestion-card__media')?.classList.add('is-image-error');
    }, { once: true });
  });
};

const openSearchSuggestions = () => {
  dom.searchSuggestions?.classList.add('is-open');
  if (dom.searchInput) dom.searchInput.setAttribute('aria-expanded', 'true');
  if (dom.searchSuggestions) dom.searchSuggestions.hidden = false;
};

const closeSearchSuggestions = () => {
  if (searchSuggestionsTimer) {
    window.clearTimeout(searchSuggestionsTimer);
    searchSuggestionsTimer = null;
  }
  dom.searchSuggestions?.classList.remove('is-open');
  if (dom.searchInput) dom.searchInput.setAttribute('aria-expanded', 'false');
  if (dom.searchSuggestions) dom.searchSuggestions.hidden = true;
  searchSuggestionsIndex = -1;
};

const setSearchSuggestionsIndex = (nextIndex) => {
  const items = dom.searchSuggestions?.querySelectorAll('[data-search-suggestion]') || [];
  const total = items.length;
  if (!total) {
    searchSuggestionsIndex = -1;
    return;
  }

  const normalizedIndex = ((nextIndex % total) + total) % total;
  searchSuggestionsIndex = normalizedIndex;
  items.forEach((item, index) => {
    const isActive = index === normalizedIndex;
    item.classList.toggle('is-active', isActive);
    item.setAttribute('aria-selected', String(isActive));
    if (isActive && typeof item.focus === 'function') item.focus({ preventScroll: true });
  });
};

const openProductDetail = (product) => {
  if (!product) return;
  window.location.href = createProductDetailUrl(product);
};

const renderSearchSuggestions = (results = [], query = dom.searchInput?.value || '') => {
  if (!dom.searchSuggestions) return;

  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedQuery) {
    dom.searchSuggestions.innerHTML = '';
    closeSearchSuggestions();
    return;
  }

  if (!productsReady) {
    dom.searchSuggestions.innerHTML = '<p class="search-suggestions__empty">Đang tải sản phẩm...</p>';
    openSearchSuggestions();
    return;
  }

  if (!results.length) {
    dom.searchSuggestions.innerHTML = '<p class="search-suggestions__empty">Không tìm thấy sản phẩm phù hợp.</p>';
    openSearchSuggestions();
    return;
  }

  const hasMore = getSearchSuggestions(query, products, 999).length > results.length;
  const cards = results.map((product, index) => renderSearchSuggestionCard(product, index)).join('');
  const footer = hasMore ? `<div class="search-suggestions__footer"><button type="button" data-search-show-all>Xem tất cả kết quả</button></div>` : '';
  dom.searchSuggestions.innerHTML = `${cards}${footer}`;
  bindSearchSuggestionImageFallbacks(dom.searchSuggestions);
  dom.searchSuggestions.setAttribute('role', 'listbox');
  openSearchSuggestions();
  searchSuggestionsState = results;
  searchSuggestionsIndex = -1;
};

const updateSearchSuggestions = (force = false) => {
  if (!dom.searchInput) return;
  const query = dom.searchInput.value.trim();
  const requestId = ++searchSuggestionsRequestId;
  if (searchSuggestionsTimer) {
    window.clearTimeout(searchSuggestionsTimer);
    searchSuggestionsTimer = null;
  }
  const run = () => {
    if (requestId !== searchSuggestionsRequestId) return;
    if (normalizeSearchText(dom.searchInput?.value || '') !== normalizeSearchText(query)) return;
    const normalizedQuery = normalizeSearchText(query);
    if (!normalizedQuery) {
      closeSearchSuggestions();
      if (dom.searchSuggestions) dom.searchSuggestions.innerHTML = '';
      searchSuggestionsState = [];
      return;
    }
    const results = getSearchSuggestions(normalizedQuery, products, getSearchSuggestionLimit());
    searchSuggestionsState = results;
    renderSearchSuggestions(results, normalizedQuery);
  };

  if (force) {
    run();
    return;
  }

  searchSuggestionsTimer = window.setTimeout(run, 200);
};

const shouldRefreshFocusedSearchPreview = () => Boolean(
  dom.searchInput
  && document.activeElement === dom.searchInput
);

const isDedicatedSearchPage = () => document.body.hasAttribute('data-search-page');
const createSearchPageUrl = (query = '') => `/search.html${query ? `?search=${encodeURIComponent(query)}` : ''}`;
const dispatchSearchPageSubmit = (query = '') => window.dispatchEvent(new CustomEvent('storefrontsearchsubmit', { detail: { query } }));

const submitSearch = ({ openHighlightedSuggestion = false } = {}) => {
  const query = dom.searchInput?.value.trim() || '';
  if (openHighlightedSuggestion && searchSuggestionsIndex >= 0 && searchSuggestionsState[searchSuggestionsIndex]) {
    openProductDetail(searchSuggestionsState[searchSuggestionsIndex]);
    return;
  }

  closeSearchSuggestions();
  if (!normalizeSearchText(query)) {
    if (isDedicatedSearchPage()) dispatchSearchPageSubmit('');
    return;
  }

  if (isDedicatedSearchPage()) {
    dispatchSearchPageSubmit(query);
    return;
  }
  window.location.assign(createSearchPageUrl(query));
};

const resetSearchInput = () => {
  if (dom.searchInput) dom.searchInput.value = '';
  if (dom.searchClear) dom.searchClear.hidden = true;
  searchSuggestionsState = [];
  closeSearchSuggestions();
  if (isDedicatedSearchPage()) dispatchSearchPageSubmit('');
};

const getBrandSeriesConfig = (brand = '') => {
  const normalizedBrand = normalizeBrand(brand);
  return Object.entries(TV_SERIES_BY_BRAND).find(([brandName]) => normalizeBrand(brandName) === normalizedBrand)?.[1] || [];
};

const getSeriesOptionsForBrand = (brand = '') => (isAllFilter(brand) ? [] : getBrandSeriesConfig(brand));

const escapeRegExp = (value = '') => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const isWeakSeriesAlias = (alias = '') => {
  const compactAlias = normalizeText(alias).replace(/\s+/g, '');
  if (compactAlias === 'hd') return false;
  return compactAlias.length <= 2 && !/\d/.test(compactAlias);
};
const textHasSeriesAlias = (text = '', alias = '') => {
  const normalizedText = normalizeText(text);
  const normalizedAlias = normalizeText(alias);
  if (!normalizedText || !normalizedAlias || isWeakSeriesAlias(normalizedAlias)) return false;
  if (normalizedAlias.includes(' ')) {
    const phrasePattern = new RegExp(`(^|[^a-z0-9])${escapeRegExp(normalizedAlias).replace(/\s+/g, '\\s+')}([^a-z0-9]|$)`);
    return phrasePattern.test(normalizedText);
  }
  return new RegExp(`(^|[^a-z0-9])${escapeRegExp(normalizedAlias)}([^a-z0-9]|$)`).test(normalizedText);
};
const PRIMARY_SERIES_PRIORITY_BY_BRAND = {
  samsung: ['OLED', 'Neo QLED / Mini LED', 'QLED', 'Crystal UHD', 'The Frame', 'The Serif', 'The Sero', 'Lifestyle TV', 'UHD / 4K UHD', 'HD / Full HD', 'LED'],
  lg: ['OLED', 'QNED', 'NanoCell', 'StanbyME', 'UHD / 4K UHD', 'LED', 'webOS'],
  sony: ['BRAVIA XR', 'OLED', 'Mini LED', 'Full Array LED', 'BRAVIA', 'Google TV', 'UHD / 4K UHD', 'LED'],
  tcl: ['Mini LED', 'QLED', 'C Series', 'P Series', 'S Series', 'Google TV', 'Android TV', 'UHD / 4K UHD', 'LED'],
  hisense: ['ULED Mini LED', 'ULED', 'QLED', 'Laser TV', 'U Series', 'A Series', 'Google TV', 'VIDAA', 'UHD / 4K UHD', 'LED'],
  toshiba: ['Z Series', 'M Series', 'C Series', 'V Series', 'QLED', 'REGZA', 'Google TV', 'Android TV', 'UHD / 4K UHD', 'LED'],
  xiaomi: ['Xiaomi Smart Display S Mini LED', 'Xiaomi S Pro Mini LED', 'Xiaomi S Mini LED', 'Xiaomi TV A Pro', 'Xiaomi TV A', 'Xiaomi TV P1', 'Mini LED', 'QLED', 'UHD / 4K UHD', 'HD / Full HD', 'Google TV', 'Android TV'],
};

const GENERIC_PRIMARY_SERIES_PRIORITY = [
  'OLED',
  'Mini LED',
  'Neo QLED',
  'QLED',
  'ULED Mini LED',
  'ULED',
  'QNED',
  'NanoCell',
  'Laser TV',
  'REGZA',
  'AQUOS',
  'The Frame',
  'The Serif',
  'The Sero',
  'Lifestyle TV',
  'C Series',
  'M Series',
  'Z Series',
  'U Series',
  'A Series',
  'P Series',
  'S Series',
  'Y Series',
  'MX Series',
  'LX Series',
  'JX Series',
  'Xiaomi TV A Pro',
  'Xiaomi TV A',
  'Xiaomi TV P1',
  'Casper Smart TV',
  'Coocaa Smart TV',
  'Skyworth Smart TV',
  'SUE Series',
  'G Series',
  'Performance Series',
  'Google TV',
  'Android TV',
  'Tizen',
  'webOS',
  'VIDAA',
  'Smart TV',
  'UHD / 4K UHD',
  'HD / Full HD',
  'LED',
];

const sortSeriesOptionsByPriority = (options = [], priorityLabels = []) => {
  const priorityMap = new Map(priorityLabels.map((label, index) => [normalizeText(label), index]));
  return [...options].sort((a, b) => {
    const priorityA = priorityMap.has(normalizeText(a.label)) ? priorityMap.get(normalizeText(a.label)) : Number.MAX_SAFE_INTEGER;
    const priorityB = priorityMap.has(normalizeText(b.label)) ? priorityMap.get(normalizeText(b.label)) : Number.MAX_SAFE_INTEGER;
    return priorityA - priorityB;
  });
};

const getPrimarySeriesOptionsForBrand = (brand = '') => {
  const options = isAllFilter(brand) ? GENERAL_TV_SERIES_OPTIONS : getSeriesOptionsForBrand(brand);
  const priority = PRIMARY_SERIES_PRIORITY_BY_BRAND[normalizeBrand(brand)] || GENERIC_PRIMARY_SERIES_PRIORITY;
  return sortSeriesOptionsByPriority(options, priority);
};

// Search may include editorial copy. Primary classification must not.
const getProductSeriesSearchText = (product = {}) =>
  product.full_name || product.fullName || product.name || '';

const readSeriesSpec = (product) => {
  const specs = product.specifications;
  if (!Array.isArray(specs)) return specs?.Identity?.series || '';
  for (const group of specs) {
    if (!Array.isArray(group?.rows)) continue;
    const row = group.rows.find(item => ['series', 'dong san pham'].includes(normalizeText(item?.label)));
    if (row?.value) return row.value;
  }
  return '';
};

const seriesOptionHasAlias = (text = '', option = {}) => {
  const values = [option.label, ...(option.aliases || [])];
  return values.some((value) => textHasSeriesAlias(text, value));
};

const SERIES_MODEL_RULES = {
  samsung: [
    [/^(?:ua)?\d{2,3}(?:u85\d{2}[fh]|bu80\d{2}|au70\d{2})/, 'Crystal UHD'],
    [/^(?:ua|qa)?\d{2,3}(?:m77h|qn\d)/, 'Neo QLED / Mini LED'],
    [/^(?:qa)?\d{2,3}q\d/, 'QLED'],
  ],
  lg: [
    [/^oled\d/, 'OLED'], [/^\d{2,3}qned\d/, 'QNED'], [/^\d{2,3}nano\d/, 'NanoCell'],
    [/^\d{2,3}(?:nu8|ua\d|uq\d|um\d)/, 'UHD / 4K UHD'], [/^\d{2}l[bm]\d/, 'LED'],
  ],
  sony: [[/^xr-?\d{2,3}[ax]\d/, 'BRAVIA XR'], [/^(?:k[d]?-?)?\d{2,3}[swx]\d/, 'BRAVIA']],
};

const modelSeriesLabel = (product, brand, options) => {
  const model = normalizeText(product.model).replace(/\s/g, '');
  if (!model) return '';
  const exact = options.find(o => o.aliases?.includes(model));
  if (exact) return exact.label;
  const rule = SERIES_MODEL_RULES[normalizeBrand(brand)]?.find(([pattern]) => pattern.test(model));
  if (rule) return options.find(o => o.label === rule[1])?.label || '';
  // Match only families actually configured for this brand, after the inch prefix.
  const family = /^(?:th-?)?\d{2,3}([a-z]{1,3})\d/.exec(model)?.[1];
  return family ? options.find(o => normalizeText(o.label) === family + ' series')?.label || '' : '';
};

const productMatchesSeriesOption = (product = {}, option = {}, brand = FILTER_ALL_VALUE, text = '') => {
  const haystack = text || getProductSeriesSearchText(product);
  const normalizedBrand = normalizeBrand(brand);
  const normalizedLabel = normalizeText(option.label);

  if (normalizedBrand === 'sony' && normalizedLabel === 'bravia xr') {
    return ['bravia xr', 'cognitive processor xr', 'xr processor'].some((alias) => textHasSeriesAlias(haystack, alias));
  }

  if (normalizedBrand === 'sony' && normalizedLabel === 'bravia') {
    return textHasSeriesAlias(haystack, 'bravia');
  }

  if (normalizedBrand === 'samsung' && normalizedLabel === 'qled') {
    return !textHasSeriesAlias(haystack, 'neo qled') && seriesOptionHasAlias(haystack, option);
  }

  return seriesOptionHasAlias(haystack, option);
};

const findSeriesMatch = (text = '', options = [], product = {}, brand = FILTER_ALL_VALUE) => {
  if (!normalizeText(text)) return '';
  const match = options.find((option) => productMatchesSeriesOption(product, option, brand, text));
  return match?.label || '';
};

const getPrimarySeriesForProduct = (product = {}, brand = FILTER_ALL_VALUE) => {
  const productBrand = isAllFilter(brand) ? product.brand : brand;
  const options = getPrimarySeriesOptionsForBrand(productBrand);
  const identity = readSeriesSpec(product) || product.series || product.line || product.tv_line || product.product_line;
  const families = options.filter(o => !['webOS', 'Google TV', 'Android TV', 'VIDAA'].includes(o.label));
  const match = text => findSeriesMatch(text, families, product, productBrand);
  const model = modelSeriesLabel(product, productBrand, options);
  const title = getProductSeriesSearchText(product);
  const explicit = match(identity);
  if (explicit) return explicit;
  const named = match(title) || match(window.AnhMinhCard?.tvFacts?.(product)?.panel || '');
  if (model && named && ['tcl', 'sony', 'xiaomi'].includes(normalizeBrand(productBrand))) {
    return families.find(option => [model, named].includes(option.label))?.label || model;
  }
  if (model || named) return model || named;
  if (textHasSeriesAlias(title, '4k')) return match('4K UHD');
  return findSeriesMatch(title.replace(/google tivi/i, 'Google TV'), options, product, productBrand);
};

const detectProductSeries = (product = {}, brand = FILTER_ALL_VALUE) => getPrimarySeriesForProduct(product, brand) || 'Dòng phổ thông';

const productMatchesBrand = (product = {}, brand = FILTER_ALL_VALUE) => (isAllFilter(brand) ? true : normalizeBrand(product.brand) === normalizeBrand(brand));
const tvInches = value => Number(/^\s*(\d{2,3})\s*(?:inch|["″”])?\s*$/i.exec(value)?.[1]);
const productMatchesSize = (product = {}, size = FILTER_ALL_VALUE) => isAllFilter(size) || tvInches(product.size) === tvInches(size);
const productMatchesSeries = (product = {}, series = FILTER_ALL_LABEL, brand = '') => {
  if (isAllFilter(brand) || isAllFilter(series)) return true;
  return normalizeText(getPrimarySeriesForProduct(product, brand)) === normalizeText(series);
};

const productMatchesGlobalFilters = (product = {}) => (
  productMatchesBrand(product, featuredSelectedBrand)
  && productMatchesSize(product, featuredSelectedSize)
);

const getSectionDomConfig = (sectionKey) => {
  if (sectionKey === 'newTv') {
    return {
      block: dom.newTvSeriesBlock,
      options: dom.newTvSeriesOptions,
      title: dom.newTvSeriesTitle,
      status: dom.newTvSeriesStatus,
      filterState: newTvFilters,
      titlePrefix: 'Chọn dòng tivi mới',
    };
  }
  if (sectionKey === 'oldTv') {
    return {
      block: dom.oldTvSeriesBlock,
      options: dom.oldTvSeriesOptions,
      title: dom.oldTvSeriesTitle,
      status: dom.oldTvSeriesStatus,
      filterState: oldTvFilters,
      titlePrefix: 'Chọn dòng tivi cũ',
    };
  }
  return null;
};

const getSeriesCountForSection = (sectionKey, filterState, seriesLabel = '') => {
  const sectionProducts = sectionKey === 'newTv' ? getNewTvProducts(products) : getOldTvProducts(products);
  return sectionProducts.filter((product) => (
    productMatchesBrand(product, filterState.brand)
    && productMatchesSize(product, filterState.size)
    && (seriesLabel ? productMatchesSeries(product, seriesLabel, filterState.brand) : true)
    && productMatchesSearch(product)
  )).length;
};

const getSizeCountForSection = (sectionKey, filterState, sizeLabel = FILTER_ALL_VALUE) => {
  const sectionProducts = sectionKey === 'newTv' ? getNewTvProducts(products) : getOldTvProducts(products);
  return sectionProducts.filter((product) => (
    productMatchesBrand(product, filterState.brand)
    && (isAllFilter(filterState.brand) ? true : productMatchesSeries(product, filterState.series, filterState.brand))
    && (isAllFilter(sizeLabel) ? true : productMatchesSize(product, sizeLabel))
  )).length;
};

const resetSeriesForSection = (sectionKey) => {
  const config = getSectionDomConfig(sectionKey);
  if (config?.filterState) config.filterState.series = FILTER_ALL_VALUE;
};

const renderSeriesSelectorForSection = (sectionKey, brand) => {
  const config = getSectionDomConfig(sectionKey);
  if (!config?.block || !config.options) return;

  const filterState = config.filterState;
  const isAllBrand = isAllFilter(brand);

  if (isAllBrand) {
    filterState.series = FILTER_ALL_VALUE;
    config.options.innerHTML = '';
    config.block.hidden = true;
    config.block.classList.add('is-series-hidden');
    return;
  }

  config.block.hidden = false;
  config.block.classList.remove('is-series-hidden');

  const options = getSeriesOptionsForBrand(brand);
  const optionLabels = options.map((option) => option.label);
  if (!isAllFilter(filterState.series) && !optionLabels.some((label) => normalizeText(label) === normalizeText(filterState.series))) {
    filterState.series = FILTER_ALL_VALUE;
  }

  const normalizedBrandLabel = normalizeFilterValue(brand);
  const allLabel = isAllBrand ? TV_SERIES_ALL_LABEL : `Tất cả dòng ${normalizedBrandLabel}`;
  if (config.title) config.title.textContent = isAllBrand ? 'Dòng tivi' : `Dòng tivi ${normalizedBrandLabel}`;
  if (config.status) config.status.textContent = `Đang chọn: ${isAllFilter(filterState.series) ? allLabel : filterState.series}`;

  const allCount = getSeriesCountForSection(sectionKey, filterState, '');
  const allActive = isAllFilter(filterState.series);
  const allButton = `<button class="tv-series-pill${allActive ? ' is-active' : ''}" type="button" data-series="all" aria-pressed="${String(allActive)}">${escapeHtml(allLabel)} <span>${allCount}</span></button>`;
  const buttons = options.map((option) => {
    const count = getSeriesCountForSection(sectionKey, filterState, option.label);
    const isActive = normalizeText(filterState.series) === normalizeText(option.label);
    return `<button class="tv-series-pill${isActive ? ' is-active' : ''}" type="button" data-series="${escapeHtml(option.label)}" aria-pressed="${String(isActive)}"${count ? '' : ' disabled'}>${escapeHtml(option.label)} <span>${count}</span></button>`;
  }).join('');

  config.options.innerHTML = `${allButton}${buttons}`;
};

const normalizeProductType = (product = {}) => {
  const rawType = normalizeVietnameseText(product.type || product.productType || '');
  if (['tivi moi', 'tv moi', 'moi', 'new'].includes(rawType) || rawType.includes('tivi moi') || rawType.includes('tv moi')) return 'Tivi mới';
  if (['tivi cu', 'tv cu', 'cu', 'used', 'da qua su dung'].includes(rawType) || rawType.includes('tivi cu') || rawType.includes('tv cu') || rawType.includes('da qua su dung')) return 'Tivi cũ';
  return normalizeFilterValue(product.type || 'Tivi');
};

const isPublicProduct = (product = {}) => Boolean(product?.isActive !== false && isPublicStockStatus(product?.stockStatus));
const getFeaturedProducts = (sourceProducts = products) => sourceProducts.filter((product) => isPublicProduct(product) && product.isFeatured === true);
const getNewTvProducts = (sourceProducts = products) => sourceProducts.filter((product) => isPublicProduct(product) && normalizeProductType(product) === 'Tivi mới');
const getOldTvProducts = (sourceProducts = products) => sourceProducts.filter((product) => isPublicProduct(product) && normalizeProductType(product) === 'Tivi cũ');
const getProductsBatchSize = (sectionKey) => PRODUCTS_BATCH_SIZES[sectionKey] || PRODUCTS_BATCH_SIZES.featured;
const resetVisibleCount = (sectionKey) => { visibleCounts[sectionKey] = getProductsBatchSize(sectionKey); };
const resetAllVisibleCounts = () => Object.keys(visibleCounts).forEach(resetVisibleCount);


const createBrandLogoElement = (brand, extraClass = '') => {
  const brandName = brand?.name || BRAND_ALL_LABEL;
  if (!brand?.logo) {
    return `<span class="brand-logo-box ${extraClass} is-logo-error" aria-label="${escapeHtml(brandName)}">
      <span class="brand-fallback-badge" aria-hidden="false">${escapeHtml(getBrandInitial(brandName))}</span>
    </span>`;
  }

  const wideClass = brand.wide ? ' is-wide' : '';
  return `<span class="brand-logo-box ${extraClass}">
    <img class="brand-logo-img${wideClass}" src="${escapeHtml(brand.logo)}" alt="Logo ${escapeHtml(brandName)}" loading="lazy" decoding="async" width="${BRAND_LOGO_WIDTH}" height="${BRAND_LOGO_HEIGHT}" />
    <span class="brand-fallback-badge" aria-hidden="true">${escapeHtml(getBrandInitial(brandName))}</span>
  </span>`;
};

const showBrandLogoImage = (image) => {
  const logoBox = image.closest('.brand-logo-box');
  if (!logoBox) return;
  logoBox.classList.remove('is-logo-error');
  logoBox.removeAttribute('aria-label');
  image.hidden = false;
  const fallback = logoBox.querySelector('.brand-fallback-badge');
  if (fallback) fallback.setAttribute('aria-hidden', 'true');
};

const showBrandLogoFallback = (image) => {
  const logoBox = image.closest('.brand-logo-box');
  if (!logoBox) return;
  const brandName = getBrandNameFromLogo(image);
  const fallback = logoBox.querySelector('.brand-fallback-badge');
  logoBox.classList.add('is-logo-error');
  image.hidden = true;
  if (fallback) {
    fallback.textContent = getBrandInitial(brandName);
    fallback.setAttribute('aria-hidden', 'false');
  }
  logoBox.setAttribute('aria-label', `Logo ${brandName || 'hãng tivi'} đang được cập nhật`);
};

const initBrandLogoFallbacks = (root = document) => {
  root.querySelectorAll('.brand-logo-box img').forEach((image) => {
    image.addEventListener('load', () => showBrandLogoImage(image));
    image.addEventListener('error', () => showBrandLogoFallback(image));

    if (image.complete) {
      if (image.naturalWidth > 0) showBrandLogoImage(image);
      else showBrandLogoFallback(image);
    }
  });
};

const syncBrandPanelActive = () => {
  dom.brandList?.querySelectorAll('.brand-list__button').forEach((button) => {
    const isActive = normalizeBrand(button.dataset.brand || '') === normalizeBrand(activeBrand || '');
    button.classList.toggle('is-active', isActive);
    button.setAttribute('aria-pressed', String(isActive));
  });
};

// The logo registry supplies artwork and preferred ordering, never inventory.
const catalogBrands = rows => {
  const names = new Map();
  for (const {brand} of rows) {
    if (brand?.trim()) names.set(normalizeBrand(brand), brand.trim());
  }
  const known = BRAND_DATA.filter(item => names.delete(normalizeBrand(item.name)));
  return known.concat(Array.from(names.values(), name => ({name:name.toUpperCase()})));
};

const renderBrandPanel = () => {
  if (!dom.brandList) return;
  const allButton = `<li>
    <button class="brand-list__button is-active" type="button" data-brand="" aria-pressed="true">
      ${createBrandLogoElement(null)}
      <span class="brand-name">${BRAND_ALL_LABEL}</span>
    </button>
  </li>`;
  const brandButtons = catalogBrands([...getOldTvProducts(), ...getNewTvProducts()]).map((brand) => `<li>
    <button class="brand-list__button" type="button" data-brand="${escapeHtml(brand.name)}" aria-pressed="false">
      ${createBrandLogoElement(brand)}
      <span class="brand-name">${escapeHtml(brand.name)}</span>
    </button>
  </li>`).join('');

  dom.brandList.innerHTML = `${allButton}${brandButtons}`;
  initBrandLogoFallbacks(dom.brandList);
};

const brandScrollIndicatorControllers = new WeakMap();

const initBrandScrollIndicator = (brandRow) => {
  if (!brandRow) return;

  const existingController = brandScrollIndicatorControllers.get(brandRow);
  if (existingController) {
    existingController.requestSync();
    return;
  }

  const isUsedRail = brandRow.hasAttribute('data-old-tv-brand-row');
  const railLabel = isUsedRail ? 'hãng Tivi cũ' : 'hãng Tivi mới';
  const railId = brandRow.id || `brand-filter-rail-${isUsedRail ? 'used' : 'new'}`;
  brandRow.id = railId;

  const indicator = document.createElement('div');
  indicator.className = 'brand-scroll-indicator';
  indicator.dataset.brandScrollIndicator = isUsedRail ? 'used' : 'new';
  indicator.hidden = true;
  indicator.innerHTML = `
    <button class="brand-scroll-indicator__arrow" type="button" data-brand-scroll-prev aria-label="Cuộn sang trái danh sách ${railLabel}" aria-controls="${railId}">←</button>
    <div class="brand-scroll-indicator__track" data-brand-scroll-track role="scrollbar" tabindex="0" aria-label="Vị trí cuộn danh sách ${railLabel}" aria-controls="${railId}" aria-orientation="horizontal" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
      <span class="brand-scroll-indicator__thumb" data-brand-scroll-thumb></span>
    </div>
    <button class="brand-scroll-indicator__arrow" type="button" data-brand-scroll-next aria-label="Cuộn sang phải danh sách ${railLabel}" aria-controls="${railId}">→</button>
  `;
  brandRow.insertAdjacentElement('afterend', indicator);

  const previousButton = indicator.querySelector('[data-brand-scroll-prev]');
  const nextButton = indicator.querySelector('[data-brand-scroll-next]');
  const track = indicator.querySelector('[data-brand-scroll-track]');
  const thumb = indicator.querySelector('[data-brand-scroll-thumb]');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let syncFrame = 0;
  let dragState = null;

  const getMetrics = () => {
    const maxScroll = Math.max(0, brandRow.scrollWidth - brandRow.clientWidth);
    const trackWidth = track.clientWidth;
    const visibleRatio = brandRow.scrollWidth ? brandRow.clientWidth / brandRow.scrollWidth : 1;
    const thumbWidth = Math.min(trackWidth, Math.max(28, trackWidth * visibleRatio));
    return {
      maxScroll,
      thumbWidth,
      thumbTravel: Math.max(0, trackWidth - thumbWidth),
    };
  };

  const sync = () => {
    syncFrame = 0;
    const hasOverflow = brandRow.scrollWidth - brandRow.clientWidth > 2;
    indicator.hidden = !hasOverflow;
    if (!hasOverflow) return;

    const { maxScroll, thumbWidth, thumbTravel } = getMetrics();
    const progress = maxScroll ? Math.min(1, Math.max(0, brandRow.scrollLeft / maxScroll)) : 0;
    thumb.style.width = `${thumbWidth}px`;
    thumb.style.transform = `translate3d(${progress * thumbTravel}px, 0, 0)`;
    track.setAttribute('aria-valuenow', String(Math.round(progress * 100)));
    previousButton.disabled = brandRow.scrollLeft <= 1;
    nextButton.disabled = brandRow.scrollLeft >= maxScroll - 1;
  };

  const requestSync = () => {
    if (syncFrame) return;
    syncFrame = window.requestAnimationFrame(sync);
  };

  const scrollRailBy = (distance) => {
    brandRow.scrollBy({
      left: distance,
      behavior: reducedMotion.matches ? 'auto' : 'smooth',
    });
  };

  previousButton.addEventListener('click', () => scrollRailBy(-Math.max(180, brandRow.clientWidth * .72)));
  nextButton.addEventListener('click', () => scrollRailBy(Math.max(180, brandRow.clientWidth * .72)));
  brandRow.addEventListener('scroll', requestSync, { passive: true });
  brandRow.addEventListener('load', requestSync, true);

  track.addEventListener('keydown', (event) => {
    const keyDistances = {
      ArrowLeft: -80,
      ArrowRight: 80,
      PageUp: -brandRow.clientWidth * .72,
      PageDown: brandRow.clientWidth * .72,
    };
    if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      brandRow.scrollTo({ left: event.key === 'Home' ? 0 : brandRow.scrollWidth, behavior: reducedMotion.matches ? 'auto' : 'smooth' });
      return;
    }
    if (!(event.key in keyDistances)) return;
    event.preventDefault();
    scrollRailBy(keyDistances[event.key]);
  });

  track.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    const metrics = getMetrics();
    if (!metrics.maxScroll || !metrics.thumbTravel) return;
    event.preventDefault();

    if (event.target === track) {
      const trackRect = track.getBoundingClientRect();
      const targetOffset = Math.min(metrics.thumbTravel, Math.max(0, event.clientX - trackRect.left - metrics.thumbWidth / 2));
      brandRow.scrollLeft = (targetOffset / metrics.thumbTravel) * metrics.maxScroll;
    }

    dragState = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startScrollLeft: brandRow.scrollLeft,
    };
    track.setPointerCapture(event.pointerId);
    indicator.classList.add('is-dragging');
  });

  track.addEventListener('pointermove', (event) => {
    if (!dragState || dragState.pointerId !== event.pointerId) return;
    const { maxScroll, thumbTravel } = getMetrics();
    if (!thumbTravel) return;
    brandRow.scrollLeft = dragState.startScrollLeft + ((event.clientX - dragState.startX) / thumbTravel) * maxScroll;
  });

  const endDrag = (event) => {
    if (!dragState || dragState.pointerId !== event.pointerId) return;
    dragState = null;
    indicator.classList.remove('is-dragging');
    if (track.hasPointerCapture(event.pointerId)) track.releasePointerCapture(event.pointerId);
  };
  track.addEventListener('pointerup', endDrag);
  track.addEventListener('pointercancel', endDrag);

  if ('ResizeObserver' in window) {
    const resizeObserver = new ResizeObserver(requestSync);
    resizeObserver.observe(brandRow);
    resizeObserver.observe(track);
  } else {
    window.addEventListener('resize', requestSync, { passive: true });
  }

  brandScrollIndicatorControllers.set(brandRow, { requestSync });
  requestSync();
};

const brandSelectionMotionControllers = new WeakMap();

const initBrandSelectionMotion = (brandRow) => {
  if (!brandRow) return;

  const existingController = brandSelectionMotionControllers.get(brandRow);
  if (existingController) {
    existingController.refresh();
    return;
  }

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let indicator = null;
  let syncFrame = 0;
  let readyFrame = 0;
  let pendingAnimation = false;
  let hasPosition = false;
  let resizeObserver = null;

  const ensureIndicator = () => {
    if (indicator?.isConnected) return indicator;

    indicator = brandRow.querySelector(':scope > .brand-selection-indicator');
    if (!indicator) {
      indicator = document.createElement('span');
      indicator.className = 'brand-selection-indicator';
      indicator.setAttribute('aria-hidden', 'true');
      indicator.hidden = true;
      brandRow.prepend(indicator);
    }

    hasPosition = false;
    brandRow.classList.add('has-brand-selection-motion');
    return indicator;
  };

  const observeButtons = () => {
    if (!resizeObserver) return;
    brandRow.querySelectorAll(':scope > button[aria-pressed]').forEach((button) => resizeObserver.observe(button));
  };

  const sync = () => {
    syncFrame = 0;
    const selectionLayer = ensureIndicator();
    const activeButton = brandRow.querySelector(':scope > button.is-active[aria-pressed="true"]:not(:disabled)');
    if (!activeButton) {
      selectionLayer.hidden = true;
      pendingAnimation = false;
      return;
    }

    const shouldAnimate = pendingAnimation && hasPosition && !reducedMotion.matches;
    pendingAnimation = false;

    if (!shouldAnimate) selectionLayer.classList.remove('is-ready');
    selectionLayer.hidden = false;
    selectionLayer.classList.toggle('is-all-selection', activeButton.classList.contains('old-tv-brand-card--all'));
    selectionLayer.style.width = `${activeButton.offsetWidth}px`;
    selectionLayer.style.height = `${activeButton.offsetHeight}px`;
    selectionLayer.style.transform = `translate3d(${activeButton.offsetLeft}px, ${activeButton.offsetTop}px, 0)`;
    selectionLayer.classList.add('is-positioned');
    hasPosition = true;

    if (!selectionLayer.classList.contains('is-ready') && !reducedMotion.matches) {
      window.cancelAnimationFrame(readyFrame);
      readyFrame = window.requestAnimationFrame(() => selectionLayer?.classList.add('is-ready'));
    }
  };

  const requestSync = (animate = false) => {
    pendingAnimation = pendingAnimation || animate;
    if (syncFrame) return;
    syncFrame = window.requestAnimationFrame(sync);
  };

  const refresh = () => {
    ensureIndicator();
    observeButtons();
    pendingAnimation = false;
    if (syncFrame) window.cancelAnimationFrame(syncFrame);
    syncFrame = 0;
    sync();
  };

  if ('ResizeObserver' in window) {
    resizeObserver = new ResizeObserver(() => requestSync(false));
    resizeObserver.observe(brandRow);
  } else {
    window.addEventListener('resize', () => requestSync(false), { passive: true });
  }

  document.fonts?.ready?.then(() => requestSync(false));
  brandSelectionMotionControllers.set(brandRow, { refresh, requestSync });
  refresh();
};

const syncBrandSelectionMotion = (brandRow, animate = false) => {
  const controller = brandSelectionMotionControllers.get(brandRow);
  if (controller) controller.requestSync(animate);
  else initBrandSelectionMotion(brandRow);
};

const renderBrandFilterRow = ({ container, sectionType }) => {
  if (!container) return;
  const isUsed = sectionType === 'used';
  const dataAttr = isUsed ? 'data-used-brand' : 'data-new-brand';
  const cardClass = isUsed ? 'old-tv-brand-card' : 'old-tv-brand-card new-tv-brand-card';
  const logoClass = isUsed ? 'old-tv-brand-card__logo' : 'old-tv-brand-card__logo new-tv-brand-card__logo';
  const sectionProducts = isUsed ? getOldTvProducts(products) : getNewTvProducts(products);
  const getBrandProductCount = (brandName = '') => (
    isAllFilter(brandName)
      ? sectionProducts.length
      : sectionProducts.filter((product) => productMatchesBrand(product, brandName)).length
  );
  const renderBrandCount = (count) => `<span class="filter-count-badge old-tv-brand-card__count" aria-hidden="true">${count}</span>`;
  const totalCount = getBrandProductCount(FILTER_ALL_VALUE);
  const allCard = `<button class="${cardClass} old-tv-brand-card--all is-active" type="button" ${dataAttr}="all" aria-pressed="true" aria-label="Tất cả, ${totalCount} sản phẩm">
    <span class="old-tv-brand-card__name">Tất cả</span>
    ${renderBrandCount(totalCount)}
  </button>`;
  const brandCards = catalogBrands(sectionProducts).map((brand) => {
    const count = getBrandProductCount(brand.name);
    const disabledAttrs = count ? '' : ' disabled aria-disabled="true"';
    return `<button class="${cardClass}${count ? '' : ' is-disabled'}" type="button" ${dataAttr}="${escapeHtml(brand.name)}" aria-pressed="false" aria-label="${escapeHtml(brand.name)}, ${count} sản phẩm"${disabledAttrs}>
      ${brand.logo ? createBrandLogoElement(brand, logoClass) : `<span class="old-tv-brand-card__name">${escapeHtml(brand.name)}</span>`}
      ${renderBrandCount(count)}
    </button>`;
  }).join('');

  container.innerHTML = `${allCard}${brandCards}`;
  initBrandLogoFallbacks(container);
  initBrandScrollIndicator(container);
  initBrandSelectionMotion(container);
};

const showServiceIconImage = (image) => {
  const iconBox = image.closest('.service-icon-box');
  if (!iconBox) return;
  iconBox.classList.remove('is-icon-error');
  image.hidden = false;
  const fallback = iconBox.querySelector('.service-icon-fallback');
  if (fallback) fallback.setAttribute('aria-hidden', 'true');
};

const showServiceIconFallback = (image) => {
  const iconBox = image.closest('.service-icon-box');
  if (!iconBox) return;
  const fallback = iconBox.querySelector('.service-icon-fallback');
  iconBox.classList.add('is-icon-error');
  image.hidden = true;
  if (fallback) {
    fallback.textContent = image.dataset.fallback || 'TV';
    fallback.setAttribute('aria-hidden', 'false');
  }
};

dom.serviceIconImages.forEach((image) => {
  image.addEventListener('load', () => showServiceIconImage(image));
  image.addEventListener('error', () => showServiceIconFallback(image));

  if (image.complete && typeof image.decode === 'function') {
    image.decode().then(() => showServiceIconImage(image)).catch(() => showServiceIconFallback(image));
  }
});



const oldTvFilters = {
  brand: FILTER_ALL_VALUE,
  series: FILTER_ALL_VALUE,
  size: FILTER_ALL_VALUE,
};

const newTvFilters = {
  brand: FILTER_ALL_VALUE,
  series: FILTER_ALL_VALUE,
  size: FILTER_ALL_VALUE,
};

const updatePressedState = (container, activeButton) => {
  container?.querySelectorAll('button[aria-pressed]').forEach((button) => {
    const isActive = button === activeButton;
    button.classList.toggle('is-active', isActive);
    button.setAttribute('aria-pressed', String(isActive));
  });
};

const syncCatalogSizes = (row, key, items) => {
  const sizes = new Set(items.map(item => tvInches(item.size)).filter(Boolean));
  sizes.forEach(size => SEARCH_TV_SIZE_TOKENS.add(String(size)));
  if (!row) return;
  const buttons = [...row.querySelectorAll('button')].filter(b => tvInches(b.dataset[key]));
  if (!buttons.length) return;
  for (const size of [...sizes].sort((a, b) => a - b)) {
    if (buttons.some(b => tvInches(b.dataset[key]) === size)) continue;
    const button = buttons[0].cloneNode(false);
    button.removeAttribute('id');
    button.classList.remove('is-active', 'is-disabled');
    button.disabled = button.hidden = false;
    button.setAttribute('aria-pressed', 'false');
    button.setAttribute('aria-disabled', 'false');
    button.textContent = button.dataset.filterLabel = button.dataset[key] = size + ' inch';
    row.insertBefore(button, buttons.find(b => tvInches(b.dataset[key]) > size) || null);
  }
};

const syncSectionSizeRow = (sectionKey) => {
  const config = sectionKey === 'newTv'
    ? { row: dom.newTvSizeRow, filterState: newTvFilters, dataKey: 'newSize' }
    : { row: dom.usedTvSizeRow, filterState: oldTvFilters, dataKey: 'usedSize' };

  syncCatalogSizes(config.row, config.dataKey, sectionKey === 'newTv' ? getNewTvProducts(products) : getOldTvProducts(products));
  syncCatalogSizes(dom.sizeOptions, 'size', products);
  config.row?.querySelectorAll('button[aria-pressed]').forEach((button) => {
    const buttonSize = button.dataset[config.dataKey] || FILTER_ALL_VALUE;
    const isActive = (isAllFilter(buttonSize) && isAllFilter(config.filterState.size)) || normalizeText(buttonSize) === normalizeText(config.filterState.size);
    const count = getSizeCountForSection(sectionKey, config.filterState, buttonSize);
    const label = button.dataset.filterLabel || button.textContent.trim() || FILTER_ALL_LABEL;
    button.dataset.filterLabel = label;
    button.innerHTML = `${escapeHtml(label)} <span class="filter-count-badge">${count}</span>`;
    const isDisabled = !isActive && !isAllFilter(buttonSize) && count === 0;
    button.hidden = false;
    button.disabled = isDisabled;
    button.classList.toggle('is-active', isActive);
    button.classList.toggle('is-disabled', isDisabled);
    button.setAttribute('aria-pressed', String(isActive));
    button.setAttribute('aria-disabled', String(isDisabled));
  });
};

const productMatchesSearch = () => true;
const sortProductsBySearchRelevance = (items = []) => items;

const productMatchesSectionFilter = (product, filterState) => {
  const matchesSectionSize = productMatchesSize(product, filterState.size);
  const matchesSectionBrand = productMatchesBrand(product, filterState.brand);
  const matchesSectionSeries = isAllFilter(filterState.brand) ? true : productMatchesSeries(product, filterState.series, filterState.brand);
  return matchesSectionSize && matchesSectionBrand && matchesSectionSeries && productMatchesSearch(product);
};

const getSectionProducts = (sectionKey, filterState = {}) => {
  const sectionProducts = sectionKey === 'featured'
    ? getFeaturedProducts(products)
    : sectionKey === 'newTv'
      ? getNewTvProducts(products)
      : getOldTvProducts(products);

  if (sectionKey === 'featured') {
    return sortProductsBySearchRelevance(sectionProducts.filter((product) => {
      const matchesType = activeType ? normalizeProductType(product) === normalizeProductType({ type: activeType }) : true;
      return productMatchesGlobalFilters(product) && matchesType && productMatchesSearch(product);
    }));
  }

  return sortProductsBySearchRelevance(sectionProducts.filter((product) => productMatchesSectionFilter(product, filterState)));
};

const updateLoadMoreButton = (button, sectionKey, totalProducts) => {
  if (!button) return;
  const shouldShow = totalProducts > visibleCounts[sectionKey];
  button.hidden = !shouldShow;
  button.disabled = !shouldShow;
};

const bindProductImageFallbacks = (root) => {
  root?.querySelectorAll('.product-card__image').forEach((image) => {
    const syncImageShape = () => {
      if (!image.naturalWidth || !image.naturalHeight) return;
      const ratio = image.naturalWidth / image.naturalHeight;
      image.classList.toggle('is-square-source', ratio >= 0.82 && ratio <= 1.18);
    };
    image.addEventListener('load', syncImageShape);
    image.addEventListener('error', () => {
      image.closest('.product-card__media')?.classList.add('is-image-error');
    }, { once: true });
    if (image.complete && image.naturalWidth) syncImageShape();
  });
};

const renderProductCardActions = (product, title) => `
  <div class="product-card__actions">
    <a class="btn btn--primary product-card__cta" href="${getProductCardDetailUrl(product)}">Xem chi tiết</a>
    <button class="btn btn--secondary product-card__compare" type="button" data-compare-product-id="${escapeHtml(product.id)}" data-compare-product-label="${escapeHtml(title)}" aria-label="Thêm ${escapeHtml(title)} vào so sánh">So sánh</button>
  </div>`;

const cardPresentation = (product, type) => ({
  ...product,
  type,
  size: product.size ? formatProductCardSize(product.size) : '',
  condition: product.condition,
});

const cardStickers = product =>
  renderCategoryBadge(product, 'am-category-sticker') +
  renderPromoSticker(product, 'am-promo-sticker');

const renderFeaturedProductCard = (product) => {
  if (product.subcategory || product.category==='san-pham-gia-dinh') {
    return window.AnhMinhCard.render(product,{href:getProductCardDetailUrl(product)});
  }
  const href = getProductCardDetailUrl(product);
  const title = product.fullName || product.model;
  return window.AnhMinhCard.render(cardPresentation(product, normalizeProductType(product)), {
    href,
    classes: 'product-card product-card--clickable',
    attrs: renderProductCardLinkAttributes(href),
    actions: renderProductCardActions(product, title),
    sticker: cardStickers(product),
  });
};

const renderTvCatalogProductCard = (product, dataset, isUsed) => {
  const href = getProductCardDetailUrl(product);
  return window.AnhMinhCard.render(cardPresentation(product, product.type || (isUsed ? 'Tivi cũ' : 'Tivi mới')), {
    href,
    classes: 'tv-catalog-card',
    attrs: dataset,
    sticker: cardStickers(product),
  });
};

const renderSectionProductCard = (product, sectionType) => {
  const brand = product.brand || '';
  const isUsed = sectionType === 'used';
  const dataset = isUsed
    ? `data-used-tv-card data-used-size="${escapeHtml(product.size)}" data-used-brand="${escapeHtml(brand)}"`
    : `data-new-tv-card data-new-size="${escapeHtml(product.size)}" data-new-brand="${escapeHtml(brand)}"`;
  return renderTvCatalogProductCard(product, dataset, isUsed);
};

const renderTvSection = ({ grid, empty, count, sectionKey, filterState, sectionType, loadMoreButton }) => {
  if (!grid) return;
  const filteredProducts = getSectionProducts(sectionKey, filterState);
  const order = grid.closest('.tv-catalog-section')?.querySelector('[data-am-sort]')?.value;
  if (order === 'ascending' || order === 'descending') {
    filteredProducts.sort((a,b) => {
      const first = window.AnhMinhCard.priceAmount(a.price);
      const second = window.AnhMinhCard.priceAmount(b.price);
      if (first === null || second === null) return Number(first === null) - Number(second === null);
      return order === 'ascending' ? first - second : second - first;
    });
  }
  const visibleProducts = filteredProducts.slice(0, visibleCounts[sectionKey]);
  const cards = visibleProducts.map((product) => renderSectionProductCard(product, sectionType)).join('');
  const emptyMarkup = `<p class="empty-state used-tv-empty${sectionType === 'new' ? ' new-tv-empty' : ''}" ${sectionType === 'new' ? 'data-new-tv-empty' : 'data-used-tv-empty'}${filteredProducts.length ? ' hidden' : ''}>${PUBLIC_PRODUCTS_EMPTY_MESSAGE}</p>`;
  grid.innerHTML = `${cards}${emptyMarkup}`;
  if (count) count.textContent = `Đang hiển thị: ${visibleProducts.length} / ${filteredProducts.length} sản phẩm`;
  if (empty) empty.hidden = filteredProducts.length > 0;
  updateLoadMoreButton(loadMoreButton, sectionKey, filteredProducts.length);
  bindProductImageFallbacks(grid);
  updateCompareButtons(grid);
};

const renderUsedTvSection = () => renderTvSection({ grid: dom.usedTvGrid, empty: dom.usedTvEmpty, count: dom.usedTvCount, sectionKey: 'oldTv', filterState: oldTvFilters, sectionType: 'used', loadMoreButton: dom.usedTvLoadMoreButton });
const renderNewTvSection = () => renderTvSection({ grid: dom.newTvGrid, empty: dom.newTvEmpty, count: dom.newTvCount, sectionKey: 'newTv', filterState: newTvFilters, sectionType: 'new', loadMoreButton: dom.newTvLoadMoreButton });

document.querySelectorAll('[data-am-sort]').forEach(select => {
  select.addEventListener('change', () => {
    const key = select.dataset.amSort;
    resetVisibleCount(key);
    if (key === 'newTv') renderNewTvSection();
    else renderUsedTvSection();
  });
});

const syncSectionBrandRows = () => {
  dom.usedTvBrandRow?.querySelectorAll('.old-tv-brand-card').forEach((button) => {
    const buttonBrand = button.dataset.usedBrand || '';
    const currentBrand = oldTvFilters.brand || '';
    const isActive = (isAllFilter(buttonBrand) && isAllFilter(currentBrand)) || normalizeBrand(buttonBrand) === normalizeBrand(currentBrand);
    button.classList.toggle('is-active', isActive);
    button.setAttribute('aria-pressed', String(isActive));
  });
  dom.newTvBrandRow?.querySelectorAll('.new-tv-brand-card').forEach((button) => {
    const buttonBrand = button.dataset.newBrand || '';
    const currentBrand = newTvFilters.brand || '';
    const isActive = (isAllFilter(buttonBrand) && isAllFilter(currentBrand)) || normalizeBrand(buttonBrand) === normalizeBrand(currentBrand);
    button.classList.toggle('is-active', isActive);
    button.setAttribute('aria-pressed', String(isActive));
  });
  syncBrandSelectionMotion(dom.usedTvBrandRow, true);
  syncBrandSelectionMotion(dom.newTvBrandRow, true);
};

const applyBrandFilter = (brand = '') => {
  const nextBrand = normalizeFilterValue(brand);
  activeBrand = nextBrand;
  featuredSelectedBrand = nextBrand;
  activeSize = '';
  featuredSelectedSize = '';
  activeType = '';
  if (dom.searchInput) dom.searchInput.value = '';
  closeSearchSuggestions();
  if (dom.featuredSelectedSize) dom.featuredSelectedSize.textContent = nextBrand || FILTER_ALL_LABEL;
  dom.sizeOptions?.querySelectorAll('.size-pill').forEach((button) => {
    const isActive = !(button.dataset.size || '');
    button.classList.toggle('is-active', isActive);
    button.setAttribute('aria-pressed', String(isActive));
  });
  syncBrandPanelActive();
  applyProductFilters({ resetSections: ['featured'] });
};

const applySectionBrandFilter = (sectionKey, brand = '') => {
  const config = getSectionDomConfig(sectionKey);
  if (!config?.filterState) return;
  config.filterState.brand = normalizeFilterSelection(brand);
  resetSeriesForSection(sectionKey);
  syncSectionSizeRow(sectionKey);
  syncSectionBrandRows();
  applyFiltersForSection(sectionKey);
};

const applySectionSeriesFilter = (sectionKey, series = '') => {
  const config = getSectionDomConfig(sectionKey);
  if (!config?.filterState) return;
  config.filterState.series = normalizeFilterSelection(series);
  applyFiltersForSection(sectionKey);
};

dom.brandList?.addEventListener('click', (event) => {
  const button = event.target.closest('.brand-list__button');
  if (!button) return;
  applyBrandFilter(button.dataset.brand || '');
  scrollToHash('#san-pham');
});

dom.usedTvSizeRow?.addEventListener('click', (event) => {
  const button = event.target.closest('.old-tv-size-pill');
  if (!button) return;
  oldTvFilters.size = normalizeFilterSelection(button.dataset.usedSize || FILTER_ALL_VALUE);
  updatePressedState(dom.usedTvSizeRow, button);
  applyFiltersForSection('oldTv');
});

dom.usedTvBrandRow?.addEventListener('click', (event) => {
  const button = event.target.closest('.old-tv-brand-card');
  if (!button) return;
  applySectionBrandFilter('oldTv', button.dataset.usedBrand || '');
});

dom.newTvSizeRow?.addEventListener('click', (event) => {
  const button = event.target.closest('.new-tv-size-pill');
  if (!button) return;
  newTvFilters.size = normalizeFilterSelection(button.dataset.newSize || FILTER_ALL_VALUE);
  updatePressedState(dom.newTvSizeRow, button);
  applyFiltersForSection('newTv');
});

dom.newTvBrandRow?.addEventListener('click', (event) => {
  const button = event.target.closest('.new-tv-brand-card');
  if (!button) return;
  applySectionBrandFilter('newTv', button.dataset.newBrand || '');
});

dom.oldTvSeriesOptions?.addEventListener('click', (event) => {
  const pill = event.target.closest('.tv-series-pill');
  if (!pill || pill.disabled) return;
  applySectionSeriesFilter('oldTv', pill.dataset.series || '');
});

dom.newTvSeriesOptions?.addEventListener('click', (event) => {
  const pill = event.target.closest('.tv-series-pill');
  if (!pill || pill.disabled) return;
  applySectionSeriesFilter('newTv', pill.dataset.series || '');
});



const setOtherProductsMenuState = (menu, isOpen) => {
  if (!menu) return;
  menu.classList.toggle('is-open', isOpen);
  const toggle = menu.querySelector('[data-other-products-toggle]');
  toggle?.setAttribute('aria-expanded', String(isOpen));
};

const closeOtherProductsMenus = (exceptMenu = null) => {
  dom.otherProductsMenus.forEach((menu) => {
    if (menu !== exceptMenu) setOtherProductsMenuState(menu, false);
  });
};

dom.otherProductsToggles.forEach((toggle) => {
  toggle.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    const menu = toggle.closest('[data-other-products-menu]');
    const isOpen = !menu?.classList.contains('is-open');
    closeOtherProductsMenus(menu);
    setOtherProductsMenuState(menu, isOpen);
  });
});

dom.otherProductsMenus.forEach((menu) => {
  menu.addEventListener('mouseleave', () => setOtherProductsMenuState(menu, false));
  menu.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => {
      closeOtherProductsMenus();
      setMenuState(false);
    });
  });
});

const setMenuState = (isOpen) => {
  if (!dom.menuWrap || !dom.hamburger) return;
  dom.menuWrap.classList.toggle('is-open', isOpen);
  document.body.classList.toggle('menu-open', isOpen);
  dom.hamburger.setAttribute('aria-expanded', String(isOpen));
  dom.hamburger.setAttribute('aria-label', isOpen ? 'Đóng danh mục' : 'Mở danh mục');
  if (isOpen) {
    mobileSearchScrollIntent = 0;
    setMobileSearchVisibility(true);
  }
};

const scrollToHash = (hash) => {
  if (!hash || hash === '#') return;
  const target = document.querySelector(hash);
  if (!target) return;
  target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
};

const setActiveLink = (id) => {
  dom.navLinks.forEach((link) => {
    const href = link.getAttribute('href') || '';
    const isActive = href === `#${id}` || href.endsWith(`#${id}`);
    link.classList.toggle('is-active', isActive);
    isActive ? link.setAttribute('aria-current', 'page') : link.removeAttribute('aria-current');
  });
};

const handleNavClick = (event) => {
  const link = event.currentTarget;
  const hash = link.getAttribute('href');
  if (!hash || hash === '#') return;
  const target = document.querySelector(hash);
  if (!target) return;
  event.preventDefault();
  setMenuState(false);
  scrollToHash(hash);
  history.pushState(null, '', hash);
};

if (dom.hamburger) {
  dom.hamburger.addEventListener('click', (event) => {
    event.stopPropagation();
    setMenuState(!dom.menuWrap?.classList.contains('is-open'));
  });
}

dom.dropdownLinks.forEach((link) => link.addEventListener('click', () => setMenuState(false)));
dom.hashLinks.forEach((link) => link.addEventListener('click', handleNavClick));

document.addEventListener('click', (event) => {
  if (dom.menuWrap && !dom.menuWrap.contains(event.target)) setMenuState(false);
  if (!event.target.closest('[data-other-products-menu]')) closeOtherProductsMenus();
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    setMenuState(false);
    closeOtherProductsMenus();
  }
});

window.addEventListener('resize', () => setMenuState(false));

dom.mobileCall?.addEventListener('click', () => {
  const phoneNumber = dom.mobileCall.dataset.callNumber || '0905111223';
  window.location.href = `tel:${phoneNumber}`;
});


if ('IntersectionObserver' in window && dom.sections.length) {
  const observer = new IntersectionObserver(
    (entries) => {
      const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (visible?.target?.id) setActiveLink(visible.target.id);
    },
    { rootMargin: '-35% 0px -55% 0px', threshold: [0.1, 0.25, 0.5] },
  );
  dom.sections.forEach((section) => observer.observe(section));
}

const createProductDetailUrl = (product = {}) => {
  const id = String(product?.id || '').trim();
  if (!id) return '';
  const mappedUrl = window.AnhMinhProductUrlMap?.[id]?.url;
  if (typeof mappedUrl === 'string' && /^\/san-pham\/[a-z0-9-]+\.html$/.test(mappedUrl)) return mappedUrl;
  return `/product-detail.html?id=${encodeURIComponent(id)}`;
};

const getProductCardDetailUrl = (product = {}) => {
  if (!product?.id) return '';
  return createProductDetailUrl(product);
};

const renderProductCardLinkAttributes = (detailUrl) => {
  if (!detailUrl) return '';
  return ` data-product-detail-url="${escapeHtml(detailUrl)}"`;
};

const CARD_DETAIL_SELECTOR = '[data-product-detail-url]';
const CARD_INTERACTIVE_SELECTOR = [
  'a',
  'button',
  'input',
  'select',
  'textarea',
  'label',
  'summary',
  '[role="button"]',
  '[role="link"]',
  '[data-no-card-link]',
  '[data-compare-product-id]',
  '[data-compare-product]',
  '[data-compare-toggle]',
  '[data-compare-button]',
  '[data-zalo-choice]',
  '[data-call-button]',
  '[data-admin-action]',
  '[data-filter]',
  '[data-brand-filter]',
  '[data-size-filter]',
].join(',');

document.addEventListener('click', (event) => {
  const card = event.target.closest(CARD_DETAIL_SELECTOR);
  if (!card) return;
  if (event.target.closest(CARD_INTERACTIVE_SELECTOR)) return;

  const detailUrl = card.dataset.productDetailUrl;
  if (!detailUrl) return;

  window.location.href = detailUrl;
});

const renderTvPlaceholder = (label = 'Tivi Anh Minh Store') => `
  <div class="tv-mockup" role="img" aria-label="Ảnh sản phẩm đang cập nhật ${escapeHtml(label)}">
    <span></span>
    <em>Ảnh sản phẩm đang cập nhật</em>
  </div>`;

const renderProductStockBadge = (product = {}) => {
  const status = normalizeStockStatus(product.stockStatus);
  if (status === 'available') return '';
  return `<span class="product-card__stock-badge product-card__stock-badge--${escapeHtml(status)}">${escapeHtml(getProductStockStatusLabel(status))}</span>`;
};

const PROMO_STICKERS = {
  wc: {
    src: 'assets/wc.png',
    alt: 'Ưu đãi World Cup',
  },
  click2: {
    src: 'assets/click2.png',
    alt: 'Giảm thêm 300K',
  },
};

const CATEGORY_BADGES = {
  newTv: {
    src: 'assets/tivimoi.png',
    alt: 'Tivi moi',
  },
  oldTv: {
    src: 'assets/tivicu2.png',
    alt: 'Tivi cu',
  },
};

const getProductTypeStickerKey = (product = {}) => {
  const normalizedType = normalizeVietnameseText(product.type || product.productType || '');
  if (['tivi moi', 'tv moi', 'moi', 'new'].includes(normalizedType) || normalizedType.includes('tivi moi') || normalizedType.includes('tv moi')) return 'newTv';
  if (['tivi cu', 'tv cu', 'cu', 'used', 'da qua su dung'].includes(normalizedType) || normalizedType.includes('tivi cu') || normalizedType.includes('tv cu') || normalizedType.includes('da qua su dung')) return 'oldTv';
  return '';
};

const normalizeCategoryStickerMode = (value = '') => {
  const mode = String(value || '').trim().toLowerCase();
  return ['auto', 'new', 'used', 'none'].includes(mode) ? mode : 'auto';
};

const normalizePromoStickerMode = (value = '') => {
  const mode = String(value || '').trim().toLowerCase();
  return ['none', 'wc', 'click2', 'custom'].includes(mode) ? mode : 'none';
};

const getPromoStickerForProduct = (product = {}) => {
  const promoMode = normalizePromoStickerMode(product.promoStickerMode ?? product.promo_sticker_mode);
  if (promoMode === 'wc') return PROMO_STICKERS.wc;
  if (promoMode === 'click2') return PROMO_STICKERS.click2;
  if (promoMode === 'custom') {
    const customUrl = String(product.customStickerUrl ?? product.custom_sticker_url ?? '').trim();
    return customUrl ? { src: customUrl, alt: 'Sticker ưu đãi' } : null;
  }
  return null;
};

const renderPromoSticker = (product = {}, className = 'product-promo-sticker') => {
  const sticker = getPromoStickerForProduct(product);
  if (!sticker) return '';
  return `<img class="${className}" src="${escapeHtml(sticker.src)}" alt="${escapeHtml(sticker.alt)}" loading="lazy" decoding="async" aria-hidden="true" />`;
};

const getCategoryBadgeForProduct = (product = {}) => {
  const categoryMode = normalizeCategoryStickerMode(product.categoryStickerMode ?? product.category_sticker_mode);
  if (categoryMode === 'none') return null;
  if (categoryMode === 'new') return CATEGORY_BADGES.newTv;
  if (categoryMode === 'used') return CATEGORY_BADGES.oldTv;
  const productTypeKey = getProductTypeStickerKey(product);
  return productTypeKey ? CATEGORY_BADGES[productTypeKey] : null;
};

const renderCategoryBadge = (product = {}, className = 'product-category-badge') => {
  const badge = getCategoryBadgeForProduct(product);
  if (!badge) return '';
  return `<img class="${className}" src="${escapeHtml(badge.src)}" alt="${escapeHtml(badge.alt)}" loading="lazy" decoding="async" aria-hidden="true" />`;
};

const renderProductMedia = (product, label) => {
  const placeholder = renderTvPlaceholder(label);
  const categoryBadge = renderCategoryBadge(product, 'product-category-badge product-category-badge--card');
  const stockBadge = renderProductStockBadge(product);
  const badges = categoryBadge || stockBadge
    ? `
    <div class="product-card__badge-row">
      ${categoryBadge}
      ${stockBadge}
    </div>`
    : '';
  if (!product.image) {
    return `
      <div class="product-card__media product-card__media--placeholder">
        ${badges}
        ${renderPromoSticker(product, 'product-promo-sticker product-promo-sticker--card')}
        ${placeholder}
      </div>`;
  }
  return `
    <div class="product-card__media">
      ${badges}
      ${renderPromoSticker(product, 'product-promo-sticker product-promo-sticker--card')}
      <img class="product-card__image" src="${escapeHtml(product.image)}" alt="${escapeHtml(label)}" loading="lazy" decoding="async" />
      <div class="product-card__fallback" aria-hidden="true">${placeholder}</div>
    </div>`;
};

const getFilteredProducts = () => products.filter((product) => {
  const matchesType = activeType ? normalizeProductType(product) === normalizeProductType({ type: activeType }) : true;
  return productMatchesGlobalFilters(product) && matchesType && productMatchesSearch(product);
});


document.addEventListener('click', (event) => {
  const compareButton = event.target.closest('[data-compare-product-id]');
  if (!compareButton) return;
  event.preventDefault();
  event.stopPropagation();
  const product = products.find((item) => String(item.id) === String(compareButton.dataset.compareProductId));
  if (product) toggleProductCompare(product);
});

const renderProductCards = () => {
  if (!dom.productGrid) return;
  if (!products.length) {
    dom.productGrid.innerHTML = `<p class="empty-state">${PUBLIC_PRODUCTS_EMPTY_MESSAGE}</p>`;
    updateLoadMoreButton(dom.featuredLoadMoreButton, 'featured', 0);
    return;
  }

  const filteredProducts = getSectionProducts('featured');
  if (!filteredProducts.length) {
    dom.productGrid.innerHTML = `<p class="empty-state">${PUBLIC_PRODUCTS_EMPTY_MESSAGE}</p>`;
    updateLoadMoreButton(dom.featuredLoadMoreButton, 'featured', 0);
    return;
  }

  const visibleProducts = filteredProducts.slice(0, visibleCounts.featured);
  dom.productGrid.innerHTML = visibleProducts.map(renderFeaturedProductCard).join('');
  updateLoadMoreButton(dom.featuredLoadMoreButton, 'featured', filteredProducts.length);
  bindProductImageFallbacks(dom.productGrid);
  updateCompareButtons(dom.productGrid);
};

const renderProductSection = (sectionKey) => {
  if (sectionKey === 'featured') renderProductCards();
  if (sectionKey === 'newTv') renderNewTvSection();
  if (sectionKey === 'oldTv') renderUsedTvSection();
};

const showMoreProducts = (sectionKey) => {
  if (!Object.prototype.hasOwnProperty.call(visibleCounts, sectionKey)) return;
  visibleCounts[sectionKey] += getProductsBatchSize(sectionKey);
  renderProductSection(sectionKey);
};

const applyFiltersAndRender = ({ resetSections = ['featured', 'newTv', 'oldTv'] } = {}) => {
  resetSections.forEach(resetVisibleCount);
  renderSeriesSelectorForSection('oldTv', oldTvFilters.brand);
  renderSeriesSelectorForSection('newTv', newTvFilters.brand);
  syncSectionSizeRow('oldTv');
  syncSectionSizeRow('newTv');
  renderProductCards();
  renderUsedTvSection();
  renderNewTvSection();
};

const applyProductFilters = (options = {}) => applyFiltersAndRender(options);

const applyFiltersForSection = (sectionKey) => {
  resetVisibleCount(sectionKey);
  if (sectionKey === 'oldTv') {
    renderSeriesSelectorForSection('oldTv', oldTvFilters.brand);
    syncSectionSizeRow('oldTv');
    renderUsedTvSection();
  }
  if (sectionKey === 'newTv') {
    renderSeriesSelectorForSection('newTv', newTvFilters.brand);
    syncSectionSizeRow('newTv');
    renderNewTvSection();
  }
};

window.AnhMinhSearchRuntime = Object.freeze({
  isPublishedRow,
  getCampaignProducts: () => campaignProducts.slice(),
  getProducts: () => products.filter(isPublicProduct),
  isReady: () => productsReady,
  searchProducts: (query = '') => getRankedSearchProducts(query, products),
  scoreProduct: scoreSearchProduct,
  normalizeText: normalizeSearchText,
  normalizeBrand,
  normalizeProductType,
  getTechnologies: getProductTechnologyTaxonomy,
  technologyLabels: SEARCH_TECHNOLOGY_LABELS,
  renderProductCard: (product) => renderFeaturedProductCard(product),
  bindProductImages: bindProductImageFallbacks,
  updateCompareButtons,
});

const notifyStorefrontProductsReady = () => window.dispatchEvent(new CustomEvent('storefrontproductsready', {
  detail: { count: products.filter(isPublicProduct).length },
}));

renderBrandPanel();
renderBrandFilterRow({ container: dom.usedTvBrandRow, sectionType: 'used' });
renderBrandFilterRow({ container: dom.newTvBrandRow, sectionType: 'new' });
applyFiltersAndRender();

dom.sizeOptions?.addEventListener('click', (event) => {
  const pill = event.target.closest('.size-pill');
  if (!pill) return;
  activeSize = pill.dataset.size || '';
  featuredSelectedSize = activeSize;
  activeType = '';
  dom.sizeOptions.querySelectorAll('.size-pill').forEach((button) => {
    const isActive = button === pill;
    button.classList.toggle('is-active', isActive);
    button.setAttribute('aria-pressed', String(isActive));
  });
  if (dom.featuredSelectedSize) dom.featuredSelectedSize.textContent = activeSize || 'Tất cả';
  applyProductFilters();
  dom.productGrid?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'nearest' });
});

dom.searchForm?.addEventListener('submit', (event) => {
  event.preventDefault();
  submitSearch();
});

dom.searchInput?.addEventListener('input', () => {
  if (dom.searchClear) dom.searchClear.hidden = !dom.searchInput.value.trim();
  updateSearchSuggestions();
});

dom.searchInput?.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowDown') {
    event.preventDefault();
    if (!dom.searchSuggestions || dom.searchSuggestions.hidden) updateSearchSuggestions(true);
    setSearchSuggestionsIndex(searchSuggestionsIndex + 1);
    return;
  }
  if (event.key === 'ArrowUp') {
    event.preventDefault();
    if (!dom.searchSuggestions || dom.searchSuggestions.hidden) updateSearchSuggestions(true);
    setSearchSuggestionsIndex(searchSuggestionsIndex <= 0 ? searchSuggestionsState.length - 1 : searchSuggestionsIndex - 1);
    return;
  }
  if (event.key === 'Enter') {
    event.preventDefault();
    submitSearch({ openHighlightedSuggestion: true });
    return;
  }
  if (event.key === 'Escape') {
    closeSearchSuggestions();
  }
});

dom.searchClear?.addEventListener('click', () => {
  resetSearchInput();
  dom.searchInput?.focus();
});

dom.searchForm?.addEventListener('click', (event) => {
  const showAllButton = event.target.closest('[data-search-show-all]');
  if (showAllButton) {
    event.preventDefault();
    submitSearch();
    return;
  }
});

dom.searchSuggestions?.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowDown') {
    event.preventDefault();
    setSearchSuggestionsIndex(searchSuggestionsIndex + 1);
    return;
  }
  if (event.key === 'ArrowUp') {
    event.preventDefault();
    setSearchSuggestionsIndex(searchSuggestionsIndex <= 0 ? searchSuggestionsState.length - 1 : searchSuggestionsIndex - 1);
    return;
  }
  if (event.key === 'Escape') {
    event.preventDefault();
    closeSearchSuggestions();
    dom.searchInput?.focus();
    return;
  }
  if (event.key === 'Enter' && searchSuggestionsIndex >= 0 && searchSuggestionsState[searchSuggestionsIndex]) {
    event.preventDefault();
    openProductDetail(searchSuggestionsState[searchSuggestionsIndex]);
  }
});

document.addEventListener('click', (event) => {
  if (!dom.searchForm || dom.searchForm.contains(event.target)) return;
  closeSearchSuggestions();
});

window.addEventListener('resize', () => {
  if (!dom.searchInput?.value.trim()) return;
  updateSearchSuggestions(true);
});

if (dom.searchClear) dom.searchClear.hidden = !dom.searchInput?.value.trim();

dom.productFilterLinks.forEach((link) => {
  link.addEventListener('click', (event) => {
    event.preventDefault();
    const filterType = link.dataset.productFilter;
    const filterValue = link.dataset.filterValue || '';
    activeSize = filterType === 'size' ? filterValue : '';
    featuredSelectedSize = activeSize;
    activeBrand = filterType === 'brand' ? filterValue : '';
    featuredSelectedBrand = activeBrand;
        activeType = filterType === 'type' ? filterValue : '';
    if (dom.searchInput) dom.searchInput.value = '';
    closeSearchSuggestions();

    dom.sizeOptions?.querySelectorAll('.size-pill').forEach((button) => {
      const isActive = filterType === 'size' && (button.dataset.size || '') === filterValue;
      button.classList.toggle('is-active', isActive);
      button.setAttribute('aria-pressed', String(isActive));
    });

    syncBrandPanelActive();
    applyProductFilters();

    const label = filterValue || 'Tất cả';
    if (dom.featuredSelectedSize) dom.featuredSelectedSize.textContent = label;
    setMenuState(false);
    scrollToHash('#san-pham');
  });
});


dom.featuredLoadMoreButton?.addEventListener('click', () => showMoreProducts('featured'));
dom.usedTvLoadMoreButton?.addEventListener('click', () => showMoreProducts('oldTv'));
dom.newTvLoadMoreButton?.addEventListener('click', () => showMoreProducts('newTv'));

const refreshPublicProductsFromSupabase = async () => {
  const storeSupabase = window.AnhMinhSupabase;
  if (!storeSupabase?.isConfigured || !storeSupabase.client) {
    window.amCatalogError = true;
    products = [];
    publishProductsForChatbot();
    productsReady = true;
    if (shouldRefreshFocusedSearchPreview()) updateSearchSuggestions(true);
    notifyStorefrontProductsReady();
    return;
  }

  try {
    const { data, error } = await storeSupabase.client
      .from('products')
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false });

    if (error) throw error;
    if (!Array.isArray(data)) throw new Error('Invalid public catalog');
    window.amCatalogError = false;
    products = normalizeSourceProducts(data.filter(isPublishedRow));
    const saved = window.amNavigation?.saved.catalog;
    const sections = {oldTv: oldTvFilters, newTv: newTvFilters};
    const sort = key => document.querySelector('[data-am-sort="'+key+'"]');
    window.amNavigation?.register('catalog', () => Object.fromEntries(Object.entries(sections).map(
      ([key,filters]) => [key, {filters, count:visibleCounts[key], order:sort(key)?.value}]
    )));
    for (const [key,filters] of Object.entries(sections)) {
      const item = saved?.[key];
      if (!item) continue;
      for (const field of Object.keys(filters)) filters[field] = item.filters[field];
      if (sort(key)) sort(key).value = item.order;
      if (Number.isInteger(item.count) && item.count > 0) visibleCounts[key] = item.count;
    }
    publishProductsForChatbot();
    renderBrandPanel();
    renderBrandFilterRow({ container: dom.usedTvBrandRow, sectionType: 'used' });
    renderBrandFilterRow({ container: dom.newTvBrandRow, sectionType: 'new' });
    syncBrandPanelActive();
    syncSectionBrandRows();
    applyProductFilters(saved ? {resetSections:[]} : {});
  } catch (error) {
    window.amCatalogError = true;
    products = [];
    publishProductsForChatbot();
    console.warn('Không thể tải sản phẩm từ Supabase.', error);
  } finally {
    productsReady = true;
    if (shouldRefreshFocusedSearchPreview()) updateSearchSuggestions(true);
    notifyStorefrontProductsReady();
  }
};

const publishTet2027CampaignProducts = (items = []) => {
  campaignProducts = items.map((item, index) => ({ ...normalizeProduct(item, index), sortOrder: index }));
  window.dispatchEvent(new CustomEvent('tet2027campaignchange', { detail: { products: campaignProducts.slice() } }));
};

const featuredBoxRegistry = window.AnhMinhBoxRegistry || {};
const featuredBoxSlot = document.querySelector('[data-featured-box-slot]');
let activeFeaturedBoxKey = null;
const setFeaturedBoxSlot = (key = null) => {
  const box = key ? featuredBoxRegistry[key] : null;
  if (key && !box) {
    console.warn(`Featured Box key is not registered: ${key}`);
    activeFeaturedBoxKey = null;
    if (featuredBoxSlot) featuredBoxSlot.hidden = true;
    return null;
  }
  activeFeaturedBoxKey = key || null;
  const canRenderHere = box?.renderer === featuredBoxSlot?.dataset.boxRenderer;
  if (featuredBoxSlot) featuredBoxSlot.hidden = !canRenderHere;
  return activeFeaturedBoxKey;
};
const refreshFeaturedBoxSlot = async () => {
  const storeSupabase = window.AnhMinhSupabase;
  if (!storeSupabase?.isConfigured || !storeSupabase.client) {
    return setFeaturedBoxSlot(null);
  }
  try {
    const { data, error } = await storeSupabase.client
      .from('storefront_settings')
      .select('active_featured_box_key')
      .eq('id', 'homepage')
      .maybeSingle();
    if (error) throw error;
    return setFeaturedBoxSlot(data?.active_featured_box_key || null);
  } catch (error) {
    console.warn('Không thể tải Featured Box setting; storefront sẽ không render Box.', error);
    return setFeaturedBoxSlot(null);
  }
};

const refreshTet2027CampaignFromSupabase = async () => {
  const storeSupabase = window.AnhMinhSupabase;
  if (!storeSupabase?.isConfigured || !storeSupabase.client) return;
  try {
    const { data: campaign, error: campaignError } = await storeSupabase.client
      .from('campaigns')
      .select('id,key')
      .eq('key', 'tet_2027')
      .maybeSingle();
    if (campaignError) throw campaignError;
    if (!campaign?.id) {
      publishTet2027CampaignProducts([]);
      return;
    }
    const { data, error } = await storeSupabase.client
      .from('campaign_items')
      .select('sort_order, product:products(*)')
      .eq('campaign_id', campaign.id)
      .eq('is_active', true)
      .order('sort_order', { ascending: true });
    if (error) throw error;
    const seen = new Set();
    const campaignProducts = (Array.isArray(data) ? data : [])
      .map((item) => item.product)
      .filter(isPublishedRow)
      .filter((product) => !seen.has(product.id) && seen.add(product.id));
    publishTet2027CampaignProducts(campaignProducts);
  } catch (error) {
    console.warn('Không thể tải campaign Tết 2027 từ Supabase.', error);
    publishTet2027CampaignProducts([]);
  }
};

/* Mini banners are optional content. Each production slot is identified by
   its existing hero_banners placement value; an empty image_url means the
   slot is intentionally unpublished and must not render a broken image. */
const MINI_BANNER_PLACEMENTS = Object.freeze([
  'home_mini_banner_01',
  'home_mini_banner_02',
  'home_mini_banner_03',
]);

const normalizeOptionalBannerUrl = (value = '') => {
  const candidate = String(value || '').trim();
  if (!candidate) return '';
  try {
    const parsed = new URL(candidate, document.baseURI);
    if (!['http:', 'https:'].includes(parsed.protocol)) return '';
    return candidate;
  } catch {
    return '';
  }
};

const renderHomeRightBannerPlaceholder = (card) => {
  if (!card) return;
  card.classList.remove('is-loaded');
  card.replaceChildren();
  const title = document.createElement('span');
  title.textContent = 'Banner 9:16';
  const detail = document.createElement('small');
  detail.textContent = 'Chưa có ảnh';
  card.append(title, detail);
};

const loadSupabaseHomeRightBanner = async () => {
  const slot = document.querySelector('[data-home-right-banner]');
  const card = slot?.querySelector('.home-hero-right-banner-card');
  if (!slot || !card) return;

  const storeSupabase = window.AnhMinhSupabase || window.anhMinhSupabase;
  if (!storeSupabase?.isConfigured || !storeSupabase.client) {
    renderHomeRightBannerPlaceholder(card);
    return;
  }

  try {
    const { data: banner, error } = await storeSupabase.client
      .from('hero_banners')
      .select('title,image_url,alt_text,link_url,placement')
      .eq('is_active', true)
      .eq('placement', 'home_right_9_16')
      .maybeSingle();
    if (error) throw error;

    const imageUrl = normalizeOptionalBannerUrl(banner?.image_url);
    if (!imageUrl) {
      renderHomeRightBannerPlaceholder(card);
      return;
    }

    const image = document.createElement('img');
    image.src = imageUrl;
    image.alt = String(banner.alt_text || banner.title || 'Banner ưu đãi Anh Minh Store').trim();
    image.decoding = 'async';
    image.draggable = false;
    image.addEventListener('error', () => renderHomeRightBannerPlaceholder(card), { once: true });

    const linkUrl = normalizeOptionalBannerUrl(banner.link_url);
    card.replaceChildren();
    card.classList.add('is-loaded');
    if (linkUrl) {
      const link = document.createElement('a');
      link.href = linkUrl;
      link.setAttribute('aria-label', image.alt || 'Xem nội dung banner');
      if (/^https?:/i.test(linkUrl)) {
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
      }
      link.appendChild(image);
      card.appendChild(link);
    } else {
      card.appendChild(image);
    }
  } catch (error) {
    console.error('HOME_RIGHT_BANNER_LOAD_FAILED', {
      code: error?.code || error?.status || 'UNKNOWN',
      message: error?.message || 'Unknown banner load error',
      details: error?.details || null,
      hint: error?.hint || null,
    });
    renderHomeRightBannerPlaceholder(card);
  }
};

const clearMiniBannerSlots = (strip, slots) => {
  slots.forEach((slot) => {
    slot.replaceChildren();
    slot.hidden = true;
    slot.removeAttribute('aria-label');
  });
  strip.hidden = true;
};

const loadSupabaseMiniBanners = async () => {
  const strip = document.querySelector('[data-mini-banner-strip]');
  const slots = Array.from(document.querySelectorAll('[data-mini-banner-slot]'));
  if (!strip || !slots.length) return;

  const storeSupabase = window.AnhMinhSupabase || window.anhMinhSupabase;
  if (!storeSupabase?.isConfigured || !storeSupabase.client) {
    clearMiniBannerSlots(strip, slots);
    return;
  }

  try {
    const { data, error } = await storeSupabase.client
      .from('hero_banners')
      .select('title,image_url,alt_text,sort_order,placement,link_url')
      .eq('is_active', true)
      .in('placement', MINI_BANNER_PLACEMENTS)
      .order('sort_order', { ascending: true })
      .order('placement', { ascending: true });
    if (error) throw error;

    const byPlacement = new Map(
      (Array.isArray(data) ? data : [])
        .filter((banner) => MINI_BANNER_PLACEMENTS.includes(banner?.placement))
        .map((banner) => [banner.placement, banner]),
    );
    let visibleCount = 0;

    slots.forEach((slot) => {
      const banner = byPlacement.get(slot.dataset.miniBannerKey || '');
      const imageUrl = normalizeOptionalBannerUrl(banner?.image_url);
      slot.replaceChildren();
      slot.hidden = !imageUrl;
      if (!imageUrl) {
        slot.removeAttribute('aria-label');
        return;
      }

      const image = document.createElement('img');
      image.src = imageUrl;
      image.alt = String(banner.alt_text || banner.title || '').trim();
      image.loading = 'lazy';
      image.decoding = 'async';
      image.draggable = false;
      const linkUrl = normalizeOptionalBannerUrl(banner.link_url);
      if (linkUrl) {
        const link = document.createElement('a');
        link.href = linkUrl;
        link.setAttribute('aria-label', image.alt || 'Xem nội dung banner');
        link.target = /^https?:/i.test(linkUrl) ? '_blank' : '';
        if (link.target) link.rel = 'noopener noreferrer';
        link.appendChild(image);
        slot.appendChild(link);
      } else {
        slot.appendChild(image);
      }
      slot.setAttribute('aria-label', image.alt || banner.title || 'Banner mini');
      visibleCount += 1;
    });

    strip.hidden = visibleCount === 0;
  } catch (error) {
    console.warn('Không thể tải mini banner trang chủ; bỏ qua các slot mini.', error);
    clearMiniBannerSlots(strip, slots);
  }
};

refreshPublicProductsFromSupabase();
refreshFeaturedBoxSlot().then((boxKey) => {
  if (boxKey === 'tet_2027') return refreshTet2027CampaignFromSupabase();
  publishTet2027CampaignProducts([]);
  return null;
});

const escapeAttribute = (value = '') => String(value).replace(/[&<>'"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[char]);

const loadSupabaseHeroBanners = async (track) => {
  const storeSupabase = window.AnhMinhSupabase || window.anhMinhSupabase;
  if (!track || !storeSupabase?.isConfigured || !storeSupabase.client) return false;

  try {
    const { data, error } = await storeSupabase.client
      .from('hero_banners')
      .select('title,image_url,alt_text,sort_order,created_at,placement')
      .eq('is_active', true)
      .eq('placement', 'home_main_carousel')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true });

    if (error) throw error;
    const banners = Array.isArray(data) ? data.filter((banner) => banner?.image_url) : [];
    if (!banners.length) return false;

    track.innerHTML = banners.map((banner, index) => {
      const label = banner.title || banner.alt_text || `Banner trang chủ ${index + 1}`;
      const altText = banner.alt_text || banner.title || 'Banner trang chủ Anh Minh Store';
      const sourceAttribute = index === 0 ? 'src' : 'data-src';
      const priorityAttributes = index === 0 ? 'fetchpriority="high"' : '';
      return `<article class="carousel-slide" aria-label="${escapeAttribute(label)}">
        <img ${sourceAttribute}="${escapeAttribute(banner.image_url)}" alt="${escapeAttribute(altText)}" decoding="async" ${priorityAttributes} draggable="false" />
      </article>`;
    }).join('');
    return true;
  } catch (error) {
    console.warn('Không thể tải banner từ Supabase, dùng ảnh banner mặc định.', error);
    return false;
  }
};

const initCarousel = async () => {
  const carousel = dom.carousel;
  if (!carousel) return;
  const viewport = carousel.querySelector('.carousel-viewport');
  const track = carousel.querySelector('.carousel-track');
  const dotsWrap = carousel.querySelector('.carousel-dots');
  if (!viewport || !track) return;

  await loadSupabaseHeroBanners(track);
  const slides = Array.from(carousel.querySelectorAll('.carousel-slide'));
  if (!slides.length) return;
  dotsWrap.innerHTML = '';

  const thumbnailsWrap = carousel.parentElement?.querySelector('[data-banner-thumbnails]');
  const renderBannerThumbnails = () => {
    if (!thumbnailsWrap) return [];
    thumbnailsWrap.innerHTML = '';

    return slides.slice(0, 3).map((slide, index) => {
      const sourceImage = slide.querySelector('img');
      const source = sourceImage?.getAttribute('src') || sourceImage?.dataset.src;
      if (!source) return null;

      const label = slide.getAttribute('aria-label') || `Banner ${index + 1}`;
      const button = document.createElement('button');
      const image = document.createElement('img');
      button.type = 'button';
      button.className = 'hero-banner-thumbnail';
      button.setAttribute('aria-label', `Hiển thị ${label}`);
      button.dataset.bannerThumbnailIndex = String(index);
      image.src = source;
      image.alt = '';
      image.loading = 'lazy';
      image.decoding = 'async';
      image.draggable = false;
      button.appendChild(image);
      thumbnailsWrap.appendChild(button);
      return button;
    }).filter(Boolean);
  };

  const thumbnailButtons = renderBannerThumbnails();

  let currentIndex = 0;
  let slideWidth = viewport.clientWidth;
  let startX = 0;
  let dragOffset = 0;
  let isDragging = false;
  let rafId = 0;
  let autoplayId = 0;
  let preloadId = 0;

  const ensureSlideImageLoaded = (index) => {
    const normalizedIndex = (index + slides.length) % slides.length;
    const image = slides[normalizedIndex]?.querySelector('img[data-src]');
    if (!image?.dataset.src) return;
    image.src = image.dataset.src;
    image.removeAttribute('data-src');
  };

  const scheduleNextSlidePreload = () => {
    if (preloadId) window.clearTimeout(preloadId);
    if (slides.length < 2) return;
    preloadId = window.setTimeout(() => {
      ensureSlideImageLoaded(currentIndex + 1);
      preloadId = 0;
    }, 3000);
  };

  const dots = slides.map((_, index) => {
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.setAttribute('aria-label', `Xem banner ${index + 1}`);
    dotsWrap?.appendChild(dot);
    return dot;
  });

  const getActiveSlideImage = () => slides[currentIndex]?.querySelector('img') || carousel.querySelector('.carousel-slide img');

  const syncHeroCarouselHeightToActiveImage = () => {
    const activeImg = getActiveSlideImage();
    if (!activeImg) return;

    const applySize = () => {
      if (!activeImg.naturalWidth || !activeImg.naturalHeight) return;
      const width = carousel.clientWidth;
      if (!width) return;
      const height = width * activeImg.naturalHeight / activeImg.naturalWidth;
      carousel.style.height = `${height}px`;
      carousel.classList.add('is-height-synced');
      console.log('[Hero Banner] image natural size', activeImg.naturalWidth, activeImg.naturalHeight);
      console.log('[Hero Banner] calculated carousel size', width, height);
    };

    if (activeImg.complete) applySize();
    else activeImg.addEventListener('load', applySize, { once: true });
  };

  console.log('[Hero Banner] no-crop mode applied');

  const applyTransform = (animate = true) => {
    track.style.transition = animate && !reduceMotion ? 'transform 420ms ease' : 'none';
    track.style.transform = `translate3d(${currentIndex * -slideWidth + dragOffset}px, 0, 0)`;
    slides.forEach((slide, index) => {
      slide.classList.toggle('is-active', index === currentIndex);
      slide.classList.toggle('active', index === currentIndex);
    });
    dots.forEach((dot, index) => {
      dot.classList.toggle('is-active', index === currentIndex);
      dot.setAttribute('aria-current', index === currentIndex ? 'true' : 'false');
    });
    thumbnailButtons.forEach((button, index) => {
      const isActive = index === currentIndex;
      button.classList.toggle('is-active', isActive);
      button.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    });
  };

  const requestUpdate = (animate = false) => {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(() => applyTransform(animate));
  };

  const goToSlide = (index, animate = true) => {
    currentIndex = (index + slides.length) % slides.length;
    dragOffset = 0;
    ensureSlideImageLoaded(currentIndex);
    syncHeroCarouselHeightToActiveImage();
    requestUpdate(animate);
    scheduleNextSlidePreload();
  };

  const stopAutoplay = () => {
    if (autoplayId) window.clearInterval(autoplayId);
    autoplayId = 0;
  };

  const startAutoplay = () => {
    if (reduceMotion || slides.length < 2 || autoplayId || document.hidden) return;
    autoplayId = window.setInterval(() => goToSlide(currentIndex + 1), 5000);
  };

  const restartAutoplay = () => {
    stopAutoplay();
    startAutoplay();
  };

  const pointerX = (event) => event.clientX || 0;

  const startDrag = (event) => {
    if (event.button !== undefined && event.button !== 0) return;
    isDragging = true;
    startX = pointerX(event);
    dragOffset = 0;
    carousel.classList.add('is-dragging');
    document.body.classList.add('is-dragging');
    stopAutoplay();
    viewport.setPointerCapture?.(event.pointerId);
    applyTransform(false);
  };

  const moveDrag = (event) => {
    if (!isDragging) return;
    dragOffset = pointerX(event) - startX;
    requestUpdate(false);
  };

  const endDrag = () => {
    if (!isDragging) return;
    const threshold = Math.max(48, slideWidth * 0.16);
    const direction = dragOffset <= -threshold ? 1 : dragOffset >= threshold ? -1 : 0;
    isDragging = false;
    carousel.classList.remove('is-dragging');
    document.body.classList.remove('is-dragging');
    goToSlide(currentIndex + direction, true);
    startAutoplay();
  };


  dots.forEach((dot, index) => {
    dot.addEventListener('click', () => {
      goToSlide(index);
      restartAutoplay();
    });
  });

  thumbnailButtons.forEach((button, index) => {
    button.addEventListener('click', () => {
      goToSlide(index);
      restartAutoplay();
    });
  });

  viewport.addEventListener('pointerdown', startDrag);
  viewport.addEventListener('pointermove', moveDrag);
  viewport.addEventListener('pointerup', endDrag);
  viewport.addEventListener('pointercancel', endDrag);
  carousel.addEventListener('mouseenter', stopAutoplay);
  carousel.addEventListener('mouseleave', () => {
    if (!isDragging) startAutoplay();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopAutoplay();
    else startAutoplay();
  });

  let resizeId = 0;
  window.addEventListener(
    'resize',
    () => {
      window.clearTimeout(resizeId);
      resizeId = window.setTimeout(() => {
        syncHeroCarouselHeightToActiveImage();
        slideWidth = viewport.clientWidth;
        goToSlide(currentIndex, false);
      }, 120);
    },
    { passive: true },
  );

  slides.forEach((slide) => {
    const image = slide.querySelector('img');
    image?.addEventListener('load', syncHeroCarouselHeightToActiveImage);
  });

  ensureSlideImageLoaded(0);
  applyTransform(false);
  syncHeroCarouselHeightToActiveImage();
  scheduleNextSlidePreload();
  startAutoplay();
};

initCarousel();
loadSupabaseMiniBanners();
loadSupabaseHomeRightBanner();

let ticking = false;
let lastScrollY = Math.max(0, window.scrollY || 0);
window.addEventListener(
  'scroll',
  () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const currentScrollY = Math.max(0, window.scrollY || 0);
      const scrollDelta = currentScrollY - lastScrollY;

      if (isMobileSearchViewport()) {
        if (performance.now() < mobileSearchIgnoreScrollUntil) {
          mobileSearchScrollIntent = 0;
        } else if (currentScrollY <= MOBILE_SEARCH_TOP_THRESHOLD
          || mobileSearchInputFocused
          || dom.menuWrap?.classList.contains('is-open')) {
          mobileSearchScrollIntent = 0;
          setMobileSearchVisibility(true);
        } else if (scrollDelta > 0) {
          mobileSearchScrollIntent = mobileSearchScrollIntent >= 0
            ? mobileSearchScrollIntent + scrollDelta
            : scrollDelta;
          if (mobileSearchScrollIntent >= MOBILE_SEARCH_HIDE_THRESHOLD) {
            mobileSearchScrollIntent = 0;
            setMobileSearchVisibility(false);
          }
        } else if (scrollDelta < 0) {
          mobileSearchScrollIntent = mobileSearchScrollIntent <= 0
            ? mobileSearchScrollIntent + scrollDelta
            : scrollDelta;
          if (mobileSearchScrollIntent <= -MOBILE_SEARCH_SHOW_THRESHOLD) {
            mobileSearchScrollIntent = 0;
            setMobileSearchVisibility(true);
          }
        }
      } else {
        mobileSearchScrollIntent = 0;
        setMobileSearchVisibility(true);
      }

      lastScrollY = currentScrollY;
      dom.backToTop?.classList.toggle('is-visible', currentScrollY > 520);
      ticking = false;
    });
  },
  { passive: true },
);

dom.backToTop?.addEventListener('click', () => {
  window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
});

