(() => {
  // Production Admin never enables the local preview path; all dashboard data is
  // loaded through the authenticated Supabase client below.
  const isLocalAdminPreview = false;
  const previewData = {};
  const boxRegistry = window.AnhMinhBoxRegistry || {};
  const registeredBoxes = Object.values(boxRegistry);
  const supabaseState = window.anhMinhSupabase || window.AnhMinhSupabase || {};
  const client = supabaseState.isReady ? supabaseState.client : null;
  const bucketName = supabaseState.bucketName || 'product-images';
  const bannerBucketName = 'site-banners';
  const maxBannerFileSize = 10 * 1024 * 1024;
  const bannerTargetBytes = 95 * 1024;
  const bannerHardLimitBytes = 100 * 1024;
  const productTargetBytes = 185 * 1024;
  const productHardLimitBytes = 200 * 1024;
  const bannerQualityMax = 0.92;
  const bannerQualityMin = 0.5;
  const bannerQualityIterations = 7;
  const bannerDimensionScale = 0.9;
  const bannerMinDimension = 320;
  const bannerConfigs = {
    main: { maxWidth: 1920, maxHeight: 1080 },
    vertical: { maxWidth: 1080, maxHeight: 1920, expectedRatio: 9 / 16, ratioTolerance: 0.035 },
    // Mini slots are stable production placements; keep the editor ratio-neutral.
    mini: { maxWidth: 1600, maxHeight: 900 },
  };
  const productImageConfigs = {
    main: { maxWidth: 1600, maxHeight: 1600, targetBytes: productTargetBytes, hardLimitBytes: productHardLimitBytes, qualityMax: 0.94, qualityMin: 0.64, errorPrefix: 'PRODUCT' },
    gallery: { maxWidth: 1600, maxHeight: 1600, targetBytes: productTargetBytes, hardLimitBytes: productHardLimitBytes, qualityMax: 0.92, qualityMin: 0.6, errorPrefix: 'PRODUCT' },
  };
  const allowedBannerTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
  const ADMIN_IDLE_TIMEOUT_MS = 15 * 60 * 1000;
  const ADMIN_IDLE_WARNING_MS = 12 * 60 * 1000;
  const GENERIC_LOGIN_ERROR = 'Không thể đăng nhập. Vui lòng kiểm tra tài khoản, mật khẩu hoặc quyền quản trị.';
  const IDLE_TIMEOUT_MESSAGE = 'Phiên quản trị đã hết hạn do không hoạt động. Vui lòng đăng nhập lại.';
  const PIN_INVALID_MESSAGE = 'Mã PIN không đúng. Vui lòng thử lại.';
  const PIN_LOCKED_MESSAGE = 'Bạn đã thử quá nhiều lần. Vui lòng thử lại sau.';
  const PIN_UNAVAILABLE_MESSAGE = 'Không thể xác minh bảo mật lúc này. Vui lòng thử lại.';

  const dom = {
    loginSection: document.querySelector('[data-admin-login]'),
    dashboard: document.querySelector('[data-admin-dashboard]'),
    loginForm: document.querySelector('[data-login-form]'),
    loginButton: document.querySelector('[data-login-button]'),
    loginMessage: document.querySelector('[data-login-message]'),
    pinSection: document.querySelector('[data-admin-pin]'),
    pinForm: document.querySelector('[data-pin-form]'),
    pinInput: document.querySelector('#admin-pin'),
    pinButton: document.querySelector('[data-pin-button]'),
    pinMessage: document.querySelector('[data-pin-message]'),
    pinLogoutButton: document.querySelector('[data-pin-logout]'),
    adminMessage: document.querySelector('[data-admin-message]'),
    adminStatus: document.querySelector('[data-admin-status]'),
    products: document.querySelector('[data-admin-products]'),
    adminTabs: document.querySelectorAll('[data-admin-tab]'),
    adminPanels: document.querySelectorAll('[data-admin-panel]'),
    productSearchInput: document.querySelector('[data-product-search]'),
    productSearchClear: document.querySelector('[data-product-search-clear]'),
    productSearchCount: document.querySelector('[data-product-search-count]'),
    productTypeFilters: document.querySelectorAll('[data-admin-product-type-filter]'),
    productAreaTabs: document.querySelectorAll('[data-product-area]'),
    productFilterGroups: document.querySelectorAll('[data-product-filter-group]'),
    productAreaTitle: document.querySelector('[data-product-area-title]'),
    productAreaDescription: document.querySelector('[data-product-area-description]'),
    sizeLabel: document.querySelector('[data-size-label]'),
    orders: document.querySelector('[data-admin-orders]'),
    orderFilters: document.querySelectorAll('[data-order-filter]'),
    exportProductsCsvButton: document.querySelector('[data-export-products-csv]'),
    exportOrdersCsvButton: document.querySelector('[data-export-orders-csv]'),
    exportBannersCsvButton: document.querySelector('[data-export-banners-csv]'),
    logoutButton: document.querySelector('[data-logout-button]'),
    openFormButton: document.querySelector('[data-open-product-form]'),
    modal: document.querySelector('[data-product-modal]'),
    duplicateModal: document.querySelector('[data-duplicate-modal]'),
    duplicateForm: document.querySelector('[data-duplicate-form]'),
    duplicateMessage: document.querySelector('[data-duplicate-message]'),
    duplicateSource: document.querySelector('[data-duplicate-source]'),
    createDuplicateButton: document.querySelector('[data-create-duplicate]'),
    form: document.querySelector('[data-product-form]'),
    formTitle: document.querySelector('[data-form-title]'),
    formMessage: document.querySelector('[data-form-message]'),
    existingImages: document.querySelector('[data-existing-images]'),
    productMainPreview: document.querySelector('[data-product-main-preview]'),
    productMainOptimization: document.querySelector('[data-product-main-optimization]'),
    productGalleryEditor: document.querySelector('[data-product-gallery-editor]'),
    saveButton: document.querySelector('[data-save-product]'),
    formatSpecificationsButton: document.querySelector('[data-format-specifications]'),
    previewSpecificationsButton: document.querySelector('[data-preview-specifications]'),
    clearSpecificationsButton: document.querySelector('[data-clear-specifications]'),
    formatOverviewButton: document.querySelector('[data-format-overview]'),
    previewOverviewButton: document.querySelector('[data-preview-overview]'),
    clearOverviewButton: document.querySelector('[data-clear-overview]'),
    overviewPreview: document.querySelector('[data-overview-preview]'),
    overviewCount: document.querySelector('[data-overview-count]'),
    specificationsPreview: document.querySelector('[data-specifications-preview]'),
    specificationsCount: document.querySelector('[data-specifications-count]'),
    openBannerFormButton: document.querySelector('[data-open-banner-form]'),
    bannerForm: document.querySelector('[data-banner-form]'),
    bannerMessage: document.querySelector('[data-banner-message]'),
    bannerPreview: document.querySelector('[data-banner-preview]'),
    bannerOptimization: document.querySelector('[data-banner-optimization]'),
    banners: document.querySelector('[data-admin-banners]'),
    saveBannerButton: document.querySelector('[data-save-banner]'),
    cancelBannerFormButton: document.querySelector('[data-cancel-banner-form]'),
    rightBannerForm: document.querySelector('[data-right-banner-form]'),
    rightBannerMessage: document.querySelector('[data-right-banner-message]'),
    rightBannerPreview: document.querySelector('[data-right-banner-preview]'),
    rightBannerOptimization: document.querySelector('[data-right-banner-optimization]'),
    rightBannerCurrent: document.querySelector('[data-admin-right-banner-current]'),
    saveRightBannerButton: document.querySelector('[data-save-right-banner]'),
    deleteRightBannerButton: document.querySelector('[data-delete-right-banner]'),
    miniBannerSlots: document.querySelectorAll('[data-mini-banner-slot]'),
    stickerLibraryOptions: document.querySelector('[data-sticker-library-options]'),
    uploadStickerAssetButton: document.querySelector('[data-upload-sticker-asset]'),
    stickerLibraryMessage: document.querySelector('[data-sticker-library-message]'),
    campaignSearch: document.querySelector('[data-campaign-search]'),
    campaignCount: document.querySelector('[data-campaign-count]'),
    campaignList: document.querySelector('[data-campaign-list]'),
    campaignMessage: document.querySelector('[data-campaign-message]'),
    openCampaignPicker: document.querySelector('[data-open-campaign-picker]'),
    campaignPickerModal: document.querySelector('[data-campaign-picker-modal]'),
    campaignPickerSearch: document.querySelector('[data-campaign-picker-search]'),
    campaignPickerFilters: document.querySelectorAll('[data-campaign-picker-filter]'),
    campaignPickerSelectAll: document.querySelector('[data-campaign-picker-select-all]'),
    campaignPickerList: document.querySelector('[data-campaign-picker-list]'),
    campaignPickerCount: document.querySelector('[data-campaign-picker-count]'),
    campaignPickerAdd: document.querySelector('[data-campaign-picker-add]'),
    boxSelectorList: document.querySelector('[data-box-selector-list]'),
    managedBoxTitle: document.querySelector('[data-managed-box-title]'),
    managedBoxStatus: document.querySelector('[data-managed-box-status]'),
  };

  let products = [];
  const DEFAULT_BOX_KEY = 'tet_2027';
  let managedBoxKey = DEFAULT_BOX_KEY;
  let bulkTargetBoxKey = DEFAULT_BOX_KEY;
  let activeFeaturedBoxKey = null;
  let isBoxSwitchPending = false;
  let campaign = { id: '', key: managedBoxKey, name: 'Tết 2027', is_active: false };
  let campaignItems = [];
  let campaignSearchTerm = '';
  let selectedProductIds = new Set();
  let selectedCampaignProductIds = new Set();
  let campaignPickerSelectedIds = new Set();
  let campaignPickerSearchTerm = '';
  let campaignPickerFilter = 'all';
  let isCampaignOperationPending = false;

  const getNextProductSortOrder = (type = '') => {
    const normalizedType = normalizeText(type);
    const matchingProducts = products.filter((product) => normalizeText(product.type) === normalizedType);
    const maxOrder = matchingProducts.reduce((max, product) => {
      const value = Number(product.sort_order);
      return Number.isFinite(value) ? Math.max(max, value) : max;
    }, 0);
    return maxOrder + 1;
  };

  let editingProduct = null;
  let duplicatingProduct = null;
  let productIdManuallyEdited = false;
  let sortOrderManuallyEdited = false;
  let activeAdminTab = 'tv-products';
  let currentProductArea = 'tv';
  let activeProductTypeFilter = 'all-tv';
  const productTypeFiltersByArea = { tv: 'all-tv', home: 'all-home' };
  let productSearchTerm = '';
  const productSearchTermsByArea = { tv: '', home: '' };
  let productSearchTimer = null;
  const createBannerFileState = () => ({ sourceFile: null, optimizedFile: null, result: null, previewUrl: '', processing: false, error: null, token: 0 });
  let removedProductImages = new Set();
  let currentProductImages = [];
  let currentMainImage = '';
  let galleryItems = [];
  let galleryDragId = '';
  const productMainImageState = createBannerFileState();
  const productGalleryProcessing = new Map();
  let banners = [];
  let stickerAssets = [];
  let editingBanner = null;
  let rightBanner = null;
  const mainBannerFileState = createBannerFileState();
  const rightBannerFileState = createBannerFileState();
  const miniBannerFileStates = new Map(Array.from(dom.miniBannerSlots || []).map((slot) => [slot.dataset.miniBannerSlot, createBannerFileState()]));
  let miniBannerRecords = new Map();
  let orders = [];
  let orderViewFilter = 'active';
  let isAdminVerified = false;
  let dashboardUserId = null;
  let closeAuthenticator = null;
  let idleTimeoutId = null;
  let idleWarningId = null;
  let authStateListenerAttached = false;
  let isLoginRequestPending = false;
  let isRoleRecheckPending = false;
  let isPinRequestPending = false;
  let pendingAdminUser = null;

  const orderStatusLabels = {
    new: 'Đơn mới',
    contacted: 'Đã liên hệ',
    completed: 'Hoàn tất',
    cancelled: 'Đã huỷ',
  };

  const productStockStatusLabels = {
    available: 'Đang bán',
    sold: 'Đã bán',
    coming_soon: 'Hàng sắp về',
    hidden: 'Tạm ẩn',
  };

  const escapeHtml = (value = '') => String(value).replace(/[&<>'"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[char]);
  const escapeCsvValue = (value = '') => {
    const textValue = String(value ?? '');
    return /[\",\n\r]/.test(textValue) ? `"${textValue.replace(/"/g, '""')}"` : textValue;
  };
  const isArchivedOrder = (order = {}) => Boolean(order.is_archived);
  const getFilteredOrders = () => orders.filter((order) => {
    if (orderViewFilter === 'archived') return isArchivedOrder(order);
    if (orderViewFilter === 'active') return !isArchivedOrder(order);
    return true;
  });
  const updateOrderFilterButtons = () => {
    dom.orderFilters?.forEach((button) => {
      const isActive = button.dataset.orderFilter === orderViewFilter;
      button.classList.toggle('is-active', isActive);
      button.setAttribute('aria-pressed', String(isActive));
    });
  };
  const setOrderFilter = (filter) => {
    orderViewFilter = filter;
    updateOrderFilterButtons();
    renderOrders();
  };
  const downloadTextFile = (content, fileName, mimeType = 'text/plain;charset=utf-8') => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const toCsv = (header, rows) => ['\uFEFF' + header.map(escapeCsvValue).join(',')].concat(rows.map((row) => row.map(escapeCsvValue).join(','))).join('\r\n');
  const formatCsvDateTime = (value = '') => {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return normalizeText(value);
    return date.toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' });
  };
  const getOrderStatusLabel = (status = '') => orderStatusLabels[status] || status || 'Chưa cập nhật';
  const getProductStockStatus = (value = '') => {
    const normalized = String(value || '').trim().toLowerCase();
    return Object.prototype.hasOwnProperty.call(productStockStatusLabels, normalized) ? normalized : 'available';
  };
  const getProductStockStatusLabel = (value = '') => productStockStatusLabels[getProductStockStatus(value)] || productStockStatusLabels.available;
  const categoryStickerModes = new Set(['auto', 'new', 'used', 'none']);
  const promoStickerModes = new Set(['none', 'wc', 'click2', 'custom']);
  const STICKER_ASSET_PROMO_PREFIX = 'sticker_asset:';
  const HOME_PRODUCT_CATEGORY = 'san-pham-gia-dinh';
  const HOME_PRODUCT_SUBCATEGORIES = {
    'may-giat': 'Máy giặt',
    'tu-lanh': 'Tủ lạnh',
    'dieu-hoa': 'Điều hoà',
    'do-gia-dung': 'Đồ gia dụng',
  };
  const TV_FILTER_ALL = 'all-tv';
  const HOME_FILTER_ALL = 'all-home';
  const TV_PRODUCT_TYPES = new Set(['tivi-moi', 'tivi-cu']);
  const HOME_SIZE_PLACEHOLDERS = {
    'may-giat': '10.5kg / 15kg / Giặt 12kg, sấy 8kg',
    'tu-lanh': '300L / 450L',
    'dieu-hoa': '1HP / 1.5HP / 2HP',
    'do-gia-dung': 'Liên hệ',
  };
  const normalizeKey = (value = '') =>
    String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/\s+/g, '-')
      .trim();
  const HOME_PRODUCT_TYPES = new Set(Object.values(HOME_PRODUCT_SUBCATEGORIES).map(normalizeKey));
  const getCategoryStickerMode = (value = '') => {
    const normalized = String(value || '').trim().toLowerCase();
    return categoryStickerModes.has(normalized) ? normalized : 'auto';
  };
  const isStickerAssetPromoValue = (value = '') => String(value || '').startsWith(STICKER_ASSET_PROMO_PREFIX);
  const getPromoStickerMode = (value = '') => {
    const normalized = String(value || '').trim().toLowerCase();
    if (isStickerAssetPromoValue(normalized)) return 'custom';
    return promoStickerModes.has(normalized) ? normalized : 'none';
  };
  const getStickerAssetPromoValue = (asset = {}) => `${STICKER_ASSET_PROMO_PREFIX}${asset.id || ''}`;
  const getStickerAssetByPromoValue = (value = '') => {
    if (!isStickerAssetPromoValue(value)) return null;
    const id = String(value).slice(STICKER_ASSET_PROMO_PREFIX.length);
    return stickerAssets.find((asset) => String(asset.id || '') === id) || null;
  };
  const getStickerAssetByUrl = (url = '') => {
    const normalizedUrl = normalizeText(url);
    return normalizedUrl ? stickerAssets.find((asset) => normalizeText(asset.url) === normalizedUrl) || null : null;
  };
  const isHomeProduct = (product = {}) => {
    const category = normalizeKey(product.category);
    const subcategory = normalizeKey(product.subcategory);
    const type = normalizeKey(product.type);
    return category === HOME_PRODUCT_CATEGORY || Object.prototype.hasOwnProperty.call(HOME_PRODUCT_SUBCATEGORIES, subcategory) || HOME_PRODUCT_TYPES.has(type);
  };
  const isTvProduct = (product = {}) => TV_PRODUCT_TYPES.has(normalizeKey(product.type));
  const getHomeProductTypeFromSubcategory = (subcategory = '') => HOME_PRODUCT_SUBCATEGORIES[normalizeKey(subcategory)] || '';
  const getHomeProductSubcategoryFromType = (type = '') => {
    const normalizedType = normalizeKey(type);
    return Object.entries(HOME_PRODUCT_SUBCATEGORIES).find(([, label]) => normalizeKey(label) === normalizedType)?.[0] || '';
  };
  const getHomeProductFilterLabel = (filter = '') => {
    const normalized = normalizeKey(filter);
    if (normalized === TV_FILTER_ALL) return 'tất cả tivi';
    if (normalized === HOME_FILTER_ALL) return 'tất cả gia dụng';
    if (normalized === HOME_PRODUCT_CATEGORY) return 'Sản phẩm gia đình';
    return HOME_PRODUCT_SUBCATEGORIES[normalized] || filter;
  };
  const getDefaultFilterForArea = (area = currentProductArea) => area === 'home' ? HOME_FILTER_ALL : TV_FILTER_ALL;
  const shouldRetryWithoutStockStatus = (error) => /stock_status|column .*stock_status|schema cache/i.test(String(error?.message || error || ''));
  const shouldRetryWithoutHomeProductFields = (error) => /category|subcategory|capacity_or_size|column .*category|column .*subcategory|column .*capacity_or_size|schema cache/i.test(String(error?.message || error || ''));
  const canArchiveOrder = (order = {}) => !isArchivedOrder(order);
  const canRestoreOrder = (order = {}) => isArchivedOrder(order);
  const canDeleteOrder = (order = {}) => isArchivedOrder(order);
  const exportOrdersCsv = () => {
    if (!requireAdminVerified()) return;
    const rows = getFilteredOrders().map((order) => [
      order.id,
      order.customer_name || '',
      order.customer_phone || '',
      order.product_name || '',
      order.product_model || '',
      order.product_price || '',
      order.customer_note || '',
      order.status || '',
      String(Boolean(order.is_archived)),
      formatCsvDateTime(order.created_at),
      formatCsvDateTime(order.archived_at),
    ]);
    const header = ['Mã đơn', 'Tên khách hàng', 'Số điện thoại', 'Sản phẩm', 'Model', 'Giá bán', 'Ghi chú', 'Trạng thái', 'Đã lưu trữ', 'Thời gian tạo', 'Thời gian lưu trữ'];
    const csv = toCsv(header, rows);
    const dateStamp = new Date().toISOString().slice(0, 10);
    downloadTextFile(csv, `don-hang-anh-minh-store-${dateStamp}.csv`, 'text/csv;charset=utf-8');
    showMessage(dom.adminMessage, 'Đã xuất CSV đơn hàng. Bạn có thể mở file bằng Google Sheets.', 'success');
  };
  const exportProductsCsv = () => {
    if (!requireAdminVerified()) return;
    const rows = sortProductsForAdmin(products).map((product) => [
      product.id || '',
      product.full_name || product.fullName || '',
      product.brand || '',
      product.model || '',
      product.size || '',
      product.capacity_or_size || product.capacityOrSize || '',
      product.type || '',
      product.category || '',
      product.subcategory || '',
      product.price || '',
      product.original_price || product.old_price || product.oldPrice || '',
      product.warranty || '',
      getProductStockStatusLabel(product.stock_status || product.stockStatus),
      String(Boolean(product.is_active)),
      String(Boolean(product.is_featured)),
      Number(product.sort_order ?? 0),
      Array.from(new Set([product.image, ...(Array.isArray(product.images) ? product.images : [])].filter(Boolean))).join(' | '),
      formatCsvDateTime(product.created_at),
      formatCsvDateTime(product.updated_at),
    ]);
    const header = ['Mã sản phẩm', 'Tên đầy đủ', 'Hãng', 'Model', 'Kích thước', 'Khối lượng / dung tích', 'Loại', 'Nhóm sản phẩm', 'Danh mục con', 'Giá bán', 'Giá cũ', 'Bảo hành', 'Trạng thái kho', 'Đang hiển thị', 'Nổi bật', 'Thứ tự', 'Danh sách ảnh', 'Thời gian tạo', 'Thời gian cập nhật'];
    const csv = toCsv(header, rows);
    const dateStamp = new Date().toISOString().slice(0, 10);
    downloadTextFile(csv, `san-pham-anh-minh-store-${dateStamp}.csv`, 'text/csv;charset=utf-8');
    showMessage(dom.adminMessage, 'Đã xuất CSV sản phẩm. Bạn có thể mở file bằng Google Sheets.', 'success');
  };
  const exportBannersCsv = () => {
    if (!requireAdminVerified()) return;
    const rows = banners.map((banner) => [
      banner.id || '',
      banner.title || '',
      banner.image_url || '',
      banner.link_url || '',
      banner.placement || '',
      Number(banner.sort_order || 0),
      String(Boolean(banner.is_active)),
      formatCsvDateTime(banner.created_at),
      formatCsvDateTime(banner.updated_at),
    ]);
    const header = ['Mã banner', 'Tiêu đề', 'Đường dẫn ảnh', 'Link', 'Vị trí', 'Thứ tự', 'Đang hiển thị', 'Thời gian tạo', 'Thời gian cập nhật'];
    const csv = toCsv(header, rows);
    const dateStamp = new Date().toISOString().slice(0, 10);
    downloadTextFile(csv, `banner-anh-minh-store-${dateStamp}.csv`, 'text/csv;charset=utf-8');
    showMessage(dom.adminMessage, 'Đã xuất CSV banner. Bạn có thể mở file bằng Google Sheets.', 'success');
  };
  const showMessage = (node, text = '', type = '') => {
    if (!node) return;
    node.textContent = text;
    node.className = `admin-message${type ? ` admin-message--${type}` : ''}`;
  };
  const normalizeText = (value = '') => String(value).trim();
  const normalizeSearchText = (value = '') => String(value || '')
    .toLocaleLowerCase('vi-VN')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/\s+/g, ' ')
    .trim();
  const slugify = (value = '') => normalizeText(value).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
  const generateProductId = (brand, model, size) => slugify(`${brand} ${model} ${size}`);
  const sanitizeFileName = (name = '') => {
    const parts = name.split('.');
    const extension = parts.length > 1 ? `.${slugify(parts.pop())}` : '';
    const base = slugify(parts.join('.') || 'anh-minh-store') || `anh-minh-store-${Date.now()}`;
    return `${base}-${Date.now()}${extension}`;
  };
  const sanitizeBannerFileName = (name = '') => {
    const parts = name.split('.');
    const extension = parts.length > 1 ? `.${slugify(parts.pop())}` : '';
    const base = slugify(parts.join('.') || 'anh-minh-store-banner') || 'anh-minh-store-banner';
    return `${Date.now()}-${base}${extension}`;
  };
  const formatBannerBytes = (bytes = 0) => {
    const value = Number(bytes) || 0;
    if (value < 1024) return `${value} B`;
    if (value < 1024 * 1024) return `${(value / 1024).toFixed(value < 10 * 1024 ? 1 : 0)} KB`;
    return `${(value / (1024 * 1024)).toFixed(2)} MB`;
  };
  const formatBannerDimensions = (width, height) => `${Math.round(width)}×${Math.round(height)}px`;
  const getBannerExtension = (mimeType = '') => ({
    'image/jpeg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
  }[mimeType] || '.img');
  const replaceBannerFileExtension = (name = '', mimeType = '') => {
    const base = String(name || 'anh-minh-store-banner').replace(/\.[^.]*$/, '') || 'anh-minh-store-banner';
    return `${base}${getBannerExtension(mimeType)}`;
  };
  const createFileFromBannerBlob = (blob, name, lastModified = Date.now()) => {
    try {
      return new File([blob], name, { type: blob.type, lastModified });
    } catch {
      blob.name = name;
      blob.lastModified = lastModified;
      return blob;
    }
  };
  const canvasToBannerBlob = (canvas, mimeType, quality) => new Promise((resolve, reject) => {
    if (typeof canvas.toBlob !== 'function') {
      reject(new Error('BANNER_CANVAS_UNSUPPORTED'));
      return;
    }
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('BANNER_ENCODE_FAILED')), mimeType, quality);
  });
  const loadBannerImage = async (file) => {
    if (typeof window.createImageBitmap === 'function') {
      try {
        const bitmap = await window.createImageBitmap(file, { imageOrientation: 'from-image' });
        return { source: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close?.() };
      } catch {
        // Fall through to HTMLImageElement for browsers with partial createImageBitmap support.
      }
    }
    const objectUrl = URL.createObjectURL(file);
    try {
      const image = await new Promise((resolve, reject) => {
        const element = new Image();
        element.decoding = 'async';
        element.onload = () => resolve(element);
        element.onerror = () => reject(new Error('BANNER_DECODE_FAILED'));
        element.src = objectUrl;
      });
      return { source: image, width: image.naturalWidth, height: image.naturalHeight, close: () => {} };
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  };
  const getBannerDimensions = (width, height, config, scale = 1) => {
    const boundedScale = Math.min(1, config.maxWidth / width, config.maxHeight / height) * scale;
    return {
      width: Math.max(1, Math.round(width * boundedScale)),
      height: Math.max(1, Math.round(height * boundedScale)),
    };
  };
  const drawBannerCanvas = (source, dimensions) => {
    const canvas = document.createElement('canvas');
    canvas.width = dimensions.width;
    canvas.height = dimensions.height;
    const context = canvas.getContext('2d', { alpha: true });
    if (!context) throw new Error('BANNER_CANVAS_UNSUPPORTED');
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    context.drawImage(source, 0, 0, dimensions.width, dimensions.height);
    return canvas;
  };
  const findBannerOutputMime = async (canvas, inputType, qualityMax = bannerQualityMax) => {
    try {
      const webpProbe = await canvasToBannerBlob(canvas, 'image/webp', qualityMax);
      if (webpProbe.type === 'image/webp') return { mimeType: 'image/webp', initialBlob: webpProbe };
    } catch {
      // Use a native fallback below when WebP encoding is unavailable.
    }
    const fallbackType = inputType === 'image/png' ? 'image/png' : 'image/jpeg';
    return { mimeType: fallbackType, initialBlob: null };
  };
  const findBestBannerEncode = async (canvas, mimeType, initialBlob = null, options = {}) => {
    const targetBytes = options.targetBytes || bannerTargetBytes;
    const qualityMax = options.qualityMax || bannerQualityMax;
    const qualityMin = options.qualityMin || bannerQualityMin;
    const iterations = options.qualityIterations || bannerQualityIterations;
    const encode = (quality) => canvasToBannerBlob(canvas, mimeType, quality);
    const maximum = initialBlob || await encode(qualityMax);
    if (maximum.size <= targetBytes) return { blob: maximum, quality: qualityMax };
    const minimum = await encode(qualityMin);
    if (minimum.size > targetBytes) return null;
    let best = { blob: minimum, quality: qualityMin };
    let low = qualityMin;
    let high = qualityMax;
    for (let iteration = 0; iteration < iterations; iteration += 1) {
      const quality = (low + high) / 2;
      const candidate = await encode(quality);
      if (candidate.size <= targetBytes) {
        best = { blob: candidate, quality };
        low = quality;
      } else {
        high = quality;
      }
    }
    return best;
  };
  const optimizeImage = async (file, options = {}) => {
    if (!file || !allowedBannerTypes.has(file.type)) throw new Error('BANNER_UNSUPPORTED_TYPE');
    if (file.size > maxBannerFileSize) throw new Error('BANNER_INPUT_TOO_LARGE');
    const config = { ...bannerConfigs.main, targetBytes: bannerTargetBytes, hardLimitBytes: bannerHardLimitBytes, qualityMax: bannerQualityMax, qualityMin: bannerQualityMin, errorPrefix: 'BANNER', ...options };
    const errorPrefix = config.errorPrefix || 'BANNER';
    const image = await loadBannerImage(file);
    try {
      if (!image.width || !image.height) throw new Error(`${errorPrefix}_DECODE_FAILED`);
      if (config.expectedRatio && Math.abs((image.width / image.height) - config.expectedRatio) > (config.ratioTolerance || 0.035)) {
        throw new Error(`BANNER_WRONG_RATIO:${image.width}:${image.height}`);
      }
      const originalDimensions = { width: image.width, height: image.height };
      const firstDimensions = getBannerDimensions(image.width, image.height, config);
      const needsResize = firstDimensions.width !== image.width || firstDimensions.height !== image.height;
      if (file.size < config.hardLimitBytes && !needsResize) {
        return {
          file,
          originalSize: file.size,
          optimizedSize: file.size,
          originalWidth: image.width,
          originalHeight: image.height,
          finalWidth: image.width,
          finalHeight: image.height,
          inputType: file.type,
          outputType: file.type,
          quality: null,
          resized: false,
          reusedOriginal: true,
        };
      }
      let scale = 1;
      let bestResult = null;
      const maxDimensionPasses = 10;
      for (let pass = 0; pass < maxDimensionPasses; pass += 1) {
        const dimensions = getBannerDimensions(image.width, image.height, config, scale);
        if (dimensions.width < bannerMinDimension && dimensions.height < bannerMinDimension) break;
        const canvas = drawBannerCanvas(image.source, dimensions);
        try {
          const output = await findBannerOutputMime(canvas, file.type, config.qualityMax);
          const encoded = await findBestBannerEncode(canvas, output.mimeType, output.initialBlob, config);
          if (encoded) {
            const outputName = replaceBannerFileExtension(file.name, output.mimeType);
            const optimizedFile = createFileFromBannerBlob(encoded.blob, outputName, file.lastModified);
            if (optimizedFile.size < config.hardLimitBytes) {
              bestResult = {
                file: optimizedFile,
                originalSize: file.size,
                optimizedSize: optimizedFile.size,
                originalWidth: originalDimensions.width,
                originalHeight: originalDimensions.height,
                finalWidth: dimensions.width,
                finalHeight: dimensions.height,
                inputType: file.type,
                outputType: optimizedFile.type || output.mimeType,
                quality: encoded.quality,
                resized: dimensions.width !== originalDimensions.width || dimensions.height !== originalDimensions.height,
                reusedOriginal: false,
              };
              break;
            }
          }
        } finally {
          canvas.width = 1;
          canvas.height = 1;
        }
        scale *= bannerDimensionScale;
        await new Promise((resolve) => window.requestAnimationFrame ? window.requestAnimationFrame(resolve) : window.setTimeout(resolve, 0));
      }
      if (!bestResult) throw new Error(`${errorPrefix}_TARGET_UNREACHABLE`);
      return bestResult;
    } finally {
      image.close();
    }
  };
  const optimizeBannerImage = (file, options = {}) => optimizeImage(file, { ...bannerConfigs.main, targetBytes: bannerTargetBytes, hardLimitBytes: bannerHardLimitBytes, qualityMax: bannerQualityMax, qualityMin: bannerQualityMin, errorPrefix: 'BANNER', ...options });
  const optimizeProductImage = async (file, options = {}) => {
    if (!file || !allowedBannerTypes.has(file.type)) throw new Error('PRODUCT_UNSUPPORTED_TYPE');
    if (file.size > maxBannerFileSize) throw new Error('PRODUCT_INPUT_TOO_LARGE');
    const config = { ...productImageConfigs.gallery, ...options, outputType: 'image/webp' };
    const image = await loadBannerImage(file);
    try {
      if (!image.width || !image.height) throw new Error('PRODUCT_DECODE_FAILED');
      const originalDimensions = { width: image.width, height: image.height };
      let scale = 1;
      let bestResult = null;
      const maxDimensionPasses = 12;
      for (let pass = 0; pass < maxDimensionPasses; pass += 1) {
        const dimensions = getBannerDimensions(image.width, image.height, config, scale);
        const canvas = drawBannerCanvas(image.source, dimensions);
        try {
          const encoded = await findBestProductEncode(canvas, config);
          if (encoded) {
            const outputName = replaceBannerFileExtension(file.name, 'image/webp');
            const optimizedFile = createFileFromBannerBlob(encoded.blob, outputName, file.lastModified);
            if (optimizedFile.type === 'image/webp' && optimizedFile.size < config.hardLimitBytes) {
              bestResult = {
                file: optimizedFile,
                originalSize: file.size,
                optimizedSize: optimizedFile.size,
                originalWidth: originalDimensions.width,
                originalHeight: originalDimensions.height,
                finalWidth: dimensions.width,
                finalHeight: dimensions.height,
                inputType: file.type,
                outputType: 'image/webp',
                quality: encoded.quality,
                resized: dimensions.width !== originalDimensions.width || dimensions.height !== originalDimensions.height,
                reusedOriginal: false,
              };
              break;
            }
          }
        } finally {
          canvas.width = 1;
          canvas.height = 1;
        }
        scale *= bannerDimensionScale;
        await new Promise((resolve) => window.requestAnimationFrame ? window.requestAnimationFrame(resolve) : window.setTimeout(resolve, 0));
      }
      if (!bestResult) throw new Error('PRODUCT_TARGET_UNREACHABLE');
      return bestResult;
    } finally {
      image.close();
    }
  };
  const findBestProductEncode = async (canvas, options = {}) => {
    const targetBytes = options.targetBytes || productTargetBytes;
    const hardLimitBytes = options.hardLimitBytes || productHardLimitBytes;
    const qualityMax = options.qualityMax || 0.94;
    const qualityMin = options.qualityMin || 0.6;
    const iterations = options.qualityIterations || 8;
    const encode = (quality) => canvasToBannerBlob(canvas, 'image/webp', quality);
    let maximum;
    try {
      maximum = await encode(qualityMax);
    } catch {
      throw new Error('PRODUCT_ENCODE_FAILED');
    }
    if (maximum.type !== 'image/webp') throw new Error('PRODUCT_ENCODE_FAILED');
    if (maximum.size < hardLimitBytes && maximum.size <= targetBytes) return { blob: maximum, quality: qualityMax };
    let minimum;
    try {
      minimum = await encode(qualityMin);
    } catch {
      throw new Error('PRODUCT_ENCODE_FAILED');
    }
    if (minimum.type !== 'image/webp' || minimum.size > targetBytes) return null;
    let best = { blob: minimum, quality: qualityMin };
    let low = qualityMin;
    let high = qualityMax;
    for (let iteration = 0; iteration < iterations; iteration += 1) {
      const quality = (low + high) / 2;
      const candidate = await encode(quality);
      if (candidate.size <= targetBytes) {
        best = { blob: candidate, quality };
        low = quality;
      } else {
        high = quality;
      }
    }
    return best;
  };
  const releaseBannerFileState = (state) => {
    if (state.previewUrl) URL.revokeObjectURL(state.previewUrl);
    state.sourceFile = null;
    state.optimizedFile = null;
    state.result = null;
    state.previewUrl = '';
    state.processing = false;
    state.error = null;
    state.token += 1;
  };
  const renderBannerOptimization = (node, result = null, error = '') => {
    if (!node) return;
    if (error) {
      node.className = 'admin-banner-optimization admin-banner-optimization--error';
      node.innerHTML = `<strong>Không thể tối ưu ảnh</strong><span>${escapeHtml(error)}</span>`;
      return;
    }
    if (!result) {
      node.className = 'admin-banner-optimization';
      node.replaceChildren();
      return;
    }
    const reduction = result.originalSize ? Math.max(0, (1 - result.optimizedSize / result.originalSize) * 100) : 0;
    const dimensionText = result.resized
      ? `${formatBannerDimensions(result.originalWidth, result.originalHeight)} → ${formatBannerDimensions(result.finalWidth, result.finalHeight)}`
      : formatBannerDimensions(result.finalWidth, result.finalHeight);
    const formatText = result.inputType === result.outputType
      ? result.outputType.replace('image/', '').toUpperCase()
      : `${result.inputType.replace('image/', '').toUpperCase()} → ${result.outputType.replace('image/', '').toUpperCase()}`;
    node.className = `admin-banner-optimization${result.reusedOriginal ? ' admin-banner-optimization--unchanged' : ' admin-banner-optimization--success'}`;
    node.innerHTML = `<strong>${result.reusedOriginal ? 'Ảnh đã đạt chuẩn' : 'Ảnh đã được tối ưu'}</strong><span>${formatBannerBytes(result.originalSize)} → ${formatBannerBytes(result.optimizedSize)}${result.reusedOriginal ? ' · không cần nén lại' : ` · giảm ${reduction.toFixed(1)}%`}</span><span>${dimensionText} · ${escapeHtml(formatText)}</span>`;
  };
  const renderBannerPreview = (node, imageUrl = '', alt = 'Xem trước ảnh banner') => {
    if (!node) return;
    if (imageUrl) {
      node.innerHTML = `<img src="${escapeHtml(imageUrl)}" alt="${escapeHtml(alt)}" />`;
      return;
    }
    node.innerHTML = '<div class="admin-banner-preview__placeholder">Chưa có ảnh tối ưu để xem trước</div>';
  };
  const renderMiniBannerPreview = (node, imageUrl = '', slotLabel = 'banner mini') => {
    if (!node) return;
    if (imageUrl) {
      node.innerHTML = `<img src="${escapeHtml(imageUrl)}" alt="Xem trước ${escapeHtml(slotLabel)}" />`;
      return;
    }
    node.innerHTML = `<div class="admin-banner-preview__placeholder">Chưa có ${escapeHtml(slotLabel)}</div>`;
  };
  const resetMiniBannerSlot = (slot) => {
    const slotName = slot?.dataset.miniBannerSlot;
    const state = miniBannerFileStates.get(slotName);
    if (!slot || !state) return;
    releaseBannerFileState(state);
    const input = slot.querySelector('[data-mini-banner-input]');
    if (input) input.value = '';
    renderMiniBannerPreview(slot.querySelector('[data-mini-banner-preview]'), '', `banner mini ${slotName.replace('mini-', '')}`);
    renderBannerOptimization(slot.querySelector('[data-mini-banner-optimization]'));
    showMessage(slot.querySelector('[data-mini-banner-message]'), 'Chưa chọn ảnh.');
  };
  const validateMiniBannerFile = (file, messageNode) => {
    if (!file) return true;
    if (!allowedBannerTypes.has(file.type) || file.size > maxBannerFileSize) {
      showMessage(messageNode, 'Ảnh mini phải là JPG, PNG hoặc WebP và dung lượng tối đa khoảng 10MB.', 'error');
      return false;
    }
    return true;
  };
  const getBannerProcessingError = (error, vertical = false) => {
    const code = String(error?.message || error || '');
    if (code === 'BANNER_UNSUPPORTED_TYPE') return 'Ảnh phải là JPG, PNG hoặc WebP.';
    if (code === 'BANNER_INPUT_TOO_LARGE') return 'Ảnh đầu vào vượt quá giới hạn 10 MB.';
    if (code === 'BANNER_DECODE_FAILED') return 'Không đọc được ảnh. Vui lòng thử một file ảnh khác.';
    if (code === 'BANNER_CANVAS_UNSUPPORTED' || code === 'BANNER_ENCODE_FAILED') return 'Trình duyệt không thể xử lý ảnh này.';
    if (code === 'BANNER_TARGET_UNREACHABLE') return 'Không thể đưa ảnh xuống dưới 100 KB mà vẫn giữ kích thước hữu ích. Hãy thử ảnh đơn giản hơn.';
    if (code.startsWith('BANNER_WRONG_RATIO:') && vertical) {
      const [, width, height] = code.split(':');
      return `Ảnh banner dọc cần gần tỉ lệ 9:16. File hiện tại là ${width}×${height}px.`;
    }
    return 'Không thể tối ưu ảnh. Hãy thử ảnh khác.';
  };
  const processBannerSelection = async ({ file, state, messageNode, previewNode, optimizationNode, saveButton, config, vertical = false, readyMessage = 'Đã tối ưu ảnh, file sẵn sàng để lưu.', reusedMessage = 'Ảnh đã đạt chuẩn, có thể lưu.' }) => {
    const formNode = messageNode?.closest('form');
    releaseBannerFileState(state);
    renderBannerOptimization(optimizationNode);
    if (!file) {
      renderBannerPreview(previewNode);
      formNode?.removeAttribute('aria-busy');
      if (saveButton) saveButton.disabled = false;
      return;
    }
    const token = state.token;
    state.sourceFile = file;
    state.processing = true;
    formNode?.setAttribute('aria-busy', 'true');
    if (saveButton) saveButton.disabled = true;
    showMessage(messageNode, 'Đang tối ưu ảnh...', 'info');
    await new Promise((resolve) => window.requestAnimationFrame ? window.requestAnimationFrame(resolve) : window.setTimeout(resolve, 0));
    try {
      const result = await optimizeBannerImage(file, config);
      if (state.token !== token) return;
      state.optimizedFile = result.file;
      state.result = result;
      state.previewUrl = URL.createObjectURL(result.file);
      state.processing = false;
      formNode?.removeAttribute('aria-busy');
      renderBannerPreview(previewNode, state.previewUrl, vertical ? 'Xem trước banner dọc đã tối ưu' : 'Xem trước banner đã tối ưu');
      renderBannerOptimization(optimizationNode, result);
      showMessage(messageNode, result.reusedOriginal ? reusedMessage : readyMessage, 'success');
      if (saveButton) saveButton.disabled = false;
    } catch (error) {
      if (state.token !== token) return;
      state.processing = false;
      formNode?.removeAttribute('aria-busy');
      state.optimizedFile = null;
      state.result = null;
      renderBannerPreview(previewNode);
      renderBannerOptimization(optimizationNode, null, getBannerProcessingError(error, vertical));
      showMessage(messageNode, getBannerProcessingError(error, vertical), 'error');
      if (saveButton) saveButton.disabled = true;
    }
  };
  const getBannerStorageObjectPath = (storagePath = '') => normalizeText(storagePath).replace(/^site-banners\//, '');
  const getFormField = (name) => dom.form?.elements?.[name] || dom.form?.[name] || null;
  const parseLines = (value = '') => value.split('\n').map((line) => line.trim()).filter(Boolean);
  const overviewHeadingNames = [
    'Thiết kế',
    'Công nghệ hình ảnh',
    'Công nghệ âm thanh',
    'Tiện ích thông minh',
    'Hệ điều hành',
    'Trải nghiệm giải trí',
    'Trải nghiệm chơi game',
    'Kết nối',
    'Lắp đặt',
    'Bảo hành',
    'Tổng quan',
    'Tổng quan sản phẩm',
    'Đặc điểm nổi bật',
  ];
  const normalizeHeadingKey = (value = '') => normalizeText(value).replace(/:$/, '').toLocaleLowerCase('vi-VN');
  const normalizedOverviewHeadings = new Map(overviewHeadingNames.map((heading) => [normalizeHeadingKey(heading), heading]));
  const cleanOverviewContent = (lines = []) => lines
    .join('\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  const tryParseJsonArray = (value = '') => {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : null;
    } catch (error) {
      return null;
    }
  };
  const normalizeOverviewSections = (overview = []) => {
    if (!Array.isArray(overview)) return [];
    return overview
      .map((section) => {
        const title = normalizeText(section?.title || section?.heading || 'Tổng quan sản phẩm').replace(/:$/, '').trim() || 'Tổng quan sản phẩm';
        const content = cleanOverviewContent(Array.isArray(section?.paragraphs) ? section.paragraphs : String(section?.content || '').split('\n'));
        return { title, content };
      })
      .filter((section) => section.content);
  };
  const isSentenceLikeLine = (line = '') => /[.!?…]$/.test(normalizeText(line));
  const findNextOverviewLine = (lines, startIndex) => {
    for (let index = startIndex + 1; index < lines.length; index += 1) {
      if (normalizeText(lines[index])) return index;
    }
    return -1;
  };
  const getOverviewHeading = (line = '', lines = [], index = 0) => {
    const text = normalizeText(line);
    if (!text) return '';
    const headingText = text.replace(/:$/, '').trim();
    const knownHeading = normalizedOverviewHeadings.get(normalizeHeadingKey(text));
    const nextIndex = findNextOverviewLine(lines, index);
    if (nextIndex === -1) return '';
    if (knownHeading) return headingText;
    if (text.length > 80 || isSentenceLikeLine(text) || text.includes('|')) return '';
    return headingText;
  };
  const parseOverview = (rawText = '') => {
    const text = String(rawText || '').replace(/\r\n?/g, '\n').trim();
    if (!text) return [];
    const jsonOverview = tryParseJsonArray(text);
    if (jsonOverview) return normalizeOverviewSections(jsonOverview);

    const lines = text.split('\n').map((line) => line.trim());
    const sections = [];
    let currentTitle = '';
    let currentLines = [];

    const flushSection = () => {
      const content = cleanOverviewContent(currentLines);
      if (content) sections.push({ title: currentTitle || 'Tổng quan sản phẩm', content });
      currentLines = [];
    };

    lines.forEach((line, index) => {
      const heading = getOverviewHeading(line, lines, index);
      if (heading) {
        flushSection();
        currentTitle = heading;
        return;
      }

      if (!normalizeText(line)) {
        if (currentLines.length && currentLines[currentLines.length - 1] !== '') currentLines.push('');
        return;
      }
      currentLines.push(line);
    });

    flushSection();
    return normalizeOverviewSections(sections);
  };
  const specificationGroupNames = [
    'Tổng quan',
    'Tổng quan sản phẩm',
    'Công nghệ hình ảnh',
    'Tiện ích',
    'Công nghệ âm thanh',
    'Cổng kết nối',
    'Thông tin lắp đặt',
    'Xuất xứ và bảo hành',
    'Truyền hình và phát sóng',
    'Kết nối',
    'Thiết kế và lắp đặt',
    'Điện năng và tiết kiệm năng lượng',
    'Phụ kiện',
    'Giặt và sấy',
    'Làm lạnh và bảo quản',
    'Điều hòa không khí',
  ];
  const normalizedSpecificationGroups = new Map(specificationGroupNames.map((group) => [group.toLocaleLowerCase('vi-VN'), group]));
  const stripValueMarker = (line = '') => normalizeText(line).replace(/^[-–—•*]+\s*/, '');
  const isSpecificationGroupHeading = (line = '') => {
    const text = normalizeText(line);
    if (!text || text.endsWith(':') || text.includes('|')) return '';
    if (dom.form?.dataset.productArea==='home' && Object.values(window.AMAppliances.schemas).some(({schema})=>Object.hasOwn(schema,text))) return text;
    return normalizedSpecificationGroups.get(text.toLocaleLowerCase('vi-VN')) || '';
  };
  const formatSpecificationValue = (lines = []) => {
    const values = lines.map(stripValueMarker).filter(Boolean);
    if (values.length <= 1) return values[0] || '';
    return values.map((line) => `• ${line}`).join('\n');
  };
  const parseSpecifications = (rawText = '') => {
    const lines = parseLines(rawText);
    if (!lines.length) return [];

    const groups = [];
    let currentGroup = 'Tổng quan';
    let currentLabel = '';
    let currentValueLines = [];

    const ensureGroup = (groupName) => {
      const group = normalizeText(groupName) || 'Tổng quan';
      let target = groups.find((item) => item.group === group);
      if (!target) {
        target = { group, rows: [] };
        groups.push(target);
      }
      return target;
    };

    const addRow = (groupName, label, value) => {
      const cleanLabel = normalizeText(label).replace(/:$/, '').trim();
      const cleanValue = normalizeText(value);
      if (!cleanLabel || !cleanValue) return;
      ensureGroup(groupName).rows.push({ label: cleanLabel, value: cleanValue });
    };

    const flushCurrentRow = () => {
      if (!currentLabel) return;
      addRow(currentGroup, currentLabel, formatSpecificationValue(currentValueLines));
      currentLabel = '';
      currentValueLines = [];
    };

    lines.forEach((line) => {
      const pipeParts = line.split('|').map((part) => part.trim());
      if (pipeParts.length >= 3 && pipeParts[0] && pipeParts[1] && pipeParts.slice(2).join(' | ').trim()) {
        flushCurrentRow();
        addRow(pipeParts[0], pipeParts[1], pipeParts.slice(2).join(' | '));
        return;
      }

      const groupHeading = isSpecificationGroupHeading(line);
      if (groupHeading) {
        flushCurrentRow();
        currentGroup = groupHeading;
        ensureGroup(currentGroup);
        return;
      }

      const labelMatch = line.match(/^(.+?):\s*(.*)$/);
      if (labelMatch) {
        flushCurrentRow();
        currentLabel = labelMatch[1];
        currentValueLines = labelMatch[2] ? [labelMatch[2]] : [];
        return;
      }

      if (currentLabel) currentValueLines.push(line);
    });

    flushCurrentRow();
    return groups.filter((group) => group.rows.length);
  };
  const stringifySpecificationsForAdmin = (specifications = []) => {
    if (typeof specifications === 'string') return specifications;
    if (!Array.isArray(specifications)) return '';
    return specifications
      .map((group) => {
        const rows = Array.isArray(group?.rows) ? group.rows : [];
        const rowText = rows
          .map((row) => {
            const label = normalizeText(row?.label || row?.name || '');
            const rawValue = Array.isArray(row?.value) ? row.value.map((item) => `• ${stripValueMarker(item)}`).join('\n') : normalizeText(row?.value || '');
            if (!label || !rawValue) return '';
            // Keep colons inside values (e.g. DTS Virtual:X) on the label line.
            if (!rawValue.includes('\n') && (rawValue.includes(':') || isSpecificationGroupHeading(rawValue))) return `${label}: ${rawValue}`;
            return `${label}:\n${rawValue}`;
          })
          .filter(Boolean)
          .join('\n');
        if (!rowText) return '';
        return `${normalizeText(group?.group || group?.title || 'Tổng quan')}\n${rowText}`;
      })
      .filter(Boolean)
      .join('\n\n');
  };
  const stringifyOverviewForAdmin = (overview = []) => {
    const sections = typeof overview === 'string' ? parseOverview(overview) : normalizeOverviewSections(overview);
    if (!sections.length) return '';
    return sections
      .map((section) => {
        const title = normalizeText(section?.title || 'Tổng quan sản phẩm');
        const content = cleanOverviewContent(String(section?.content || '').split('\n'));
        if (!title && !content) return '';
        return [title, content].filter(Boolean).join('\n');
      })
      .filter(Boolean)
      .join('\n\n');
  };

  const requireSupabase = () => {
    if (!supabaseState.isConfigured || !client) {
      showLoginOnly();
      showMessage(dom.loginMessage, supabaseState.missingMessage || 'Chưa cấu hình Supabase. Vui lòng kiểm tra supabase-config.js.', 'error');
      return false;
    }
    return true;
  };
  const stopIdleTimer = () => {
    window.clearTimeout(idleTimeoutId);
    window.clearTimeout(idleWarningId);
    idleTimeoutId = null;
    idleWarningId = null;
  };

  const clearLoginPassword = () => {
    const passwordInput = dom.loginForm?.elements?.namedItem('password');
    if (passwordInput && 'value' in passwordInput) passwordInput.value = '';
  };

  const clearPinInput = () => {
    if (dom.pinInput) dom.pinInput.value = '';
  };

  const showLoginOnly = ({ clearPassword = true } = {}) => {
    if (dom.loginSection) dom.loginSection.hidden = false;
    if (dom.pinSection) dom.pinSection.hidden = true;
    if (dom.dashboard) dom.dashboard.hidden = true;
    if (dom.adminStatus) {
      dom.adminStatus.hidden = true;
      dom.adminStatus.textContent = 'Đang đăng nhập quyền quản trị';
    }
    if (clearPassword) clearLoginPassword();
    clearPinInput();
    showMessage(dom.pinMessage, '');
  };

  const showPinOnly = (user = null, message = '', type = '') => {
    pendingAdminUser = user;
    if (dom.loginSection) dom.loginSection.hidden = true;
    if (dom.pinSection) dom.pinSection.hidden = false;
    if (dom.dashboard) dom.dashboard.hidden = true;
    clearPinInput();
    showMessage(dom.pinMessage, message, type);
    window.setTimeout(() => dom.pinInput?.focus(), 0);
  };

  const updateAdminStatus = (user = null) => {
    if (!dom.adminStatus) return;
    const email = normalizeText(user?.email || '');
    dom.adminStatus.textContent = email ? `Quản trị viên: ${email} · Đang đăng nhập quyền quản trị` : 'Đang đăng nhập quyền quản trị';
    dom.adminStatus.hidden = false;
  };

  const showDashboard = (user = null) => {
    if (dom.loginSection) dom.loginSection.hidden = true;
    if (dom.pinSection) dom.pinSection.hidden = true;
    if (dom.dashboard) dom.dashboard.hidden = false;
    pendingAdminUser = null;
    clearPinInput();
    showMessage(dom.pinMessage, '');
    updateAdminStatus(user);
  };

  const closeAdminUi = () => {
    releaseBannerFileState(mainBannerFileState);
    releaseBannerFileState(rightBannerFileState);
    releaseProductImageStates();
    miniBannerFileStates.forEach((state, slotName) => {
      releaseBannerFileState(state);
      const slot = document.querySelector(`[data-mini-banner-slot="${slotName}"]`);
      renderMiniBannerPreview(slot?.querySelector('[data-mini-banner-preview]'), '', `banner mini ${slotName.replace('mini-', '')}`);
      showMessage(slot?.querySelector('[data-mini-banner-message]'), 'Chưa chọn ảnh.');
      renderBannerOptimization(slot?.querySelector('[data-mini-banner-optimization]'));
    });
    if (dom.modal) dom.modal.hidden = true;
    if (dom.duplicateModal) dom.duplicateModal.hidden = true;
    if (dom.campaignPickerModal) dom.campaignPickerModal.hidden = true;
    if (dom.bannerForm) dom.bannerForm.hidden = true;
    document.body.classList.remove('admin-modal-open');
    editingProduct = null;
    duplicatingProduct = null;
    editingBanner = null;
    removedProductImages = new Set();
    currentProductImages = [];
    dom.form?.reset();
    dom.duplicateForm?.reset();
    dom.bannerForm?.reset();
    dom.rightBannerForm?.reset();
    renderBannerOptimization(dom.bannerOptimization);
    renderBannerOptimization(dom.rightBannerOptimization);
    renderBannerPreview(dom.bannerPreview);
    renderRightBannerPreview();
    clearOverviewPreview();
    clearSpecificationPreview();
  };

  const clearAdminState = () => {
    isAdminVerified = false;
    dashboardUserId = null;
    if (activeAdminTab === 'ai-import') setAdminTab('tv-products');
    isRoleRecheckPending = false;
    isPinRequestPending = false;
    pendingAdminUser = null;
    stopIdleTimer();
    closeAdminUi();
    products = [];
    orders = [];
    banners = [];
    stickerAssets = [];
    rightBanner = null;
    productSearchTerm = '';
    productSearchTermsByArea.tv = '';
    productSearchTermsByArea.home = '';
    productTypeFiltersByArea.tv = 'all-tv';
    productTypeFiltersByArea.home = 'all-home';
    orderViewFilter = 'active';
    if (dom.productSearchInput) dom.productSearchInput.value = '';
    if (dom.products) dom.products.replaceChildren();
    if (dom.orders) dom.orders.replaceChildren();
    if (dom.banners) dom.banners.replaceChildren();
    if (dom.rightBannerCurrent) dom.rightBannerCurrent.replaceChildren();
    if (dom.rightBannerPreview) dom.rightBannerPreview.replaceChildren();
    if (dom.existingImages) dom.existingImages.replaceChildren();
    renderStickerAssetOptions();
    showMessage(dom.adminMessage, '');
    showMessage(dom.formMessage, '');
    showMessage(dom.bannerMessage, '');
    showMessage(dom.duplicateMessage, '');
    showMessage(dom.rightBannerMessage, '');
    showMessage(dom.stickerLibraryMessage, '');
  };

  const denyAdminAction = () => {
    showMessage(dom.adminMessage, 'Bạn không có quyền thực hiện thao tác này.', 'error');
    return false;
  };

  const requireAdminVerified = () => isAdminVerified || denyAdminAction();

  const requireAdminWriteAccess = () => {
    if (isLocalAdminPreview) {
      showMessage(dom.adminMessage, 'Chế độ xem trước — chưa ghi dữ liệu.', 'info');
      showMessage(dom.formMessage, 'Chế độ xem trước — chưa ghi dữ liệu.', 'info');
      return false;
    }
    return requireAdminVerified();
  };

  const handleSignedOut = (message = '') => {
    clearAdminState();
    showLoginOnly();
    showMessage(dom.loginMessage, message, message ? 'error' : '');
  };

  const getFunctionErrorStatus = (error) => Number(error?.context?.status || error?.status || 0);

  const invokeAdminPin = async (action, pin = '') => {
    const body = pin ? { action, pin } : { action };
    const { data, error } = await client.functions.invoke('verify-admin-pin', { body });
    return {
      data: data && typeof data === 'object' ? data : {},
      error,
      status: error ? getFunctionErrorStatus(error) : 200,
    };
  };

  const revokeSecondaryPinVerification = async () => {
    if (!client?.functions?.invoke) return;
    try {
      await invokeAdminPin('revoke');
    } catch {
      console.warn('ADMIN_PIN_REVOKE_FAILED');
    }
  };

  const signOutCurrentAdmin = async () => {
    if (!client?.auth?.signOut) return;
    try {
      await revokeSecondaryPinVerification();
      const { error } = await client.auth.signOut({ scope: 'local' });
      if (error) console.warn('ADMIN_LOCAL_SIGN_OUT_FAILED');
    } catch {
      console.warn('ADMIN_LOCAL_SIGN_OUT_FAILED');
    }
  };

  const endAdminSession = async (message = '') => {
    handleSignedOut(message);
    await signOutCurrentAdmin();
    handleSignedOut(message);
  };

  const handleIdleTimeout = async () => {
    await endAdminSession(IDLE_TIMEOUT_MESSAGE);
  };

  const resetIdleTimer = () => {
    if (!isAdminVerified) return;
    stopIdleTimer();
    idleWarningId = window.setTimeout(() => {
      if (isAdminVerified) showMessage(dom.adminMessage, 'Phiên quản trị sắp hết hạn do không hoạt động.', 'info');
    }, ADMIN_IDLE_WARNING_MS);
    idleTimeoutId = window.setTimeout(handleIdleTimeout, ADMIN_IDLE_TIMEOUT_MS);
  };

  const getVerifiedAdminUser = async () => {
    const { data: { user }, error: userError } = await client.auth.getUser();
    if (userError) throw new Error('ADMIN_USER_VALIDATION_FAILED');
    if (!user) return null;
    const { data, error } = await client.from('profiles').select('role').eq('id', user.id).maybeSingle();
    if (error) throw new Error('ADMIN_ROLE_VALIDATION_FAILED');
    return data?.role === 'admin' ? user : null;
  };

  const unlockAdminDashboard = async (user) => {
    dashboardUserId = user.id;
    isAdminVerified = true;
    showDashboard(user);
    resetIdleTimer();
    await loadAdminData();
  };

  const getSecondaryPinStatus = async () => {
    try {
      const result = await invokeAdminPin('status');
      if (result.error) return { verified: false, status: result.status };
      return { verified: result.data?.verified === true, status: 200 };
    } catch {
      return { verified: false, status: 0 };
    }
  };

  const renderStickerAssetOptions = () => {
    if (!dom.stickerLibraryOptions) return;
    const select = dom.form?.promoStickerMode;
    const currentValue = select?.value || '';
    dom.stickerLibraryOptions.innerHTML = '';

    if (!stickerAssets.length) {
      const option = document.createElement('option');
      option.value = '';
      option.disabled = true;
      option.textContent = 'Chưa có sticker trong thư viện';
      dom.stickerLibraryOptions.appendChild(option);
    } else {
      stickerAssets.forEach((asset) => {
        const option = document.createElement('option');
        option.value = getStickerAssetPromoValue(asset);
        option.textContent = asset.name || asset.url || 'Sticker ưu đãi';
        dom.stickerLibraryOptions.appendChild(option);
      });
    }

    if (select && currentValue && Array.from(select.options).some((option) => option.value === currentValue)) {
      select.value = currentValue;
    }
    syncCustomStickerField();
  };

  const loadStickerAssets = async ({ silent = false } = {}) => {
    if (!isAdminVerified) return;
    try {
      const { data, error } = await client
        .from('sticker_assets')
        .select('id,name,url,storage_path,sticker_type,is_active,sort_order,created_at,updated_at')
        .eq('is_active', true)
        .eq('sticker_type', 'promo')
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: false });
      if (error) throw error;
      stickerAssets = Array.isArray(data) ? data : [];
      renderStickerAssetOptions();
      if (!silent && dom.stickerLibraryMessage) showMessage(dom.stickerLibraryMessage, stickerAssets.length ? `Đã tải ${stickerAssets.length} sticker từ thư viện.` : 'Thư viện sticker đang trống.', stickerAssets.length ? 'success' : 'info');
    } catch (error) {
      console.warn(error);
      stickerAssets = [];
      renderStickerAssetOptions();
      if (!silent && dom.stickerLibraryMessage) showMessage(dom.stickerLibraryMessage, 'Không thể tải thư viện sticker. Vui lòng kiểm tra quyền RLS/Data API của bảng sticker_assets.', 'error');
    }
  };

  const loadAdminData = async () => {
    if (!isAdminVerified) return;
    if (isLocalAdminPreview) {
      products = Array.isArray(previewData.products) ? previewData.products.map((product) => ({ ...product })) : [];
      orders = Array.isArray(previewData.orders) ? previewData.orders.map((order) => ({ ...order })) : [];
      banners = Array.isArray(previewData.banners) ? previewData.banners.map((banner) => ({ ...banner })) : [];
      stickerAssets = Array.isArray(previewData.stickerAssets) ? previewData.stickerAssets.map((asset) => ({ ...asset })) : [];
      campaign = { ...campaign, ...(previewData.campaign || {}) };
      campaignItems = Array.isArray(previewData.campaignItems) ? previewData.campaignItems.map((item) => ({ ...item })) : [];
      try {
        const storedCampaign = JSON.parse(window.localStorage.getItem('anhMinhTet2027CampaignPreview') || 'null');
        if (storedCampaign?.campaign) campaign = { ...campaign, ...storedCampaign.campaign };
        if (Array.isArray(storedCampaign?.campaignItems)) campaignItems = storedCampaign.campaignItems.map((item) => ({ ...item }));
      } catch (error) { console.warn('CAMPAIGN_PREVIEW_STORAGE_READ_FAILED', error); }
      rightBanner = previewData.rightBanner ? { ...previewData.rightBanner } : null;
      renderStickerAssetOptions();
      renderProducts();
      renderOrders();
      renderBanners();
      renderRightBannerCurrent();
      fillRightBannerForm(rightBanner);
      await loadBoxSettings();
      renderCampaign();
      showMessage(dom.adminMessage, 'Chế độ xem trước — dữ liệu mẫu, chưa ghi dữ liệu.', 'info');
      return;
    }
    await loadStickerAssets({ silent: true });
    await loadProducts();
    await loadCampaign();
    await loadBoxSettings();
    await loadOrders();
    await loadBanners();
    await loadRightBanner();
    await loadMiniBanners();
  };

  const activateDashboardAfterPasswordSignIn = async () => {
    const user = await getVerifiedAdminUser();
    if (!user) return false;
    showPinOnly(user);
    return true;
  };

  const restoreAuthenticatedAdminSession = async () => {
    try {
      const { data: { session }, error: sessionError } = await client.auth.getSession();
      if (sessionError || !session) {
        showLoginOnly();
        return;
      }
      const user = await getVerifiedAdminUser();
      if (!user) {
        await endAdminSession(GENERIC_LOGIN_ERROR);
        return;
      }
      const pinStatus = await getSecondaryPinStatus();
      if (pinStatus.verified) {
        await unlockAdminDashboard(user);
        return;
      }
      showPinOnly(user, pinStatus.status === 429 ? PIN_LOCKED_MESSAGE : '', pinStatus.status === 429 ? 'error' : '');
    } catch {
      await endAdminSession(GENERIC_LOGIN_ERROR);
    }
  };

  const loadProducts = async () => {
    if (!isAdminVerified) return;
    showMessage(dom.adminMessage, 'Đang tải danh sách sản phẩm...');
    try {
      const { data, error } = await client.from('products').select('*').order('sort_order', { ascending: true }).order('created_at', { ascending: false });
      if (error) throw error;
      products = Array.isArray(data) ? data : [];
      renderProducts();
      showMessage(dom.adminMessage, '');
    } catch (error) {
      console.warn(error);
      showMessage(dom.adminMessage, 'Không thể tải dữ liệu. Vui lòng thử lại.', 'error');
    }
  };

  const serializeSearchValue = (value) => {
    if (Array.isArray(value)) return value.map(serializeSearchValue).join(' ');
    if (value && typeof value === 'object') return Object.values(value).map(serializeSearchValue).join(' ');
    return normalizeText(value);
  };

  const getProductSearchText = (product = {}) => normalizeSearchText([
    product.id,
    product.brand,
    product.model,
      product.full_name || product.fullName,
      product.size,
      product.capacity_or_size || product.capacityOrSize,
      product.type,
      product.category,
      product.subcategory,
      product.condition,
    product.warranty,
    product.price,
    product.old_price || product.oldPrice,
    product.badge,
    getProductStockStatusLabel(product.stock_status || product.stockStatus),
    product.description,
    serializeSearchValue(product.features),
    serializeSearchValue(product.overview),
    serializeSearchValue(product.specifications),
  ].filter(Boolean).join(' '));

  const getProductTypeRank = (productOrType = '') => {
    const product = typeof productOrType === 'object' ? productOrType : { type: productOrType };
    const normalizedType = normalizeText(product.type);
    if (normalizedType === 'Tivi mới') return 1;
    if (normalizedType === 'Tivi cũ') return 2;
    if (isHomeProduct(product)) return 3;
    return 3;
  };

  const compareProductOrder = (a = {}, b = {}) => {
    const sortA = Number(a.sort_order);
    const sortB = Number(b.sort_order);
    const safeSortA = Number.isFinite(sortA) ? sortA : Number.MAX_SAFE_INTEGER;
    const safeSortB = Number.isFinite(sortB) ? sortB : Number.MAX_SAFE_INTEGER;
    if (safeSortA !== safeSortB) return safeSortA - safeSortB;
    return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
  };

  const sortProductsForAdmin = (items = []) => [...items].sort((a, b) => {
    if ([TV_FILTER_ALL, HOME_FILTER_ALL].includes(normalizeKey(activeProductTypeFilter))) {
      const typeRankDiff = getProductTypeRank(a) - getProductTypeRank(b);
      if (typeRankDiff) return typeRankDiff;
      const typeDiff = normalizeText(a.type).localeCompare(normalizeText(b.type), 'vi');
      if (getProductTypeRank(a) === 3 && typeDiff) return typeDiff;
    }
    return compareProductOrder(a, b);
  });

  const homeData=window.AMAppliances;
  const facets=document.getElementById('home-filters');
  const homeState={};
  const homeFields=document.getElementById('home-spec-fields');
  facets.addEventListener('change',e=>{
    const key=e.target.dataset.facet;
    homeState[key]=e.target.value;
    if(key==='brand') homeState.type='';
    if(key==='type'||key==='brand') homeState.metric='';
    renderProducts();
  });
  function syncHomeFilters(){
    facets.hidden=currentProductArea!=='home';
    if(facets.hidden) return;
    let rows=products.filter(isHomeProduct).filter(p=>activeProductTypeFilter===HOME_FILTER_ALL||p.subcategory===activeProductTypeFilter).map(homeData.info);
    for(const [key,label] of Object.entries({brand:'Mọi hãng',type:'Mọi loại',metric:'Mọi mức'})){
      const select=facets.querySelector('[data-facet="'+key+'"]');
      const options=[...new Set(rows.map(x=>x[key]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'vi',{numeric:true}));
      select.replaceChildren(new Option(label,''),...options.map(x=>new Option(x,x)));
      select.hidden=key==='metric' && (!options.length || new Set(rows.map(x=>x.type)).size!==1);
      if(select.hidden || !options.includes(homeState[key])) homeState[key]='';
      select.value=homeState[key];
      if(select.value) rows=rows.filter(x=>x[key]===select.value);
    }
  }
  function editHomeSpecs(form,record){
    const code=form.subcategory.value;
    const types=Object.keys(homeData.fields).filter(type=>homeData.groupKey(type)===code);
    const select=document.createElement('select');
    select.setAttribute('aria-label','Loại thiết bị');
    select.add(new Option('Chọn loại thiết bị',''));
    types.forEach(t=>select.add(new Option(t,t)));
    select.value=record?homeData.info(record).type:types.length===1 || code==='may-giat'?types[0]:'';
    select.required=true;
    select.hidden=types.length===1;
    function refresh(){
      homeFields.replaceChildren(select);
      for(const key of homeData.fields[select.value]||[]){
        const label=document.createElement('label');
        const input=document.createElement('input');
        label.textContent=key;
        input.dataset.spec=key;
        input.value=homeData.value(record||{},key)||'';
        input.placeholder=homeData.units[key]||key;
        input.defaultValue=input.value;
        label.append(input);
        homeFields.append(label);
      }
    }
    select.onchange=refresh;
    refresh();
  }
  function mergeHomeSpecs(form,product){
    const kind=homeFields.querySelector('select').value;
    const schema=homeData.schemas[product.subcategory].schema;
    const groups=structuredClone(product.specifications||[]);
    function set(key,v){
      const match=groups.find(g=>g.rows.some(r=>r.label===key));
      const name=Object.keys(schema).find(group=>schema[group].includes(key))||'Tiện ích';
      let target=match||groups.find(g=>g.group===name);
      if(!target){target={group:name,rows:[]};groups.push(target)}
      target.rows=target.rows.filter(r=>r.label!==key);
      if(v) target.rows.push({label:key,value:v});
    }
    if(product.subcategory==='do-gia-dung' && kind!==homeData.typeOf(product)) set('Loại sản phẩm',kind);
    homeFields.querySelectorAll('input').forEach(input=>{
      if(input.value!==input.defaultValue) set(input.dataset.spec,input.value.trim());
    });
    product.specifications=groups.filter(g=>g.rows.length);
    const info=homeData.info(product);
    if(kind==='Máy giặt sấy' && info.type!==kind) throw new Error('Cần khối lượng sấy có đơn vị kg.');
    if(info.metric && (!editingProduct || info.metric!==homeData.info(editingProduct).metric)) product.capacity_or_size=info.metric;
  }

  const getFilteredProducts = () => {
    const term = normalizeSearchText(productSearchTerm);
    const normalizedType = normalizeKey(activeProductTypeFilter);
    return sortProductsForAdmin(products.filter((product) => {
      const productType = normalizeKey(product.type);
      const productSubcategory = normalizeKey(product.subcategory);
      const matchesArea = currentProductArea === 'home' ? isHomeProduct(product) : isTvProduct(product);
      const matchesType =
        normalizedType === TV_FILTER_ALL ||
        normalizedType === HOME_FILTER_ALL ||
        productSubcategory === normalizedType ||
        productType === normalizedType;
      const matchesSearch = !term || getProductSearchText(product).includes(term);
      if(currentProductArea==='home' && matchesArea){
        if(homeState.active && String(product.is_active)!==homeState.active) return false;
        if(!homeData.select([homeData.info(product)],homeState).length) return false;
      }
      return matchesArea && matchesType && matchesSearch;
    }));
  };

  const getProductTypeFilterTotal = () => {
    const normalizedType = normalizeKey(activeProductTypeFilter);
    const areaProducts = products.filter((product) => currentProductArea === 'home' ? isHomeProduct(product) : isTvProduct(product));
    if (normalizedType === TV_FILTER_ALL || normalizedType === HOME_FILTER_ALL) return areaProducts.length;
    return areaProducts.filter((product) => {
      const productType = normalizeKey(product.type);
      const productSubcategory = normalizeKey(product.subcategory);
      return productSubcategory === normalizedType || productType === normalizedType;
    }).length;
  };

  const updateProductSearchCount = (count, total = getProductTypeFilterTotal()) => {
    const typeLabel = getHomeProductFilterLabel(activeProductTypeFilter);
    if (dom.productSearchCount) dom.productSearchCount.textContent = `Hiển thị ${count} / ${total} · ${typeLabel}`;
    if (dom.productSearchClear) dom.productSearchClear.disabled = !normalizeText(productSearchTerm);
  };

  const pruneProductSelection = () => {
    const knownIds = new Set(products.map((product) => product.id));
    selectedProductIds = new Set([...selectedProductIds].filter((id) => knownIds.has(id)));
  };
  const getSelectedProducts = () => products.filter((product) => selectedProductIds.has(product.id));
  const getSelectedCampaignProducts = () => campaignItems.map(getCampaignProduct).filter((product) => product && selectedCampaignProductIds.has(product.id));
  const getCampaignCategoryLabel = (product = {}) => isTvProduct(product) ? 'Tivi' : 'Sản phẩm gia đình';
  const getCampaignPickerProducts = () => {
    const term = normalizeSearchText(campaignPickerSearchTerm);
    return products.filter((product) => {
      const matchesType = campaignPickerFilter === 'all'
        || (campaignPickerFilter === 'tv' && isTvProduct(product))
        || (campaignPickerFilter === 'home' && isHomeProduct(product));
      const text = normalizeSearchText([product.brand, product.model, product.full_name || product.fullName, product.type, product.category, product.subcategory].join(' '));
      return matchesType && (!term || text.includes(term));
    });
  };
  const syncIndeterminateCheckbox = (checkbox, selectedCount, total) => {
    if (!checkbox) return;
    checkbox.checked = total > 0 && selectedCount === total;
    checkbox.indeterminate = selectedCount > 0 && selectedCount < total;
    checkbox.setAttribute('aria-label', checkbox.checked ? 'Bỏ chọn tất cả kết quả hiện tại' : 'Chọn tất cả kết quả hiện tại');
  };

  const getCampaignProductIds = () => new Set(campaignItems.filter((item) => item.is_active !== false).map((item) => item.product_id));
  const getCampaignProduct = (item) => products.find((product) => product.id === item.product_id);
  const getManagedBoxLabel = () => boxRegistry[managedBoxKey]?.label || campaign.name || managedBoxKey;
  const getBoxTargetOptions = () => registeredBoxes.map((box) => `<option value="${escapeHtml(box.key)}" ${bulkTargetBoxKey === box.key ? 'selected' : ''}>${escapeHtml(box.label)}</option>`).join('');
  const renderBoxSelector = () => {
    if (!dom.boxSelectorList) return;
    const choices = [{ key: '', label: 'Không hiển thị Box chủ đề', count: 0 }, ...registeredBoxes.map((box) => ({
      key: box.key,
      label: box.label,
      count: box.key === managedBoxKey ? campaignItems.length : 0,
    }))];
    dom.boxSelectorList.innerHTML = choices.map((box) => {
      const selected = (activeFeaturedBoxKey || '') === box.key;
      const isManaged = box.key && box.key === managedBoxKey;
      return `<label class="admin-box-choice${selected ? ' is-selected' : ''}"><input type="radio" name="active-featured-box" data-active-box-key="${escapeHtml(box.key)}" ${selected ? 'checked' : ''} ${isBoxSwitchPending ? 'disabled' : ''}><span class="admin-box-choice__copy"><strong>${escapeHtml(box.label)}</strong>${box.key ? `<small>${box.count} sản phẩm · ${selected ? 'ĐANG HIỂN THỊ' : 'ĐANG TẮT'}</small>` : '<small>Homepage không hiển thị Box nào</small>'}</span>${box.key ? `<button class="btn btn--ghost admin-box-choice__manage" type="button" data-manage-box="${escapeHtml(box.key)}" ${isBoxSwitchPending ? 'disabled' : ''}>${isManaged ? 'Đang quản lý' : 'Quản lý'}</button>` : ''}</label>`;
    }).join('');
  };
  const renderManagedBoxState = () => {
    const box = boxRegistry[managedBoxKey];
    if (dom.managedBoxTitle) dom.managedBoxTitle.textContent = box?.label || managedBoxKey;
    if (dom.managedBoxStatus) {
      const visible = activeFeaturedBoxKey === managedBoxKey;
      dom.managedBoxStatus.textContent = visible ? 'ĐANG HIỂN THỊ' : 'ĐANG TẮT';
      dom.managedBoxStatus.classList.toggle('is-active', visible);
      dom.managedBoxStatus.classList.toggle('is-hidden', !visible);
    }
  };
  const loadBoxSettings = async () => {
    if (isLocalAdminPreview) {
      activeFeaturedBoxKey = previewData.activeFeaturedBoxKey || null;
      try {
        const stored = JSON.parse(window.localStorage.getItem('anhMinhTet2027CampaignPreview') || 'null');
        if (Object.prototype.hasOwnProperty.call(stored || {}, 'activeFeaturedBoxKey')) activeFeaturedBoxKey = stored.activeFeaturedBoxKey || null;
      } catch (error) { console.warn('BOX_PREVIEW_SETTINGS_READ_FAILED', error); }
      renderBoxSelector(); renderManagedBoxState();
      return;
    }
    try {
      const { data, error } = await client.from('storefront_settings').select('active_featured_box_key').eq('id', 'homepage').maybeSingle();
      if (error) throw error;
      activeFeaturedBoxKey = data?.active_featured_box_key || null;
      renderBoxSelector(); renderManagedBoxState();
    } catch (error) {
      console.warn('BOX_SETTINGS_LOAD_FAILED', error);
      activeFeaturedBoxKey = null;
      renderBoxSelector(); renderManagedBoxState();
      showMessage(dom.campaignMessage, 'Chưa tải được Box đang hiển thị. Cần chạy migration storefront_settings và kiểm tra RLS.', 'error');
    }
  };
  const setActiveFeaturedBoxKey = async (key = '') => {
    const nextKey = key && boxRegistry[key] ? key : null;
    if (isBoxSwitchPending || nextKey === activeFeaturedBoxKey) return;
    const previousKey = activeFeaturedBoxKey;
    isBoxSwitchPending = true;
    renderBoxSelector();
    try {
      if (isLocalAdminPreview) {
        activeFeaturedBoxKey = nextKey;
        previewData.activeFeaturedBoxKey = nextKey;
        saveCampaignPreview();
      } else {
        const { data, error } = await client.from('storefront_settings')
          .upsert({ id: 'homepage', active_featured_box_key: nextKey, updated_at: new Date().toISOString() })
          .select('active_featured_box_key').single();
        if (error) throw error;
        activeFeaturedBoxKey = data?.active_featured_box_key || null;
      }
      showMessage(dom.campaignMessage, nextKey ? `Đã chuyển Box hiển thị sang ${boxRegistry[nextKey].label}.` : 'Đã ẩn Box chủ đề trên homepage.', 'success');
    } catch (error) {
      console.warn('BOX_SWITCH_FAILED', error);
      activeFeaturedBoxKey = previousKey;
      showMessage(dom.campaignMessage, 'Không thể đổi Box hiển thị. Trạng thái trước đó được giữ nguyên.', 'error');
    } finally {
      isBoxSwitchPending = false;
      renderBoxSelector(); renderManagedBoxState();
    }
  };
  const setManagedBoxKey = async (key = '') => {
    if (!boxRegistry[key] || key === managedBoxKey) return;
    managedBoxKey = key;
    campaign = { id: '', key, name: boxRegistry[key].label, is_active: false };
    campaignItems = [];
    selectedCampaignProductIds.clear();
    await loadCampaign();
  };
  const renderCampaign = () => {
    if (!dom.campaignList) return;
    if (dom.openCampaignPicker) dom.openCampaignPicker.disabled = isCampaignOperationPending;
    renderBoxSelector();
    renderManagedBoxState();
    const term = normalizeSearchText(campaignSearchTerm);
    const ordered = campaignItems.map((item, index) => ({ item, product: getCampaignProduct(item), index }))
      .filter(({ product }) => product && (!term || normalizeSearchText([product.brand, product.model, product.full_name || product.fullName].join(' ')).includes(term)));
    const orderedIds = new Set(campaignItems.map((item) => item.product_id));
    selectedCampaignProductIds = new Set([...selectedCampaignProductIds].filter((id) => orderedIds.has(id)));
    const selectedCount = selectedCampaignProductIds.size;
    if (dom.campaignCount) dom.campaignCount.textContent = `${campaignItems.length} sản phẩm trong Box`;
    if (!campaignItems.length) {
      dom.campaignList.innerHTML = '<p class="admin-empty">Chưa có sản phẩm trong Box. Bấm “Thêm sản phẩm” để chọn từ toàn bộ catalog.</p>';
      return;
    }
    dom.campaignList.innerHTML = `
      ${selectedCount ? `<div class="admin-bulk-toolbar" role="status"><strong>Đã chọn ${selectedCount} sản phẩm</strong><div><button class="btn btn--secondary" type="button" data-bulk-campaign-current-remove ${isCampaignOperationPending ? 'disabled' : ''}>Bỏ khỏi Box</button><button class="btn btn--ghost" type="button" data-clear-campaign-selection ${isCampaignOperationPending ? 'disabled' : ''}>Bỏ chọn</button></div></div>` : ''}
      <div class="admin-campaign-current"><h3>Sản phẩm trong Box · kéo để đổi thứ tự</h3>
        <label class="admin-campaign-select-all"><input type="checkbox" data-campaign-select-all ${isCampaignOperationPending ? 'disabled' : ''} /> <span>Chọn tất cả kết quả hiện tại</span></label>
        ${ordered.length ? ordered.map(({ item, product, index }) => `<article class="admin-campaign-row" draggable="true" data-campaign-item-id="${escapeHtml(item.id || item.product_id)}" data-campaign-product-id="${escapeHtml(product.id)}"><input type="checkbox" data-campaign-select="${escapeHtml(product.id)}" aria-label="Chọn ${escapeHtml(product.full_name || product.fullName || product.model)}" ${selectedCampaignProductIds.has(product.id) ? 'checked' : ''} ${isCampaignOperationPending ? 'disabled' : ''}><span class="admin-campaign-row__order">${index + 1}</span><div><strong>${escapeHtml(product.full_name || product.fullName || product.model)}</strong><small>${escapeHtml([getCampaignCategoryLabel(product), product.brand, product.type, product.size || product.capacity_or_size].filter(Boolean).join(' · '))}</small></div><button type="button" class="btn btn--ghost" data-campaign-remove="${escapeHtml(product.id)}" ${isCampaignOperationPending ? 'disabled' : ''}>Bỏ</button></article>`).join('') : '<p class="admin-empty">Không có sản phẩm trùng với tìm kiếm.</p>'}
      </div>`;
    syncIndeterminateCheckbox(dom.campaignList.querySelector('[data-campaign-select-all]'), ordered.filter(({ product }) => selectedCampaignProductIds.has(product.id)).length, ordered.length);
    dom.campaignList.querySelectorAll('[data-campaign-select]').forEach((checkbox) => checkbox.closest('.admin-campaign-row')?.classList.toggle('is-selected', checkbox.checked));
  };
  const saveCampaignPreview = () => {
    if (!isLocalAdminPreview) return;
    previewData.campaign = { ...campaign };
    previewData.campaignItems = campaignItems.map((item) => ({ ...item }));
    try { window.localStorage.setItem('anhMinhTet2027CampaignPreview', JSON.stringify({ campaign, campaignItems, activeFeaturedBoxKey })); } catch (error) { console.warn('CAMPAIGN_PREVIEW_STORAGE_FAILED', error); }
  };
  const loadCampaign = async () => {
    if (!isAdminVerified || !client) return;
    try {
      const { data: campaignData, error: campaignError } = await client.from('campaigns').select('*').eq('key', managedBoxKey).maybeSingle();
      if (campaignError) throw campaignError;
      campaign = campaignData || { key: managedBoxKey, name: boxRegistry[managedBoxKey]?.label || managedBoxKey, is_active: false };
      if (campaign.id) {
        const { data, error } = await client.from('campaign_items').select('*').eq('campaign_id', campaign.id).order('sort_order', { ascending: true });
        if (error) throw error;
        campaignItems = Array.isArray(data) ? data : [];
      } else campaignItems = [];
      renderCampaign();
    } catch (error) {
      console.warn('CAMPAIGN_LOAD_FAILED', error);
      campaignItems = [];
      renderCampaign();
      showMessage(dom.campaignMessage, 'Chưa tải được dữ liệu Box. Cần chạy migration campaigns/campaign_items và kiểm tra RLS.', 'error');
    }
  };
  const saveCampaign = async () => {
    if (isLocalAdminPreview) { saveCampaignPreview(); renderCampaign(); return; }
    if (!requireAdminWriteAccess()) return;
    const payload = { key: managedBoxKey, name: campaign.name || boxRegistry[managedBoxKey]?.label || managedBoxKey, is_active: false };
    if (campaign.id) payload.id = campaign.id;
    const { data, error } = await client.from('campaigns').upsert(payload, { onConflict: 'key' }).select('*').single();
    if (error) throw error;
    campaign = data;
  };
  const saveCampaignItems = async () => {
    if (isLocalAdminPreview) { saveCampaignPreview(); renderCampaign(); return; }
    if (!requireAdminWriteAccess() || !campaign.id) return;
    const payload = campaignItems.map((item, index) => ({ campaign_id: campaign.id, product_id: item.product_id, sort_order: index + 1, is_active: item.is_active !== false }));
    const { error } = await client.from('campaign_items').upsert(payload, { onConflict: 'campaign_id,product_id' });
    if (error) throw error;
    await loadCampaign();
  };
  const runCampaignOperation = async (operation) => {
    if (isCampaignOperationPending) return;
    isCampaignOperationPending = true;
    renderProducts(); renderCampaign(); renderCampaignPicker();
    try { return await operation(); }
    finally { isCampaignOperationPending = false; renderProducts(); renderCampaign(); renderCampaignPicker(); }
  };
  const withCampaignFailureStage = (error, stage) => ({
    ...(error && typeof error === 'object' ? error : {}),
    campaignStage: stage,
    message: error?.message || String(error || 'Unknown campaign error'),
  });
  const getCampaignFailureMessage = (error, actionLabel) => {
    const code = String(error?.code || error?.status || '');
    const message = String(error?.message || '');
    const details = String(error?.details || '');
    if (/session|jwt|not authenticated|auth session/i.test(message)) return 'Phiên quản trị đã hết hạn. Vui lòng đăng nhập lại rồi thử lại.';
    if (code === '42501' || /row-level security|permission denied|not authorized/i.test(`${message} ${details}`)) return 'Không có quyền ghi Box. Vui lòng kiểm tra quyền quản trị của tài khoản.';
    if (code === '23503') return /product/i.test(`${message} ${details}`)
      ? 'Sản phẩm không còn tồn tại hoặc không còn hợp lệ để thêm vào Box.'
      : 'Box không còn tồn tại hoặc dữ liệu Box không hợp lệ.';
    if (/campaign|box/i.test(`${message} ${details}`) || ['42702', '22P02', '23505', '23514'].includes(code)) return 'Lỗi dữ liệu Box. Vui lòng tải lại trang rồi thử lại.';
    return `Không thể ${actionLabel} Box. Vui lòng thử lại.`;
  };
  const addCampaignProducts = async (productIds = []) => runCampaignOperation(async () => {
    const requestedIds = [...new Set(productIds)].filter((id) => products.some((product) => product.id === id));
    const existingIds = getCampaignProductIds();
    const missingIds = requestedIds.filter((id) => !existingIds.has(id));
    if (!missingIds.length) { showMessage(dom.campaignMessage, `Các sản phẩm đã có trong Box ${getManagedBoxLabel()}.`, 'info'); return { added: 0, skipped: requestedIds.length }; }
    let addedCount = missingIds.length;
    if (isLocalAdminPreview) {
      const start = campaignItems.reduce((max, item) => Math.max(max, Number(item.sort_order) || 0), 0);
      missingIds.forEach((product_id, index) => campaignItems.push({ id: `preview-${product_id}`, product_id, sort_order: start + index + 1, is_active: true }));
      saveCampaignPreview();
    } else {
      try {
        await saveCampaign();
      } catch (error) {
        throw withCampaignFailureStage(error, 'campaign_upsert');
      }
      const { data, error } = await client.rpc('append_campaign_items', { p_campaign_id: campaign.id, p_product_ids: missingIds });
      if (error) {
        const missingRpc = ['PGRST202', '42883'].includes(error.code) || /append_campaign_items|function .* does not exist/i.test(error.message || '');
        if (!missingRpc) throw withCampaignFailureStage(error, 'append_campaign_items');
        const start = campaignItems.reduce((max, item) => Math.max(max, Number(item.sort_order) || 0), 0);
        const payload = missingIds.map((product_id, index) => ({ campaign_id: campaign.id, product_id, sort_order: start + index + 1, is_active: true }));
        const { data: fallbackData, error: fallbackError } = await client.from('campaign_items').upsert(payload, { onConflict: 'campaign_id,product_id' }).select('product_id');
        if (fallbackError) throw withCampaignFailureStage(fallbackError, 'campaign_items_fallback_upsert');
        addedCount = Array.isArray(fallbackData) ? fallbackData.length : missingIds.length;
      } else addedCount = Array.isArray(data) ? data.length : missingIds.length;
      await loadCampaign();
    }
    const skippedCount = requestedIds.length - addedCount;
    showMessage(dom.campaignMessage, `Đã thêm ${addedCount} sản phẩm vào Box ${getManagedBoxLabel()}.${skippedCount ? ` Đã có sẵn: ${skippedCount}.` : ''}`, 'success');
    return { added: addedCount, skipped: skippedCount };
  });
  const removeCampaignProducts = async (productIds = []) => runCampaignOperation(async () => {
    const requestedIds = [...new Set(productIds)];
    const existingIds = getCampaignProductIds();
    const removableIds = requestedIds.filter((id) => existingIds.has(id));
    if (!removableIds.length) { showMessage(dom.campaignMessage, `Các sản phẩm đã không còn trong Box ${getManagedBoxLabel()}.`, 'info'); return { removed: 0, absent: requestedIds.length }; }
    if (isLocalAdminPreview) {
      campaignItems = campaignItems.filter((item) => !removableIds.includes(item.product_id));
      saveCampaignPreview();
    } else {
      const { error } = await client.from('campaign_items').delete().eq('campaign_id', campaign.id).in('product_id', removableIds);
      if (error) throw withCampaignFailureStage(error, 'campaign_items_delete');
      await loadCampaign();
    }
    selectedCampaignProductIds = new Set([...selectedCampaignProductIds].filter((id) => !removableIds.includes(id)));
    showMessage(dom.campaignMessage, `Đã bỏ ${removableIds.length} sản phẩm khỏi Box ${getManagedBoxLabel()}.${requestedIds.length > removableIds.length ? ` Đã không có: ${requestedIds.length - removableIds.length}.` : ''}`, 'success');
    return { removed: removableIds.length, absent: requestedIds.length - removableIds.length };
  });
  const addCampaignProduct = async (productId) => addCampaignProducts([productId]);
  const removeCampaignProduct = async (productId) => removeCampaignProducts([productId]);
  const syncProductCampaignMembership = async (productId, shouldInclude) => {
    const hasItem = campaignItems.some((item) => item.product_id === productId);
    if (shouldInclude && !hasItem) {
      await addCampaignProducts([productId]);
    } else if (!shouldInclude && hasItem) {
      await removeCampaignProduct(productId);
    }
  };
  const reportCampaignBatchFailure = (error, actionLabel = 'cập nhật') => {
    const diagnostic = {
      stage: error?.campaignStage || 'unknown',
      code: error?.code || error?.status || 'UNKNOWN',
      message: error?.message || 'Unknown campaign error',
      details: error?.details || null,
      hint: error?.hint || null,
    };
    console.error('CAMPAIGN_ADD_FAILED', diagnostic);
    showMessage(dom.campaignMessage, getCampaignFailureMessage(error, actionLabel), 'error');
  };
  const renderCampaignPicker = () => {
    if (!dom.campaignPickerList) return;
    const campaignIds = getCampaignProductIds();
    const visible = getCampaignPickerProducts();
    const selectable = visible.filter((product) => !campaignIds.has(product.id));
    campaignPickerSelectedIds = new Set([...campaignPickerSelectedIds].filter((id) => products.some((product) => product.id === id) && !campaignIds.has(id)));
    dom.campaignPickerFilters?.forEach((button) => {
      const active = button.dataset.campaignPickerFilter === campaignPickerFilter;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    if (dom.campaignPickerCount) dom.campaignPickerCount.textContent = `Đã chọn: ${campaignPickerSelectedIds.size}`;
    if (dom.campaignPickerAdd) {
      dom.campaignPickerAdd.textContent = `Thêm ${campaignPickerSelectedIds.size} sản phẩm`;
      dom.campaignPickerAdd.disabled = !campaignPickerSelectedIds.size || isCampaignOperationPending;
    }
    dom.campaignPickerList.innerHTML = visible.length ? visible.map((product) => {
      const included = campaignIds.has(product.id);
      const name = product.full_name || product.fullName || product.model || 'Sản phẩm chưa cập nhật';
      return `<label class="admin-campaign-picker__item${included ? ' is-included' : ''}"><input type="checkbox" data-campaign-picker-select="${escapeHtml(product.id)}" ${included ? 'disabled' : ''} ${campaignPickerSelectedIds.has(product.id) ? 'checked' : ''} ${isCampaignOperationPending ? 'disabled' : ''}><span class="admin-campaign-picker__item-copy"><strong>${escapeHtml(name)}</strong><small>${escapeHtml([getCampaignCategoryLabel(product), product.brand, product.model, product.price].filter(Boolean).join(' · '))}</small></span>${included ? '<span class="admin-table-status is-active">Đã có trong Box</span>' : ''}</label>`;
    }).join('') : '<p class="admin-empty">Không tìm thấy sản phẩm phù hợp.</p>';
    syncIndeterminateCheckbox(dom.campaignPickerSelectAll, selectable.filter((product) => campaignPickerSelectedIds.has(product.id)).length, selectable.length);
  };
  const openCampaignPicker = () => {
    campaignPickerSelectedIds = new Set();
    campaignPickerSearchTerm = '';
    campaignPickerFilter = 'all';
    if (dom.campaignPickerSearch) dom.campaignPickerSearch.value = '';
    if (dom.campaignPickerModal) dom.campaignPickerModal.hidden = false;
    document.body.classList.add('admin-modal-open');
    renderCampaignPicker();
    window.setTimeout(() => dom.campaignPickerSearch?.focus(), 0);
  };
  const closeCampaignPicker = () => {
    if (dom.campaignPickerModal) dom.campaignPickerModal.hidden = true;
    document.body.classList.remove('admin-modal-open');
  };

  const updateProductTypeFilterButtons = () => {
    dom.productTypeFilters?.forEach((button) => {
      const isActive = normalizeKey(button.dataset.adminProductTypeFilter) === normalizeKey(activeProductTypeFilter);
      button.classList.toggle('is-active', isActive);
      button.setAttribute('aria-pressed', String(isActive));
    });
  };

  const syncProductAreaUi = () => {
    const isHome = currentProductArea === 'home';
    dom.productAreaTabs?.forEach((button) => {
      const isActive = button.dataset.productArea === currentProductArea;
      button.classList.toggle('is-active', isActive);
      button.setAttribute('aria-pressed', String(isActive));
    });
    dom.productFilterGroups?.forEach((group) => {
      const isActive = group.dataset.productFilterGroup === currentProductArea;
      group.hidden = !isActive;
      group.classList.toggle('is-active', isActive);
    });
    if (dom.productAreaTitle) dom.productAreaTitle.textContent = isHome ? 'Quản lý Sản phẩm gia đình' : 'Quản lý Tivi';
    if (dom.productAreaDescription) dom.productAreaDescription.textContent = isHome
      ? 'Quản lý máy giặt, tủ lạnh, điều hoà và đồ gia dụng theo hàng thực tế.'
      : 'Quản lý Tivi mới và Tivi cũ đang bán trên website.';
    if (dom.openFormButton) {
      dom.openFormButton.textContent = isHome ? '+ Thêm sản phẩm gia đình' : '+ Thêm tivi';
      dom.openFormButton.hidden = !['tv-products', 'home-products'].includes(activeAdminTab);
    }
    if (dom.productSearchInput) {
      dom.productSearchInput.placeholder = isHome
        ? 'Tìm theo model, tên sản phẩm, hãng, dung tích, giá...'
        : 'Tìm theo model, tên tivi, hãng, kích thước, giá...';
    }
    updateProductTypeFilterButtons();
  };

  const setProductTypeFilter = (filter = 'all') => {
    activeProductTypeFilter = filter || getDefaultFilterForArea();
    productTypeFiltersByArea[currentProductArea] = activeProductTypeFilter;
    syncProductAreaUi();
    renderProducts();
  };

  const setProductArea = (area = 'tv', { resetFilter = true } = {}) => {
    currentProductArea = area === 'home' ? 'home' : 'tv';
    productSearchTerm = productSearchTermsByArea[currentProductArea] || '';
    if (dom.productSearchInput) dom.productSearchInput.value = productSearchTerm;
    activeProductTypeFilter = resetFilter
      ? getDefaultFilterForArea()
      : (productTypeFiltersByArea[currentProductArea] || getDefaultFilterForArea());
    productTypeFiltersByArea[currentProductArea] = activeProductTypeFilter;
    syncProductAreaUi();
    renderProducts();
  };

  const renderProducts = () => {
    if (!dom.products) return;
    pruneProductSelection();
    updateProductTypeFilterButtons();
    syncHomeFilters();
    const filteredProducts = getFilteredProducts();
    const filteredTotal = normalizeText(productSearchTerm) ? filteredProducts.length : getProductTypeFilterTotal();
    updateProductSearchCount(filteredProducts.length, filteredTotal);
    if (!products.length) {
      dom.products.innerHTML = '<p class="admin-empty">Chưa có sản phẩm nào.</p>';
      return;
    }
    if (!filteredProducts.length) {
      const emptyText = currentProductArea === 'home'
        ? 'Không tìm thấy sản phẩm gia đình phù hợp.'
        : 'Không tìm thấy tivi phù hợp.';
      dom.products.innerHTML = `<p class="admin-empty">${emptyText}</p>`;
      return;
    }
    const visibleIds = filteredProducts.map((product) => product.id);
    const selectedVisibleCount = visibleIds.filter((id) => selectedProductIds.has(id)).length;
    const selectedCount = selectedProductIds.size;
    dom.products.innerHTML = `
      ${selectedCount ? `<div class="admin-bulk-toolbar" role="status"><strong>Đã chọn ${selectedCount} sản phẩm</strong><div><label class="admin-visually-hidden" for="bulk-box-target">Chọn Box</label><select id="bulk-box-target" data-bulk-box-target ${isCampaignOperationPending ? 'disabled' : ''}>${getBoxTargetOptions()}</select><button class="btn btn--primary" type="button" data-bulk-campaign-add ${isCampaignOperationPending ? 'disabled' : ''}>+ Thêm vào Box</button><button class="btn btn--secondary" type="button" data-bulk-campaign-remove ${isCampaignOperationPending ? 'disabled' : ''}>Bỏ khỏi Box</button><button class="btn btn--ghost" type="button" data-clear-product-selection ${isCampaignOperationPending ? 'disabled' : ''}>Bỏ chọn</button></div></div>` : ''}
      <div class="admin-table-wrap">
        <table class="admin-product-table">
          <caption class="admin-visually-hidden">Danh sách sản phẩm quản trị</caption>
          <thead>
            <tr>
              <th scope="col" class="admin-product-table__select"><input type="checkbox" data-product-select-all aria-label="Chọn tất cả kết quả hiện tại" ${isCampaignOperationPending ? 'disabled' : ''}></th>
              <th scope="col">Ảnh</th>
              <th scope="col">Sản phẩm</th>
              <th scope="col">Hãng</th>
              <th scope="col">Quy cách</th>
              <th scope="col">Loại</th>
              <th scope="col">Giá</th>
              <th scope="col">Trạng thái</th>
              <th scope="col" class="admin-product-table__actions-heading">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            ${filteredProducts.map((product) => {
              const productImage = product.image || (Array.isArray(product.images) ? product.images[0] : '');
              const productName = product.full_name || product.fullName || product.model || 'Chưa có tên';
              const productSpec = product.capacity_or_size || product.capacityOrSize || product.size || 'Chưa có quy cách';
              const categoryLabel = product.subcategory
                ? HOME_PRODUCT_SUBCATEGORIES[normalizeKey(product.subcategory)] || product.subcategory
                : product.type || 'Chưa chọn';
              return `
                <tr data-product-id="${escapeHtml(product.id)}">
                  <td class="admin-product-table__select"><input type="checkbox" data-product-select="${escapeHtml(product.id)}" aria-label="Chọn ${escapeHtml(productName)}" ${selectedProductIds.has(product.id) ? 'checked' : ''} ${isCampaignOperationPending ? 'disabled' : ''}></td>
                  <td>
                    ${productImage
                      ? `<img class="admin-product-thumb" src="${escapeHtml(productImage)}" alt="${escapeHtml(productName)}" loading="eager" />`
                      : '<span class="admin-product-thumb admin-product-thumb--empty" aria-label="Chưa có ảnh">—</span>'}
                  </td>
                  <td class="admin-product-table__product">
                    <strong>${escapeHtml(product.model || 'Chưa có model')}</strong>
                    <span>${escapeHtml(productName)}</span>
                    <span>Tình trạng: ${escapeHtml(window.AnhMinhCard.conditionFor(product))}</span>
                  </td>
                  <td>${escapeHtml(product.brand || 'Chưa có hãng')}</td>
                  <td>${escapeHtml(productSpec)}</td>
                  <td>${escapeHtml(categoryLabel)}</td>
                  <td class="admin-product-table__price">${escapeHtml(product.price || 'Chưa có giá')}${window.AnhMinhCard.referenceHtml(product)}</td>
                  <td>
                    <span class="admin-table-status ${product.is_active ? 'is-active' : 'is-hidden'}">${product.is_active ? 'Hiển thị' : 'Ẩn'}</span>
                    ${product.stock_status || product.stockStatus ? `<span class="admin-table-status admin-table-status--stock admin-status--${escapeHtml(getProductStockStatus(product.stock_status || product.stockStatus))}">${escapeHtml(getProductStockStatusLabel(product.stock_status || product.stockStatus))}</span>` : ''}
                  </td>
                  <td>
                    <div class="admin-product-table__actions">
                      <button type="button" class="admin-table-action" data-edit-product="${escapeHtml(product.id)}">Sửa</button>
                      ${isTvProduct(product) ? `<button type="button" class="admin-table-action" data-duplicate-product="${escapeHtml(product.id)}">Nhân bản</button>` : ''}
                      <button type="button" class="admin-table-action" data-toggle-product="${escapeHtml(product.id)}">${product.is_active ? 'Ẩn' : 'Hiện'}</button>
                      <button type="button" class="admin-table-action" data-toggle-campaign="${escapeHtml(product.id)}">${getCampaignProductIds().has(product.id) ? 'Bỏ Box' : 'Thêm Box'}</button>
                      <button type="button" class="admin-table-action admin-table-action--danger" data-delete-product="${escapeHtml(product.id)}">Xoá</button>
                    </div>
                  </td>
                </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>`;
    syncIndeterminateCheckbox(dom.products.querySelector('[data-product-select-all]'), selectedVisibleCount, visibleIds.length);
    dom.products.querySelectorAll('[data-product-select]').forEach((checkbox) => checkbox.closest('tr')?.classList.toggle('is-selected', checkbox.checked));
  };


  // Enrollment is independent of the import service. MFA does not unlock imports.
  const setupAuthenticator = async () => {
    const root = document.getElementById('ai-authenticator');
    const account = document.querySelector('[data-import-account]');
    if (!root || !account || closeAuthenticator) return;
    const expected = dashboardUserId;
    let dispose;
    let disposeQueue;
    let closed = false;
    closeAuthenticator = () => {
      closed = true;
      dispose?.();
      disposeQueue?.();
      account.textContent = '';
      closeAuthenticator = null;
    };
    const current = () => !closed && isAdminVerified && expected && dashboardUserId === expected && activeAdminTab === 'ai-import';
    const authorized = async () => {
      if (!current()) return null;
      let valid = false;
      try {
        const user = await getVerifiedAdminUser();
        valid = current() && user?.id === expected && (await getSecondaryPinStatus()).verified;
        return current() && valid ? expected : null;
      } finally {
        if (current()) account.textContent = valid ? 'Tài khoản quản trị: Đã đăng nhập và xác minh PIN.' : 'Tài khoản quản trị: Cần xác minh lại.';
      }
    };
    root.hidden = false;
    const status = root.querySelector('[role=status]');
    root.querySelector('[data-start]').hidden = true;
    account.textContent = 'Tài khoản quản trị: Đang kiểm tra…';
    status.textContent = 'Đang tải Authenticator…';
    try {
      if (!current() || !client?.auth?.mfa ||
          !['https://www.anhminhstore.io.vn', 'https://anhminhstore.io.vn'].includes(location.origin) ||
          new URL(client.supabaseUrl).origin !== 'https://urmpvtwmjsdptvhuains.supabase.co') {
        throw new Error('MFA_UNAVAILABLE');
      }
      const { setup } = await import('./ai/authenticator.mjs?v=mfa1');
      if (current()) dispose = setup(root, client, authorized);
      const queue = document.querySelector('[data-import-queue]');
      if (current() && queue) {
        import('./ai/queue.mjs?v=reference1').then(({ mount }) => {
          if (current()) disposeQueue = mount(queue, client, authorized, loadProducts);
        }).catch(() => {
          if (current()) queue.querySelector('p').textContent = 'Không thể tải hàng chờ. Đang khóa nhập liệu.';
        });
      }
    } catch {
      if (closed) return;
      account.textContent = 'Tài khoản quản trị: Chưa xác minh phiên.';
      status.textContent = 'Không tải được Authenticator. Hãy mở lại mục này trên trang Admin chính thức.';
    }
  };

  const setAdminTab = (tab = 'tv-products') => {
    activeAdminTab = ['tv-products', 'home-products', 'orders', 'campaigns', 'banners', 'ai-import'].includes(tab) ? tab : 'tv-products';
    if (isAdminVerified && activeAdminTab === 'ai-import') setupAuthenticator();
    else closeAuthenticator?.();
    if (activeAdminTab === 'tv-products') currentProductArea = 'tv';
    if (activeAdminTab === 'home-products') currentProductArea = 'home';
    if (['tv-products', 'home-products'].includes(activeAdminTab)) {
      productSearchTerm = productSearchTermsByArea[currentProductArea] || '';
      activeProductTypeFilter = productTypeFiltersByArea[currentProductArea] || getDefaultFilterForArea();
      if (dom.productSearchInput) dom.productSearchInput.value = productSearchTerm;
    }
    dom.adminTabs?.forEach((button) => {
      const isActive = button.dataset.adminTab === activeAdminTab;
      button.classList.toggle('is-active', isActive);
      button.setAttribute('aria-selected', String(isActive));
    });
    dom.adminPanels?.forEach((panel) => {
      const isActive = ['tv-products', 'home-products'].includes(activeAdminTab)
        ? panel.dataset.adminPanel === 'products'
        : panel.dataset.adminPanel === activeAdminTab;
      panel.hidden = !isActive;
      panel.classList.toggle('is-active', isActive);
    });
    syncProductAreaUi();
    if (['tv-products', 'home-products'].includes(activeAdminTab)) renderProducts();
    if (activeAdminTab === 'campaigns') renderCampaign();
  };

  const formatDateTime = (value = '') => {
    if (!value) return 'Chưa có thời gian';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return normalizeText(value);
    return date.toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' });
  };

  const normalizePhoneNumber = (value = '') => {
    const digits = String(value || '').replace(/\D/g, '');
    if (!digits) return '';
    if (digits.startsWith('84') && digits.length === 11) return `0${digits.slice(2)}`;
    if (digits.startsWith('84') && digits.length === 10) return `0${digits.slice(2)}`;
    if (digits.startsWith('0')) return digits;
    if (digits.length === 9) return `0${digits}`;
    return digits;
  };

  const formatPhoneNumber = (value = '') => {
    const digits = normalizePhoneNumber(value);
    if (!digits) return '';
    return digits.replace(/(\d{4})(\d{3})(\d{3})/, '$1 $2 $3').trim();
  };

  const buildTelHref = (value = '') => {
    const digits = normalizePhoneNumber(value);
    if (!digits) return '';
    return `tel:${digits}`;
  };

  const buildZaloHref = (value = '') => {
    const digits = normalizePhoneNumber(value);
    if (!digits) return '';
    return `https://zalo.me/${digits}`;
  };

  const loadOrders = async () => {
    if (!isAdminVerified || !dom.orders) return;
    try {
      const { data, error } = await client.from('orders').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      orders = Array.isArray(data) ? data : [];
      renderOrders();
    } catch (error) {
      console.warn(error);
      dom.orders.innerHTML = '<p class="admin-empty">Không thể tải dữ liệu. Vui lòng thử lại.</p>';
    }
  };

  const renderOrders = () => {
    if (!dom.orders) return;
    updateOrderFilterButtons();
    const visibleOrders = getFilteredOrders();
    if (!visibleOrders.length) {
      const emptyMessage = orderViewFilter === 'archived'
        ? 'Chưa có đơn hàng đã lưu trữ.'
        : orderViewFilter === 'active'
          ? 'Chưa có đơn hàng đang xử lý.'
          : 'Chưa có đơn hàng nào.';
      dom.orders.innerHTML = `<p class="admin-empty">${emptyMessage}</p>`;
      return;
    }

    dom.orders.innerHTML = visibleOrders.map((order) => {
      const status = order.status || 'new';
      const productText = [order.product_name, order.product_model].filter(Boolean).join(' · ') || 'Sản phẩm chưa cập nhật';
      const archiveText = isArchivedOrder(order) ? 'Đã lưu trữ' : 'Đang xử lý';
      const archiveDate = isArchivedOrder(order) ? formatDateTime(order.archived_at) : '';
      const phoneNumber = normalizePhoneNumber(order.customer_phone || '');
      const phoneText = formatPhoneNumber(order.customer_phone || '') || 'Chưa có';
      const telHref = buildTelHref(phoneNumber);
      const zaloHref = buildZaloHref(phoneNumber);
      const hasPhone = Boolean(phoneNumber);
      return `
        <article class="admin-order-card" data-order-id="${escapeHtml(order.id)}">
          <div class="admin-order-card__main">
            <div class="admin-order-card__header">
              <p class="admin-product-card__brand">${escapeHtml(order.customer_name || 'Khách hàng')}</p>
              <span class="admin-status ${isArchivedOrder(order) ? 'is-hidden' : 'is-active'}">${archiveText}</span>
            </div>
            <h2>${escapeHtml(productText)}</h2>
            <dl class="admin-order-meta">
              <div><dt>Số điện thoại</dt><dd>${escapeHtml(phoneText)}</dd></div>
              <div><dt>Giá bán</dt><dd>${escapeHtml(order.product_price || 'Chưa cập nhật')}</dd></div>
              <div><dt>Ghi chú</dt><dd>${escapeHtml(order.customer_note || 'Không có')}</dd></div>
              <div><dt>Thời gian tạo</dt><dd>${escapeHtml(formatDateTime(order.created_at))}</dd></div>
              ${archiveDate ? `<div><dt>Thời gian lưu trữ</dt><dd>${escapeHtml(archiveDate)}</dd></div>` : ''}
            </dl>
          </div>
          <div class="admin-order-card__side">
            <div class="admin-order-card__status">
              <label for="order-status-${escapeHtml(order.id)}">Trạng thái</label>
              <select id="order-status-${escapeHtml(order.id)}" data-order-status="${escapeHtml(order.id)}">
                ${Object.entries(orderStatusLabels).map(([value, label]) => `<option value="${value}"${value === status ? ' selected' : ''}>${label}</option>`).join('')}
              </select>
            </div>
            <div class="admin-order-card__actions admin-order-card__actions--quick">
              ${hasPhone ? `<a class="btn btn--secondary" href="${escapeHtml(telHref)}" aria-label="Gọi khách ${escapeHtml(order.customer_name || '')}">Gọi khách</a>` : `<button type="button" class="btn btn--secondary" disabled aria-disabled="true">Gọi khách</button>`}
              ${hasPhone ? `<a class="btn btn--secondary" href="${escapeHtml(zaloHref)}" target="_blank" rel="noopener noreferrer" aria-label="Nhắn Zalo khách ${escapeHtml(order.customer_name || '')}">Nhắn Zalo</a>` : `<button type="button" class="btn btn--secondary" disabled aria-disabled="true">Nhắn Zalo</button>`}
              <button type="button" class="btn btn--secondary" data-update-order-status="${escapeHtml(order.id)}" data-order-next-status="contacted">Đã liên hệ</button>
              <button type="button" class="btn btn--secondary" data-update-order-status="${escapeHtml(order.id)}" data-order-next-status="completed">Hoàn tất</button>
              ${canArchiveOrder(order) ? `<button type="button" class="btn btn--secondary" data-archive-order="${escapeHtml(order.id)}">Lưu trữ</button>` : ''}
              ${canRestoreOrder(order) ? `<button type="button" class="btn btn--secondary" data-restore-order="${escapeHtml(order.id)}">Khôi phục đơn</button>` : ''}
              ${canDeleteOrder(order) ? `<button type="button" class="btn btn--danger" data-delete-order="${escapeHtml(order.id)}">Xoá đơn</button>` : ''}
            </div>
          </div>
        </article>`;
    }).join('');
  };

  const updateOrderStatus = async (orderId, status) => {
    if (!requireAdminWriteAccess()) return;
    try {
      const { error } = await client.from('orders').update({ status }).eq('id', orderId);
      if (error) throw error;
      const order = orders.find((item) => String(item.id) === String(orderId));
      if (order) order.status = status;
      renderOrders();
      showMessage(dom.adminMessage, 'Đã cập nhật trạng thái đơn hàng.', 'success');
    } catch (error) {
      console.warn(error);
      showMessage(dom.adminMessage, 'Không thể lưu thay đổi. Vui lòng kiểm tra quyền quản trị hoặc cấu trúc dữ liệu.', 'error');
      await loadOrders();
    }
  };

  const archiveOrder = async (orderId) => {
    if (!requireAdminWriteAccess()) return;
    if (!window.confirm('Bạn có chắc muốn lưu trữ đơn hàng này không?')) return;
    try {
      const archivedAt = new Date().toISOString();
      const { error } = await client.from('orders').update({ is_archived: true, archived_at: archivedAt }).eq('id', orderId);
      if (error) throw error;
      const order = orders.find((item) => String(item.id) === String(orderId));
      if (order) {
        order.is_archived = true;
        order.archived_at = archivedAt;
      }
      renderOrders();
      showMessage(dom.adminMessage, 'Đã lưu trữ đơn hàng.', 'success');
    } catch (error) {
      console.warn(error);
      showMessage(dom.adminMessage, 'Không thể lưu thay đổi. Vui lòng kiểm tra quyền quản trị hoặc cấu trúc dữ liệu.', 'error');
      await loadOrders();
    }
  };

  const restoreOrder = async (orderId) => {
    if (!requireAdminWriteAccess()) return;
    if (!window.confirm('Bạn có chắc muốn khôi phục đơn hàng này không?')) return;
    try {
      const { error } = await client.from('orders').update({ is_archived: false, archived_at: null }).eq('id', orderId);
      if (error) throw error;
      const order = orders.find((item) => String(item.id) === String(orderId));
      if (order) {
        order.is_archived = false;
        order.archived_at = null;
      }
      renderOrders();
      showMessage(dom.adminMessage, 'Đã khôi phục đơn hàng.', 'success');
    } catch (error) {
      console.warn(error);
      showMessage(dom.adminMessage, 'Không thể lưu thay đổi. Vui lòng kiểm tra quyền quản trị hoặc cấu trúc dữ liệu.', 'error');
      await loadOrders();
    }
  };

  const deleteOrder = async (orderId) => {
    if (!requireAdminWriteAccess()) return;
    if (!window.confirm('Bạn có chắc muốn xoá vĩnh viễn đơn hàng này không? Hành động này không thể hoàn tác.')) return;
    try {
      const { error } = await client.from('orders').delete().eq('id', orderId);
      if (error) throw error;
      orders = orders.filter((item) => String(item.id) !== String(orderId));
      renderOrders();
      showMessage(dom.adminMessage, 'Đã xoá đơn hàng.', 'success');
    } catch (error) {
      console.warn(error);
      showMessage(dom.adminMessage, 'Không thể lưu thay đổi. Vui lòng kiểm tra quyền quản trị hoặc cấu trúc dữ liệu.', 'error');
      await loadOrders();
    }
  };


  const loadBanners = async () => {
    if (!isAdminVerified || !dom.banners) return;
    try {
      const { data, error } = await client
        .from('hero_banners')
        .select('*')
        .eq('placement', 'home_main_carousel')
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true });
      if (error) throw error;
      banners = Array.isArray(data) ? data : [];
      renderBanners();
    } catch (error) {
      console.warn(error);
      showMessage(dom.adminMessage, 'Không thể tải dữ liệu. Vui lòng thử lại.', 'error');
    }
  };

  const renderBanners = () => {
    if (!dom.banners) return;
    if (!banners.length) {
      dom.banners.innerHTML = '<p class="admin-empty">Chưa có ảnh banner nào.</p>';
      return;
    }
    dom.banners.innerHTML = banners.map((banner) => `
      <article class="admin-banner-card" data-banner-id="${escapeHtml(banner.id)}">
        <div class="admin-banner-card__thumb">
          <img src="${escapeHtml(banner.image_url)}" alt="${escapeHtml(banner.alt_text || banner.title || 'Ảnh banner trang chủ')}" loading="lazy" />
        </div>
        <div>
          <h3>${escapeHtml(banner.title || 'Ảnh banner trang chủ')}</h3>
          <p>Thứ tự: ${Number(banner.sort_order || 0)} · ${banner.is_active ? 'Đang hiển thị' : 'Đang ẩn'}</p>
          <span class="admin-status ${banner.is_active ? 'is-active' : 'is-hidden'}">${banner.is_active ? 'Hiển thị' : 'Ẩn'}</span>
        </div>
        <div class="admin-banner-card__actions">
          <button type="button" class="btn btn--secondary" data-edit-banner="${escapeHtml(banner.id)}">Sửa</button>
          <button type="button" class="btn btn--ghost" data-toggle-banner="${escapeHtml(banner.id)}">${banner.is_active ? 'Ẩn' : 'Hiện'}</button>
          <button type="button" class="btn btn--danger" data-delete-banner="${escapeHtml(banner.id)}">Xoá</button>
        </div>
      </article>`).join('');
  };

  const openBannerForm = (banner = null) => {
    releaseBannerFileState(mainBannerFileState);
    editingBanner = banner;
    dom.bannerForm?.reset();
    showMessage(dom.bannerMessage, '');
    renderBannerOptimization(dom.bannerOptimization);
    renderBannerPreview(dom.bannerPreview, banner?.image_url || '', banner?.alt_text || 'Ảnh banner trang chủ');
    if (dom.bannerForm) {
      dom.bannerForm.hidden = false;
      if (dom.saveBannerButton) dom.saveBannerButton.disabled = false;
      dom.bannerForm.bannerId.value = banner?.id || '';
      dom.bannerForm.existingImageUrl.value = banner?.image_url || '';
      dom.bannerForm.existingStoragePath.value = banner?.storage_path || '';
      dom.bannerForm.title.value = banner?.title || '';
      dom.bannerForm.altText.value = banner?.alt_text || '';
      dom.bannerForm.sortOrder.value = banner?.sort_order ?? 0;
      dom.bannerForm.isActive.value = String(banner ? Boolean(banner.is_active) : true);
      setTimeout(() => dom.bannerForm?.title?.focus(), 0);
    }
  };

  const closeBannerForm = () => {
    releaseBannerFileState(mainBannerFileState);
    if (dom.bannerForm) dom.bannerForm.hidden = true;
    editingBanner = null;
    showMessage(dom.bannerMessage, '');
    renderBannerOptimization(dom.bannerOptimization);
    renderBannerPreview(dom.bannerPreview);
  };

  const validateBannerFile = (file) => {
    if (!file) return true;
    if (!allowedBannerTypes.has(file.type) || file.size > maxBannerFileSize) {
      showMessage(dom.bannerMessage, 'Ảnh banner phải là JPG, PNG hoặc WebP và dung lượng tối đa khoảng 10MB.', 'error');
      return false;
    }
    return true;
  };

  const uploadBannerFile = async (file, namespace = 'general') => {
    const safeNamespace = sanitizeBannerFileName(namespace).replace(/\.[^.]+$/, '') || 'general';
    const uniqueId = globalThis.crypto?.randomUUID?.() || Math.random().toString(36).slice(2);
    const objectPath = `${safeNamespace}/${Date.now()}-${uniqueId}-${sanitizeBannerFileName(file.name)}`;
    const { error } = await client.storage.from(bannerBucketName).upload(objectPath, file, { cacheControl: '3600', upsert: false });
    if (error) throw error;
    const { data } = client.storage.from(bannerBucketName).getPublicUrl(objectPath);
    return { imageUrl: data?.publicUrl || '', storagePath: `${bannerBucketName}/${objectPath}` };
  };

  const handleBannerSave = async (event) => {
    event.preventDefault();
    if (!requireAdminWriteAccess()) return;
    const form = dom.bannerForm;
    if (!form) return;
    const selectedFile = form.bannerImage.files?.[0];
    const file = selectedFile ? (mainBannerFileState.sourceFile === selectedFile ? mainBannerFileState.optimizedFile : null) : null;
    if (!editingBanner && !file) {
      showMessage(dom.bannerMessage, 'Vui lòng chọn ảnh banner.', 'error');
      form.bannerImage.focus();
      return;
    }
    if (selectedFile && (!file || mainBannerFileState.processing)) {
      showMessage(dom.bannerMessage, 'Ảnh vẫn đang được tối ưu hoặc chưa tối ưu thành công. Vui lòng chờ xử lý hoàn tất.', 'error');
      return;
    }
    if (!validateBannerFile(selectedFile)) return;
    if (file && file.size >= bannerHardLimitBytes) {
      showMessage(dom.bannerMessage, 'File banner sau tối ưu vẫn phải nhỏ hơn 100 KB.', 'error');
      return;
    }
    dom.saveBannerButton.disabled = true;
    try {
      let imageUrl = form.existingImageUrl.value;
      let storagePath = form.existingStoragePath.value;
      if (file) {
        showMessage(dom.bannerMessage, 'Đang tải ảnh banner đã tối ưu lên...', 'info');
        const uploaded = await uploadBannerFile(file);
        imageUrl = uploaded.imageUrl;
        storagePath = uploaded.storagePath;
      }
      const payload = {
        title: normalizeText(form.title.value) || null,
        image_url: imageUrl,
        storage_path: storagePath || null,
        alt_text: normalizeText(form.altText.value) || normalizeText(form.title.value) || 'Ảnh banner trang chủ Anh Minh Store',
        sort_order: Number(form.sortOrder.value || 0),
        is_active: form.isActive.value === 'true',
        placement: 'home_main_carousel',
        updated_at: new Date().toISOString(),
      };
      const { error } = editingBanner
        ? await client.from('hero_banners').update(payload).eq('id', editingBanner.id)
        : await client.from('hero_banners').insert(payload);
      if (error) throw error;
      showMessage(dom.adminMessage, 'Đã lưu ảnh banner.', 'success');
      closeBannerForm();
      await loadBanners();
      await loadRightBanner();
    } catch (error) {
      console.warn(error);
      showMessage(dom.bannerMessage, 'Không thể lưu thay đổi. Vui lòng kiểm tra quyền quản trị hoặc cấu trúc dữ liệu.', 'error');
    } finally {
      dom.saveBannerButton.disabled = false;
    }
  };

  const toggleBanner = async (banner) => {
    if (!requireAdminWriteAccess()) return;
    try {
      const { error } = await client.from('hero_banners').update({ is_active: !banner.is_active, updated_at: new Date().toISOString() }).eq('id', banner.id);
      if (error) throw error;
      await loadBanners();
      await loadRightBanner();
    } catch (error) {
      console.warn(error);
      showMessage(dom.adminMessage, 'Không thể lưu thay đổi. Vui lòng kiểm tra quyền quản trị hoặc cấu trúc dữ liệu.', 'error');
    }
  };

  const deleteBanner = async (banner) => {
    if (!requireAdminWriteAccess()) return;
    if (!window.confirm('Bạn có chắc muốn xoá banner này không?')) return;
    try {
      const { error } = await client.from('hero_banners').delete().eq('id', banner.id);
      if (error) throw error;
      let storageWarning = false;
      if (banner.storage_path) {
        const { error: storageError } = await client.storage.from(bannerBucketName).remove([getBannerStorageObjectPath(banner.storage_path)]);
        storageWarning = Boolean(storageError);
        if (storageError) console.warn(storageError);
      }
      await loadBanners();
      showMessage(dom.adminMessage, storageWarning ? 'Đã xoá banner khỏi danh sách, nhưng chưa xoá được file trong Storage.' : 'Đã xoá ảnh banner.', storageWarning ? 'info' : 'success');
    } catch (error) {
      console.warn(error);
      showMessage(dom.adminMessage, 'Không thể lưu thay đổi. Vui lòng kiểm tra quyền quản trị hoặc cấu trúc dữ liệu.', 'error');
    }
  };


  const renderRightBannerPreview = (imageUrl = '') => {
    if (!dom.rightBannerPreview) return;
    if (imageUrl) {
      dom.rightBannerPreview.innerHTML = `<img src="${escapeHtml(imageUrl)}" alt="Xem trước banner dọc trang chủ" />`;
      return;
    }
    dom.rightBannerPreview.innerHTML = '<div class="admin-right-banner-preview__placeholder">Chưa có banner dọc</div>';
  };

  const fillRightBannerForm = (banner = null) => {
    releaseBannerFileState(rightBannerFileState);
    const form = dom.rightBannerForm;
    rightBanner = banner;
    if (!form) return;
    form.reset();
    form.bannerId.value = banner?.id || '';
    form.existingImageUrl.value = banner?.image_url || '';
    form.existingStoragePath.value = banner?.storage_path || '';
    form.title.value = banner?.title || '';
    form.linkUrl.value = banner?.link_url || '';
    form.sortOrder.value = banner?.sort_order ?? 0;
    form.isActive.value = String(banner ? Boolean(banner.is_active) : true);
    dom.deleteRightBannerButton.hidden = !banner?.id;
    if (dom.saveRightBannerButton) dom.saveRightBannerButton.disabled = false;
    renderRightBannerPreview(banner?.image_url || '');
    renderBannerOptimization(dom.rightBannerOptimization);
  };

  const renderRightBannerCurrent = () => {
    if (!dom.rightBannerCurrent) return;
    if (!rightBanner?.id) {
      dom.rightBannerCurrent.innerHTML = '<p class="admin-empty">Chưa có banner dọc trang chủ. Khi chưa có banner, website sẽ hiển thị khung gợi ý mặc định.</p>';
      return;
    }
    dom.rightBannerCurrent.innerHTML = `
      <article class="admin-banner-card admin-right-banner-current-card">
        <div class="admin-banner-card__thumb admin-banner-card__thumb--vertical">
          <img src="${escapeHtml(rightBanner.image_url)}" alt="${escapeHtml(rightBanner.title || 'Banner dọc trang chủ')}" loading="lazy" />
        </div>
        <div>
          <h3>${escapeHtml(rightBanner.title || 'Banner dọc trang chủ 9:16')}</h3>
          <p>Vị trí: home_right_9_16 · Thứ tự: ${Number(rightBanner.sort_order || 0)}</p>
          <p>${rightBanner.link_url ? `Link: ${escapeHtml(rightBanner.link_url)}` : 'Không có link'}</p>
          <span class="admin-status ${rightBanner.is_active ? 'is-active' : 'is-hidden'}">${rightBanner.is_active ? 'Đang hiển thị' : 'Tạm ẩn'}</span>
        </div>
      </article>`;
  };

  const loadRightBanner = async () => {
    if (!isAdminVerified || !dom.rightBannerForm) return;
    try {
      const { data, error } = await client
        .from('hero_banners')
        .select('*')
        .eq('placement', 'home_right_9_16')
        .order('is_active', { ascending: false })
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      fillRightBannerForm(data || null);
      renderRightBannerCurrent();
    } catch (error) {
      console.warn(error);
      showMessage(dom.rightBannerMessage, 'Không thể tải dữ liệu. Vui lòng thử lại.', 'error');
      fillRightBannerForm(null);
      renderRightBannerCurrent();
    }
  };

  const miniBannerPlacementBySlot = {
    'mini-01': 'home_mini_banner_01',
    'mini-02': 'home_mini_banner_02',
    'mini-03': 'home_mini_banner_03',
  };

  const loadMiniBanners = async () => {
    if (!isAdminVerified || !dom.miniBannerSlots?.length) return;
    try {
      const { data, error } = await client
        .from('hero_banners')
        .select('id,title,image_url,storage_path,alt_text,sort_order,is_active,placement,created_at')
        .in('placement', Object.values(miniBannerPlacementBySlot))
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: false });
      if (error) throw error;
      miniBannerRecords = new Map((Array.isArray(data) ? data : []).map((banner) => [banner.placement, banner]));
      dom.miniBannerSlots.forEach((slot) => {
        const banner = miniBannerRecords.get(miniBannerPlacementBySlot[slot.dataset.miniBannerSlot]);
        renderMiniBannerPreview(slot.querySelector('[data-mini-banner-preview]'), banner?.image_url || '', `banner mini ${slot.dataset.miniBannerSlot.replace('mini-', '')}`);
        showMessage(slot.querySelector('[data-mini-banner-message]'), banner ? 'Đã tải banner đang hiển thị.' : 'Chưa có banner trên storefront.', banner ? 'success' : 'info');
      });
    } catch (error) {
      console.warn(error);
      showMessage(dom.adminMessage, 'Không thể tải các banner mini. Vui lòng kiểm tra placement/RLS banner.', 'error');
    }
  };

  const handleMiniBannerSave = async (slot) => {
    if (!requireAdminWriteAccess()) return;
    const slotName = slot?.dataset.miniBannerSlot;
    const placement = miniBannerPlacementBySlot[slotName];
    const state = miniBannerFileStates.get(slotName);
    const saveButton = slot?.querySelector('[data-save-mini-banner]');
    const messageNode = slot?.querySelector('[data-mini-banner-message]');
    const input = slot?.querySelector('[data-mini-banner-input]');
    if (!placement || !state || !saveButton) return;
    const file = state.optimizedFile;
    if (!file || state.processing) {
      showMessage(messageNode, 'Vui lòng chọn và chờ tối ưu ảnh mini hoàn tất.', 'error');
      input?.focus();
      return;
    }
    if (file.size >= bannerHardLimitBytes) {
      showMessage(messageNode, 'File sau tối ưu vẫn phải nhỏ hơn 100 KB.', 'error');
      return;
    }
    saveButton.disabled = true;
    try {
      showMessage(messageNode, 'Đang upload ảnh mini đã tối ưu...', 'info');
      const uploaded = await uploadBannerFile(file, `home-${slotName}`);
      if (!uploaded.imageUrl) throw new Error('MINI_BANNER_PUBLIC_URL_MISSING');
      const current = miniBannerRecords.get(placement);
      const label = slotName === 'mini-01' ? 'Tivi mới nhiều mẫu hot' : slotName === 'mini-02' ? 'Tivi cũ chọn lọc' : 'Thu cũ đổi mới';
      const payload = {
        placement,
        title: label,
        image_url: uploaded.imageUrl,
        storage_path: uploaded.storagePath,
        alt_text: label,
        sort_order: Number(slotName.slice(-2)),
        is_active: true,
        updated_at: new Date().toISOString(),
      };
      let data;
      let error;
      if (current?.id) {
        ({ data, error } = await client.from('hero_banners').update(payload).eq('id', current.id).select().single());
      } else {
        // Recover by placement before inserting so a missing/late list response
        // cannot create duplicate rows for the three fixed mini slots.
        const { data: existing, error: lookupError } = await client
          .from('hero_banners')
          .select('id')
          .eq('placement', placement)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        if (lookupError) throw lookupError;
        if (existing?.id) {
          ({ data, error } = await client.from('hero_banners').update(payload).eq('id', existing.id).select().single());
        } else {
          ({ data, error } = await client.from('hero_banners').insert(payload).select().single());
        }
      }
      if (error) throw error;
      miniBannerRecords.set(placement, data || payload);
      renderMiniBannerPreview(slot.querySelector('[data-mini-banner-preview]'), uploaded.imageUrl, `banner mini ${slotName.replace('mini-', '')}`);
      showMessage(messageNode, 'Đã lưu banner mini và cập nhật dữ liệu storefront.', 'success');
    } catch (error) {
      console.warn(error);
      showMessage(messageNode, 'Không thể lưu banner mini. Banner cũ vẫn được giữ nguyên.', 'error');
    } finally {
      saveButton.disabled = false;
    }
  };

  const validateRightBannerFile = (file) => {
    if (!file) return true;
    if (!allowedBannerTypes.has(file.type) || file.size > maxBannerFileSize) {
      showMessage(dom.rightBannerMessage, 'Ảnh banner dọc phải là JPG, PNG hoặc WebP và dung lượng tối đa khoảng 10MB.', 'error');
      return false;
    }
    return true;
  };

  const handleRightBannerSave = async (event) => {
    event.preventDefault();
    if (!requireAdminWriteAccess()) return;
    const form = dom.rightBannerForm;
    if (!form) return;
    const selectedFile = form.bannerImage.files?.[0];
    const file = selectedFile ? (rightBannerFileState.sourceFile === selectedFile ? rightBannerFileState.optimizedFile : null) : null;
    if (!rightBanner && !file) {
      showMessage(dom.rightBannerMessage, 'Vui lòng chọn ảnh banner dọc trước khi lưu.', 'error');
      form.bannerImage.focus();
      return;
    }
    if (selectedFile && (!file || rightBannerFileState.processing)) {
      showMessage(dom.rightBannerMessage, 'Ảnh vẫn đang được tối ưu hoặc chưa tối ưu thành công. Vui lòng chờ xử lý hoàn tất.', 'error');
      return;
    }
    if (!validateRightBannerFile(selectedFile)) return;
    if (file && file.size >= bannerHardLimitBytes) {
      showMessage(dom.rightBannerMessage, 'File banner sau tối ưu vẫn phải nhỏ hơn 100 KB.', 'error');
      return;
    }
    dom.saveRightBannerButton.disabled = true;
    try {
      let imageUrl = form.existingImageUrl.value;
      let storagePath = form.existingStoragePath.value;
      if (file) {
        showMessage(dom.rightBannerMessage, 'Đang tải ảnh banner dọc đã tối ưu lên Supabase Storage...', 'info');
        const uploaded = await uploadBannerFile(file);
        imageUrl = uploaded.imageUrl;
        storagePath = uploaded.storagePath;
      }
      const payload = {
        placement: 'home_right_9_16',
        title: normalizeText(form.title.value) || 'Ưu đãi nổi bật',
        image_url: imageUrl,
        storage_path: storagePath || null,
        link_url: normalizeText(form.linkUrl.value) || null,
        sort_order: Number(form.sortOrder.value || 0),
        is_active: form.isActive.value === 'true',
        updated_at: new Date().toISOString(),
      };
      const { error } = rightBanner?.id
        ? await client.from('hero_banners').update(payload).eq('id', rightBanner.id)
        : await client.from('hero_banners').insert(payload);
      if (error) throw error;
      showMessage(dom.rightBannerMessage, 'Đã lưu banner dọc trang chủ.', 'success');
      await loadRightBanner();
    } catch (error) {
      console.warn(error);
      showMessage(dom.rightBannerMessage, 'Không thể lưu thay đổi. Vui lòng kiểm tra quyền quản trị hoặc cấu trúc dữ liệu.', 'error');
    } finally {
      dom.saveRightBannerButton.disabled = false;
    }
  };

  const deleteRightBanner = async () => {
    if (!requireAdminWriteAccess()) return;
    if (!rightBanner?.id) return;
    if (!window.confirm('Bạn có chắc muốn xoá banner này không?')) return;
    try {
      const deletingBanner = rightBanner;
      const { error } = await client.from('hero_banners').delete().eq('id', deletingBanner.id);
      if (error) throw error;
      let storageWarning = false;
      if (deletingBanner.storage_path) {
        const { error: storageError } = await client.storage.from(bannerBucketName).remove([getBannerStorageObjectPath(deletingBanner.storage_path)]);
        storageWarning = Boolean(storageError);
        if (storageError) console.warn(storageError);
      }
      fillRightBannerForm(null);
      renderRightBannerCurrent();
      showMessage(dom.rightBannerMessage, storageWarning ? 'Đã xoá banner dọc khỏi dữ liệu, nhưng chưa xoá được file trong Storage.' : 'Đã xoá banner dọc trang chủ.', storageWarning ? 'info' : 'success');
    } catch (error) {
      console.warn(error);
      showMessage(dom.rightBannerMessage, 'Không thể lưu thay đổi. Vui lòng kiểm tra quyền quản trị hoặc cấu trúc dữ liệu.', 'error');
    }
  };


  const getSpecificationCounts = (specifications = []) => ({
    groups: specifications.length,
    rows: specifications.reduce((total, group) => total + (Array.isArray(group.rows) ? group.rows.length : 0), 0),
  });

  const renderPreviewValue = (value = '') => escapeHtml(value).replace(/\n/g, '<br />');

  const updateSpecificationPreview = (specifications = [], { showEmpty = true } = {}) => {
    if (!dom.specificationsPreview || !dom.specificationsCount) return;
    const counts = getSpecificationCounts(specifications);
    dom.specificationsCount.textContent = counts.rows ? `Đã nhận diện ${counts.groups} nhóm thông số, ${counts.rows} dòng thông số.` : '';

    if (!counts.rows) {
      dom.specificationsPreview.hidden = !showEmpty;
      dom.specificationsPreview.innerHTML = showEmpty ? '<p>Chưa có thông số để xem trước.</p>' : '';
      return;
    }

    dom.specificationsPreview.hidden = false;
    const form=dom.form;
    if(form && /^Tivi /i.test(form.type.value)){
      const picks=window.AnhMinhCard.highlights({type:form.type.value,fullName:form.fullName.value,specifications});
      if(picks.length) dom.specificationsCount.textContent+=' Nổi bật: '+picks.map(([,text])=>text).join(' · ');
    }
    dom.specificationsPreview.innerHTML = specifications.map((group) => `
      <section class="admin-spec-preview__group">
        <h3>${escapeHtml(group.group)}</h3>
        <dl>
          ${(group.rows || []).map((row) => `
            <div class="admin-spec-preview__row">
              <dt>${escapeHtml(row.label)}</dt>
              <dd>${renderPreviewValue(row.value)}</dd>
            </div>`).join('')}
        </dl>
      </section>`).join('');
  };

  const clearSpecificationPreview = () => {
    if (dom.specificationsPreview) {
      dom.specificationsPreview.hidden = true;
      dom.specificationsPreview.innerHTML = '';
    }
    if (dom.specificationsCount) dom.specificationsCount.textContent = '';
  };

  const renderOverviewPreview = (overview = [], { showEmpty = true } = {}) => {
    if (!dom.overviewPreview || !dom.overviewCount) return;
    const sections = normalizeOverviewSections(overview);
    dom.overviewCount.textContent = sections.length ? `Đã nhận diện ${sections.length} mục tổng quan.` : '';

    if (!sections.length) {
      dom.overviewPreview.hidden = !showEmpty;
      dom.overviewPreview.innerHTML = showEmpty ? '<p>Chưa có nội dung tổng quan để xem trước.</p>' : '';
      return;
    }

    dom.overviewPreview.hidden = false;
    dom.overviewPreview.innerHTML = `
      <h3 class="admin-overview-preview__heading">Xem trước tổng quan</h3>
      ${sections.map((section) => `
      <section class="admin-overview-preview__section overview-preview-section overview-section">
        ${section.title ? `<h4 class="overview-preview-title overview-section-title">${escapeHtml(section.title)}</h4>` : ''}
        <div class="overview-preview-content overview-section-content">${escapeHtml(section.content || '')}</div>
      </section>`).join('')}
    `;
  };

  const clearOverviewPreview = () => {
    if (dom.overviewPreview) {
      dom.overviewPreview.hidden = true;
      dom.overviewPreview.innerHTML = '';
    }
    if (dom.overviewCount) dom.overviewCount.textContent = '';
  };

  const handleOverviewAction = ({ format = false } = {}) => {
    const textarea = getFormField('overview');
    if (!textarea) return [];
    try {
      if (!normalizeText(textarea.value)) {
        clearOverviewPreview();
        showMessage(dom.formMessage, 'Vui lòng nhập nội dung tổng quan trước.', 'error');
        textarea.focus();
        return [];
      }
      const overview = parseOverview(textarea.value);
      if (!overview.length) throw new Error('Không nhận diện được tổng quan.');
      if (format) textarea.value = stringifyOverviewForAdmin(overview);
      renderOverviewPreview(overview);
      if (format) showMessage(dom.formMessage, 'Đã tự động căn tổng quan sản phẩm.', 'success');
      return overview;
    } catch (error) {
      console.warn(error);
      showMessage(dom.formMessage, 'Không thể tự động căn tổng quan. Vui lòng kiểm tra lại nội dung nhập.', 'error');
      return null;
    }
  };

  const handleAutoFormatOverview = (event) => {
    event?.preventDefault();
    return handleOverviewAction({ format: true });
  };

  const handlePreviewOverview = (event) => {
    event?.preventDefault();
    return handleOverviewAction();
  };

  const handleSpecificationAction = ({ format = false } = {}) => {
    const textarea = dom.form?.specifications;
    if (!textarea) return [];
    try {
      const specifications = parseSpecifications(textarea.value);
      if (format) textarea.value = stringifySpecificationsForAdmin(specifications);
      updateSpecificationPreview(specifications);
      if (format) showMessage(dom.formMessage, 'Đã tự động căn thông số chi tiết.', 'success');
      return specifications;
    } catch (error) {
      console.warn(error);
      showMessage(dom.formMessage, 'Không thể tự động căn thông số. Vui lòng kiểm tra lại nội dung nhập.', 'error');
      return null;
    }
  };

  const getUniqueProductImages = (product = {}) => Array.from(new Set([product?.image, ...(Array.isArray(product?.images) ? product.images : [])].filter(Boolean)));
  const makeGalleryItem = ({ url = '', file = null, result = null, status = 'ready' } = {}) => ({
    id: `gallery-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    existingUrl: url,
    sourceFile: file,
    optimizedFile: result?.file || null,
    previewUrl: result?.file ? URL.createObjectURL(result.file) : url,
    result,
    status,
    token: 0,
  });
  const releaseGalleryItem = (item) => {
    if (item?.previewUrl && !item.existingUrl) URL.revokeObjectURL(item.previewUrl);
    item.token += 1;
  };
  const releaseProductImageStates = () => {
    releaseBannerFileState(productMainImageState);
    galleryItems.forEach(releaseGalleryItem);
    galleryItems = [];
    productGalleryProcessing.clear();
  };

  const getPromoStickerSelectValue = (product = {}) => {
    const mode = getPromoStickerMode(product.promo_sticker_mode || product.promoStickerMode);
    const customUrl = product.custom_sticker_url || product.customStickerUrl || '';
    if (mode !== 'custom') return mode;
    const matchingAsset = getStickerAssetByUrl(customUrl);
    return matchingAsset ? getStickerAssetPromoValue(matchingAsset) : 'custom';
  };

  const syncCustomStickerField = () => {
  const form = dom.form;
    if (!form?.customStickerUrl || !form?.promoStickerMode) return;
    const selectedAsset = getStickerAssetByPromoValue(form.promoStickerMode.value);
    if (selectedAsset) {
      form.customStickerUrl.value = selectedAsset.url || '';
      form.customStickerUrl.disabled = true;
      return;
    }
    form.customStickerUrl.disabled = getPromoStickerMode(form.promoStickerMode.value) !== 'custom';
  };

  const getFieldWrapper = (name = '') => document.querySelector(`[data-product-form-field="${name}"]`);
  const setFormFieldHidden = (name, hidden) => {
    const wrapper = getFieldWrapper(name);
    if (wrapper) wrapper.hidden = Boolean(hidden);
  };
  const getDefaultHomeSubcategory = () => {
    const filter = normalizeKey(activeProductTypeFilter);
    return Object.prototype.hasOwnProperty.call(HOME_PRODUCT_SUBCATEGORIES, filter) ? filter : 'may-giat';
  };
  const getHomeSizePlaceholder = (subcategory = '') => HOME_SIZE_PLACEHOLDERS[normalizeKey(subcategory)] || HOME_SIZE_PLACEHOLDERS['may-giat'];

  const updateProductFormMode = (area = currentProductArea, { isNew = false } = {}) => {
    const form = dom.form;
    if (!form) return;
    const isHome = area === 'home';
    form.dataset.productArea = isHome ? 'home' : 'tv';
    setFormFieldHidden('category', !isHome);
    setFormFieldHidden('subcategory', !isHome);
    setFormFieldHidden('capacity', !isHome);
    homeFields.hidden=!isHome;
    if(!isHome) homeFields.replaceChildren();
    form.type.closest('.admin-field').hidden=isHome;
    form.size.required=!isHome;
    form.capacityOrSize.closest('.admin-field').hidden=isHome;
    if(isHome) form.capacityOrSize.closest('.admin-field').style.display='none';
    else form.capacityOrSize.closest('.admin-field').style.removeProperty('display');
    if(!form.specifications.dataset.tvPlaceholder) form.specifications.dataset.tvPlaceholder=form.specifications.placeholder;
    if(!form.overview.dataset.tvPlaceholder) form.overview.dataset.tvPlaceholder=form.overview.placeholder;
    form.overview.placeholder=isHome?'Thiết kế\n\nCông nghệ và tiện ích':form.overview.dataset.tvPlaceholder;
    form.specifications.placeholder=isHome?'Nhóm | Tên thông số | Giá trị':form.specifications.dataset.tvPlaceholder;
    setFormFieldHidden('category-sticker', isHome);
    if (dom.sizeLabel) dom.sizeLabel.textContent = isHome ? 'Kích thước / dung tích' : 'Kích thước';
    if (form.size) form.size.placeholder = isHome ? getHomeSizePlaceholder(form.subcategory?.value || getDefaultHomeSubcategory()) : '55 inch';
    if (isHome && form.category) {
      form.category.value = HOME_PRODUCT_CATEGORY;
      if (!form.subcategory.value) form.subcategory.value = getDefaultHomeSubcategory();
      form.type.value = getHomeProductTypeFromSubcategory(form.subcategory.value) || form.type.value || 'Máy giặt';
      if (form.categoryStickerMode) form.categoryStickerMode.value = 'none';
      return;
    }
    form.category.value = 'tivi';
    form.subcategory.value = '';
    form.capacityOrSize.value = '';
    if (isNew && form.categoryStickerMode) form.categoryStickerMode.value = 'auto';
  };

  const openForm = (product = null) => {
    const formArea = product ? (isHomeProduct(product) ? 'home' : 'tv') : currentProductArea;
    editingProduct = product;
    productIdManuallyEdited = Boolean(product);
    sortOrderManuallyEdited = Boolean(product);
    removedProductImages = new Set();
    releaseProductImageStates();
    const sourceImages = product ? getUniqueProductImages(product) : [];
    currentMainImage = product?.image || sourceImages[0] || '';
    currentProductImages = sourceImages.filter((image) => image !== currentMainImage);
    galleryItems = currentProductImages.map((url) => makeGalleryItem({ url }));
    dom.form?.reset();
    if(dom.form)dom.form.dataset.referenceBaseline='';
    showMessage(dom.formMessage, '');
    clearOverviewPreview();
    clearSpecificationPreview();
    if (dom.formTitle) dom.formTitle.textContent = product
      ? 'Sửa sản phẩm'
      : (formArea === 'home' ? 'Thêm sản phẩm gia đình' : 'Thêm tivi');
    if (dom.modal) dom.modal.hidden = false;
    document.body.classList.add('admin-modal-open');
    const form = dom.form;
    if (form && !product) {
      const subcategory = formArea === 'home' ? getDefaultHomeSubcategory() : '';
      const selectedType = formArea === 'home'
        ? getHomeProductTypeFromSubcategory(subcategory)
        : (normalizeText(activeProductTypeFilter) === 'Tivi cũ' ? 'Tivi cũ' : 'Tivi mới');
      form.category.value = formArea === 'home' ? HOME_PRODUCT_CATEGORY : 'tivi';
      form.subcategory.value = subcategory;
      form.type.value = selectedType;
      form.capacityOrSize.value = '';
      form.isFeatured.value = 'false';
      if (form.boxMembership) form.boxMembership.checked = false;
      form.isActive.value = 'true';
      form.stockStatus.value = 'available';
      form.categoryStickerMode.value = formArea === 'home' ? 'none' : 'auto';
      form.promoStickerMode.value = 'none';
      form.customStickerUrl.value = '';
      form.sortOrder.value = getNextProductSortOrder(selectedType);
    }
    if (form && product) {
      form.editingOriginalId.value = product.id || '';
      form.brand.value = product.brand || '';
      form.model.value = product.model || '';
      form.fullName.value = product.full_name || product.fullName || '';
      form.category.value = product.category || (isHomeProduct(product) ? HOME_PRODUCT_CATEGORY : 'tivi');
      form.subcategory.value = product.subcategory || getHomeProductSubcategoryFromType(product.type);
      form.size.value = product.size || '';
      form.capacityOrSize.value = product.capacity_or_size || product.capacityOrSize || '';
      form.type.value = product.type || '';
      form.id.value = product.id || '';
      form.condition.value = product.condition || '';
      form.warranty.value = product.warranty || '';
      form.oldPrice.value = product.old_price || product.oldPrice || '';
      form.referenceKind.value = product.price_reference?.kind || '';
      form.referenceDate.value = product.price_reference?.checked || '';
      form.referenceUrl.value = '';
      form.dataset.referenceBaseline = referenceSignature(form);
      form.price.value = product.price || '';
      form.badge.value = product.badge || '';
      form.sortOrder.value = product.sort_order ?? getNextProductSortOrder(product.type);
      form.isFeatured.value = product.is_featured === true ? 'true' : 'false';
      if (form.boxMembership) form.boxMembership.checked = getCampaignProductIds().has(product.id);
      form.description.value = product.description || '';
      form.features.value = Array.isArray(product.features) ? product.features.join('\n') : '';
      form.overview.value = stringifyOverviewForAdmin(product.overview || []);
      renderOverviewPreview(parseOverview(form.overview.value), { showEmpty: false });
      form.specifications.value = stringifySpecificationsForAdmin(product.specifications ?? product.specificationsText ?? []);
      updateSpecificationPreview(parseSpecifications(form.specifications.value), { showEmpty: false });
      form.stockStatus.value = getProductStockStatus(product.stock_status || product.stockStatus);
      form.categoryStickerMode.value = getCategoryStickerMode(product.category_sticker_mode || product.categoryStickerMode);
      form.promoStickerMode.value = getPromoStickerSelectValue(product);
      form.customStickerUrl.value = product.custom_sticker_url || product.customStickerUrl || '';
      form.isActive.value = String(product.is_active !== false);
    }
    updateProductFormMode(formArea, { isNew: !product });
    if(formArea==='home') editHomeSpecs(form,product);
    syncCustomStickerField();
    renderExistingImages();
    renderProductMainPreview();
    renderGalleryEditor();
    setTimeout(() => form?.brand?.focus(), 0);
  };

  const closeForm = () => {
    releaseProductImageStates();
    if (dom.modal) dom.modal.hidden = true;
    document.body.classList.remove('admin-modal-open');
    editingProduct = null;
    removedProductImages = new Set();
    currentProductImages = [];
  };

  const renderExistingImages = () => {
    if (!dom.existingImages) return;
    dom.existingImages.innerHTML = currentMainImage ? `<div class="admin-existing-image-item admin-existing-image-item--main"><strong>Ảnh chính hiện tại</strong><img src="${escapeHtml(currentMainImage)}" alt="Ảnh chính sản phẩm hiện có" loading="lazy" /></div>` : 'Chưa có ảnh chính.';
  };

  const renderProductMainPreview = () => {
    const result = productMainImageState.result;
    const imageUrl = productMainImageState.previewUrl || currentMainImage;
    renderBannerPreview(dom.productMainPreview, imageUrl, 'Xem trước ảnh chính đã tối ưu');
    if (dom.productMainOptimization) renderBannerOptimization(dom.productMainOptimization, result);
  };

  const renderGalleryEditor = () => {
    if (!dom.productGalleryEditor) return;
    if (!galleryItems.length) {
      dom.productGalleryEditor.innerHTML = '<p class="admin-gallery-empty">Chưa có ảnh gallery.</p>';
      return;
    }
    dom.productGalleryEditor.innerHTML = galleryItems.map((item, index) => {
      const label = `Ảnh gallery ${index + 1}`;
      const status = item.status === 'processing' ? 'Đang tối ưu...' : item.status === 'error' ? 'Không thể đọc ảnh này.' : item.result ? `${formatBannerBytes(item.result.optimizedSize)} · đã tối ưu` : 'Ảnh hiện có';
      return `<article class="admin-gallery-item${item.status === 'processing' ? ' is-processing' : ''}" draggable="${item.status !== 'processing'}" data-gallery-item-id="${escapeHtml(item.id)}">
        <div class="admin-gallery-item__top"><strong>${String(index + 1).padStart(2, '0')}</strong><span>${escapeHtml(label)}</span></div>
        <div class="admin-gallery-item__thumb">${item.previewUrl ? `<img src="${escapeHtml(item.previewUrl)}" alt="${escapeHtml(label)}" loading="lazy" />` : '<span>Chưa có preview</span>'}</div>
        <p class="admin-gallery-item__status">${escapeHtml(status)}</p>
        <div class="admin-gallery-item__actions">
          <button type="button" class="btn btn--ghost" data-gallery-up ${index === 0 ? 'disabled' : ''} aria-label="Đưa ảnh gallery ${index + 1} lên trước" title="Đưa lên trước">←</button>
          <button type="button" class="btn btn--ghost" data-gallery-down ${index === galleryItems.length - 1 ? 'disabled' : ''} aria-label="Đưa ảnh gallery ${index + 1} xuống sau" title="Đưa xuống sau">→</button>
          <button type="button" class="btn btn--danger" data-gallery-remove aria-label="Xóa ảnh gallery ${index + 1}">Xóa</button>
        </div>
      </article>`;
    }).join('');
  };

  const removeExistingImage = (imageUrl = '') => {
    if (!requireAdminVerified()) return;
    const url = normalizeText(imageUrl);
    if (!url) return;
    if (!window.confirm('Bạn có chắc muốn xoá ảnh này khỏi sản phẩm không?')) return;
    currentProductImages = currentProductImages.filter((image) => image !== url);
    const removedItem = galleryItems.find((item) => item.existingUrl === url);
    if (removedItem) releaseGalleryItem(removedItem);
    galleryItems = galleryItems.filter((item) => item.existingUrl !== url);
    removedProductImages.add(url);
    renderExistingImages();
    renderGalleryEditor();
    showMessage(dom.formMessage, 'Đã bỏ ảnh khỏi sản phẩm. Bấm Lưu sản phẩm để lưu thay đổi.', 'info');
  };

  const validateForm = (form) => {
    const checks = [
      ['brand', 'Vui lòng nhập hãng.'],
      ['model', 'Vui lòng nhập model.'],
      ['fullName', 'Vui lòng nhập tên sản phẩm.'],
      ['size', form.dataset.productArea==='home'?'Vui lòng nhập quy cách thiết bị.':'Vui lòng chọn kích thước.'],
      ['type', 'Vui lòng chọn loại sản phẩm.'],
      ['price', 'Vui lòng nhập giá bán.'],
    ];
    for (const [name, message] of checks) {
      if (!normalizeText(form[name].value)) {
        showMessage(dom.formMessage, message, 'error');
        form[name].focus();
        return false;
      }
    }
    return true;
  };

  const uploadFile = async (file, productId) => {
    const path = `${productId}/${sanitizeFileName(file.name)}`;
    const { error } = await client.storage.from(bucketName).upload(path, file, { cacheControl: '3600', upsert: false });
    if (error) throw error;
    const { data } = client.storage.from(bucketName).getPublicUrl(path);
    return data?.publicUrl || '';
  };
  const uploadOptimizedProductFile = async (file, productId) => {
    if (!file || file.type !== 'image/webp' || file.size >= productHardLimitBytes) throw new Error('PRODUCT_NOT_READY');
    return uploadFile(file, productId);
  };

  const getProductImageProcessingError = (error) => {
    const code = String(error?.message || error || '');
    if (code === 'PRODUCT_UNSUPPORTED_TYPE' || code === 'BANNER_UNSUPPORTED_TYPE') return 'Ảnh phải là JPG, PNG hoặc WebP.';
    if (code === 'PRODUCT_INPUT_TOO_LARGE' || code === 'BANNER_INPUT_TOO_LARGE') return 'Ảnh đầu vào vượt quá giới hạn 10 MB.';
    if (code === 'PRODUCT_NOT_READY') return 'Vui lòng chờ ảnh sản phẩm tối ưu xong hoặc bỏ file lỗi trước khi lưu.';
    if (code.includes('DECODE_FAILED')) return 'Không thể đọc ảnh này. Vui lòng chọn file khác.';
    if (code.includes('TARGET_UNREACHABLE')) return 'Không thể tối ưu ảnh xuống dưới 200 KB mà vẫn giữ chất lượng hữu ích.';
    return 'Không thể tối ưu ảnh này. Vui lòng thử file khác.';
  };
  const canSaveProductImages = () => {
    if (productMainImageState.processing || productMainImageState.error) return false;
    if (productMainImageState.sourceFile && !productMainImageState.optimizedFile) return false;
    return !Array.from(productGalleryProcessing.values()).some((item) => item.status === 'processing')
      && !galleryItems.some((item) => item.sourceFile && (item.status === 'error' || !item.optimizedFile));
  };
  const syncProductSaveButton = () => {
    if (dom.saveButton) dom.saveButton.disabled = !canSaveProductImages();
  };

  const processProductMainSelection = async (file) => {
    releaseBannerFileState(productMainImageState);
    renderBannerOptimization(dom.productMainOptimization);
    renderProductMainPreview();
    if (!file) return;
    const token = productMainImageState.token;
    productMainImageState.sourceFile = file;
    productMainImageState.processing = true;
    productMainImageState.error = null;
    syncProductSaveButton();
    showMessage(dom.formMessage, 'Đang tối ưu ảnh chính...', 'info');
    try {
      const result = await optimizeProductImage(file, productImageConfigs.main);
      if (productMainImageState.token !== token) return;
      productMainImageState.result = result;
      productMainImageState.optimizedFile = result.file;
      productMainImageState.previewUrl = URL.createObjectURL(result.file);
      productMainImageState.processing = false;
      renderProductMainPreview();
      renderBannerOptimization(dom.productMainOptimization, result);
      showMessage(dom.formMessage, result.reusedOriginal ? 'Ảnh chính đã đạt chuẩn.' : 'Ảnh chính đã được tối ưu dưới 200 KB.', 'success');
    } catch (error) {
      if (productMainImageState.token !== token) return;
      productMainImageState.processing = false;
      productMainImageState.result = null;
      productMainImageState.optimizedFile = null;
      productMainImageState.error = getProductImageProcessingError(error);
      renderProductMainPreview();
      renderBannerOptimization(dom.productMainOptimization, null, productMainImageState.error);
      showMessage(dom.formMessage, productMainImageState.error, 'error');
    } finally {
      if (productMainImageState.token === token) syncProductSaveButton();
    }
  };

  const processProductGallerySelection = async (files) => {
    const validFiles = files.filter((file) => allowedBannerTypes.has(file.type) && file.size <= maxBannerFileSize);
    const invalidCount = files.length - validFiles.length;
    const newItems = validFiles.map((file) => {
      const item = makeGalleryItem({ file, status: 'processing' });
      item.sourceFile = file;
      item.error = null;
      galleryItems.push(item);
      productGalleryProcessing.set(item.id, item);
      return item;
    });
    syncProductSaveButton();
    renderGalleryEditor();
    if (invalidCount) showMessage(dom.formMessage, `${invalidCount} ảnh gallery không hợp lệ đã được bỏ qua.`, 'error');
    await Promise.all(newItems.map(async (item) => {
      const token = item.token;
      try {
        const result = await optimizeProductImage(item.sourceFile, productImageConfigs.gallery);
        if (!galleryItems.includes(item) || item.token !== token) return;
        item.result = result;
        item.optimizedFile = result.file;
        item.previewUrl = URL.createObjectURL(result.file);
        item.status = 'ready';
      } catch (error) {
        if (!galleryItems.includes(item) || item.token !== token) return;
        item.status = 'error';
        item.result = null;
        item.optimizedFile = null;
        item.error = getProductImageProcessingError(error);
      } finally {
        productGalleryProcessing.delete(item.id);
        renderGalleryEditor();
      }
    }));
    syncProductSaveButton();
  };

  const validateStickerAssetFile = (file) => {
    if (!file) return false;
    if (!allowedBannerTypes.has(file.type) || file.size > maxBannerFileSize) {
      showMessage(dom.stickerLibraryMessage || dom.formMessage, 'Sticker phải là PNG, JPG hoặc WebP và dung lượng tối đa khoảng 10MB.', 'error');
      return false;
    }
    return true;
  };

  const getNextStickerSortOrder = () => {
    const maxOrder = stickerAssets.reduce((max, asset) => {
      const value = Number(asset.sort_order);
      return Number.isFinite(value) ? Math.max(max, value) : max;
    }, 0);
    return maxOrder + 1;
  };

  const uploadStickerAssetFile = async (file) => {
    const path = `sticker-assets/${sanitizeFileName(file.name)}`;
    const { error } = await client.storage.from(bucketName).upload(path, file, { cacheControl: '3600', upsert: false });
    if (error) throw error;
    const { data } = client.storage.from(bucketName).getPublicUrl(path);
    return {
      url: data?.publicUrl || '',
      storagePath: `${bucketName}/${path}`,
    };
  };

  const handleStickerAssetUpload = async () => {
    if (!requireAdminWriteAccess()) return;
    const form = dom.form;
    if (!form) return;
    const file = form.stickerAssetFile?.files?.[0];
    if (!validateStickerAssetFile(file)) {
      form.stickerAssetFile?.focus();
      return;
    }

    const fallbackName = String(file.name || '').replace(/\.[^.]+$/, '').trim() || 'Sticker ưu đãi';
    const stickerName = normalizeText(form.stickerAssetName?.value) || fallbackName;
    dom.uploadStickerAssetButton.disabled = true;
    showMessage(dom.stickerLibraryMessage || dom.formMessage, 'Đang upload sticker vào thư viện...', 'info');

    try {
      const uploaded = await uploadStickerAssetFile(file);
      if (!uploaded.url) throw new Error('Không lấy được URL công khai của sticker.');
      const payload = {
        name: stickerName,
        url: uploaded.url,
        storage_path: uploaded.storagePath,
        sticker_type: 'promo',
        is_active: true,
        sort_order: getNextStickerSortOrder(),
        updated_at: new Date().toISOString(),
      };
      const { data, error } = await client
        .from('sticker_assets')
        .insert(payload)
        .select('id,name,url,storage_path,sticker_type,is_active,sort_order,created_at,updated_at')
        .single();
      if (error) throw error;

      await loadStickerAssets({ silent: true });
      const createdAsset = getStickerAssetByUrl(data?.url || uploaded.url) || data;
      if (createdAsset?.id && form.promoStickerMode) {
        form.promoStickerMode.value = getStickerAssetPromoValue(createdAsset);
        form.customStickerUrl.value = createdAsset.url || uploaded.url;
        syncCustomStickerField();
      }
      form.stickerAssetName.value = '';
      form.stickerAssetFile.value = '';
      showMessage(dom.stickerLibraryMessage || dom.formMessage, 'Đã upload và chọn sticker mới cho sản phẩm này.', 'success');
    } catch (error) {
      console.warn(error);
      showMessage(dom.stickerLibraryMessage || dom.formMessage, 'Không thể lưu sticker vào thư viện. Vui lòng kiểm tra quyền Storage/RLS của sticker_assets.', 'error');
    } finally {
      dom.uploadStickerAssetButton.disabled = false;
    }
  };

  const uploadImages = async (form, productId) => {
    if (!isAdminVerified) throw new Error('Bạn không có quyền thực hiện thao tác này.');
    if (form.dataset.productArea === 'home') {
      const mainFile = form.mainImage.files?.[0];
      const galleryFiles = Array.from(form.galleryImages.files || []);
      const removedImages = removedProductImages;
      let images = Array.from(new Set(currentProductImages.filter((url) => url && !removedImages.has(url))));
      if (mainFile || galleryFiles.length) showMessage(dom.formMessage, 'Đang tải ảnh lên...', 'info');
      try {
        if (mainFile) {
          const image = await uploadFile(mainFile, productId);
          images = [image, ...images.filter((url) => url !== image)];
        }
        for (const file of galleryFiles) {
          const url = await uploadFile(file, productId);
          if (url && !images.includes(url)) images.push(url);
        }
        images = Array.from(new Set(images.filter((url) => url && !removedImages.has(url))));
        return { image: images[0] || '', images };
      } catch (error) {
        console.warn(error);
        throw new Error('Không thể tải ảnh lên. Vui lòng thử lại.');
      }
    }
    const selectedMainFile = form.mainImage.files?.[0] || null;
    if (!canSaveProductImages()) throw new Error('PRODUCT_NOT_READY');
    if (selectedMainFile && (productMainImageState.sourceFile !== selectedMainFile || !productMainImageState.optimizedFile)) {
      throw new Error('PRODUCT_NOT_READY');
    }
    const mainFile = selectedMainFile ? productMainImageState.optimizedFile : null;
    const galleryEntries = galleryItems.map((item) => {
      if (item.sourceFile) {
        if (!item.optimizedFile || item.status !== 'ready') throw new Error('PRODUCT_NOT_READY');
        return { file: item.optimizedFile };
      }
      return { url: item.existingUrl };
    }).filter((entry) => entry.file || entry.url);
    const removedImages = removedProductImages;
    let images = [];
    if (!mainFile && currentMainImage && !removedImages.has(currentMainImage)) images.push(currentMainImage);
    if (mainFile || galleryEntries.some((entry) => entry.file)) showMessage(dom.formMessage, 'Đang tải ảnh lên...', 'info');
    try {
      if (mainFile) {
        const image = await uploadOptimizedProductFile(mainFile, productId);
        images = [image, ...images.filter((url) => url !== image)];
      }
      const galleryUrls = await Promise.all(galleryEntries.map((entry) => entry.file ? uploadOptimizedProductFile(entry.file, productId) : entry.url));
      galleryUrls.forEach((url) => {
        if (url && !images.includes(url) && !removedImages.has(url)) images.push(url);
      });
      images = Array.from(new Set(images.filter((url) => url && !removedImages.has(url))));
      return { image: images[0] || '', images };
    } catch (error) {
      console.warn(error);
      if (error?.message === 'PRODUCT_NOT_READY') throw error;
      throw new Error('Không thể tải ảnh lên. Vui lòng thử lại.');
    }
  };

  const commonTvSizes = ['32', '40', '43', '49', '50', '55', '58', '65', '70', '75', '85', '86', '98', '100'];
  const escapeRegExp = (value = '') => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parseSizeNumber = (sizeText = '') => {
    const text = normalizeText(sizeText);
    if (!text) return '';
    const sizeMatch = text.match(/(?:^|\b)(\d{2,3})(?:\s*(?:-|–|—)?\s*(?:inch|in)\b|\s*["”″]|\b)/i);
    return sizeMatch?.[1] || '';
  };
  const buildSizeReplacementPatterns = (oldSizeNumber = '') => {
    const oldSize = escapeRegExp(oldSizeNumber);
    if (!oldSize) return [];
    return [
      new RegExp(`\\b${oldSize}\\s*(?:-|–|—)?\\s*inch\\b`, 'gi'),
      new RegExp(`\\b${oldSize}\\s*in\\b`, 'gi'),
      new RegExp(`\\b${oldSize}\\s*["”″]`, 'gi'),
    ];
  };
  const replaceSizeText = (value = '', oldSizeNumber = '', newSizeNumber = '') => {
    if (value === null || value === undefined) return value;
    const text = String(value);
    if (!oldSizeNumber || !newSizeNumber) return text;
    return buildSizeReplacementPatterns(oldSizeNumber).reduce(
      (updated, pattern) => updated.replace(pattern, `${newSizeNumber} inch`),
      text,
    );
  };
  const replaceModelSizeNumber = (value = '', oldSizeNumber = '', newSizeNumber = '') => {
    if (value === null || value === undefined) return value;
    const text = String(value);
    if (!oldSizeNumber || !newSizeNumber) return text;
    const oldSize = escapeRegExp(oldSizeNumber);
    const modelTokenPattern = /\b(?=[A-Z0-9]*[A-Z])[A-Z0-9]+\b/g;
    const oldSizeInModelPattern = new RegExp(`(?<!\\d)${oldSize}(?!\\d)`, 'g');

    return text.replace(modelTokenPattern, (token) => {
      if (!oldSizeInModelPattern.test(token)) {
        oldSizeInModelPattern.lastIndex = 0;
        return token;
      }
      oldSizeInModelPattern.lastIndex = 0;
      return token.replace(oldSizeInModelPattern, (match, offset) => {
        const previousChar = token[offset - 1] || '';
        const nextChar = token[offset + match.length] || '';
        const hasSafePrefix = !previousChar || /[A-Z]/.test(previousChar);
        const hasSafeSuffix = /[A-Z]/.test(nextChar);
        return hasSafePrefix && hasSafeSuffix ? newSizeNumber : match;
      });
    });
  };
  const replaceSizeAndModelEverywhere = (value, oldSizeNumber = '', newSizeNumber = '') => {
    if (Array.isArray(value)) return value.map((item) => replaceSizeAndModelEverywhere(item, oldSizeNumber, newSizeNumber));
    if (value && typeof value === 'object') {
      return Object.fromEntries(Object.entries(value).map(([key, item]) => {
        if (['price', 'old_price', 'oldPrice', 'image', 'images'].includes(key)) return [key, item];
        return [key, replaceSizeAndModelEverywhere(item, oldSizeNumber, newSizeNumber)];
      }));
    }
    if (typeof value === 'string') {
      return replaceModelSizeNumber(replaceSizeText(value, oldSizeNumber, newSizeNumber), oldSizeNumber, newSizeNumber);
    }
    return value;
  };
  const deepCloneProduct = (value) => {
    if (typeof structuredClone === 'function') return structuredClone(value);
    return JSON.parse(JSON.stringify(value));
  };
  const getModelSizeNumber = (value = '') => {
    const text = normalizeText(value);
    const tokens = text.match(/\b(?=[A-Z0-9]*[A-Z])[A-Z0-9]+\b/g) || [];
    for (const token of tokens) {
      for (const size of commonTvSizes) {
        const matches = Array.from(token.matchAll(new RegExp(`(?<!\\d)${escapeRegExp(size)}(?!\\d)`, 'g')));
        const hasSafeMatch = matches.some((match) => {
          const previousChar = token[match.index - 1] || '';
          const nextChar = token[match.index + size.length] || '';
          return (!previousChar || /[A-Z]/.test(previousChar)) && /[A-Z]/.test(nextChar);
        });
        if (hasSafeMatch) return size;
      }
    }
    return '';
  };
  const detectProductSizeNumber = (product = {}) => {
    const fields = [product.size, product.full_name || product.fullName, product.model, product.id, product.description, serializeSearchValue(product.specifications)];
    for (const field of fields) {
      const number = parseSizeNumber(field) || getModelSizeNumber(field);
      if (number && commonTvSizes.includes(number)) return number;
    }
    return '';
  };
  const normalizeDuplicateSizeText = (sizeText = '') => {
    const sizeNumber = parseSizeNumber(sizeText);
    return sizeNumber ? `${sizeNumber} inch` : normalizeText(sizeText);
  };
  const generateUniqueProductId = (brand = '', model = '', size = '') => {
    const baseId = generateProductId(brand, model, size) || `san-pham-${Date.now()}`;
    const existingIds = new Set(products.map((product) => product.id));
    if (!existingIds.has(baseId)) return baseId;
    const copyId = `${baseId}-copy`;
    if (!existingIds.has(copyId)) return copyId;
    let suffix = 2;
    while (existingIds.has(`${baseId}-${suffix}`)) suffix += 1;
    return `${baseId}-${suffix}`;
  };
  const getDuplicateSize = (form) => {
    const selectedSize = normalizeText(form.duplicateSize.value);
    return selectedSize === 'custom' ? normalizeText(form.duplicateCustomSize.value) : selectedSize;
  };
  const openDuplicateModal = (product) => {
    duplicatingProduct = product;
    dom.duplicateForm?.reset();
    showMessage(dom.duplicateMessage, '');
    if (dom.duplicateSource) dom.duplicateSource.textContent = `Sản phẩm gốc: ${[product.brand, product.model, product.size].filter(Boolean).join(' · ')}`;
    if (dom.duplicateForm?.duplicateCustomSize) dom.duplicateForm.duplicateCustomSize.disabled = true;
    if (dom.duplicateModal) dom.duplicateModal.hidden = false;
    document.body.classList.add('admin-modal-open');
    setTimeout(() => dom.duplicateForm?.duplicateSize?.focus(), 0);
  };
  const closeDuplicateModal = () => {
    if (dom.duplicateModal) dom.duplicateModal.hidden = true;
    document.body.classList.remove('admin-modal-open');
    duplicatingProduct = null;
  };
  const buildDuplicatedProduct = (source, newSize, newPrice, newOldPrice) => {
    const oldSizeNumber = detectProductSizeNumber(source);
    const newSizeNumber = parseSizeNumber(newSize);
    const normalizedNewSize = normalizeDuplicateSizeText(newSize);
    const duplicate = replaceSizeAndModelEverywhere(deepCloneProduct(source), oldSizeNumber, newSizeNumber);
    duplicate.size = normalizedNewSize;
    duplicate.model = replaceModelSizeNumber(duplicate.model || source.model || '', oldSizeNumber, newSizeNumber);
    duplicate.id = generateUniqueProductId(duplicate.brand, duplicate.model, normalizedNewSize);
    duplicate.price = newPrice;
    duplicate.old_price = newOldPrice || '';
    delete duplicate.price_reference;
    delete duplicate.price_updated_at;
    duplicate.image = source.image || '';
    duplicate.images = Array.isArray(source.images) ? [...source.images] : [];
    duplicate.stock_status = 'available';
    duplicate.is_active = false;
    duplicate.is_featured = false;
    duplicate.sort_order = getNextProductSortOrder(duplicate.type || source.type);
    duplicate.created_at = undefined;
    duplicate.updated_at = new Date().toISOString();
    return Object.fromEntries(Object.entries(duplicate).filter(([, value]) => value !== undefined));
  };
  const handleDuplicateSave = async (event) => {
    event.preventDefault();
    if (!requireAdminWriteAccess()) return;
    if (!duplicatingProduct || !dom.duplicateForm) return;
    const form = dom.duplicateForm;
    const newSize = normalizeDuplicateSizeText(getDuplicateSize(form));
    const newSizeNumber = parseSizeNumber(newSize);
    const newPrice = normalizeText(form.duplicatePrice.value);
    const newOldPrice = normalizeText(form.duplicateOldPrice.value);
    if (!newSize || !newSizeNumber) {
      showMessage(dom.duplicateMessage, 'Vui lòng chọn hoặc nhập kích thước mới hợp lệ.', 'error');
      (form.duplicateSize.value === 'custom' ? form.duplicateCustomSize : form.duplicateSize).focus();
      return;
    }
    if (!newPrice) {
      showMessage(dom.duplicateMessage, 'Vui lòng nhập giá bán mới thủ công.', 'error');
      form.duplicatePrice.focus();
      return;
    }
    dom.createDuplicateButton.disabled = true;
    try {
      const duplicate = buildDuplicatedProduct(duplicatingProduct, newSize, newPrice, newOldPrice);
      const result = await saveProductRecord(duplicate);
      closeDuplicateModal();
      showMessage(dom.adminMessage, result.usedFallback ? 'Đã nhân bản sản phẩm. Hệ thống đã bỏ qua cột trạng thái kho vì Supabase chưa có cột này.' : 'Đã nhân bản sản phẩm. Vui lòng kiểm tra lại thông tin, kích thước, khối lượng và giá trước khi bật hiển thị.', 'success');
      await loadProducts();
      const createdProduct = products.find((product) => product.id === duplicate.id) || duplicate;
      openForm(createdProduct);
      showMessage(dom.formMessage, 'Đã nhân bản sản phẩm. Vui lòng kiểm tra lại kích thước, khối lượng và thông số lắp đặt cho size mới.', 'info');
    } catch (error) {
      console.warn(error);
      showMessage(dom.duplicateMessage, 'Không thể lưu thay đổi. Vui lòng kiểm tra quyền quản trị hoặc cấu trúc dữ liệu.', 'error');
    } finally {
      dom.createDuplicateButton.disabled = false;
    }
  };

  const getParsedOverviewForSave = (form) => {
    try {
      const overview = parseOverview(form.overview.value);
      renderOverviewPreview(overview, { showEmpty: false });
      return overview;
    } catch (error) {
      console.warn(error);
      throw new Error('Không thể tự động căn tổng quan. Vui lòng kiểm tra lại nội dung nhập.');
    }
  };

  const getParsedSpecificationsForSave = (form) => {
    try {
      const specifications = parseSpecifications(form.specifications.value);
      updateSpecificationPreview(specifications, { showEmpty: false });
      return specifications;
    } catch (error) {
      console.warn(error);
      throw new Error('Không thể tự động căn thông số. Vui lòng kiểm tra lại nội dung nhập.');
    }
  };

  const referenceSignature = form => JSON.stringify([form.oldPrice.value,form.referenceKind.value,form.referenceDate.value,form.referenceUrl.value]);
  const buildProduct = (form, imageData) => {
    const selectedStickerAsset = getStickerAssetByPromoValue(form.promoStickerMode?.value);
    const promoStickerMode = getPromoStickerMode(form.promoStickerMode?.value);
    const customStickerUrl = selectedStickerAsset?.url || normalizeText(form.customStickerUrl?.value);
    const subcategory = normalizeKey(form.subcategory?.value);
    const type = normalizeText(form.type.value);
    const isHomePayload = Boolean(subcategory) || normalizeKey(form.category?.value) === HOME_PRODUCT_CATEGORY || HOME_PRODUCT_TYPES.has(normalizeKey(type));
    const capacityOrSize = normalizeText(form.capacityOrSize?.value) || normalizeText(form.size.value);
    const product = {
      id: normalizeText(form.id.value) || generateProductId(form.brand.value, form.model.value, form.size.value),
      brand: normalizeText(form.brand.value),
      model: normalizeText(form.model.value),
      full_name: normalizeText(form.fullName.value),
      size: normalizeText(form.size.value),
      type,
      condition: normalizeText(form.condition.value),
      warranty: normalizeText(form.warranty.value),
      old_price: normalizeText(form.oldPrice.value),
      price: normalizeText(form.price.value),
      badge: normalizeText(form.badge.value),
      description: normalizeText(form.description.value),
      features: parseLines(form.features.value),
      overview: getParsedOverviewForSave(form),
      specifications: getParsedSpecificationsForSave(form),
      image: imageData.image || '',
      images: imageData.images || [],
      stock_status: getProductStockStatus(form.stockStatus?.value),
      promo_sticker_mode: promoStickerMode,
      custom_sticker_url: promoStickerMode === 'custom' ? customStickerUrl || null : null,
      is_featured: form.isFeatured.value === 'true',
      is_active: form.isActive.value === 'true',
      sort_order: Number(form.sortOrder.value || 0),
      updated_at: new Date().toISOString(),
    };
    if (isHomePayload) {
      product.category = HOME_PRODUCT_CATEGORY;
      product.subcategory = subcategory || getHomeProductSubcategoryFromType(type) || null;
      product.capacity_or_size = capacityOrSize;
      if(editingProduct){
        if(form.specifications.value===stringifySpecificationsForAdmin(editingProduct.specifications||[])) product.specifications=editingProduct.specifications;
        if(form.overview.value===stringifyOverviewForAdmin(editingProduct.overview||[])) product.overview=editingProduct.overview;
      }
      mergeHomeSpecs(form,product);
    } else {
      product.category_sticker_mode = getCategoryStickerMode(form.categoryStickerMode?.value);
    }
    if (form.dataset.referenceBaseline===referenceSignature(form)) {
      // A normal edit must not resurrect a stale reference or require its private evidence.
      delete product.old_price;
    } else if (form.referenceKind.value && product.old_price) {
      const kind=form.referenceKind.value;
      const amount=window.AnhMinhCard.priceAmount(product.old_price);
      const sale=window.AnhMinhCard.priceAmount(product.price);
      const source=form.referenceUrl.value.trim();
      const checked=kind==='store'?new Date(Date.now()+7*3600000).toISOString().slice(0,10):form.referenceDate.value;
      if (!amount || !sale || amount<=sale || !window.AnhMinhCard.reference({...product,price_reference:{kind,checked}}))
        throw new Error('Giá tham chiếu phải cao hơn giá bán và có ngày kiểm chứng trong 30 ngày qua.');
      if (kind==='market'&&!/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}\/[^\s?#@<>]+$/i.test(source))
        throw new Error('Cần đường dẫn HTTPS đến sản phẩm niêm yết, không kèm tham số.');
      product.price_reference={kind,checked,model:product.model,amount,...(kind==='market'?{source}:{})};
    } else {
      product.price_reference=null;
    }
    return product;
  };

  const saveProductRecord = async (payload, originalId = '') => {
    const isUpdate = Boolean(originalId);
    const request = isUpdate
      ? client.from('products').update(payload).eq('id', originalId)
      : client.from('products').insert(payload);
    let { error } = await request;
    if (!error) return { usedFallback: false };
    const canRetryWithoutStockStatus = payload?.stock_status !== undefined && shouldRetryWithoutStockStatus(error);
    const canRetryWithoutHomeProductFields = !canRetryWithoutStockStatus && shouldRetryWithoutHomeProductFields(error);
    if (!payload || (!canRetryWithoutStockStatus && !canRetryWithoutHomeProductFields)) throw error;
    const fallbackPayload = { ...payload };
    if (canRetryWithoutStockStatus) delete fallbackPayload.stock_status;
    if (canRetryWithoutHomeProductFields && payload.category===HOME_PRODUCT_CATEGORY) throw error;
    if (canRetryWithoutHomeProductFields) {
      delete fallbackPayload.category;
      delete fallbackPayload.subcategory;
      delete fallbackPayload.capacity_or_size;
    }
    const fallbackRequest = isUpdate
      ? client.from('products').update(fallbackPayload).eq('id', originalId)
      : client.from('products').insert(fallbackPayload);
    const fallbackResult = await fallbackRequest;
    if (fallbackResult.error) throw fallbackResult.error;
    return { usedFallback: true, missingHomeProductFields: canRetryWithoutHomeProductFields };
  };

  const handleSave = async (event) => {
    event.preventDefault();
    if (!requireAdminWriteAccess()) return;
    const form = dom.form;
    if(form?.dataset.productArea==='home'){
      const selected=homeFields.querySelector('select')?.value;
      if(!selected){
        showMessage(dom.formMessage,'Vui lòng chọn loại thiết bị.','error');
        homeFields.querySelector('select')?.focus();
        return;
      }
      const key=homeData.fields[selected]?.[0];
      const field=Array.from(homeFields.querySelectorAll('input')).find(input=>input.dataset.spec===key);
      if(field?.value && homeData.units[key]) {
        if(!homeData.quantity(field.value,homeData.units[key])){
          showMessage(dom.formMessage,'Kiểm tra đơn vị '+homeData.units[key]+' của '+key+'.','error');
          return;
        }
        if(field.value!==field.defaultValue) form.size.value=form.capacityOrSize.value=field.value.trim();
      }
      if(!form.size.value) form.size.value=form.capacityOrSize.value;
    }
    if (!form || !validateForm(form)) return;
    const productId = normalizeText(form.id.value) || generateProductId(form.brand.value, form.model.value, form.size.value);
    form.id.value = productId;
    dom.saveButton.disabled = true;
    try {
      if (!editingProduct || editingProduct.id !== productId) {
        const { data: existing, error: existingError } = await client.from('products').select('id').eq('id', productId).maybeSingle();
        if (existingError) throw existingError;
        if (existing) {
          showMessage(dom.formMessage, 'Mã sản phẩm đã tồn tại. Vui lòng đổi model hoặc mã sản phẩm.', 'error');
          return;
        }
      }
      const imageData = await uploadImages(form, productId);
      const product = buildProduct(form, imageData);
      const result = await saveProductRecord(product, editingProduct?.id || '');
      await syncProductCampaignMembership(product.id, Boolean(form.boxMembership?.checked));
      showMessage(dom.adminMessage, result.missingHomeProductFields ? 'Đã lưu sản phẩm bằng chế độ tương thích. Cần chạy SQL draft cột Sản phẩm gia đình để lưu nhóm/danh mục con đầy đủ.' : (result.usedFallback ? 'Đã lưu sản phẩm thành công. Cột trạng thái kho chưa có trên Supabase nên hệ thống đã lưu chế độ tương thích.' : 'Đã lưu sản phẩm thành công.'), 'success');
      await loadProducts();
      closeForm();
    } catch (error) {
      console.warn(error);
      showMessage(dom.formMessage, error?.message === 'PRODUCT_NOT_READY'
        ? getProductImageProcessingError(error)
        : 'Không thể lưu thay đổi. Vui lòng kiểm tra quyền quản trị hoặc cấu trúc dữ liệu.', 'error');
    } finally {
      syncProductSaveButton();
    }
  };

  const toggleProduct = async (product) => {
    if (!requireAdminWriteAccess()) return;
    try {
      const { error } = await client.from('products').update({ is_active: !product.is_active, updated_at: new Date().toISOString() }).eq('id', product.id);
      if (error) throw error;
      await loadProducts();
    } catch (error) {
      console.warn(error);
      showMessage(dom.adminMessage, 'Không thể lưu thay đổi. Vui lòng kiểm tra quyền quản trị hoặc cấu trúc dữ liệu.', 'error');
    }
  };

  const deleteProduct = async (product) => {
    if (!requireAdminWriteAccess()) return;
    const productName = [product.full_name || product.fullName, product.model].filter(Boolean).join(' / ') || product.id || 'sản phẩm này';
    if (!window.confirm(`Bạn có chắc muốn xoá sản phẩm "${productName}" không?`)) return;
    try {
      const { error } = await client.from('products').delete().eq('id', product.id);
      if (error) throw error;
      await loadProducts();
    } catch (error) {
      console.warn(error);
      showMessage(dom.adminMessage, 'Không thể lưu thay đổi. Vui lòng kiểm tra quyền quản trị hoặc cấu trúc dữ liệu.', 'error');
    }
  };

  const recheckVerifiedAdminRole = async () => {
    if (!isAdminVerified || isRoleRecheckPending) return;
    isRoleRecheckPending = true;
    try {
      const user = await getVerifiedAdminUser();
      if (!user) {
        await endAdminSession(GENERIC_LOGIN_ERROR);
        return;
      }
      const pinStatus = await getSecondaryPinStatus();
      if (!pinStatus.verified) {
        clearAdminState();
        showPinOnly(user, pinStatus.status === 429 ? PIN_LOCKED_MESSAGE : '', pinStatus.status === 429 ? 'error' : '');
        return;
      }
      updateAdminStatus(user);
    } catch {
      await endAdminSession(GENERIC_LOGIN_ERROR);
    } finally {
      isRoleRecheckPending = false;
    }
  };

  const attachAuthStateListener = () => {
    if (authStateListenerAttached || !client?.auth?.onAuthStateChange) return;
    client.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        handleSignedOut();
        return;
      }
      if (event === 'INITIAL_SESSION' || event === 'SIGNED_IN') return;
      if (event === 'TOKEN_REFRESHED') {
        window.setTimeout(() => {
          if (isAdminVerified) void recheckVerifiedAdminRole();
          else void restoreAuthenticatedAdminSession();
        }, 0);
      }
    });
    authStateListenerAttached = true;
  };

  const syncHomeProductFormFields = () => {
    const form = dom.form;
    if (!form) return;
    const subcategory = normalizeKey(form.subcategory?.value);
    const homeType = getHomeProductTypeFromSubcategory(subcategory);
    if (homeType) {
      form.category.value = HOME_PRODUCT_CATEGORY;
      form.type.value = homeType;
      updateProductFormMode('home');
      return;
    }
    if (normalizeKey(form.category?.value) !== HOME_PRODUCT_CATEGORY) {
      form.subcategory.value = '';
      updateProductFormMode('tv');
      return;
    }
    updateProductFormMode('home');
  };
  const init = () => {
    clearAdminState();
    showMessage(dom.loginMessage, '');
    if (isLocalAdminPreview) {
      isAdminVerified = true;
      showDashboard({ email: 'Chế độ thiết kế' });
      resetIdleTimer();
      void loadAdminData();
      return;
    }
    showLoginOnly();
    if (!requireSupabase()) return;
    attachAuthStateListener();
    void restoreAuthenticatedAdminSession();
  };
  const toggleCampaignProduct = async (product) => {
    try {
      await syncProductCampaignMembership(product.id, !getCampaignProductIds().has(product.id));
      renderProducts();
      renderCampaign();
    } catch (error) {
      console.warn(error);
      showMessage(dom.adminMessage, 'Không thể cập nhật membership Box.', 'error');
    }
  };

  dom.loginForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (isLoginRequestPending || !requireSupabase()) return;
    const emailInput = dom.loginForm.elements.namedItem('email');
    const passwordInput = dom.loginForm.elements.namedItem('password');
    isLoginRequestPending = true;
    showMessage(dom.loginMessage, 'Đang đăng nhập...', 'info');
    dom.loginButton.disabled = true;
    dom.loginButton.setAttribute('aria-busy', 'true');
    try {
      clearAdminState();
      showLoginOnly({ clearPassword: false });
      const { error } = await client.auth.signInWithPassword({
        email: normalizeText(emailInput?.value || ''),
        password: passwordInput?.value || '',
      });
      if (error) throw new Error('PASSWORD_SIGN_IN_FAILED');
      clearLoginPassword();
      if (!(await activateDashboardAfterPasswordSignIn())) throw new Error('ADMIN_ROLE_REQUIRED');
      showMessage(dom.loginMessage, '');
    } catch {
      await endAdminSession(GENERIC_LOGIN_ERROR);
    } finally {
      clearLoginPassword();
      isLoginRequestPending = false;
      dom.loginButton.disabled = false;
      dom.loginButton.removeAttribute('aria-busy');
    }
  });

  dom.pinInput?.addEventListener('input', () => {
    const digits = dom.pinInput.value.replace(/\D/g, '').slice(0, 6);
    if (dom.pinInput.value !== digits) dom.pinInput.value = digits;
  });

  dom.pinForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (isPinRequestPending || !pendingAdminUser || !requireSupabase()) return;
    isPinRequestPending = true;
    dom.pinButton.disabled = true;
    dom.pinButton.setAttribute('aria-busy', 'true');
    showMessage(dom.pinMessage, 'Đang xác minh...', 'info');
    try {
      const pin = dom.pinInput?.value || '';
      const result = await invokeAdminPin('verify', pin);
      clearPinInput();
      if (!result.error && result.data?.verified === true) {
        await unlockAdminDashboard(pendingAdminUser);
        return;
      }
      if (result.status === 401) {
        await endAdminSession(GENERIC_LOGIN_ERROR);
        return;
      }
      showPinOnly(
        pendingAdminUser,
        result.status === 429 ? PIN_LOCKED_MESSAGE : result.status === 403 ? PIN_INVALID_MESSAGE : PIN_UNAVAILABLE_MESSAGE,
        'error',
      );
    } catch {
      showPinOnly(pendingAdminUser, PIN_UNAVAILABLE_MESSAGE, 'error');
    } finally {
      isPinRequestPending = false;
      dom.pinButton.disabled = false;
      dom.pinButton.removeAttribute('aria-busy');
      dom.pinInput?.focus();
    }
  });

  dom.pinLogoutButton?.addEventListener('click', async () => {
    await endAdminSession();
  });

  dom.logoutButton?.addEventListener('click', async () => {
    await endAdminSession();
  });
  dom.openFormButton?.addEventListener('click', () => openForm());
  window.addEventListener('pagehide', () => closeAuthenticator?.());
  window.addEventListener('pageshow', (event) => {
    if (event.persisted && isAdminVerified && activeAdminTab === 'ai-import') setupAuthenticator();
  });
  dom.adminTabs?.forEach((button) => button.addEventListener('click', () => setAdminTab(button.dataset.adminTab || 'tv-products')));
  dom.openCampaignPicker?.addEventListener('click', openCampaignPicker);
  document.querySelectorAll('[data-close-campaign-picker]').forEach((button) => button.addEventListener('click', closeCampaignPicker));
  dom.boxSelectorList?.addEventListener('change', (event) => {
    const selector = event.target.closest('[data-active-box-key]');
    if (selector) void setActiveFeaturedBoxKey(selector.dataset.activeBoxKey || '');
  });
  dom.boxSelectorList?.addEventListener('click', (event) => {
    const manage = event.target.closest('[data-manage-box]');
    if (manage) { event.preventDefault(); event.stopPropagation(); void setManagedBoxKey(manage.dataset.manageBox || ''); }
  });
  dom.campaignSearch?.addEventListener('input', (event) => { campaignSearchTerm = event.target.value || ''; renderCampaign(); });
  dom.campaignList?.addEventListener('click', (event) => {
    const add = event.target.closest('[data-campaign-add]');
    const remove = event.target.closest('[data-campaign-remove]');
    if (add) void addCampaignProduct(add.dataset.campaignAdd).catch((error) => reportCampaignBatchFailure(error, 'thêm sản phẩm vào'));
    if (remove) void removeCampaignProduct(remove.dataset.campaignRemove).catch((error) => reportCampaignBatchFailure(error, 'bỏ sản phẩm khỏi'));
    if (event.target.closest('[data-bulk-campaign-current-remove]')) void removeCampaignProducts([...selectedCampaignProductIds]).catch((error) => reportCampaignBatchFailure(error, 'bỏ sản phẩm khỏi'));
    if (event.target.closest('[data-clear-campaign-selection]')) { selectedCampaignProductIds.clear(); renderCampaign(); }
  });
  dom.campaignList?.addEventListener('change', (event) => {
    const checkbox = event.target.closest('[data-campaign-select]');
    const selectAll = event.target.closest('[data-campaign-select-all]');
    if (checkbox) {
      checkbox.checked ? selectedCampaignProductIds.add(checkbox.dataset.campaignSelect) : selectedCampaignProductIds.delete(checkbox.dataset.campaignSelect);
      renderCampaign();
    }
    if (selectAll) {
      const term = normalizeSearchText(campaignSearchTerm);
      const visibleIds = campaignItems.map(getCampaignProduct).filter((product) => product && (!term || normalizeSearchText([product.brand, product.model, product.full_name || product.fullName].join(' ')).includes(term))).map((product) => product.id);
      visibleIds.forEach((id) => selectAll.checked ? selectedCampaignProductIds.add(id) : selectedCampaignProductIds.delete(id));
      renderCampaign();
    }
  });
  dom.campaignList?.addEventListener('pointerdown', (event) => { if (event.target.closest('[data-campaign-select], [data-campaign-select-all]')) event.stopPropagation(); });
  dom.campaignList?.addEventListener('dragstart', (event) => {
    if (isCampaignOperationPending) return;
    const row = event.target.closest('[data-campaign-product-id]');
    if (row) event.dataTransfer.setData('text/plain', row.dataset.campaignProductId);
  });
  dom.campaignList?.addEventListener('dragover', (event) => { if (event.target.closest('[data-campaign-product-id]')) event.preventDefault(); });
  dom.campaignList?.addEventListener('drop', async (event) => {
    const target = event.target.closest('[data-campaign-product-id]');
    const fromId = event.dataTransfer.getData('text/plain');
    if (!target || !fromId || fromId === target.dataset.campaignProductId) return;
    const from = campaignItems.findIndex((item) => item.product_id === fromId);
    const to = campaignItems.findIndex((item) => item.product_id === target.dataset.campaignProductId);
    if (from < 0 || to < 0) return;
    const [item] = campaignItems.splice(from, 1); campaignItems.splice(to, 0, item);
    try { await runCampaignOperation(async () => { await saveCampaignItems(); showMessage(dom.campaignMessage, 'Đã cập nhật thứ tự Box.', 'success'); }); } catch (error) { console.warn(error); showMessage(dom.campaignMessage, 'Không thể cập nhật thứ tự Box.', 'error'); }
  });
  dom.campaignPickerSearch?.addEventListener('input', (event) => { campaignPickerSearchTerm = event.target.value || ''; renderCampaignPicker(); });
  dom.campaignPickerFilters?.forEach((button) => button.addEventListener('click', () => { campaignPickerFilter = button.dataset.campaignPickerFilter || 'all'; renderCampaignPicker(); }));
  dom.campaignPickerList?.addEventListener('change', (event) => {
    const checkbox = event.target.closest('[data-campaign-picker-select]');
    if (!checkbox) return;
    checkbox.checked ? campaignPickerSelectedIds.add(checkbox.dataset.campaignPickerSelect) : campaignPickerSelectedIds.delete(checkbox.dataset.campaignPickerSelect);
    renderCampaignPicker();
  });
  dom.campaignPickerSelectAll?.addEventListener('change', () => {
    const campaignIds = getCampaignProductIds();
    const visibleIds = getCampaignPickerProducts().filter((product) => !campaignIds.has(product.id)).map((product) => product.id);
    visibleIds.forEach((id) => dom.campaignPickerSelectAll.checked ? campaignPickerSelectedIds.add(id) : campaignPickerSelectedIds.delete(id));
    renderCampaignPicker();
  });
  dom.campaignPickerAdd?.addEventListener('click', async () => {
    try {
      const result = await addCampaignProducts([...campaignPickerSelectedIds]);
      if (result?.added || result?.skipped) closeCampaignPicker();
    } catch (error) { reportCampaignBatchFailure(error, 'thêm sản phẩm vào'); }
  });
  dom.productAreaTabs?.forEach((button) => button.addEventListener('click', () => {
    const area = button.dataset.productArea === 'home' ? 'home' : 'tv';
    setAdminTab(area === 'home' ? 'home-products' : 'tv-products');
  }));
  dom.productTypeFilters?.forEach((button) => button.addEventListener('click', () => setProductTypeFilter(button.dataset.adminProductTypeFilter || 'all')));
  dom.openBannerFormButton?.addEventListener('click', () => openBannerForm());
  dom.cancelBannerFormButton?.addEventListener('click', closeBannerForm);
  dom.bannerForm?.addEventListener('submit', handleBannerSave);
  dom.rightBannerForm?.addEventListener('submit', handleRightBannerSave);
  dom.deleteRightBannerButton?.addEventListener('click', deleteRightBanner);
  dom.bannerForm?.bannerImage?.addEventListener('change', () => {
    const file = dom.bannerForm.bannerImage.files?.[0];
    if (file && !validateBannerFile(file)) {
      dom.bannerForm.bannerImage.value = '';
      releaseBannerFileState(mainBannerFileState);
      renderBannerPreview(dom.bannerPreview);
      renderBannerOptimization(dom.bannerOptimization);
      if (dom.saveBannerButton) dom.saveBannerButton.disabled = false;
      return;
    }
    void processBannerSelection({
      file,
      state: mainBannerFileState,
      messageNode: dom.bannerMessage,
      previewNode: dom.bannerPreview,
      optimizationNode: dom.bannerOptimization,
      saveButton: dom.saveBannerButton,
      config: bannerConfigs.main,
    });
  });
  dom.rightBannerForm?.bannerImage?.addEventListener('change', () => {
    const file = dom.rightBannerForm.bannerImage.files?.[0];
    if (file && !validateRightBannerFile(file)) {
      dom.rightBannerForm.bannerImage.value = '';
      releaseBannerFileState(rightBannerFileState);
      renderRightBannerPreview(dom.rightBannerForm.existingImageUrl.value);
      renderBannerOptimization(dom.rightBannerOptimization);
      if (dom.saveRightBannerButton) dom.saveRightBannerButton.disabled = false;
      return;
    }
    if (!file) {
      releaseBannerFileState(rightBannerFileState);
      renderRightBannerPreview(dom.rightBannerForm.existingImageUrl.value);
      renderBannerOptimization(dom.rightBannerOptimization);
      if (dom.saveRightBannerButton) dom.saveRightBannerButton.disabled = false;
      return;
    }
    void processBannerSelection({
      file,
      state: rightBannerFileState,
      messageNode: dom.rightBannerMessage,
      previewNode: dom.rightBannerPreview,
      optimizationNode: dom.rightBannerOptimization,
      saveButton: dom.saveRightBannerButton,
      config: bannerConfigs.vertical,
      vertical: true,
    });
  });
  dom.miniBannerSlots?.forEach((slot) => {
    const slotName = slot.dataset.miniBannerSlot;
    const state = miniBannerFileStates.get(slotName);
    const input = slot.querySelector('[data-mini-banner-input]');
    const messageNode = slot.querySelector('[data-mini-banner-message]');
    const previewNode = slot.querySelector('[data-mini-banner-preview]');
    const optimizationNode = slot.querySelector('[data-mini-banner-optimization]');
    const clearButton = slot.querySelector('[data-clear-mini-banner]');
    input?.addEventListener('change', () => {
      const file = input.files?.[0];
      if (file && !validateMiniBannerFile(file, messageNode)) {
        resetMiniBannerSlot(slot);
        showMessage(messageNode, 'File không hợp lệ. Vui lòng chọn JPG, PNG hoặc WebP dưới 10MB.', 'error');
        return;
      }
      if (!file) {
        resetMiniBannerSlot(slot);
        return;
      }
      void processBannerSelection({
        file,
        state,
        messageNode,
        previewNode,
        optimizationNode,
        config: bannerConfigs.mini,
        readyMessage: 'Đã tối ưu ảnh mini, file sẵn sàng để upload lên Supabase.',
        reusedMessage: 'Ảnh mini đã đạt chuẩn, sẵn sàng để lưu lên Supabase.',
      });
    });
    clearButton?.addEventListener('click', () => resetMiniBannerSlot(slot));
    slot.querySelector('[data-save-mini-banner]')?.addEventListener('click', () => handleMiniBannerSave(slot));
  });
  dom.form?.mainImage?.addEventListener('change', () => {
    if (dom.form.dataset.productArea === 'home') return;
    const file = dom.form.mainImage.files?.[0];
    if (!file || !allowedBannerTypes.has(file.type) || file.size > maxBannerFileSize) {
      dom.form.mainImage.value = '';
      releaseBannerFileState(productMainImageState);
      renderProductMainPreview();
      syncProductSaveButton();
      if (file) showMessage(dom.formMessage, 'Ảnh chính phải là JPG, PNG hoặc WebP và dung lượng tối đa khoảng 10MB.', 'error');
      return;
    }
    void processProductMainSelection(file);
  });
  dom.form?.galleryImages?.addEventListener('change', () => {
    if (dom.form.dataset.productArea === 'home') return;
    const files = Array.from(dom.form.galleryImages.files || []);
    if (!files.length) return;
    void processProductGallerySelection(files);
  });
  dom.productGalleryEditor?.addEventListener('click', (event) => {
    const button = event.target.closest('[data-gallery-up], [data-gallery-down], [data-gallery-remove]');
    if (!button) return;
    const itemNode = button.closest('[data-gallery-item-id]');
    const index = galleryItems.findIndex((item) => item.id === itemNode?.dataset.galleryItemId);
    if (index < 0) return;
    if (button.hasAttribute('data-gallery-remove')) {
      releaseGalleryItem(galleryItems[index]);
      galleryItems.splice(index, 1);
    } else {
      const direction = button.hasAttribute('data-gallery-up') ? -1 : 1;
      const nextIndex = index + direction;
      if (nextIndex < 0 || nextIndex >= galleryItems.length) return;
      [galleryItems[index], galleryItems[nextIndex]] = [galleryItems[nextIndex], galleryItems[index]];
    }
    renderGalleryEditor();
  });
  dom.productGalleryEditor?.addEventListener('dragstart', (event) => {
    const itemNode = event.target.closest('[data-gallery-item-id]');
    if (!itemNode) return;
    galleryDragId = itemNode.dataset.galleryItemId || '';
    itemNode.classList.add('is-dragging');
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', galleryDragId);
  });
  dom.productGalleryEditor?.addEventListener('dragover', (event) => {
    if (!galleryDragId) return;
    event.preventDefault();
    const target = event.target.closest('[data-gallery-item-id]');
    if (target) target.classList.add('is-drop-target');
  });
  dom.productGalleryEditor?.addEventListener('dragleave', (event) => event.target.closest('[data-gallery-item-id]')?.classList.remove('is-drop-target'));
  dom.productGalleryEditor?.addEventListener('drop', (event) => {
    event.preventDefault();
    const target = event.target.closest('[data-gallery-item-id]');
    const from = galleryItems.findIndex((item) => item.id === galleryDragId);
    const to = galleryItems.findIndex((item) => item.id === target?.dataset.galleryItemId);
    if (from >= 0 && to >= 0 && from !== to) {
      const [item] = galleryItems.splice(from, 1);
      galleryItems.splice(to, 0, item);
    }
    galleryDragId = '';
    renderGalleryEditor();
  });
  dom.productGalleryEditor?.addEventListener('dragend', () => {
    galleryDragId = '';
    dom.productGalleryEditor.querySelectorAll('.is-dragging, .is-drop-target').forEach((node) => node.classList.remove('is-dragging', 'is-drop-target'));
  });
  dom.formatOverviewButton?.addEventListener('click', handleAutoFormatOverview);
  dom.previewOverviewButton?.addEventListener('click', handlePreviewOverview);
  dom.clearOverviewButton?.addEventListener('click', () => {
    const textarea = getFormField('overview');
    if (textarea) textarea.value = '';
    clearOverviewPreview();
    showMessage(dom.formMessage, 'Đã xoá tổng quan sản phẩm.', 'success');
  });
  dom.formatSpecificationsButton?.addEventListener('click', () => handleSpecificationAction({ format: true }));
  dom.previewSpecificationsButton?.addEventListener('click', () => handleSpecificationAction());
  dom.clearSpecificationsButton?.addEventListener('click', () => {
    if (dom.form?.specifications) dom.form.specifications.value = '';
    clearSpecificationPreview();
    showMessage(dom.formMessage, 'Đã xoá thông số chi tiết.', 'success');
  });
  dom.form?.addEventListener('submit', handleSave);

  dom.form?.type?.addEventListener('change', () => {
    if (!dom.form || editingProduct || sortOrderManuallyEdited) return;
    dom.form.sortOrder.value = getNextProductSortOrder(dom.form.type.value);
  });
  dom.form?.category?.addEventListener('change', syncHomeProductFormFields);
  dom.form?.subcategory?.addEventListener('change', () => {
    syncHomeProductFormFields();
    if(dom.form?.subcategory.value) editHomeSpecs(dom.form,null);
    if (!dom.form || editingProduct || sortOrderManuallyEdited) return;
    dom.form.sortOrder.value = getNextProductSortOrder(dom.form.type.value);
  });
  dom.form?.promoStickerMode?.addEventListener('change', syncCustomStickerField);
  dom.uploadStickerAssetButton?.addEventListener('click', handleStickerAssetUpload);
  dom.form?.stickerAssetFile?.addEventListener('change', () => {
    const file = dom.form.stickerAssetFile.files?.[0];
    if (file && !validateStickerAssetFile(file)) dom.form.stickerAssetFile.value = '';
  });
  dom.duplicateForm?.addEventListener('submit', handleDuplicateSave);
  dom.duplicateForm?.duplicateSize?.addEventListener('change', () => {
    const isCustom = dom.duplicateForm.duplicateSize.value === 'custom';
    dom.duplicateForm.duplicateCustomSize.disabled = !isCustom;
    if (isCustom) dom.duplicateForm.duplicateCustomSize.focus();
    if (!isCustom) dom.duplicateForm.duplicateCustomSize.value = '';
  });
  dom.productSearchInput?.addEventListener('input', (event) => {
    window.clearTimeout(productSearchTimer);
    productSearchTimer = window.setTimeout(() => {
      productSearchTerm = event.target.value;
      productSearchTermsByArea[currentProductArea] = productSearchTerm;
      renderProducts();
    }, 150);
  });
  dom.productSearchClear?.addEventListener('click', () => {
    productSearchTerm = '';
    productSearchTermsByArea[currentProductArea] = '';
    if (dom.productSearchInput) dom.productSearchInput.value = '';
    renderProducts();
    dom.productSearchInput?.focus();
  });
  document.querySelectorAll('[data-close-product-form]').forEach((button) => button.addEventListener('click', closeForm));
  document.querySelectorAll('[data-close-duplicate-modal]').forEach((button) => button.addEventListener('click', closeDuplicateModal));
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (!dom.campaignPickerModal?.hidden) closeCampaignPicker();
    else if (!dom.duplicateModal?.hidden) closeDuplicateModal();
    else if (!dom.modal?.hidden) closeForm();
  });
  dom.modal?.addEventListener('click', (event) => { if (event.target.matches('.admin-modal__backdrop')) closeForm(); });
  dom.duplicateModal?.addEventListener('click', (event) => { if (event.target.matches('.admin-modal__backdrop')) closeDuplicateModal(); });
  dom.existingImages?.addEventListener('click', (event) => {
    const button = event.target.closest('[data-remove-existing-image]');
    if (!button) return;
    removeExistingImage(button.dataset.removeExistingImage);
  });
  dom.form?.addEventListener('input', (event) => {
    const form = dom.form;
    if (!form) return;
    if (event.target?.name === 'sortOrder') {
      sortOrderManuallyEdited = true;
      return;
    }
    if (event.target?.name === 'type' && !editingProduct && !sortOrderManuallyEdited) {
      form.sortOrder.value = getNextProductSortOrder(form.type.value);
    }
    if (event.target?.name === 'id') {
      productIdManuallyEdited = true;
      return;
    }
    if (editingProduct || productIdManuallyEdited) return;
    form.id.value = generateProductId(form.brand.value, form.model.value, form.size.value);
  });
  dom.products?.addEventListener('click', (event) => {
    if (event.target.closest('[data-bulk-campaign-add]')) { void (async () => { await setManagedBoxKey(bulkTargetBoxKey); return addCampaignProducts([...selectedProductIds]); })().catch((error) => reportCampaignBatchFailure(error, 'thêm sản phẩm vào')); return; }
    if (event.target.closest('[data-bulk-campaign-remove]')) { void (async () => { await setManagedBoxKey(bulkTargetBoxKey); return removeCampaignProducts([...selectedProductIds]); })().catch((error) => reportCampaignBatchFailure(error, 'bỏ sản phẩm khỏi')); return; }
    if (event.target.closest('[data-clear-product-selection]')) { selectedProductIds.clear(); renderProducts(); return; }
    const actionButton = event.target.closest('[data-edit-product], [data-duplicate-product], [data-toggle-product], [data-toggle-campaign], [data-delete-product]');
    if (!actionButton) return;
    const id = actionButton.dataset.editProduct || actionButton.dataset.duplicateProduct || actionButton.dataset.toggleProduct || actionButton.dataset.toggleCampaign || actionButton.dataset.deleteProduct;
    if (!id) return;
    const product = products.find((item) => item.id === id);
    if (!product) return;
    if (actionButton.dataset.editProduct) openForm(product);
    if (actionButton.dataset.duplicateProduct) openDuplicateModal(product);
    if (actionButton.dataset.toggleProduct) toggleProduct(product);
    if (actionButton.dataset.toggleCampaign) toggleCampaignProduct(product);
    if (actionButton.dataset.deleteProduct) deleteProduct(product);
  });
  dom.products?.addEventListener('change', (event) => {
    const boxTarget = event.target.closest('[data-bulk-box-target]');
    if (boxTarget) {
      bulkTargetBoxKey = boxTarget.value || DEFAULT_BOX_KEY;
      void setManagedBoxKey(bulkTargetBoxKey).then(renderProducts);
      return;
    }
    const checkbox = event.target.closest('[data-product-select]');
    const selectAll = event.target.closest('[data-product-select-all]');
    if (checkbox) {
      checkbox.checked ? selectedProductIds.add(checkbox.dataset.productSelect) : selectedProductIds.delete(checkbox.dataset.productSelect);
      renderProducts();
      return;
    }
    if (selectAll) {
      getFilteredProducts().forEach((product) => selectAll.checked ? selectedProductIds.add(product.id) : selectedProductIds.delete(product.id));
      renderProducts();
    }
  });
  dom.orders?.addEventListener('change', (event) => {
    const orderId = event.target?.dataset?.orderStatus;
    if (!orderId) return;
    updateOrderStatus(orderId, event.target.value);
  });
  dom.orders?.addEventListener('click', (event) => {
    const actionButton = event.target.closest('[data-update-order-status], [data-archive-order], [data-restore-order], [data-delete-order]');
    if (!actionButton) return;
    const orderId = actionButton.dataset.updateOrderStatus || actionButton.dataset.archiveOrder || actionButton.dataset.restoreOrder || actionButton.dataset.deleteOrder;
    if (!orderId) return;
    if (actionButton.dataset.updateOrderStatus) updateOrderStatus(orderId, actionButton.dataset.orderNextStatus || 'contacted');
    if (actionButton.dataset.archiveOrder) archiveOrder(orderId);
    if (actionButton.dataset.restoreOrder) restoreOrder(orderId);
    if (actionButton.dataset.deleteOrder) deleteOrder(orderId);
  });
  dom.orderFilters?.forEach((button) => button.addEventListener('click', () => setOrderFilter(button.dataset.orderFilter || 'active')));
  dom.exportProductsCsvButton?.addEventListener('click', exportProductsCsv);
  dom.exportOrdersCsvButton?.addEventListener('click', exportOrdersCsv);
  dom.exportBannersCsvButton?.addEventListener('click', exportBannersCsv);
  dom.banners?.addEventListener('click', (event) => {
    const id = event.target.dataset.editBanner || event.target.dataset.toggleBanner || event.target.dataset.deleteBanner;
    if (!id) return;
    const banner = banners.find((item) => item.id === id);
    if (!banner) return;
    if (event.target.dataset.editBanner) openBannerForm(banner);
    if (event.target.dataset.toggleBanner) toggleBanner(banner);
    if (event.target.dataset.deleteBanner) deleteBanner(banner);
  });

  ['click', 'keydown', 'scroll', 'touchstart', 'pointerdown'].forEach((eventName) => {
    document.addEventListener(eventName, resetIdleTimer, { passive: true });
  });

  window.addEventListener('pageshow', (event) => {
    if (!event.persisted) return;
    isLoginRequestPending = false;
    if (dom.loginButton) {
      dom.loginButton.disabled = false;
      dom.loginButton.removeAttribute('aria-busy');
    }
    handleSignedOut();
    window.setTimeout(() => {
      void signOutCurrentAdmin();
    }, 0);
  });

  setAdminTab('tv-products');
  init();
})();
