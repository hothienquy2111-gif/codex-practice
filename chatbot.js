(() => {
  'use strict';

  const CHATBOT_ID = 'anh-minh-chatbot';
  const HISTORY_KEY = 'anhMinhChatHistory';
  const HISTORY_VERSION_KEY = 'anhMinhChatHistoryVersion';
  const STATE_KEY = 'anhMinhSalesAssistantState';
  const AM_CHATBOT_HISTORY_VERSION = 'showroom-v2';
  const MAX_HISTORY = 20;
  const AVATAR_SRC = '/assets/anh-minh-chatbot-256.webp';
  const OFFICIAL_PHONES = Object.freeze(['0905111223', '0774111223']);
  const REPAIR_PHONES = OFFICIAL_PHONES;
  const SALES_PHONES = OFFICIAL_PHONES;
  const HOTLINE = REPAIR_PHONES[0];
  const STORE_ADDRESSES = ['100 Tiểu La, Đà Nẵng'];
  const WORKING_HOURS = '08:00–11:30 và 14:30–17:30';
  const QUICK_REPLIES = [
    'TV dưới 5 triệu',
    'Samsung 55 inch',
    'TV QLED',
    'TV cũ giá tốt',
    'Tư vấn kích thước',
  ];
  const FALLBACK_QUICK_REPLIES = ['TV dưới 5 triệu', 'Samsung 55 inch', 'TV QLED', 'Tivi cũ', 'Sửa tivi'];
  const SMART_RECOMMENDER_QUICK_REPLIES = ['Tivi dưới 10 triệu', 'Tivi 55 inch', 'Tivi mới', 'Tivi cũ', 'Phòng khách'];
  const WELCOME_MESSAGE = 'Chào anh/chị 👋 Mình là AM AI, trợ lý tự động của Anh Minh Store. Mình có thể lọc TV theo ngân sách, hãng, kích thước hoặc model. Ví dụ: “Samsung 55 inch dưới 12 triệu”.';
  const START_MESSAGE = 'AM AI sẵn sàng tư vấn lại từ đầu ạ 👋 Bạn muốn tìm hiểu tivi mới, tivi cũ, hỏi bảo hành hay muốn tư vấn theo ngân sách?';
  const TV_BRANDS = ['samsung', 'lg', 'sony', 'toshiba', 'tcl', 'panasonic', 'sharp', 'xiaomi', 'casper', 'coocaa', 'skyworth', 'philips', 'hitachi', 'hisense'];
  const TV_BRAND_LABELS = {
    samsung: 'Samsung',
    lg: 'LG',
    sony: 'Sony',
    toshiba: 'Toshiba',
    tcl: 'TCL',
    panasonic: 'Panasonic',
    sharp: 'Sharp',
    xiaomi: 'Xiaomi',
    casper: 'Casper',
    coocaa: 'Coocaa',
    skyworth: 'Skyworth',
    philips: 'Philips',
    hitachi: 'Hitachi',
    hisense: 'Hisense',
  };
  const TV_BRAND_ALIASES = {
    samsung: ['samsung', 'samsng', 'samsumg', 'sam sung'],
    lg: ['lg'],
    sony: ['sony'],
    toshiba: ['toshiba'],
    tcl: ['tcl'],
    panasonic: ['panasonic'],
    sharp: ['sharp'],
    xiaomi: ['xiaomi', 'xioami'],
    casper: ['casper'],
    coocaa: ['coocaa', 'cooca'],
    skyworth: ['skyworth'],
    philips: ['philips'],
    hitachi: ['hitachi'],
    hisense: ['hisense'],
  };
  const PRODUCT_SOURCE_PRIORITY = { dom: 3, live: 2, supabase: 2, unknown: 0 };
  const TV_SERIES_BY_BRAND_CHATBOT = {
    Samsung: [
      { label: 'Crystal UHD', aliases: ['crystal uhd', 'crystal', 'crystal 4k'] },
      { label: 'Neo QLED', aliases: ['neo qled', 'neo quantum', 'mini led'] },
      { label: 'QLED', aliases: ['qled', 'quantum dot'] },
      { label: 'OLED', aliases: ['oled'] },
      { label: 'The Frame', aliases: ['the frame'] },
      { label: 'The Serif', aliases: ['the serif'] },
      { label: 'The Sero', aliases: ['the sero'] },
      { label: 'Lifestyle TV', aliases: ['lifestyle'] },
      { label: 'UHD / 4K UHD', aliases: ['uhd', '4k uhd', 'ultra hd'] },
      { label: 'LED', aliases: ['led'] },
    ],
    LG: [
      { label: 'OLED', aliases: ['oled'] },
      { label: 'QNED', aliases: ['qned'] },
      { label: 'NanoCell', aliases: ['nanocell', 'nano cell', 'nano'] },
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
      { label: 'ULED Mini LED', aliases: ['uled mini led', 'mini led'] },
      { label: 'ULED', aliases: ['uled'] },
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
      { label: 'Xiaomi TV A Pro', aliases: ['a pro', 'tv a pro'] },
      { label: 'Xiaomi TV A', aliases: ['tv a', 'xiaomi tv a', 'a series'] },
      { label: 'Xiaomi TV P1', aliases: ['p1', 'tv p1'] },
      { label: 'QLED', aliases: ['qled'] },
      { label: 'UHD / 4K UHD', aliases: ['uhd', '4k uhd', 'ultra hd'] },
      { label: 'Google TV', aliases: ['google tv'] },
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

  const TV_SERIES_COMPARISON_PROFILES = {
    led: {
      label: 'LED',
      aliases: ['led', 'led 4k'],
      level: 1,
      strengths: 'giá dễ tiếp cận, đủ dùng, tiết kiệm chi phí',
      tradeoffs: 'hình ảnh/độ tương phản thường không nổi bật bằng QLED/OLED/Mini LED',
      bestFor: 'phòng ngủ, nhu cầu cơ bản, ngân sách thấp',
      budgetPosition: 'thấp/phổ thông',
      shortSummary: 'dòng dễ mua, đủ dùng cho nhu cầu cơ bản',
    },
    uhd: {
      label: 'UHD / 4K UHD',
      aliases: ['uhd', '4k uhd', '4k', 'ultra hd', 'led 4k'],
      level: 2,
      strengths: 'độ phân giải 4K rõ nét, phổ biến, dễ chọn',
      tradeoffs: 'chất lượng màu/độ tương phản còn tuỳ tấm nền và dòng máy',
      bestFor: 'gia đình cần tivi 4K cơ bản',
      budgetPosition: 'phổ thông đến trung cấp',
      shortSummary: 'lựa chọn 4K cơ bản, dễ dùng cho gia đình',
    },
    crystal_uhd: {
      label: 'Crystal UHD',
      aliases: ['crystal uhd', 'crystal', 'crystal 4k', 'samsung crystal'],
      level: 3,
      strengths: 'dòng 4K phổ thông của Samsung, màu sắc sáng, dễ dùng, giá mềm hơn QLED',
      tradeoffs: 'màu và độ tương phản thường không nổi bật bằng QLED/OLED/Neo QLED',
      bestFor: 'khách thích Samsung, cần tivi mới dễ dùng, ngân sách vừa phải',
      budgetPosition: 'phổ thông đến trung cấp',
      shortSummary: 'Samsung 4K phổ thông, dễ dùng và hợp ngân sách vừa',
    },
    nanocell: {
      label: 'NanoCell',
      aliases: ['nanocell', 'nano cell', 'nano', 'lg nanocell'],
      level: 4,
      strengths: 'màu sắc tự nhiên, góc nhìn ổn, hợp xem gia đình',
      tradeoffs: 'độ đen/độ tương phản thường không bằng OLED/QLED cao cấp',
      bestFor: 'khách thích LG, xem phim/YouTube gia đình, muốn màu tự nhiên',
      budgetPosition: 'trung cấp',
      shortSummary: 'LG trung cấp, màu tự nhiên và dễ xem trong gia đình',
    },
    qled: {
      label: 'QLED',
      aliases: ['qled', 'quantum dot', 'samsung qled'],
      level: 5,
      strengths: 'màu rực rỡ, độ sáng tốt, hợp phòng sáng, xem thể thao/phim ổn',
      tradeoffs: 'độ đen thường không sâu bằng OLED',
      bestFor: 'phòng khách, xem bóng đá, nội dung màu sắc sống động',
      budgetPosition: 'trung cấp đến cao hơn',
      shortSummary: 'màu rực và sáng tốt, hợp phòng khách hoặc xem thể thao',
    },
    qned: {
      label: 'QNED',
      aliases: ['qned', 'lg qned'],
      level: 5,
      strengths: 'dòng LCD cao hơn của LG, màu sắc tốt, độ sáng/độ chi tiết tốt hơn dòng phổ thông',
      tradeoffs: 'vẫn phụ thuộc từng model; OLED vẫn mạnh hơn về độ đen',
      bestFor: 'khách thích LG, muốn nâng cấp hơn NanoCell/UHD',
      budgetPosition: 'trung cấp đến cao hơn',
      shortSummary: 'LG LCD nâng cấp, cân bằng màu sắc và độ sáng',
    },
    oled: {
      label: 'OLED',
      aliases: ['oled', 'lg oled'],
      level: 8,
      strengths: 'màu đen sâu, tương phản rất tốt, xem phim đẹp, hình ảnh cao cấp',
      tradeoffs: 'giá thường cao hơn; nên cân nhắc thói quen dùng nếu để hình tĩnh quá lâu',
      bestFor: 'xem phim, phòng tối, khách ưu tiên chất lượng hình ảnh',
      budgetPosition: 'cao cấp',
      shortSummary: 'cao cấp cho phim ảnh, phòng tối và độ tương phản đẹp',
    },
    neo_qled: {
      label: 'Neo QLED',
      aliases: ['neo qled', 'neo quantum', 'samsung neo qled'],
      level: 7,
      strengths: 'độ sáng cao, tương phản tốt, công nghệ Mini LED, hợp phòng sáng và nội dung HDR',
      tradeoffs: 'giá cao hơn QLED/Crystal; độ đen vẫn khác OLED theo công nghệ nền',
      bestFor: 'khách thích Samsung cao cấp, xem thể thao/phim phòng sáng',
      budgetPosition: 'cao cấp',
      shortSummary: 'Samsung cao cấp, sáng mạnh cho phòng sáng và HDR',
    },
    mini_led: {
      label: 'Mini LED',
      aliases: ['mini led', 'miniled'],
      level: 6,
      strengths: 'sáng mạnh, kiểm soát vùng sáng tốt, HDR tốt hơn LED thường',
      tradeoffs: 'giá cao hơn dòng phổ thông; chất lượng phụ thuộc số vùng đèn và xử lý hình ảnh',
      bestFor: 'phòng khách sáng, xem thể thao, phim HDR',
      budgetPosition: 'trung cao đến cao cấp',
      shortSummary: 'sáng cao, HDR tốt, hợp không gian nhiều ánh sáng',
    },
    bravia_xr: {
      label: 'BRAVIA XR',
      aliases: ['bravia xr', 'sony bravia xr', 'cognitive processor xr', 'xr cognitive', 'processor xr'],
      level: 7,
      strengths: 'xử lý hình ảnh tự nhiên, chuyển động tốt, hợp phim/thể thao',
      tradeoffs: 'giá Sony thường cao hơn so với cấu hình cùng cỡ',
      bestFor: 'khách ưu tiên hình ảnh tự nhiên, xem phim/thể thao',
      budgetPosition: 'trung cao đến cao cấp',
      shortSummary: 'Sony cao cấp, mạnh về xử lý hình ảnh và chuyển động',
    },
    bravia: {
      label: 'BRAVIA',
      aliases: ['bravia', 'sony bravia'],
      level: 6,
      strengths: 'xử lý hình ảnh tự nhiên, chuyển động tốt, hợp phim/thể thao',
      tradeoffs: 'giá Sony thường cao hơn so với cấu hình cùng cỡ',
      bestFor: 'khách ưu tiên hình ảnh tự nhiên, xem phim/thể thao',
      budgetPosition: 'trung cao đến cao cấp',
      shortSummary: 'Sony nổi bật về màu tự nhiên và chuyển động',
    },
    full_array_led: {
      label: 'Full Array LED',
      aliases: ['full array led', 'full array'],
      level: 5,
      strengths: 'kiểm soát đèn nền tốt hơn LED thường, tương phản ổn',
      tradeoffs: 'chưa đạt độ đen sâu như OLED và còn tuỳ model',
      bestFor: 'xem phim/thể thao với ngân sách trung cao',
      budgetPosition: 'trung cấp đến trung cao',
      shortSummary: 'LED nâng cấp về kiểm soát sáng và tương phản',
    },
    regza: {
      label: 'REGZA',
      aliases: ['regza', 'toshiba regza'],
      level: 4,
      strengths: 'dễ dùng, hợp nhu cầu gia đình và xử lý hình ảnh cân bằng',
      tradeoffs: 'ít nổi bật hơn ở phân khúc cao cấp so với QLED/OLED mạnh',
      bestFor: 'khách thích Toshiba, cần tivi gia đình ổn định',
      budgetPosition: 'phổ thông đến trung cấp',
      shortSummary: 'dòng Toshiba dễ dùng cho gia đình',
    },
    uled_mini_led: {
      label: 'ULED Mini LED',
      aliases: ['uled mini led', 'hisense uled mini led'],
      level: 6,
      strengths: 'sáng tốt, Mini LED và thông số cạnh tranh trong tầm giá',
      tradeoffs: 'trải nghiệm còn tuỳ model/hệ điều hành',
      bestFor: 'khách muốn cấu hình cao, giá cạnh tranh',
      budgetPosition: 'trung cao đến cao cấp',
      shortSummary: 'Hisense nâng cấp, cấu hình tốt trong tầm tiền',
    },
    uled: {
      label: 'ULED',
      aliases: ['uled', 'hisense uled'],
      level: 5,
      strengths: 'dòng nâng cấp của Hisense, sáng tốt, màu sắc và tương phản khá trong tầm giá',
      tradeoffs: 'độ ổn định trải nghiệm còn tuỳ model/hệ điều hành',
      bestFor: 'khách muốn cấu hình tốt trong tầm giá',
      budgetPosition: 'trung cấp',
      shortSummary: 'Hisense tầm trung, thông số tốt so với giá',
    },
    laser_tv: {
      label: 'Laser TV',
      aliases: ['laser tv', 'laser'],
      level: 8,
      strengths: 'màn hình rất lớn, trải nghiệm gần máy chiếu/tivi cao cấp',
      tradeoffs: 'giá cao, kén không gian, không phải nhu cầu phổ thông',
      bestFor: 'phòng giải trí lớn',
      budgetPosition: 'cao cấp',
      shortSummary: 'màn hình rất lớn cho phòng giải trí chuyên biệt',
    },
    google_tv: {
      label: 'Google TV',
      aliases: ['google tv'],
      level: 3,
      strengths: 'kho ứng dụng phong phú, tìm kiếm giọng nói tiện, dễ dùng với tài khoản Google',
      tradeoffs: 'trải nghiệm mượt hay không còn tuỳ cấu hình từng model',
      bestFor: 'khách cần smart TV nhiều ứng dụng',
      budgetPosition: 'tuỳ model',
      shortSummary: 'hệ điều hành thông minh nhiều ứng dụng',
    },
    android_tv: {
      label: 'Android TV',
      aliases: ['android tv'],
      level: 3,
      strengths: 'nhiều ứng dụng, quen thuộc, dễ dùng',
      tradeoffs: 'độ mượt phụ thuộc chip/bộ nhớ từng model',
      bestFor: 'khách cần smart TV cơ bản, nhiều app',
      budgetPosition: 'tuỳ model',
      shortSummary: 'smart TV phổ biến, nhiều ứng dụng',
    },
    tizen: {
      label: 'Tizen',
      aliases: ['tizen'],
      level: 3,
      strengths: 'giao diện Samsung dễ dùng, nhiều tính năng thông minh và kết nối hệ sinh thái',
      tradeoffs: 'ứng dụng và cách dùng khác Google TV/webOS',
      bestFor: 'khách thích tivi Samsung và hệ sinh thái Samsung',
      budgetPosition: 'tuỳ model',
      shortSummary: 'hệ điều hành Samsung gọn và dễ dùng',
    },
    webos: {
      label: 'webOS',
      aliases: ['webos', 'web os'],
      level: 3,
      strengths: 'giao diện LG dễ dùng, điều khiển thuận tiện, hợp gia đình',
      tradeoffs: 'trải nghiệm app tuỳ đời máy và cấu hình',
      bestFor: 'khách thích LG, cần giao diện đơn giản',
      budgetPosition: 'tuỳ model',
      shortSummary: 'hệ điều hành LG thân thiện với gia đình',
    },
    ambilight: {
      label: 'Ambilight',
      aliases: ['ambilight', 'philips ambilight'],
      level: 5,
      strengths: 'hiệu ứng đèn nền sau tivi tạo cảm giác xem phim/giải trí nổi bật',
      tradeoffs: 'là điểm cộng trải nghiệm, không thay thế cho chất lượng tấm nền',
      bestFor: 'khách thích trải nghiệm phòng phim, hiệu ứng ánh sáng',
      budgetPosition: 'tuỳ model',
      shortSummary: 'điểm nhấn ánh sáng độc đáo của Philips',
    },
    the_frame: {
      label: 'The Frame',
      aliases: ['the frame', 'samsung the frame'],
      level: 5,
      strengths: 'thiết kế như tranh treo tường, hợp trang trí nội thất',
      tradeoffs: 'mua vì thiết kế/lifestyle nhiều hơn là tối ưu giá',
      bestFor: 'khách cần tivi đẹp như decor',
      budgetPosition: 'trung cao đến cao cấp',
      shortSummary: 'Samsung lifestyle TV cho không gian decor',
    },
    the_serif: {
      label: 'The Serif',
      aliases: ['the serif'],
      level: 5,
      strengths: 'thiết kế lifestyle nổi bật, hợp không gian decor',
      tradeoffs: 'không phải lựa chọn tối ưu nếu chỉ xét giá/cấu hình',
      bestFor: 'khách ưu tiên thiết kế khác biệt',
      budgetPosition: 'trung cao đến cao cấp',
      shortSummary: 'Samsung lifestyle TV thiên về thiết kế',
    },
    the_sero: {
      label: 'The Sero',
      aliases: ['the sero'],
      level: 5,
      strengths: 'thiết kế xoay độc đáo, hợp nội dung di động',
      tradeoffs: 'kén nhu cầu và không tối ưu cho số đông',
      bestFor: 'khách thích lifestyle TV lạ, dùng nhiều nội dung dọc',
      budgetPosition: 'trung cao đến cao cấp',
      shortSummary: 'Samsung lifestyle TV có thiết kế xoay',
    },
    lifestyle_tv: {
      label: 'Lifestyle TV',
      aliases: ['lifestyle tv', 'lifestyle'],
      level: 5,
      strengths: 'thiết kế đẹp, tạo điểm nhấn nội thất',
      tradeoffs: 'thường mua theo phong cách nhiều hơn tối ưu giá',
      bestFor: 'khách cần tivi vừa xem vừa trang trí',
      budgetPosition: 'trung cao đến cao cấp',
      shortSummary: 'nhóm tivi thiên về thiết kế và trải nghiệm sống',
    },
  };

  const TV_BRAND_COMPARISON_PROFILES = {
    samsung: {
      label: 'Samsung',
      strengths: 'màu sắc rực, hệ sinh thái tốt, nhiều dòng Crystal/QLED/Neo QLED/OLED, giao diện Tizen dễ dùng',
      tradeoffs: 'dòng cao cấp giá cao; dòng phổ thông nên xem kỹ công nghệ từng model',
      bestFor: 'khách thích màu sáng, nhiều tính năng thông minh, đa dạng lựa chọn',
      budgetPosition: 'phổ thông đến cao cấp',
      shortSummary: 'mạnh về màu rực, Tizen và nhiều lựa chọn từ phổ thông đến cao cấp',
    },
    lg: {
      label: 'LG',
      strengths: 'webOS dễ dùng, OLED mạnh, QNED/NanoCell nhiều lựa chọn, màu tự nhiên',
      tradeoffs: 'một số dòng phổ thông cần xem kỹ độ sáng/tấm nền',
      bestFor: 'xem phim, gia đình, khách thích giao diện dễ dùng',
      budgetPosition: 'phổ thông đến cao cấp',
      shortSummary: 'mạnh về webOS, OLED và màu sắc tự nhiên',
    },
    sony: {
      label: 'Sony',
      strengths: 'xử lý hình ảnh tự nhiên, chuyển động tốt, âm thanh/hình ảnh cân bằng, BRAVIA/BRAVIA XR mạnh',
      tradeoffs: 'giá thường cao hơn',
      bestFor: 'khách ưu tiên chất lượng hình ảnh tự nhiên, phim/thể thao',
      budgetPosition: 'trung cao đến cao cấp',
      shortSummary: 'mạnh về xử lý hình ảnh tự nhiên và chuyển động',
    },
    tcl: {
      label: 'TCL',
      strengths: 'cấu hình tốt trong tầm giá, nhiều dòng QLED/Mini LED/C Series, hợp khách muốn màn lớn giá hợp lý',
      tradeoffs: 'trải nghiệm phần mềm/độ hoàn thiện tuỳ model',
      bestFor: 'khách muốn nhiều công nghệ trong ngân sách vừa',
      budgetPosition: 'phổ thông đến trung cao',
      shortSummary: 'cấu hình tốt trong tầm giá, QLED/Mini LED cạnh tranh',
    },
    hisense: {
      label: 'Hisense',
      strengths: 'ULED/Mini LED giá cạnh tranh, thông số tốt trong tầm tiền',
      tradeoffs: 'cần kiểm tra từng model/hệ điều hành',
      bestFor: 'khách muốn cấu hình tốt, giá mềm hơn một số hãng lớn',
      budgetPosition: 'phổ thông đến trung cao',
      shortSummary: 'thông số tốt, ULED/Mini LED giá cạnh tranh',
    },
    toshiba: {
      label: 'Toshiba',
      strengths: 'dễ dùng, có REGZA/C Series, hợp nhu cầu gia đình cơ bản',
      tradeoffs: 'ít nổi bật hơn ở phân khúc cao cấp so với Samsung/LG/Sony',
      bestFor: 'khách cần tivi dễ dùng, ổn định, giá hợp lý',
      budgetPosition: 'phổ thông đến trung cấp',
      shortSummary: 'dễ dùng, hợp nhu cầu gia đình và giá hợp lý',
    },
    panasonic: {
      label: 'Panasonic',
      strengths: 'thương hiệu lâu đời, màu sắc dễ chịu, phù hợp nhu cầu gia đình',
      tradeoffs: 'độ đa dạng model có thể ít hơn',
      bestFor: 'khách thích thương hiệu bền, xem gia đình',
      budgetPosition: 'phổ thông đến trung cấp',
      shortSummary: 'thương hiệu lâu đời, màu dễ chịu cho gia đình',
    },
    sharp: {
      label: 'Sharp',
      strengths: 'AQUOS, độ bền/thương hiệu quen thuộc, nhu cầu cơ bản tốt',
      tradeoffs: 'ít nổi bật hơn ở mảng công nghệ mới so với các hãng đẩy QLED/OLED mạnh',
      bestFor: 'khách cần tivi gia đình cơ bản, dễ dùng',
      budgetPosition: 'phổ thông đến trung cấp',
      shortSummary: 'thương hiệu quen thuộc, hợp tivi gia đình cơ bản',
    },
    xiaomi: {
      label: 'Xiaomi',
      strengths: 'giá dễ tiếp cận, Google TV/Android TV phổ biến, nhiều tính năng thông minh',
      tradeoffs: 'chất lượng hình ảnh/âm thanh cần xem kỹ từng model',
      bestFor: 'khách cần smart TV giá mềm',
      budgetPosition: 'phổ thông',
      shortSummary: 'smart TV giá mềm, nhiều ứng dụng và dễ tiếp cận',
    },
    casper: {
      label: 'Casper',
      strengths: 'giá dễ chịu, dễ mua, hợp nhu cầu cơ bản',
      tradeoffs: 'phân khúc cao cấp không mạnh bằng Samsung/LG/Sony',
      bestFor: 'khách tiết kiệm chi phí',
      budgetPosition: 'phổ thông',
      shortSummary: 'giá dễ chịu cho nhu cầu cơ bản',
    },
    coocaa: {
      label: 'Coocaa',
      strengths: 'giá mềm, smart TV cơ bản, hợp phòng ngủ/phòng trọ',
      tradeoffs: 'chất lượng hình ảnh/độ hoàn thiện tuỳ model',
      bestFor: 'khách cần tivi rẻ, đủ dùng',
      budgetPosition: 'phổ thông',
      shortSummary: 'smart TV giá mềm, hợp phòng ngủ hoặc phòng trọ',
    },
    skyworth: {
      label: 'Skyworth',
      strengths: 'nhiều lựa chọn smart TV, có QLED/OLED ở một số dòng, giá cạnh tranh',
      tradeoffs: 'nên kiểm tra model cụ thể',
      bestFor: 'khách muốn nhiều lựa chọn trong tầm giá',
      budgetPosition: 'phổ thông đến trung cấp',
      shortSummary: 'nhiều smart TV giá cạnh tranh',
    },
    philips: {
      label: 'Philips',
      strengths: 'Ambilight độc đáo, trải nghiệm xem phim/giải trí có điểm nhấn',
      tradeoffs: 'không phải mọi model đều có Ambilight; cần kiểm tra từng mẫu',
      bestFor: 'khách thích hiệu ứng ánh sáng và trải nghiệm giải trí',
      budgetPosition: 'trung cấp đến cao hơn',
      shortSummary: 'nổi bật nhờ Ambilight và trải nghiệm giải trí',
    },
    hitachi: {
      label: 'Hitachi',
      strengths: 'thương hiệu quen thuộc, nhu cầu gia đình cơ bản',
      tradeoffs: 'ít nổi bật hơn ở công nghệ hình ảnh mới',
      bestFor: 'khách cần tivi dễ dùng, cơ bản',
      budgetPosition: 'phổ thông đến trung cấp',
      shortSummary: 'thương hiệu quen thuộc cho nhu cầu cơ bản',
    },
  };

  const DURABILITY_BRAND_GUIDANCE = {
    samsung: {
      strengths: 'nhiều mẫu, linh kiện/dịch vụ phổ biến, công nghệ đa dạng và dễ chọn theo ngân sách',
      note: 'độ bền còn tuỳ dòng Crystal/QLED/Neo QLED/OLED và cách sử dụng',
      quick: 'hợp nếu muốn nhiều lựa chọn, tính năng thông minh đa dạng và giá dễ chọn hơn',
    },
    sony: {
      strengths: 'xử lý hình ảnh tự nhiên, chuyển động tốt và cảm giác hoàn thiện tốt',
      note: 'giá thường cao hơn, nên so model cụ thể trước khi lựa chọn',
      quick: 'đáng cân nhắc nếu ưu tiên trải nghiệm lâu dài và ngân sách rộng',
    },
    lg: {
      strengths: 'webOS dễ dùng, OLED mạnh, QNED/NanoCell nhiều lựa chọn và hợp gia đình',
      note: 'độ bền phụ thuộc từng model và thói quen sử dụng; riêng OLED nên dùng hợp lý',
      quick: 'hợp nếu thích giao diện dễ dùng, xem phim/gia đình và hệ sinh thái LG',
    },
    tcl: {
      strengths: 'cấu hình tốt trong tầm giá, nhiều QLED/Mini LED giá cạnh tranh',
      note: 'nên kiểm tra kỹ model, bảo hành và tình trạng máy',
      quick: 'hợp nếu muốn cấu hình cao, màn lớn và giá cạnh tranh',
    },
    hisense: {
      strengths: 'cấu hình tốt trong tầm giá, nhiều QLED/Mini LED giá cạnh tranh',
      note: 'nên kiểm tra kỹ model, bảo hành và tình trạng máy',
      quick: 'hợp nếu muốn thông số tốt trong tầm tiền và giá dễ tiếp cận',
    },
    xiaomi: {
      strengths: 'giá mềm, smart TV dễ tiếp cận và nhiều ứng dụng cơ bản',
      note: 'nên chọn theo nhu cầu cơ bản, kiểm tra bảo hành và model cụ thể',
      quick: 'hợp nếu ưu tiên giá mềm và nhu cầu xem cơ bản',
    },
    casper: {
      strengths: 'giá mềm, smart TV dễ tiếp cận và phù hợp nhu cầu cơ bản',
      note: 'nên chọn theo nhu cầu cơ bản, kiểm tra bảo hành và model cụ thể',
      quick: 'hợp nếu muốn tiết kiệm chi phí cho nhu cầu phổ thông',
    },
    coocaa: {
      strengths: 'giá mềm, smart TV dễ tiếp cận và phù hợp phòng ngủ/phòng trọ',
      note: 'nên chọn theo nhu cầu cơ bản, kiểm tra bảo hành và model cụ thể',
      quick: 'hợp nếu cần smart TV giá mềm cho nhu cầu đơn giản',
    },
    toshiba: {
      strengths: 'thương hiệu quen thuộc, phù hợp nhu cầu gia đình cơ bản',
      note: 'công nghệ và mẫu mã có thể không đa dạng bằng Samsung/LG/Sony',
      quick: 'hợp nếu cần tivi gia đình dễ dùng, không quá đòi hỏi công nghệ mới',
    },
    panasonic: {
      strengths: 'thương hiệu quen thuộc, phù hợp nhu cầu gia đình cơ bản',
      note: 'công nghệ và mẫu mã có thể không đa dạng bằng Samsung/LG/Sony',
      quick: 'hợp nếu ưu tiên thương hiệu quen thuộc và nhu cầu xem cơ bản',
    },
    sharp: {
      strengths: 'thương hiệu quen thuộc, phù hợp nhu cầu gia đình cơ bản',
      note: 'công nghệ và mẫu mã có thể không đa dạng bằng Samsung/LG/Sony',
      quick: 'hợp nếu cần tivi gia đình cơ bản, dễ dùng',
    },
    hitachi: {
      strengths: 'thương hiệu quen thuộc, phù hợp nhu cầu gia đình cơ bản',
      note: 'công nghệ và mẫu mã có thể không đa dạng bằng Samsung/LG/Sony',
      quick: 'hợp nếu cần lựa chọn quen thuộc cho gia đình',
    },
  };

  const DURABILITY_SERIES_GUIDANCE = {
    led: {
      strengths: 'thường là lựa chọn phổ thông, dễ dùng và chi phí hợp lý',
      note: 'hợp nếu muốn dùng cơ bản, ít đòi hỏi công nghệ cao',
      quick: 'hợp nhu cầu cơ bản và ngân sách tiết kiệm',
    },
    uhd: {
      strengths: 'thường là lựa chọn phổ thông, dễ dùng và chi phí hợp lý',
      note: 'hợp nếu muốn dùng cơ bản, ít đòi hỏi công nghệ cao',
      quick: 'hợp nhu cầu 4K cơ bản và ngân sách vừa phải',
    },
    crystal_uhd: {
      strengths: 'là dòng 4K phổ thông, dễ dùng và chi phí hợp lý',
      note: 'hợp nếu muốn dùng cơ bản, ít đòi hỏi công nghệ cao',
      quick: 'hợp nếu thích Samsung và cần lựa chọn 4K dễ tiếp cận',
    },
    qled: {
      strengths: 'nâng cấp về màu sắc/độ sáng so với dòng phổ thông, sáng tốt và hợp phòng sáng',
      note: 'độ bền phụ thuộc model, tấm nền và môi trường sử dụng',
      quick: 'phòng sáng hoặc xem bóng đá nhiều thì QLED dễ hợp hơn',
    },
    qned: {
      strengths: 'nâng cấp về màu sắc/độ sáng so với dòng phổ thông, nhiều lựa chọn trong hệ LG',
      note: 'độ bền phụ thuộc model, tấm nền và môi trường sử dụng',
      quick: 'hợp nếu thích LG/webOS và muốn nâng cấp hơn UHD/NanoCell',
    },
    nanocell: {
      strengths: 'nâng cấp về màu sắc so với dòng phổ thông và hợp xem gia đình',
      note: 'độ bền phụ thuộc model, tấm nền và môi trường sử dụng',
      quick: 'hợp nếu thích màu tự nhiên, webOS và nhu cầu gia đình',
    },
    oled: {
      strengths: 'hình ảnh đẹp, màu đen sâu và xem phim rất tốt',
      note: 'nên dùng hợp lý nếu thường xuyên để hình tĩnh quá lâu',
      quick: 'xem phim/phòng tối và ngân sách cao thì OLED đáng cân nhắc',
    },
    mini_led: {
      strengths: 'sáng mạnh, HDR tốt và hợp phòng sáng',
      note: 'giá cao hơn, nên chọn model có bảo hành rõ',
      quick: 'hợp phòng sáng, nội dung HDR hoặc thể thao',
    },
    neo_qled: {
      strengths: 'sáng mạnh, HDR tốt và hợp phòng sáng',
      note: 'giá cao hơn, nên chọn model có bảo hành rõ',
      quick: 'hợp nếu thích Samsung cao cấp, phòng sáng và thể thao/HDR',
    },
  };

  const CHATBOT_PRODUCT_SOURCE_EXCLUDE_SELECTOR = [
    `#${CHATBOT_ID}`,
    '.am-chatbot-window',
    '.am-chatbot-popup',
    '.am-chatbot-panel',
    '.am-chatbot-widget',
  ].join(', ');

  const RECOMMENDATION_INTENT_KEYWORDS = [
    'nên mua', 'nen mua', 'tư vấn', 'tu van', 'chọn', 'chon', 'phù hợp', 'phu hop', 'loại nào', 'loai nao',
    'con nào', 'con nao', 'mua tivi', 'mua tv', 'tivi nào', 'tivi nao', 'tv nào', 'tv nao', 'phòng', 'phong',
    'ngân sách', 'ngan sach', 'dưới', 'duoi', 'tầm', 'tam', 'khoảng', 'khoang', 'triệu', 'trieu', 'tr',
    'inch', 'inh', 'giá rẻ', 'gia re', 'cao cấp', 'cao cap', 'world cup', 'bóng đá', 'bong da',
    'có mẫu', 'co mau', 'còn mẫu', 'con mau', 'mẫu nào', 'mau nao', 'còn hàng', 'con hang',
    'qled', 'oled', 'mini led', 'crystal', 'crystal uhd', 'nanocell', 'qned', 'bravia', 'google tv', 'android tv',
    ...TV_BRANDS,
  ];

  let elements = {};
  let chatHistory = [];
  let hasRenderedQuickReplies = false;
  let chatbotCatalogCache = [];
  let chatbotCatalogPromise = null;

  const createConversationState = () => ({
    budget: { min: null, max: null, target: null, strictMax: false, label: '', mode: '' },
    size: null,
    sizeIsSoft: false,
    brand: '',
    brandIsSoft: false,
    technology: '',
    technologyIsSoft: false,
    condition: '',
    useCases: [],
    roomSize: null,
    roomType: '',
    viewingDistance: null,
    priorities: [],
    excludedBrands: [],
    previouslyRecommendedModels: [],
    comparedModels: [],
    lastRecommendationPrices: [],
    lastQuery: '',
    lastIntent: '',
  });

  let conversationState = createConversationState();

  const normalizeVietnameseText = (text = '') => String(text)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();

  const normalizeText = normalizeVietnameseText;

  const escapeHtml = (value = '') => String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');

  const safeSessionStorage = {
    get(key) {
      try { return window.sessionStorage.getItem(key); } catch (error) { return null; }
    },
    set(key, value) {
      try { window.sessionStorage.setItem(key, value); } catch (error) { /* Chat still works without storage. */ }
    },
    remove(key) {
      try { window.sessionStorage.removeItem(key); } catch (error) { /* Chat still works without storage. */ }
    },
  };

  const formatPhoneGroup = (phones = []) => phones.join(' / ');
  const getZaloHref = (phone = SALES_PHONES[0]) => `https://zalo.me/${phone}`;

  const createAction = (label, href, primary = false, zaloChoice = false, contactChoice = '') => ({ label, type: 'link', href, primary, zaloChoice, contactChoice });
  const callAction = (label = 'Gọi tư vấn', phone = SALES_PHONES[0], primary = true) => createAction(label, `tel:${phone}`, primary);
  const repairCallAction = (primary = true) => callAction('Gọi sửa chữa', REPAIR_PHONES[0], primary);
  const salesCallAction = (primary = true) => callAction('Gọi tư vấn', SALES_PHONES[0], primary);
  const zaloAction = (label = 'Nhắn Zalo tư vấn', phone = SALES_PHONES[0], primary = false) => createAction(label, getZaloHref(phone), primary, true);
  const repairZaloAction = (primary = false) => zaloAction('Nhắn Zalo sửa chữa', REPAIR_PHONES[0], primary);
  const salesZaloAction = (primary = false) => zaloAction('Nhắn Zalo tư vấn', SALES_PHONES[0], primary);
  const contactChoiceAction = (label, contactChoice, primary = false) => {
    const isRepair = contactChoice === 'repair';
    const phone = isRepair ? REPAIR_PHONES[0] : SALES_PHONES[0];
    return createAction(label, `tel:${phone}`, primary, false, contactChoice);
  };
  const contactActions = (preferred = 'sales') => {
    const repairActions = [repairCallAction(preferred === 'repair'), repairZaloAction(false)];
    const salesActions = [salesCallAction(preferred === 'sales'), salesZaloAction(false)];
    return preferred === 'repair' ? [...repairActions, ...salesActions] : [...salesActions, ...repairActions];
  };
  const newTvAction = () => createAction('Xem tivi mới', 'index.html#tivi-moi', true);
  const oldTvAction = () => createAction('Xem tivi cũ', 'index.html#tivi-cu', true);
  const featuredAction = () => createAction('Xem sản phẩm nổi bật', 'index.html#san-pham');

  const createProductDetailUrl = (product) => {
    if (!product || !product.id) return '';
    return `product-detail.html?id=${encodeURIComponent(product.id)}`;
  };

  const getProductValue = (product, keys) => {
    for (const key of keys) {
      if (product && product[key] !== undefined && product[key] !== null && product[key] !== '') return product[key];
    }
    return '';
  };

  const stringifyProductInfo = (value) => {
    if (value === undefined || value === null) return '';
    if (Array.isArray(value)) return value.map(stringifyProductInfo).filter(Boolean).join(' ');
    if (typeof value === 'object') return Object.values(value).map(stringifyProductInfo).filter(Boolean).join(' ');
    return String(value);
  };

  const formatPriceText = (value) => {
    if (value === undefined || value === null || value === '') return 'Giá đang cập nhật';
    if (typeof value === 'number' && Number.isFinite(value)) return `${value.toLocaleString('vi-VN')}đ`;
    return String(value).trim() || 'Giá đang cập nhật';
  };

  const formatPriceNumberForChatbot = (value) => {
    const priceNumber = parseVietnamesePriceToNumber(value);
    return priceNumber ? `${priceNumber.toLocaleString('vi-VN')}đ` : 'Liên hệ để xác nhận giá';
  };

  const parseVietnamesePriceToNumber = (value) => {
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) return value;
    const raw = String(value ?? '').trim();
    if (!raw) return null;
    const normalized = normalizeVietnameseText(raw)
      .replace(/vnđ|vnd|dong|dồng|đồng|₫|đ/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    const rangeMillionMatch = normalized.match(/(\d+(?:[.,]\d+)?)\s*(?:-|den|toi|–)\s*(\d+(?:[.,]\d+)?)\s*(trieu|tr\b|m\b)/);
    if (rangeMillionMatch) return Math.round(Number(rangeMillionMatch[2].replace(',', '.')) * 1000000);

    const millionMatch = normalized.match(/(\d+(?:[.,]\d+)?)\s*(trieu|tr\b|m\b)/);
    if (millionMatch) return Math.round(Number(millionMatch[1].replace(',', '.')) * 1000000);

    const compact = normalized.replace(/\s+/g, '');
    if (/[.,]/.test(compact)) {
      if (!/^\d{1,3}(?:[.,]\d{3}){1,3}$/.test(compact)) return null;
      const number = Number(compact.replace(/[.,]/g, ''));
      if (Number.isFinite(number) && number > 0) return number;
      return null;
    }

    if (!/^\d+$/.test(compact)) return null;
    const number = Number(compact);
    if (!Number.isFinite(number) || number <= 0) return null;
    return number;
  };

  const parseSizeToNumber = (value) => {
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    const text = normalizeVietnameseText(value ?? '');
    if (!text) return null;
    const explicit = text.match(/\b(32|40|42|43|49|50|55|58|60|65|70|75|77|85|86|98)\s*(inch|in|inh|\")?\b/);
    if (explicit) return Number(explicit[1]);
    const generic = text.match(/\b(\d{2})\b/);
    return generic ? Number(generic[1]) : null;
  };

  const normalizeProductForChatbot = (product = {}, index = 0) => {
    const id = getProductValue(product, ['id', 'slug', 'code', 'product_id', 'productId', 'sku']);
    const brand = String(getProductValue(product, ['brand', 'manufacturer', 'vendor']) || '').trim();
    const model = String(getProductValue(product, ['model', 'model_name', 'modelName', 'sku']) || '').trim();
    const name = String(getProductValue(product, ['full_name', 'fullName', 'name', 'title', 'product_name', 'productName']) || model || brand || 'Sản phẩm tivi').trim();
    const size = getProductValue(product, ['size', 'screen_size', 'screenSize']);
    const type = String(getProductValue(product, ['type', 'product_type', 'productType', 'category']) || '').trim();
    const category = String(getProductValue(product, ['category']) || '').trim();
    const subcategory = String(getProductValue(product, ['subcategory', 'sub_category']) || '').trim();
    const displayTechnology = String(getProductValue(product, ['technology', 'display_technology', 'displayTechnology', 'screen_type', 'screenType', 'panel_type', 'panelType']) || '').trim();
    const condition = String(getProductValue(product, ['condition', 'status']) || '').trim();
    const warranty = String(getProductValue(product, ['warranty', 'badge']) || '').trim();
    const stockStatus = String(getProductValue(product, ['stock_status', 'stockStatus', 'availability', 'inventory_status']) || '').trim();
    const price = getProductValue(product, ['price', 'salePrice', 'sale_price', 'sellingPrice', 'selling_price', 'finalPrice', 'final_price']);
    const oldPrice = getProductValue(product, ['old_price', 'oldPrice', 'compareAtPrice', 'compare_at_price', 'originalPrice', 'original_price']);
    const images = getProductValue(product, ['images']);
    const image = String(getProductValue(product, ['image', 'image_url', 'imageUrl', 'thumbnail', 'thumbnail_url']) || (Array.isArray(images) ? images[0] : '') || '').trim();
    const featuresText = stringifyProductInfo([
      getProductValue(product, ['features']),
      getProductValue(product, ['description']),
      getProductValue(product, ['overview']),
      getProductValue(product, ['specifications']),
    ]);
    const explicitSizeNumber = parseSizeToNumber(size);
    const nameSizeNumber = parseSizeToNumber(name);
    const modelSizeNumber = parseSizeToNumber(model);
    const detectedSizeNumbers = Array.from(new Set([explicitSizeNumber, nameSizeNumber, modelSizeNumber].filter(Boolean)));
    const resolvedSizeNumber = nameSizeNumber || explicitSizeNumber || modelSizeNumber || null;
    const normalizedProduct = {
      id: id ? String(id).trim() : '',
      brand,
      model,
      name,
      fullName: name,
      size: String(size || '').trim(),
      sizeNumber: resolvedSizeNumber,
      sizeConflict: detectedSizeNumbers.length > 1,
      type,
      category,
      subcategory,
      displayTechnology,
      condition,
      warranty,
      stockStatus,
      priceNumber: parseVietnamesePriceToNumber(price),
      priceText: formatPriceNumberForChatbot(price),
      invalidPrice: Boolean(price !== '' && price !== null && price !== undefined && !parseVietnamesePriceToNumber(price)),
      oldPriceNumber: parseVietnamesePriceToNumber(oldPrice),
      oldPriceText: oldPrice ? formatPriceNumberForChatbot(oldPrice) : '',
      image,
      detailUrl: '',
      featuresText,
      isFeatured: Boolean(product.is_featured ?? product.isFeatured ?? product.featured ?? false),
      isActive: product.is_active ?? product.isActive ?? product.active ?? true,
      href: product.href || product.detailUrl || product.detail_url || product.url || '',
      source: product.__chatbotSource || 'unknown',
      sourcePriority: Number(product.__chatbotPriority || 0),
      sourceIndex: index,
    };
    normalizedProduct.detailUrl = normalizedProduct.href || createProductDetailUrl(normalizedProduct);
    normalizedProduct.searchableText = normalizeVietnameseText([
      normalizedProduct.id,
      normalizedProduct.brand,
      normalizedProduct.model,
      normalizedProduct.name,
      normalizedProduct.size,
      normalizedProduct.type,
      normalizedProduct.category,
      normalizedProduct.subcategory,
      normalizedProduct.displayTechnology,
      normalizedProduct.condition,
      normalizedProduct.warranty,
      normalizedProduct.stockStatus,
      normalizedProduct.priceText,
      normalizedProduct.featuresText,
    ].join(' '));
    return normalizedProduct;
  };

  const pickText = (root, selectors = []) => {
    for (const selector of selectors) {
      const element = root.querySelector(selector);
      const text = element?.textContent?.trim();
      if (text) return text;
      const attrText = element?.getAttribute?.('aria-label')?.trim();
      if (attrText) return attrText;
    }
    return '';
  };

  const pickAttribute = (root, selectors = [], attribute = 'src') => {
    for (const selector of selectors) {
      const element = root.querySelector(selector);
      const value = element?.getAttribute?.(attribute)?.trim();
      if (value) return value;
    }
    return '';
  };

  const isElementHiddenFromChatbotScrape = (element) => {
    if (!element) return true;
    if (element.hidden || element.getAttribute?.('aria-hidden') === 'true') return true;
    const style = window.getComputedStyle ? window.getComputedStyle(element) : null;
    return style?.display === 'none' || style?.visibility === 'hidden';
  };

  const isOldPriceElement = (element) => {
    if (!element) return false;
    const oldPricePattern = /old|original|compare|strike|was|line-through/i;
    const descriptor = [element.className, element.id, element.getAttribute?.('data-price-type'), element.getAttribute?.('aria-label')].join(' ');
    const style = window.getComputedStyle ? window.getComputedStyle(element) : null;
    return oldPricePattern.test(descriptor)
      || ['DEL', 'S', 'STRIKE'].includes(element.tagName)
      || Boolean(element.closest?.('del, s, strike, .product-price__old, .old-price, .compare-price, .original-price, .strike, [data-old-price]'))
      || style?.textDecorationLine?.includes('line-through');
  };

  const pickDomSalePrice = (root) => {
    const directSelectors = [
      '.product-price__sale',
      '.sale-price',
      '.current-price',
      '.price-current',
      '.price-sale',
      '[data-product-price]',
      '[data-price]',
    ];
    for (const selector of directSelectors) {
      const element = root.querySelector(selector);
      const text = element?.textContent?.trim() || element?.getAttribute?.('data-product-price') || element?.getAttribute?.('data-price') || '';
      if (text && !isElementHiddenFromChatbotScrape(element) && !isOldPriceElement(element) && parseVietnamesePriceToNumber(text)) return text.trim();
    }

    const priceContainer = root.querySelector('.product-price, .price, .product-card-price') || root;
    const candidates = Array.from(priceContainer.querySelectorAll('*'))
      .filter((element) => !isElementHiddenFromChatbotScrape(element) && !isOldPriceElement(element))
      .map((element) => ({ text: element.textContent?.trim() || '', price: parseVietnamesePriceToNumber(element.textContent || '') }))
      .filter((item) => item.text && item.price);

    if (candidates.length) return candidates[candidates.length - 1].text;

    const textWithoutOldPrices = Array.from(priceContainer.childNodes).map((node) => {
      if (node.nodeType === Node.ELEMENT_NODE && (isElementHiddenFromChatbotScrape(node) || isOldPriceElement(node))) return '';
      return node.textContent || '';
    }).join(' ');
    const match = textWithoutOldPrices.match(/(?:gia\s*:?\s*)?\d{1,3}(?:[.,]\d{3}){1,3}\s*(?:đ|₫|vnd|vnđ)?|\d+\s*(?:trieu|triệu|tr\b)/i);
    return match ? match[0].trim() : '';
  };

  const pickDomOldPrice = (root) => {
    const oldElement = root.querySelector('.product-price__old, .old-price, .compare-price, .original-price, del, s, strike, [data-old-price]');
    return oldElement?.textContent?.trim() || oldElement?.getAttribute?.('data-old-price') || '';
  };

  const findProductIdFromHref = (href = '') => {
    if (!href) return '';
    try {
      const url = new URL(href, window.location.href);
      return url.searchParams.get('id') || '';
    } catch (error) {
      const match = String(href).match(/[?&]id=([^&]+)/);
      return match ? decodeURIComponent(match[1]) : '';
    }
  };

  const readDomProductsForChatbot = () => {
    const productsFromDom = [];
    const cardSelector = [
      '.product-card',
      '.product-card-wrap',
      '.used-tv-card',
      '.product-item',
      '.product',
      '[data-product-id]',
      '[data-product-card]',
      '[data-used-tv-card]',
      '[data-new-tv-card]',
    ].join(', ');

    document.querySelectorAll(cardSelector).forEach((card, index) => {
      if (card.closest(CHATBOT_PRODUCT_SOURCE_EXCLUDE_SELECTOR) || isElementHiddenFromChatbotScrape(card)) return;
      const productRoot = card.matches('.product-card-wrap') ? card : card.closest('.product-card-wrap') || card;
      if (productRoot.closest(CHATBOT_PRODUCT_SOURCE_EXCLUDE_SELECTOR) || isElementHiddenFromChatbotScrape(productRoot)) return;
      const link = card.matches('a[href]') ? card : productRoot.querySelector('a[href]');
      const href = link?.getAttribute('href') || '';
      const name = pickText(productRoot, ['.product-card-name', '.product-title', '.product-name', 'h3', 'h2', '[data-product-name]', '[data-title]']);
      const explicitModel = pickText(productRoot, ['.product-card-model', '.product-model', '.model', '[data-product-model]', '[data-model]']);
      const inferredModel = (name || productRoot.textContent || '').match(/\b(?:UA|QA|KD|XR|KDL|OLED|QNED|TCL|L|55|43|50|65)[A-Z0-9-]{4,}\b/i)?.[0] || '';
      const model = explicitModel || inferredModel;
      const brand = pickText(productRoot, ['.product-card-brand', '.product-brand', '.brand', '[data-product-brand]', '[data-brand]'])
        || productRoot.getAttribute('data-used-brand')
        || productRoot.getAttribute('data-new-brand')
        || '';
      const size = pickText(productRoot, ['.product-size', '.product-card__size', '.screen-size', '[data-product-size]', '[data-size]'])
        || productRoot.getAttribute('data-used-size')
        || productRoot.getAttribute('data-new-size')
        || '';
      const type = pickText(productRoot, ['.product-type', '.product-card__type', '.category', '[data-product-type]', '[data-type]'])
        || productRoot.getAttribute('data-used-type')
        || productRoot.getAttribute('data-new-type')
        || '';
      const price = pickDomSalePrice(productRoot);
      const oldPrice = pickDomOldPrice(productRoot);
      const image = pickAttribute(productRoot, ['img.product-card__image', 'img'], 'src') || pickAttribute(productRoot, ['img'], 'data-src');
      const badge = pickText(productRoot, ['.product-card__badge', '.badge']);
      const allText = productRoot.textContent?.trim() || '';

      if (name || model || brand || price || allText) {
        productsFromDom.push({
          id: productRoot.getAttribute('data-product-id') || findProductIdFromHref(href) || '',
          fullName: name || allText.slice(0, 90),
          model,
          brand,
          size,
          type,
          price,
          oldPrice,
          image,
          href,
          badge,
          features: allText,
          __chatbotSource: 'dom',
          __chatbotPriority: PRODUCT_SOURCE_PRIORITY.dom,
        });
      }
    });
    return productsFromDom;
  };

  const cloneProductsWithSource = (items = [], source = 'unknown', priority = PRODUCT_SOURCE_PRIORITY.unknown) => items.map((item) => ({
    ...(item || {}),
    __chatbotSource: item?.__chatbotSource || source,
    __chatbotPriority: item?.__chatbotPriority ?? priority,
  }));

  const collectProductArraysFromObject = (source, rawProducts, sourceName = 'state', priority = PRODUCT_SOURCE_PRIORITY.live) => {
    if (!source || typeof source !== 'object') return;
    [
      'products',
      'allProducts',
      'loadedProducts',
      'siteProducts',
      'currentProducts',
      'filteredProducts',
      'visibleProducts',
      'supabaseProducts',
      'productCache',
      'cachedProducts',
      'items',
    ].forEach((key) => {
      if (Array.isArray(source[key])) rawProducts.push(...cloneProductsWithSource(source[key], `${sourceName}.${key}`, priority));
    });
  };

  const getProductDedupKeys = (product) => {
    const keys = [];
    const id = normalizeVietnameseText(product.id || '');
    const model = normalizeVietnameseText(product.model || '').replace(/\s+/g, '');
    if (id) keys.push(`id:${id}`);
    if (model) keys.push(`model:${model}`);
    return keys.length ? keys : [`name:${normalizeVietnameseText(product.name || product.fullName || '')}`];
  };

  const mergeChatbotProducts = (existing, incoming) => {
    const primary = incoming.sourcePriority >= existing.sourcePriority ? incoming : existing;
    const secondary = primary === incoming ? existing : incoming;
    return {
      ...secondary,
      ...primary,
      id: primary.id || secondary.id,
      brand: primary.brand || secondary.brand,
      model: primary.model || secondary.model,
      name: primary.name || secondary.name,
      fullName: primary.fullName || secondary.fullName,
      size: primary.size || secondary.size,
      sizeNumber: primary.sizeNumber || secondary.sizeNumber,
      sizeConflict: Boolean(primary.sizeConflict || secondary.sizeConflict),
      type: primary.type || secondary.type,
      category: primary.category || secondary.category,
      subcategory: primary.subcategory || secondary.subcategory,
      displayTechnology: primary.displayTechnology || secondary.displayTechnology,
      condition: primary.condition || secondary.condition,
      warranty: primary.warranty || secondary.warranty,
      stockStatus: primary.stockStatus || secondary.stockStatus,
      priceNumber: primary.priceNumber,
      priceText: primary.priceText,
      invalidPrice: primary.invalidPrice,
      oldPriceNumber: primary.oldPriceNumber,
      oldPriceText: primary.oldPriceText,
      image: primary.image || secondary.image,
      href: primary.href || secondary.href,
      detailUrl: primary.detailUrl || secondary.detailUrl,
      featuresText: primary.featuresText || secondary.featuresText || '',
      searchableText: primary.searchableText || secondary.searchableText || '',
      source: primary.source,
      sourcePriority: primary.sourcePriority,
      isActive: primary.isActive,
    };
  };

  const summarizeProductSources = (products = []) => products.reduce((summary, product) => {
    const source = product.source || 'unknown';
    summary[source] = (summary[source] || 0) + 1;
    return summary;
  }, {});

  const getAvailableProductsForChatbot = () => {
    if (chatbotCatalogCache.length) return chatbotCatalogCache;
    const rawProducts = [];
    try {
      const currentKeys = [
        'currentProducts',
        'anhMinhProducts',
        'siteProducts',
        'loadedProducts',
        'allProducts',
        'filteredProducts',
        'visibleProducts',
        'supabaseProducts',
        'productCache',
        'cachedProducts',
      ];
      const liveProducts = [];
      currentKeys.forEach((key) => {
        if (Array.isArray(window[key])) liveProducts.push(...cloneProductsWithSource(window[key], `window.${key}`, PRODUCT_SOURCE_PRIORITY.live));
      });

      [
        window.AnhMinhStore,
        window.anhMinhStore,
        window.AnhMinhProductsState,
        window.AnhMinhProductStore,
        window.anhMinhProductStore,
        window.AnhMinhSupabase,
        window.anhMinhSupabase,
      ].forEach((state, index) => collectProductArraysFromObject(state, liveProducts, `state${index + 1}`, PRODUCT_SOURCE_PRIORITY.supabase));

      if (liveProducts.length) rawProducts.push(...liveProducts);
      else rawProducts.push(...readDomProductsForChatbot());

    } catch (error) {
      console.warn('[AM AI] Không thể lấy dữ liệu sản phẩm cho chatbot.', error);
      return [];
    }

    const unique = new Map();
    const aliasToPrimaryKey = new Map();
    rawProducts.forEach((item, index) => {
      const product = normalizeProductForChatbot(item, index);
      if (!product.name && !product.model && !product.brand && !product.priceNumber) return;
      const keys = getProductDedupKeys(product).filter(Boolean);
      const existingKey = keys.map((key) => aliasToPrimaryKey.get(key) || (unique.has(key) ? key : '')).find(Boolean);
      const primaryKey = existingKey || keys[0] || `product-${index}`;
      const mergedProduct = existingKey ? mergeChatbotProducts(unique.get(existingKey), product) : product;
      unique.set(primaryKey, mergedProduct);
      keys.forEach((key) => aliasToPrimaryKey.set(key, primaryKey));
    });

    return Array.from(unique.values()).filter((product) => {
      const source = String(product.source || '').toLowerCase();
      if (source.includes('fallback') || source.includes('products.js')) return false;
      if (product.isActive === false || product.isActive === 'false') return false;
      const stock = normalizeVietnameseText(product.stockStatus || '');
      if (['unavailable', 'out_of_stock', 'out of stock', 'het hang', 'ngung kinh doanh'].some((value) => stock.includes(value))) return false;
      return product.name || product.model || product.priceNumber;
    });
  };

  const loadAuthoritativeChatbotCatalog = async () => {
    if (chatbotCatalogCache.length) return chatbotCatalogCache;
    if (chatbotCatalogPromise) return chatbotCatalogPromise;
    chatbotCatalogPromise = (async () => {
      const storeSupabase = window.AnhMinhSupabase || window.anhMinhSupabase;
      if (storeSupabase?.isConfigured && storeSupabase.client) {
        try {
          const { data, error } = await storeSupabase.client
            .from('products')
            .select('*')
            .eq('is_active', true)
            .order('sort_order', { ascending: true });
          if (error) throw error;
          if (Array.isArray(data)) {
            chatbotCatalogCache = data
              .map((item, index) => normalizeProductForChatbot({ ...item, __chatbotSource: 'supabase.active', __chatbotPriority: PRODUCT_SOURCE_PRIORITY.supabase }, index))
              .filter((product) => product.isActive !== false);
            return chatbotCatalogCache;
          }
        } catch (error) {
          console.warn('[AM AI] Không thể tải catalog active; chatbot dùng catalog đã publish trên trang.', { stage: 'catalog_load', message: error?.message || String(error) });
        }
      }
      chatbotCatalogCache = getAvailableProductsForChatbot();
      return chatbotCatalogCache;
    })();
    return chatbotCatalogPromise;
  };

  const getRecommendedRangeForArea = (area, roomType) => {
    if (roomType === 'bedroom' || roomType === 'small') return { min: 32, max: 43, label: '32–43 inch' };
    if (!area) return null;
    if (area <= 20) return { min: 43, max: 43, label: '43 inch' };
    if (area <= 25) return { min: 43, max: 50, label: '43–50 inch' };
    if (area < 30) return { min: 50, max: 55, label: '50–55 inch' };
    if (area <= 40) return { min: 55, max: 65, label: '55–65 inch' };
    return { min: 65, max: 75, label: '65–75 inch' };
  };

  const getRecommendedRangeForDistance = (distance) => {
    if (!distance) return null;
    if (distance < 2) return { min: 43, max: 50, label: '43–50 inch' };
    if (distance < 2.5) return { min: 50, max: 55, label: '50–55 inch' };
    if (distance <= 3) return { min: 55, max: 65, label: '55–65 inch' };
    return { min: 65, max: 98, label: '65 inch trở lên' };
  };

  const parseViewingDistanceFromMessage = (normalizedMessage = '') => {
    const directMatch = normalizedMessage.match(/(?:cach(?:\s+tivi)?|ngoi(?:\s+cach(?:\s+tivi)?)?|khoang cach xem)\s*(?:khoang|tam)?\s*(\d+(?:[.,]\d+)?)\s*(m|met|meter|mét)\b/);
    if (directMatch) return Number(directMatch[1].replace(',', '.'));
    const reverseMatch = normalizedMessage.match(/\b(\d+(?:[.,]\d+)?)\s*(m|met|meter|mét)\s*(?:thi|nen)?\s*(?:mua|chon|xem|ngoi|cach)/);
    if (reverseMatch && hasAny(normalizedMessage, ['khoang cach', 'ngoi cach', 'cach tivi', 'mua may inch', 'bao nhieu inch'])) {
      return Number(reverseMatch[1].replace(',', '.'));
    }
    return null;
  };

  const escapeRegExp = (value = '') => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  const isWeakSeriesAlias = (alias = '') => {
    const compactAlias = normalizeVietnameseText(alias).replace(/\s+/g, '');
    return compactAlias.length <= 2 && !/\d/.test(compactAlias);
  };

  const textHasAlias = (text = '', alias = '') => {
    const normalizedText = normalizeVietnameseText(text);
    const normalizedAlias = normalizeVietnameseText(alias);
    if (!normalizedText || !normalizedAlias || isWeakSeriesAlias(normalizedAlias)) return false;
    if (normalizedAlias.includes(' ')) {
      const phrasePattern = new RegExp(`(^|[^a-z0-9])${escapeRegExp(normalizedAlias).replace(/\s+/g, '\\s+')}([^a-z0-9]|$)`);
      return phrasePattern.test(normalizedText);
    }
    return new RegExp(`(^|[^a-z0-9])${escapeRegExp(normalizedAlias)}([^a-z0-9]|$)`).test(normalizedText);
  };

  const getSeriesOptionsForBrand = (brand) => {
    if (brand && TV_SERIES_BY_BRAND_CHATBOT[brand]) return TV_SERIES_BY_BRAND_CHATBOT[brand];
    return Object.values(TV_SERIES_BY_BRAND_CHATBOT)
      .flat()
      .filter((series, index, allSeries) => allSeries.findIndex((item) => item.label === series.label) === index);
  };

  const TOSHIBA_MODEL_SERIES_PATTERNS = [
    { label: 'Z Series', patterns: [/\b(?:\d{2})?z(?:670|770)[a-z0-9]*\b/] },
    { label: 'M Series', patterns: [/\b(?:\d{2})?m(?:550|650)[a-z0-9]*\b/] },
    { label: 'C Series', patterns: [/\b(?:\d{2})?c350(?:lp)?\b/, /\b(?:\d{2})?c450[a-z0-9]*\b/] },
    { label: 'V Series', patterns: [/\b(?:32|43)?v35(?:rp)?\b/] },
  ];

  const detectToshibaModelSeriesFromText = (text = '') => {
    const compactText = normalizeVietnameseText(text).replace(/[^a-z0-9]+/g, ' ');
    return TOSHIBA_MODEL_SERIES_PATTERNS.find((series) => series.patterns.some((pattern) => pattern.test(compactText)))?.label || '';
  };

  const detectToshibaModelSeries = (product = {}) => detectToshibaModelSeriesFromText(getProductSeriesHaystack(product));

  const detectTvSeriesFromMessage = (normalizedMessage = '', brand = '') => {
    const message = normalizeVietnameseText(normalizedMessage);
    if (normalizeVietnameseText(brand) === 'toshiba') {
      const toshibaModelSeries = detectToshibaModelSeriesFromText(message);
      if (toshibaModelSeries) {
        const option = getSeriesOptionsForBrand(brand).find((series) => series.label === toshibaModelSeries);
        return {
          series: normalizeVietnameseText(toshibaModelSeries),
          seriesLabel: toshibaModelSeries,
          aliases: option?.aliases || [toshibaModelSeries],
        };
      }
    }
    const options = getSeriesOptionsForBrand(brand)
      .flatMap((series) => series.aliases.map((alias) => ({ ...series, alias: normalizeVietnameseText(alias) })))
      .sort((a, b) => b.alias.length - a.alias.length || b.label.length - a.label.length);
    const match = options.find((series) => textHasAlias(message, series.alias));
    if (!match) return null;
    return {
      series: normalizeVietnameseText(match.label),
      seriesLabel: match.label,
      aliases: getSeriesOptionsForBrand(brand).find((series) => series.label === match.label)?.aliases || [match.alias],
    };
  };

  const normalizeComparisonKey = (label = '') => normalizeVietnameseText(label).replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

  const getSeriesComparisonProfileByLabel = (label = '') => {
    const normalizedLabel = normalizeVietnameseText(label);
    return Object.values(TV_SERIES_COMPARISON_PROFILES).find((profile) => (
      normalizeVietnameseText(profile.label) === normalizedLabel
      || profile.aliases.some((alias) => normalizeVietnameseText(alias) === normalizedLabel)
    )) || null;
  };

  const getAllSeriesComparisonOptions = () => {
    const fromProfiles = Object.values(TV_SERIES_COMPARISON_PROFILES);
    const fromSeriesMap = Object.values(TV_SERIES_BY_BRAND_CHATBOT).flat().map((series) => ({
      ...series,
      ...(getSeriesComparisonProfileByLabel(series.label) || {}),
      label: series.label,
      aliases: [...new Set([...(getSeriesComparisonProfileByLabel(series.label)?.aliases || []), ...series.aliases])],
    }));
    return [...fromProfiles, ...fromSeriesMap]
      .filter((series, index, allSeries) => allSeries.findIndex((item) => item.label === series.label) === index);
  };

  const getDefaultBrandForSeries = (seriesLabel = '') => {
    const brandEntry = Object.entries(TV_SERIES_BY_BRAND_CHATBOT).find(([, seriesList]) => (
      seriesList.some((series) => series.label === seriesLabel)
    ));
    return brandEntry ? brandEntry[0] : '';
  };

  const findAliasMatchSpan = (message = '', alias = '') => {
    const normalizedAlias = normalizeVietnameseText(alias);
    if (!message || !normalizedAlias) return null;
    if (normalizedAlias.includes(' ')) {
      const index = message.indexOf(normalizedAlias);
      return index >= 0 ? { start: index, end: index + normalizedAlias.length } : null;
    }
    const match = message.match(new RegExp(`(^|[^a-z0-9])${escapeRegExp(normalizedAlias)}([^a-z0-9]|$)`));
    if (match?.index !== undefined) {
      const start = match.index + (match[1] ? match[1].length : 0);
      return { start, end: start + normalizedAlias.length };
    }
    return null;
  };

  const findAliasIndex = (message = '', alias = '') => {
    const span = findAliasMatchSpan(message, alias);
    if (span) return span.start;
    const normalizedAlias = normalizeVietnameseText(alias);
    const compactAlias = normalizedAlias.replace(/\s+/g, '');
    if (compactAlias.length >= 4) return message.replace(/\s+/g, '').indexOf(compactAlias);
    return -1;
  };

  const detectComparedBrands = (normalizedMessage = '') => TV_BRANDS
    .map((brand) => ({ type: 'brand', key: brand, label: TV_BRAND_LABELS[brand], profile: TV_BRAND_COMPARISON_PROFILES[brand], index: findAliasIndex(normalizedMessage, brand) }))
    .filter((brand) => brand.index >= 0 && brand.profile)
    .sort((a, b) => a.index - b.index);

  const detectComparedSeries = (normalizedMessage = '') => {
    const message = normalizeVietnameseText(normalizedMessage);
    const options = getAllSeriesComparisonOptions()
      .flatMap((series) => series.aliases.map((alias) => ({
        ...series,
        key: normalizeComparisonKey(series.label),
        alias,
        normalizedAlias: normalizeVietnameseText(alias),
      })))
      .sort((a, b) => b.normalizedAlias.length - a.normalizedAlias.length || b.label.length - a.label.length);
    const matches = [];
    const spansOverlap = (spanA, spanB) => spanA && spanB && spanA.start < spanB.end && spanB.start < spanA.end;
    options.forEach((series) => {
      if (matches.some((match) => match.label === series.label)) return;
      const profile = getSeriesComparisonProfileByLabel(series.label);
      if (!profile || !textHasAlias(message, series.alias)) return;
      const span = findAliasMatchSpan(message, series.alias) || { start: findAliasIndex(message, series.alias), end: findAliasIndex(message, series.alias) + series.normalizedAlias.length };
      if (span.start < 0 || matches.some((match) => spansOverlap(span, match.span))) return;
      matches.push({
        type: 'series',
        key: normalizeComparisonKey(profile.label),
        label: profile.label,
        profile,
        aliases: profile.aliases,
        defaultBrand: getDefaultBrandForSeries(profile.label),
        contextBrand: '',
        index: span.start,
        span,
      });
    });

    const brands = detectComparedBrands(message);
    matches.forEach((series) => {
      const nearbyBrand = brands
        .map((brand) => ({ ...brand, isBeforeSeries: brand.index <= series.index, distance: Math.min(Math.abs(brand.index - series.index), Math.abs(brand.index - (series.span?.end || series.index))) }))
        .filter((brand) => (brand.isBeforeSeries && series.index - brand.index <= 35) || (!brand.isBeforeSeries && brand.distance <= 12))
        .sort((a, b) => Number(b.isBeforeSeries) - Number(a.isBeforeSeries) || a.distance - b.distance)[0];
      series.contextBrand = nearbyBrand?.label || series.defaultBrand || '';
    });
    return matches.sort((a, b) => a.index - b.index);
  };

  const detectComparisonEntities = (normalizedMessage = '') => {
    const brands = detectComparedBrands(normalizedMessage);
    const series = detectComparedSeries(normalizedMessage);
    const seriesContextBrands = new Set(series.map((item) => normalizeVietnameseText(item.contextBrand)).filter(Boolean));
    const standaloneBrands = brands.filter((brand) => !seriesContextBrands.has(normalizeVietnameseText(brand.label)));
    return { brands, series, standaloneBrands, all: [...brands, ...series].sort((a, b) => a.index - b.index) };
  };

  const DURABILITY_INTENT_PHRASES = [
    'ben hon', 'hang nao ben', 'cai nao ben', 'loai nao ben', 'mau nao ben', 'dong nao ben',
    'it loi hon', 'it hu hon', 'de hu khong', 'tuoi tho', 'dung lau', 'dung lau hon', 'on dinh hon',
  ];

  const hasDurabilityIntent = (normalizedMessage = '') => {
    const message = normalizeVietnameseText(normalizedMessage);
    if (!message) return false;
    if (hasAny(message, DURABILITY_INTENT_PHRASES)) return true;
    if (/\bben\s+(khong|ko|k)\b/.test(message) && hasAny(message, ['tivi', 'tv', 'model', 'mau', 'hang', ...TV_BRANDS])) return true;
    if (/\b(it\s+loi|it\s+hu|tuoi\s+tho|dung\s+lau|on\s+dinh)\b/.test(message) && hasAny(message, ['tivi', 'tv', 'hang', 'mau', 'model', 'qled', 'oled', 'led', ...TV_BRANDS])) return true;
    return false;
  };

  const hasDurabilityComparisonIntent = (normalizedMessage = '') => {
    const message = normalizeVietnameseText(normalizedMessage);
    if (!hasDurabilityIntent(message)) return false;
    const entities = detectComparisonEntities(message);
    const comparableCount = entities.series.length + entities.brands.length;
    if (comparableCount >= 2) return true;
    return hasAny(message, ['hang nao ben', 'loai nao ben', 'mau nao ben', 'dong nao ben', 'tivi cu hang nao ben', 'tv cu hang nao ben']);
  };

  const isComparisonIntent = (normalizedMessage = '') => {
    const message = normalizeVietnameseText(normalizedMessage);
    if (!message) return false;
    if (hasDurabilityComparisonIntent(message)) return true;
    if (hasAny(message, ['so sanh', 'khac gi', 'khac nhau', 'cai nao hon', 'con nao hon', 'nen chon cai nao', 'nen mua cai nao', 'loai nao tot hon', 'hang nao tot hon', 'dong nao tot hon', 'hon khong', 'co hon', 'bang khong', 'ngon hon'])) return true;
    const entities = detectComparisonEntities(message);
    const comparableCount = entities.series.length + entities.brands.length;
    if (comparableCount < 2) return false;
    if (/\bvs\b/.test(message)) return true;
    if (/(^|\s)(voi|hay)(\s|$)/.test(message)) return true;
    return false;
  };

  const getNeedConclusionPrefix = (need = {}) => {
    if (need.usage?.includes('sports')) return 'Nếu ưu tiên xem bóng đá/phòng sáng';
    if (need.usage?.includes('movies')) return 'Nếu ưu tiên xem phim';
    if (need.budgetLabel) return `Với ngân sách ${need.budgetLabel}`;
    return 'Tóm lại';
  };

  const SERIES_PAIR_CONCLUSIONS = {
    crystal_uhd__qled: 'nếu ngân sách vừa thì Crystal UHD hợp hơn; muốn màu rực, sáng hơn cho phòng khách/xem thể thao thì chọn QLED.',
    crystal_uhd__qned: 'nếu muốn tiết kiệm thì Crystal UHD hợp hơn; muốn hình ảnh nhỉnh hơn và thích LG/webOS thì QNED đáng cân nhắc.',
    nanocell__qled: 'thích màu tự nhiên, webOS và xem gia đình thì nghiêng NanoCell; thích màu nổi, phòng sáng hoặc xem bóng đá thì nghiêng QLED.',
    qled__qned: 'nên chọn theo model cụ thể, giá, bảo hành và hệ điều hành bạn thích dùng; QNED nghiêng hệ LG, QLED có nhiều lựa chọn Samsung/TCL/Hisense.',
    oled__qled: 'phòng sáng/xem bóng đá chọn QLED; xem phim/phòng tối và ngân sách cao hơn thì OLED đáng chọn hơn.',
    mini_led__oled: 'phòng sáng và HDR chọn Mini LED; phòng tối/xem phim cần độ đen sâu thì OLED hợp hơn.',
    nanocell__qned: 'tiết kiệm và xem gia đình chọn NanoCell; muốn nâng cấp độ sáng/màu/tương phản thì QNED đáng cân nhắc.',
    led__qled: 'ngân sách thấp chọn LED/UHD; muốn màu và độ sáng đẹp hơn thì QLED hợp hơn.',
    qled__uhd: 'ngân sách thấp chọn UHD/4K UHD; muốn màu và độ sáng đẹp hơn thì QLED hợp hơn.',
    bravia__qled: 'thích màu tự nhiên/phim/thể thao mượt thì nghiêng Sony BRAVIA; thích màu rực, phòng sáng và nhiều tính năng thì Samsung QLED đáng cân nhắc.',
    bravia_xr__qled: 'thích xử lý hình ảnh tự nhiên thì nghiêng Sony BRAVIA XR; thích màu rực, sáng và tính năng thông minh thì Samsung QLED hợp hơn.',
    neo_qled__oled: 'phòng sáng, HDR và thể thao nghiêng Neo QLED; xem phim/phòng tối, cần độ đen sâu thì OLED hợp hơn.',
  };

  const BRAND_PAIR_CONCLUSIONS = {
    lg__samsung: 'thích màu nổi, phòng sáng, nhiều lựa chọn thì nghiêng Samsung; thích webOS, OLED hoặc màu tự nhiên thì nghiêng LG. Ngân sách thấp/vừa nên so model và giá thực tế.',
    samsung__sony: 'muốn nhiều lựa chọn và tính năng thông minh thì Samsung dễ chọn; ưu tiên hình ảnh tự nhiên, chuyển động tốt thì Sony đáng cân nhắc hơn.',
    lg__sony: 'xem phim/OLED và thích giao diện dễ dùng thì LG hợp; ưu tiên xử lý hình ảnh tự nhiên, chuyển động thể thao thì Sony mạnh.',
    samsung__tcl: 'muốn tiết kiệm/cấu hình cao trong tầm giá thì TCL đáng xem; muốn thương hiệu, Tizen và hệ sinh thái thì Samsung hợp hơn.',
    hisense__tcl: 'hai hãng đều cạnh tranh về cấu hình; nên so trực tiếp model, giá, bảo hành và kích thước đang có.',
    tcl__xiaomi: 'ưu tiên giá mềm và app cơ bản thì Xiaomi hợp; ưu tiên hình ảnh/cấu hình như QLED/Mini LED thì TCL đáng cân nhắc.',
    samsung__toshiba: 'tiết kiệm, dễ dùng cho gia đình thì Toshiba hợp; muốn nhiều công nghệ, màu đẹp và phân khúc rộng hơn thì Samsung đáng chọn.',
  };

  const getPairKey = (a = '', b = '') => [normalizeComparisonKey(a), normalizeComparisonKey(b)].sort().join('__');
  const getOrderedPairKey = (a = '', b = '') => `${normalizeComparisonKey(a)}__${normalizeComparisonKey(b)}`;

  const buildSeriesEntityLabel = (entity = {}) => entity.contextBrand && !entity.label.toLowerCase().includes(entity.contextBrand.toLowerCase())
    ? `${entity.contextBrand} ${entity.label}`
    : entity.label;

  const getSeriesConclusion = (seriesA, seriesB, need = {}) => {
    const pairConclusion = SERIES_PAIR_CONCLUSIONS[getPairKey(seriesA.key, seriesB.key)] || SERIES_PAIR_CONCLUSIONS[getOrderedPairKey(seriesA.key, seriesB.key)];
    if (pairConclusion) return `${getNeedConclusionPrefix(need)}: ${pairConclusion}`;
    if (seriesA.profile.level === seriesB.profile.level) return `Tóm lại: hai dòng khá gần phân khúc, nên chọn theo model cụ thể, giá, bảo hành và hệ điều hành bạn thích dùng.`;
    const lower = seriesA.profile.level < seriesB.profile.level ? seriesA : seriesB;
    const higher = lower === seriesA ? seriesB : seriesA;
    return `Tóm lại: muốn tiết kiệm thì ${buildSeriesEntityLabel(lower)} dễ tiếp cận hơn; muốn nâng chất lượng hình ảnh thì ${buildSeriesEntityLabel(higher)} đáng cân nhắc hơn.`;
  };

  const shouldSuggestProductsAfterComparison = (need = {}) => Boolean(
    need.requestedSize || need.minBudget || need.maxBudget || need.targetBudget || need.type || need.roomArea || need.roomType || need.viewingDistance
  );


  const getComparisonNextStepText = (need = {}) => shouldSuggestProductsAfterComparison(need)
    ? 'AM AI sẽ lọc mẫu đang có theo ngân sách/kích thước bạn vừa đưa ạ.'
    : 'Bạn cho mình ngân sách và kích thước, AM AI sẽ lọc mẫu đang có trên web nha.';

  const appendComparisonProductSuggestions = (reply, message, need, normalizedMessage) => {
    if (!shouldSuggestProductsAfterComparison(need, normalizedMessage)) return reply;
    const recommendationReply = recommendProductsForMessage(message);
    if (recommendationReply?.products?.length) {
      return {
        ...reply,
        text: `${reply.text}\nAM AI lọc nhanh vài mẫu đang có phù hợp bên dưới ạ.`,
        actions: [callAction(), zaloAction()],
        products: recommendationReply.products,
      };
    }
    return {
      ...reply,
      text: `${reply.text}\nHiện AM AI chưa thấy mẫu phù hợp chính xác trong dữ liệu đang có. Bạn có thể nhắn Zalo hoặc gọi Anh Minh Store để kiểm tra mẫu còn hàng chính xác nhất.`,
      actions: [zaloAction(), callAction()],
      products: [],
    };
  };

  const buildSeriesComparisonReply = (seriesA, seriesB, need = {}, message = '') => {
    const labelA = buildSeriesEntityLabel(seriesA);
    const labelB = buildSeriesEntityLabel(seriesB);
    const text = [
      `Dạ, ${labelA} và ${labelB} khác nhau chủ yếu ở công nghệ hình ảnh và tầm giá ạ.`,
      `• ${labelA}: thường mạnh về ${seriesA.profile.strengths}; phù hợp ${seriesA.profile.bestFor}.`,
      `• ${labelB}: thường mạnh về ${seriesB.profile.strengths}; phù hợp ${seriesB.profile.bestFor}.`,
      `${getSeriesConclusion(seriesA, seriesB, need)} ${getComparisonNextStepText(need)}`,
    ].join('\n');
    const normalizedMessage = normalizeVietnameseText(message || need.normalizedMessage || '');
    return appendComparisonProductSuggestions({ text, actions: [zaloAction(), callAction()], products: [] }, message, need, normalizedMessage);
  };

  const getBrandConclusion = (brandA, brandB, need = {}) => {
    const conclusion = BRAND_PAIR_CONCLUSIONS[getPairKey(brandA.key, brandB.key)];
    if (conclusion) return `Tóm lại: ${conclusion}`;
    if (need.budgetLabel) return `Tóm lại: với ngân sách ${need.budgetLabel}, nên chọn model nào giá tốt hơn, bảo hành rõ hơn và đúng kích thước cần dùng.`;
    return `Tóm lại: tuỳ ngân sách và nhu cầu, mình nên so model cụ thể; hãng nào có giá tốt hơn, bảo hành rõ hơn và đúng công nghệ cần dùng thì đáng chọn hơn.`;
  };

  const buildBrandComparisonReply = (brandA, brandB, need = {}, message = '') => {
    const text = [
      `Dạ, ${brandA.label} và ${brandB.label} đều mạnh, nhưng hợp nhu cầu hơi khác nhau ạ.`,
      `• ${brandA.label}: thường mạnh về ${brandA.profile.strengths}.`,
      `• ${brandB.label}: thường mạnh về ${brandB.profile.strengths}.`,
      `${getBrandConclusion(brandA, brandB, need)} ${getComparisonNextStepText(need)}`,
    ].join('\n');
    const normalizedMessage = normalizeVietnameseText(message || need.normalizedMessage || '');
    return appendComparisonProductSuggestions({ text, actions: [zaloAction(), callAction()], products: [] }, message, need, normalizedMessage);
  };

  const buildMixedComparisonReply = (entityA, entityB, need = {}, message = '') => {
    const brand = entityA.type === 'brand' ? entityA : entityB;
    const series = entityA.type === 'series' ? entityA : entityB;
    const seriesLabel = buildSeriesEntityLabel(series);
    const text = [
      `Dạ, ${brand.label} là hãng tivi, còn ${seriesLabel} là dòng/công nghệ nên mình nên so theo nhu cầu sử dụng ạ.`,
      `• ${brand.label}: thường mạnh về ${brand.profile.strengths}.`,
      `• ${seriesLabel}: thường mạnh về ${series.profile.strengths}; phù hợp ${series.profile.bestFor}.`,
      `Tóm lại: nếu bạn thích hệ sinh thái/thương hiệu ${brand.label} thì chọn model ${brand.label} phù hợp ngân sách; nếu ưu tiên công nghệ ${series.label} thì so các mẫu có ${series.label} theo giá, bảo hành và kích thước.`,
    ].join('\n');
    const normalizedMessage = normalizeVietnameseText(message || need.normalizedMessage || '');
    return appendComparisonProductSuggestions({ text, actions: [zaloAction(), callAction()], products: [] }, message, need, normalizedMessage);
  };

  const getDurabilityBrandGuidance = (brand = {}) => {
    const key = normalizeComparisonKey(brand.key || brand.label || '');
    const fallback = brand.profile || TV_BRAND_COMPARISON_PROFILES[key] || {};
    return DURABILITY_BRAND_GUIDANCE[key] || {
      strengths: fallback.strengths || 'có các dòng tivi phù hợp từng phân khúc',
      note: 'nên so theo model cụ thể, tình trạng máy và chính sách bảo hành',
      quick: 'hợp nếu model đó đúng nhu cầu, giá tốt và bảo hành rõ',
    };
  };

  const getDurabilitySeriesGuidance = (series = {}) => {
    const key = normalizeComparisonKey(series.key || series.label || '');
    const profile = series.profile || getSeriesComparisonProfileByLabel(series.label) || {};
    return DURABILITY_SERIES_GUIDANCE[key] || {
      strengths: profile.strengths || 'có ưu điểm riêng theo từng phân khúc',
      note: 'độ bền phụ thuộc model, tấm nền, môi trường sử dụng và bảo hành',
      quick: profile.bestFor ? `hợp ${profile.bestFor}` : 'nên chọn theo model cụ thể và bảo hành rõ',
    };
  };

  const getDurabilityTopicText = (normalizedMessage = '') => {
    if (hasAny(normalizedMessage, ['it loi', 'it hu', 'de hu'])) return 'ít lỗi';
    if (hasAny(normalizedMessage, ['tuoi tho', 'dung lau', 'on dinh'])) return 'dùng lâu/ổn định';
    return 'độ bền';
  };

  const buildDurabilityGenericReply = (need = {}, message = '') => {
    const normalizedMessage = normalizeVietnameseText(message || need.normalizedMessage || '');
    const oldTvNote = hasAny(normalizedMessage, ['tivi cu', 'tv cu', 'da qua su dung'])
      ? 'Với tivi cũ, độ bền phụ thuộc rất nhiều vào tình trạng máy thực tế, số giờ sử dụng, màn hình, main/nguồn và lịch sử sửa chữa.'
      : 'Độ bền còn phụ thuộc model, cách sử dụng, môi trường đặt tivi và chính sách bảo hành.';
    const text = [
      `Dạ nếu hỏi hãng/dòng nào bền hơn thì AM AI không nên khẳng định tuyệt đối ạ. ${oldTvNote}`,
      '• Nên ưu tiên máy đã kiểm tra kỹ, màn hình ổn, không lỗi nền/sọc/ám màu và có bảo hành rõ.',
      '• Nên so theo model cụ thể hơn là chỉ so theo hãng; cùng một hãng vẫn có dòng phổ thông và dòng cao hơn.',
      'Bạn gửi giúp AM AI 2 hãng/model đang phân vân hoặc ngân sách + kích thước, mình sẽ so kỹ và lọc mẫu đang có phù hợp hơn ạ.',
    ].join('\n');
    return appendComparisonProductSuggestions({ text, actions: [zaloAction(), callAction()], products: [] }, message, need, normalizedMessage);
  };

  const buildSingleDurabilityReply = (entity, need = {}, message = '') => {
    const normalizedMessage = normalizeVietnameseText(message || need.normalizedMessage || '');
    const isSeries = entity.type === 'series';
    const label = entity.label;
    const guide = isSeries ? getDurabilitySeriesGuidance(entity) : getDurabilityBrandGuidance(entity);
    const oldTvLine = hasAny(normalizedMessage, ['tivi cu', 'tv cu', 'da qua su dung'])
      ? '\nNếu mua tivi cũ, nên ưu tiên tình trạng máy thực tế, màn hình ổn và bảo hành rõ hơn là chỉ nhìn hãng/dòng ạ.'
      : '';
    const text = [
      `Dạ ${label} có nhiều model/dòng khác nhau nên AM AI không nên khẳng định bền tuyệt đối ạ.`,
      `• Điểm mạnh: ${guide.strengths}.`,
      `• Lưu ý: ${guide.note}.`,
      `Nên so theo model cụ thể, nơi bán hỗ trợ và chính sách bảo hành. Bạn gửi model hoặc ngân sách + kích thước, AM AI sẽ lọc mẫu phù hợp hơn ạ.${oldTvLine}`,
    ].join('\n');
    return appendComparisonProductSuggestions({ text, actions: [zaloAction(), callAction()], products: [] }, message, need, normalizedMessage);
  };

  const buildDurabilityComparisonReply = (entityA, entityB, need = {}, message = '') => {
    const normalizedMessage = normalizeVietnameseText(message || need.normalizedMessage || '');
    const topic = getDurabilityTopicText(normalizedMessage);
    const isSeriesComparison = entityA.type === 'series' && entityB.type === 'series';
    const labelA = entityA.label;
    const labelB = entityB.label;
    const guideA = isSeriesComparison ? getDurabilitySeriesGuidance(entityA) : getDurabilityBrandGuidance(entityA);
    const guideB = isSeriesComparison ? getDurabilitySeriesGuidance(entityB) : getDurabilityBrandGuidance(entityB);
    const intro = isSeriesComparison
      ? `Dạ ${labelA} và ${labelB} khác nhau về công nghệ nên khó kết luận loại nào bền hơn ạ.`
      : topic === 'ít lỗi'
        ? `Dạ AM AI không nên khẳng định hãng nào ít lỗi hơn tuyệt đối ạ, vì còn tuỳ model và cách sử dụng.`
        : `Dạ nếu nói về ${topic} thì mình nên so theo model cụ thể hơn là chỉ so theo hãng ạ.`;
    const oldTvLine = hasAny(normalizedMessage, ['tivi cu', 'tv cu', 'da qua su dung'])
      ? '\nNếu mua tivi cũ, nên ưu tiên máy đã kiểm tra kỹ, màn hình ổn và có bảo hành rõ.'
      : '';
    const closing = isSeriesComparison
      ? `Tóm lại: ${guideA.quick}; ${guideB.quick}. Quan trọng nhất vẫn là chọn model phù hợp nhu cầu, môi trường dùng và có bảo hành rõ ạ.${oldTvLine}`
      : `Tóm lại: ${guideA.quick}; còn ${guideB.quick}. Quan trọng nhất vẫn là chọn model có bảo hành rõ, nơi bán hỗ trợ tốt và phù hợp ngân sách hơn là chỉ chọn theo hãng ạ.${oldTvLine}`;
    const text = [
      intro,
      `• ${labelA}: ${guideA.strengths}. Lưu ý: ${guideA.note}.`,
      `• ${labelB}: ${guideB.strengths}. Lưu ý: ${guideB.note}.`,
      closing,
    ].join('\n');
    return appendComparisonProductSuggestions({ text, actions: [zaloAction(), callAction()], products: [] }, message, need, normalizedMessage);
  };

  const getComparisonReply = (message = '') => {
    const normalizedMessage = normalizeVietnameseText(message);
    const entities = detectComparisonEntities(normalizedMessage);
    const need = parseTvCustomerNeed(message);
    const modelQueries = extractModelQueries(message);
    const hasDirectModelChoice = modelQueries.length >= 2 && hasAny(normalizedMessage, ['hay', 'voi', 'so sanh', 'khac']);
    if (!isComparisonIntent(normalizedMessage) && !hasDirectModelChoice) return null;
    if (!hasFinancialContext(conversationState, need)) return buildBudgetDiscoveryReply(message, need);
    if (hasDurabilityComparisonIntent(normalizedMessage)) {
      if (entities.series.length >= 2) return buildDurabilityComparisonReply(entities.series[0], entities.series[1], need, message);
      if (entities.standaloneBrands.length >= 2) return buildDurabilityComparisonReply(entities.standaloneBrands[0], entities.standaloneBrands[1], need, message);
      if (entities.brands.length >= 2 && !entities.series.length) return buildDurabilityComparisonReply(entities.brands[0], entities.brands[1], need, message);
      if (entities.all.length >= 2) return buildDurabilityComparisonReply(entities.all[0], entities.all[1], need, message);
      if (need.requestedSize || need.minBudget || need.maxBudget || need.targetBudget || need.roomArea || need.roomType || need.viewingDistance) return null;
      if (entities.series.length === 1) return buildSingleDurabilityReply(entities.series[0], need, message);
      if (entities.standaloneBrands.length === 1) return buildSingleDurabilityReply(entities.standaloneBrands[0], need, message);
      if (entities.brands.length === 1) return buildSingleDurabilityReply(entities.brands[0], need, message);
      return buildDurabilityGenericReply(need, message);
    }
    if (entities.series.length >= 2) return buildSeriesComparisonReply(entities.series[0], entities.series[1], need, message);
    if (entities.standaloneBrands.length >= 2) return buildBrandComparisonReply(entities.standaloneBrands[0], entities.standaloneBrands[1], need, message);
    if (entities.brands.length >= 2 && !entities.series.length) return buildBrandComparisonReply(entities.brands[0], entities.brands[1], need, message);
    if (entities.all.length >= 2) return buildMixedComparisonReply(entities.all[0], entities.all[1], need, message);
    return null;
  };

  const getProductSeriesHaystack = (product = {}) => [
    product.name,
    product.fullName,
    product.full_name,
    product.model,
    product.type,
    product.condition,
    product.features,
    product.featuresText,
    product.description,
    product.overview,
    product.specifications,
    product.searchableText,
  ].map((value) => {
    if (Array.isArray(value)) return value.join(' ');
    if (value && typeof value === 'object') return Object.values(value).join(' ');
    return value || '';
  }).join(' ');

  const productMatchesSeriesAliases = (product = {}, series = {}, haystack = '') => {
    const values = [series.label, ...(series.aliases || [])];
    return values.some((alias) => textHasAlias(haystack, alias));
  };

  const isSonyLedFallbackMatch = (product = {}, need = {}, haystack = '') => {
    if (normalizeVietnameseText(need.brand) !== 'sony' || normalizeVietnameseText(need.seriesLabel) !== 'led') return false;
    const sonyOptions = getSeriesOptionsForBrand('Sony');
    const hasHigherDisplayTechnology = ['OLED', 'Mini LED', 'Full Array LED'].some((label) => {
      const series = sonyOptions.find((option) => normalizeVietnameseText(option.label) === normalizeVietnameseText(label));
      return series && productMatchesSeriesAliases(product, series, haystack);
    });
    return !hasHigherDisplayTechnology;
  };

  const productMatchesSeries = (product, need) => {
    if (!need?.seriesLabel) return false;
    const haystack = getProductSeriesHaystack(product);
    const normalizedBrand = normalizeVietnameseText(need.brand);
    const normalizedNeedSeries = normalizeVietnameseText(need.seriesLabel);
    if (normalizedBrand === 'toshiba') {
      const modelSeries = detectToshibaModelSeries(product);
      if (modelSeries) return normalizeVietnameseText(modelSeries) === normalizedNeedSeries;
    }
    const series = getSeriesOptionsForBrand(need.brand).find((option) => normalizeVietnameseText(option.label) === normalizedNeedSeries);
    const aliases = need.seriesAliases?.length ? need.seriesAliases : series?.aliases || [need.seriesLabel];
    if (normalizedBrand === 'sony' && normalizedNeedSeries === 'led') {
      return isSonyLedFallbackMatch(product, need, haystack);
    }
    return [need.seriesLabel, ...aliases].some((alias) => textHasAlias(haystack, alias));
  };

  const detectBrandFromMessage = (normalizedMessage = '') => {
    const match = Object.entries(TV_BRAND_ALIASES).find(([, aliases]) => aliases.some((alias) => new RegExp(`(^|[^a-z0-9])${escapeRegExp(alias)}([^a-z0-9]|$)`).test(normalizedMessage)));
    return match ? TV_BRAND_LABELS[match[0]] : '';
  };

  const normalizeTechnologyText = (value = '') => normalizeVietnameseText(value)
    .replace(/\bqd[\s-]*mini[\s-]*led\b/g, 'qd mini led')
    .replace(/\bmini[\s-]*led\b/g, 'mini led')
    .replace(/\bq[\s-]*led\b/g, 'qled')
    .replace(/\bfull[\s-]*hd\b/g, 'full hd');

  const detectTechnologyIntent = (value = '') => {
    const text = normalizeTechnologyText(value);
    if (/\bqd mini led\b/.test(text)) return 'qd-mini-led';
    if (/\bmini led\b/.test(text)) return 'mini-led';
    if (/\bneo qled\b|\bqled\b/.test(text)) return 'qled';
    if (/\boled\b/.test(text)) return 'oled';
    if (/\bfull hd\b/.test(text)) return 'full-hd';
    if (/\b4k\b|\bultra hd\b|\buhd\b/.test(text)) return '4k';
    if (/\bhd\b/.test(text)) return 'hd';
    if (/\bled\b/.test(text)) return 'led';
    return '';
  };

  const getProductTechnologies = (product = {}) => {
    const officialText = normalizeTechnologyText([
      product.name,
      product.fullName,
      product.full_name,
      product.category,
      product.subcategory,
      product.displayTechnology,
      product.type,
    ].filter(Boolean).join(' '));
    const compact = officialText.replace(/[^a-z0-9]/g, '');
    const technologies = [];
    if (compact.includes('qdminiled')) technologies.push('qd-mini-led');
    else if (compact.includes('miniled')) technologies.push('mini-led');
    else if (compact.includes('qled')) technologies.push('qled');
    else if (compact.includes('oled')) technologies.push('oled');
    else if (/(^|\s)led($|\s)/.test(officialText)) technologies.push('led');
    if (/\b4k\b|\bultra hd\b|\buhd\b/.test(officialText)) technologies.push('4k');
    else if (/\bfull hd\b/.test(officialText)) technologies.push('full-hd');
    else if (/\bhd\b/.test(officialText)) technologies.push('hd');
    return technologies;
  };

  const parseBudgetFromMessage = (message, normalizedMessage) => {
    const need = {};
    if (hasAny(normalizedMessage, ['khong gioi han ngan sach', 'ngan sach khong gioi han', 'khong gioi han nua', 'gia nao cung duoc'])) {
      need.budgetMode = 'unrestricted';
      need.budgetLabel = 'không giới hạn ngân sách';
      return need;
    }
    const toMoney = (numberText, unit = 'trieu') => {
      const value = Number(String(numberText).replace(',', '.'));
      if (!Number.isFinite(value) || value <= 0) return null;
      return Math.round(value * (/^(k|nghin|ngan)$/.test(unit) ? 1000 : 1000000));
    };
    const rangeMatch = normalizedMessage.match(/(?:tu\s*)?(\d+(?:[.,]\d+)?)\s*(trieu|tr\b|m\b|cu\b|k\b|nghin\b|ngan\b)?\s*(?:-|den|toi|–)\s*(\d+(?:[.,]\d+)?)\s*(trieu|tr\b|m\b|cu\b|k\b|nghin\b|ngan\b)/);
    if (rangeMatch) {
      const unit = rangeMatch[4] || rangeMatch[2] || 'trieu';
      need.minBudget = toMoney(rangeMatch[1], rangeMatch[2] || unit);
      need.maxBudget = toMoney(rangeMatch[3], unit);
      need.budgetLabel = `${rangeMatch[1]}–${rangeMatch[3]} ${/^(k|nghin|ngan)$/.test(unit) ? 'nghìn' : 'triệu'}`;
      return need;
    }

    const belowMatch = normalizedMessage.match(/(?:duoi|khong qua|toi da|duoi muc|nho hon|be hon)\s*(\d+(?:[.,]\d+)?)\s*(trieu|tr\b|m\b|cu\b|k\b|nghin\b|ngan\b)|(?:tam|khoang)?\s*(\d+(?:[.,]\d+)?)\s*(trieu|tr\b|m\b|cu\b|k\b|nghin\b|ngan\b)\s*(?:do lai|tro xuong|tro lai|quay dau)/);
    if (belowMatch) {
      const valueText = belowMatch[1] || belowMatch[3];
      const value = Number(valueText.replace(',', '.'));
      const unit = belowMatch[2] || belowMatch[4] || 'trieu';
      need.maxBudget = toMoney(valueText, unit);
      need.isMaxBudgetStrict = true;
      need.budgetLabel = `không quá ${value} ${/^(k|nghin|ngan)$/.test(unit) ? 'nghìn' : 'triệu'}`;
      return need;
    }

    const belowBareMatch = normalizedMessage.match(/(?:duoi|khong qua|toi da|duoi muc|nho hon|be hon)\s*(\d{1,3})\b(?!\s*(?:inch|in|inh|m2|m\b))/);
    if (belowBareMatch) {
      const value = Number(belowBareMatch[1]);
      need.maxBudget = Math.round(value * 1000000);
      need.isMaxBudgetStrict = true;
      need.budgetLabel = `không quá ${value} triệu`;
      return need;
    }

    const aroundMatch = normalizedMessage.match(/(?:tam|khoang|khoan|gan|tam gia|ngan sach|muc gia|budget)\s*(\d+(?:[.,]\d+)?)\s*(trieu|tr\b|m\b|cu\b|k\b|nghin\b|ngan\b)/);
    if (aroundMatch) {
      const target = toMoney(aroundMatch[1], aroundMatch[2]);
      need.targetBudget = target;
      need.minBudget = Math.round(target * 0.85);
      need.maxBudget = Math.round(target * 1.135);
      need.budgetLabel = `tầm ${Number(aroundMatch[1].replace(',', '.'))} ${/^(k|nghin|ngan)$/.test(aroundMatch[2]) ? 'nghìn' : 'triệu'}`;
      return need;
    }

    const aroundBareMatch = normalizedMessage.match(/(?:tam|khoang|khoan|gan|tam gia|ngan sach|muc gia|budget)\s*(\d{1,3})\b(?!\s*(?:inch|in|inh|m2|m\b))/);
    if (aroundBareMatch) {
      const value = Number(aroundBareMatch[1]);
      const target = Math.round(value * 1000000);
      need.targetBudget = target;
      need.minBudget = Math.round(target * 0.85);
      need.maxBudget = Math.round(target * 1.135);
      need.budgetLabel = `tầm ${value} triệu`;
      return need;
    }

    const millionMatch = normalizedMessage.match(/\b(\d+(?:[.,]\d+)?)\s*(trieu|tr\b|m\b|cu\b|k\b|nghin\b|ngan\b)/);
    if (millionMatch) {
      const target = toMoney(millionMatch[1], millionMatch[2]);
      need.targetBudget = target;
      need.maxBudget = Math.round(target * 1.125);
      need.budgetLabel = `khoảng ${Number(millionMatch[1].replace(',', '.'))} ${/^(k|nghin|ngan)$/.test(millionMatch[2]) ? 'nghìn' : 'triệu'}`;
    }

    const directBudgetAnswer = normalizedMessage.match(/^\s*(\d{1,3})\s*$/);
    if (!need.targetBudget && directBudgetAnswer && conversationState.lastIntent === 'budget_discovery') {
      const value = Number(directBudgetAnswer[1]);
      need.targetBudget = value * 1000000;
      need.minBudget = Math.round(need.targetBudget * 0.85);
      need.maxBudget = Math.round(need.targetBudget * 1.135);
      need.budgetLabel = `tầm ${value} triệu`;
    }

    if (hasAny(normalizedMessage, ['gia re', 're nhat', 'tiết kiệm', 'tiet kiem'])) {
      need.budgetPreference = 'cheap';
      need.budgetLabel = need.budgetLabel || 'ưu tiên giá rẻ';
    }
    if (hasAny(normalizedMessage, ['cao cap', 'hang xin', 'premium'])) {
      need.budgetPreference = 'premium';
      need.budgetLabel = need.budgetLabel || 'ưu tiên cao cấp';
    }
    return need;
  };

  const parseTvCustomerNeed = (message = '') => {
    const originalMessage = String(message || '');
    const normalizedMessage = normalizeVietnameseText(originalMessage);
    const need = {
      originalMessage,
      normalizedMessage,
      usage: [],
      preferences: [],
      requestedSize: null,
      recommendedRange: null,
      hasBuyingIntent: false,
      isVagueAdvice: false,
    };

    need.hasBuyingIntent = RECOMMENDATION_INTENT_KEYWORDS.some((keyword) => normalizedMessage.includes(normalizeVietnameseText(keyword)));
    const detectedBrand = detectBrandFromMessage(normalizedMessage);
    if (detectedBrand) {
      need.brand = detectedBrand;
      need.brandIsSoft = hasAny(normalizedMessage, ['uu tien', 'thich', 'neu duoc', 'neu co']);
    }

    need.excludedBrands = Object.entries(TV_BRAND_ALIASES)
      .filter(([, aliases]) => aliases.some((alias) => new RegExp(`(?:khong|ko|k)\\s+(?:thich\\s+)?${escapeRegExp(alias)}\\b|tru\\s+${escapeRegExp(alias)}\\b`).test(normalizedMessage)))
      .map(([brand]) => TV_BRAND_LABELS[brand]);
    if (need.brand && need.excludedBrands.includes(need.brand)) delete need.brand;

    const detectedSeries = detectTvSeriesFromMessage(normalizedMessage, need.brand);
    if (detectedSeries) {
      need.series = detectedSeries.series;
      need.seriesLabel = detectedSeries.seriesLabel;
      need.seriesAliases = detectedSeries.aliases;
    }

    const areaMatch = normalizedMessage.match(/\b(\d{1,2})\s*(m2|m\s*2|met vuong|mét vuông)\b/);
    if (areaMatch) need.roomArea = Number(areaMatch[1]);
    if (hasAny(normalizedMessage, ['phong ngu'])) {
      need.roomType = 'bedroom';
      need.usage.push('bedroom');
    }
    if (hasAny(normalizedMessage, ['phong khach'])) {
      need.roomType = 'livingroom';
      need.usage.push('livingroom');
    }
    if (hasAny(normalizedMessage, ['phong nho'])) need.roomType = 'small';
    if (hasAny(normalizedMessage, ['phong rong', 'phong lon'])) need.roomType = 'large';
    need.recommendedRange = getRecommendedRangeForArea(need.roomArea, need.roomType);
    if (!need.recommendedRange && need.roomType === 'livingroom') need.recommendedRange = { min: 55, max: 65, label: '55–65 inch' };
    if (need.roomType === 'large' && !need.roomArea) need.recommendedRange = { min: 65, max: 75, label: '65–75 inch' };

    need.viewingDistance = parseViewingDistanceFromMessage(normalizedMessage);
    const distanceRange = getRecommendedRangeForDistance(need.viewingDistance);
    if (distanceRange) need.recommendedRange = distanceRange;

    const sizeMatch = normalizedMessage.match(/\b(32|40|42|43|49|50|55|58|60|65|70|75|77|85|86|98)\s*(inch|in|inh|\")?\b/);
    if (sizeMatch) {
      need.requestedSize = Number(sizeMatch[1]);
      need.sizeIsSoft = hasAny(normalizedMessage, ['tam', 'khoang', 'uu tien', 'neu duoc']);
    }

    Object.assign(need, parseBudgetFromMessage(originalMessage, normalizedMessage));

    const isNewOldChoiceQuestion = hasAny(normalizedMessage, ['tivi moi hay cu', 'tivi cu hay moi', 'mua cu hay mua moi', 'tivi cu voi tivi moi']);
    if (!isNewOldChoiceQuestion && hasAny(normalizedMessage, ['tivi moi', 'tv moi', 'hang moi', 'moi 100%', 'chinh hang'])) need.type = 'Tivi mới';
    if (!isNewOldChoiceQuestion && hasAny(normalizedMessage, ['tivi cu', 'tv cu', 'da qua su dung', 'second hand'])) need.type = 'Tivi cũ';

    need.technology = detectTechnologyIntent(normalizedMessage);
    need.technologyIsSoft = Boolean(need.technology && hasAny(normalizedMessage, ['uu tien', 'thich', 'neu duoc', 'neu co']));
    need.requestedRecommendationCount = hasAny(normalizedMessage, ['chi 1', 'mot lua chon', '1 lua chon', 'chon 1']) ? 1 : 3;
    need.wantsAllResults = hasAny(normalizedMessage, ['xem tat ca', 'tat ca ket qua', 'xem them']);
    need.valuePreference = hasAny(normalizedMessage, ['dang tien', 'ngon trong tam gia', 'can bang']) ? 'value' : hasAny(normalizedMessage, ['re nhat', 'gia thap nhat']) ? 'cheapest' : hasAny(normalizedMessage, ['tot nhat', 'cao cap nhat']) ? 'best' : '';

    if (hasAny(normalizedMessage, ['xem phim', 'xem netflix', 'netflix', 'xem phim nhieu', 'mua tivi xem phim', 'giai tri gia dinh'])) need.usage.push('movies');
    if (hasAny(normalizedMessage, ['bong da', 'world cup', 'the thao', 'xem da banh', 'chuyen dong muot', 'mua tivi xem bong da'])) need.usage.push('sports');
    if (hasAny(normalizedMessage, ['choi game', 'gaming', 'game'])) need.usage.push('gaming');
    if (hasAny(normalizedMessage, ['nguoi lon tuoi', 'nguoi gia dung', 'mua cho ba me', 'mua cho bo me', 'mua cho ong ba', 'de dung', 'remote de bam'])) need.usage.push('elderly');
    if (hasAny(normalizedMessage, ['youtube', 'xem youtube', 'xem youtube thoi', 'mua cho ba me xem youtube'])) need.usage.push('youtube');
    if (hasAny(normalizedMessage, ['hoc online'])) need.usage.push('learning');
    if (hasAny(normalizedMessage, ['karaoke'])) need.usage.push('karaoke');

    ['qled', 'oled', 'mini led', '4k', 'google tv', 'android tv', 'tizen', 'webos', 'am thanh tot', 'hinh anh dep', 'tiet kiem dien', 'bao hanh lau'].forEach((preference) => {
      if (normalizedMessage.includes(preference)) need.preferences.push(preference);
    });
    if (hasAny(normalizedMessage, ['gia re', 're nhat', 'tiết kiệm', 'tiet kiem'])) need.usage.push('cheap');
    if (hasAny(normalizedMessage, ['cao cap'])) need.usage.push('premium');

    const meaningfulSignals = [need.brand, need.technology, need.seriesLabel, need.requestedSize, need.roomArea, need.roomType, need.viewingDistance, need.minBudget, need.maxBudget, need.targetBudget, need.type, ...need.usage, ...need.preferences].filter(Boolean).length;
    const broadBuyingRequest = hasAny(normalizedMessage, [
      'tu van tivi', 'tu van chon tivi', 'chon tivi', 'tu van mua tivi', 'tu van mua tv',
      'shop tu van tivi', 'can mua tivi', 'can mua tv', 'minh can mua tivi', 'toi muon mua tivi',
      'muon mua tivi', 'mua tivi', 'mua tv',
    ]);
    need.isVagueAdvice = need.hasBuyingIntent && meaningfulSignals === 0 && broadBuyingRequest;
    return need;
  };

  const hasAny = (text, keywords) => keywords.some((keyword) => text.includes(normalizeText(keyword)));

  const productMatchesType = (product, type) => {
    if (!type) return false;
    const explicitType = normalizeVietnameseText([product.type, product.category, product.subcategory].join(' '));
    const fallbackType = normalizeVietnameseText([product.name, product.condition].join(' '));
    const haystack = explicitType || fallbackType;
    if (type === 'Tivi mới') return /\b(tivi moi|tv moi|hang moi|moi 100|chinh hang)\b/.test(haystack);
    if (type === 'Tivi cũ') return /\b(tivi cu|tv cu|da qua su dung|second hand)\b/.test(haystack);
    return false;
  };

  const scoreProductForNeed = (product, need) => {
    let score = 0;
    const reasons = [];
    const haystack = product.searchableText || normalizeVietnameseText(JSON.stringify(product));
    const size = product.sizeNumber || parseSizeToNumber([product.size, product.name, product.model].join(' '));
    const price = product.priceNumber;

    if (need.brand && haystack.includes(normalizeVietnameseText(need.brand))) {
      score += 35;
      reasons.push(`đúng hãng ${need.brand}`);
    }

    if (need.seriesLabel) {
      if (productMatchesSeries(product, need)) {
        score += 35;
        reasons.push(`đúng dòng ${need.seriesLabel}`);
      } else {
        score -= 20;
      }
    }

    if (need.type) {
      if (productMatchesType(product, need.type)) {
        score += 35;
        reasons.push(`phù hợp nhu cầu ${need.type.toLowerCase()}`);
      } else if (product.type || product.condition) {
        score -= 40;
      }
    }

    if (need.requestedSize && size) {
      const diff = Math.abs(size - need.requestedSize);
      if (diff === 0) {
        score += 35;
        reasons.push(`đúng kích thước ${need.requestedSize} inch`);
      } else if (diff <= 5) {
        score += 10;
        reasons.push(`kích thước gần ${need.requestedSize} inch`);
      }
    } else if (need.recommendedRange && size) {
      if (size >= need.recommendedRange.min && size <= need.recommendedRange.max) {
        score += 25;
        reasons.push(`nằm trong gợi ý ${need.recommendedRange.label}`);
      } else if (Math.abs(size - need.recommendedRange.min) <= 5 || Math.abs(size - need.recommendedRange.max) <= 5) {
        score += 10;
        reasons.push(`kích thước gần khoảng ${need.recommendedRange.label}`);
      }
    }

    if ((need.minBudget || need.maxBudget || need.targetBudget || need.budgetPreference === 'cheap') && price) {
      const min = need.minBudget || 0;
      const max = need.maxBudget || need.targetBudget || Infinity;
      if (price >= min && price <= max) {
        score += 50;
        if (need.maxBudget) {
          reasons.push(`Giá hiện tại dưới ${Math.round(need.maxBudget / 1000000)} triệu.`);
        } else {
          reasons.push(`giá phù hợp ${need.budgetLabel || 'ngân sách'}`);
        }
      } else if (!need.isMaxBudgetStrict && Number.isFinite(max) && price > max && price <= max * 1.1) {
        score += 15;
        reasons.push('giá chỉ nhỉnh hơn ngân sách khoảng 10%');
      } else if (price < min) {
        score += 15;
        reasons.push('giá thấp hơn ngân sách dự kiến');
      } else if (Number.isFinite(max) && price > max * 1.1) {
        score -= 50;
      }
      if (need.budgetPreference === 'cheap' && price <= 10000000) score += 10;
    }

    if (need.usage.includes('movies') || need.usage.includes('sports')) {
      if (/4k|qled|oled|mini led|hdr|motion/.test(haystack)) {
        score += 10;
        reasons.push(need.usage.includes('sports') ? 'hợp xem bóng đá/thể thao' : 'hợp xem phim');
      }
    }
    if (need.usage.includes('gaming') && /120hz|144hz|game mode|allm|freesync|hdmi 2\.1|hdmi2\.1/.test(haystack)) {
      score += 10;
      reasons.push('có điểm mạnh cho chơi game');
    }
    if (need.usage.includes('bedroom') && size >= 32 && size <= 43) {
      score += 10;
      reasons.push('gọn cho phòng ngủ');
    }
    if (need.usage.includes('livingroom') && size >= 55) {
      score += 10;
      reasons.push('màn hình lớn cho phòng khách');
    }
    if (need.usage.includes('elderly') && ((size >= 43 && size <= 55) || /youtube|google tv|android tv|smart|webos|tizen/.test(haystack))) {
      score += 10;
      reasons.push('dễ dùng cho người lớn tuổi');
    }
    if (need.usage.includes('youtube') && /youtube|google tv|android tv|smart|webos|tizen/.test(haystack)) {
      score += 8;
      reasons.push('phù hợp xem YouTube');
    }
    if (need.usage.includes('cheap') && (productMatchesType(product, 'Tivi cũ') || (price && price <= 10000000))) {
      score += 10;
      reasons.push('ưu tiên tiết kiệm chi phí');
    }
    if (need.usage.includes('premium') && (/qled|oled|mini led|neo qled|sony|samsung/.test(haystack))) {
      score += 10;
      reasons.push('thiên về phân khúc cao cấp');
    }
    need.preferences.forEach((preference) => {
      if (haystack.includes(preference)) {
        score += 8;
        reasons.push(`có ${preference.toUpperCase()}`);
      }
    });
    if (need.preferences.includes('am thanh tot') && /dolby|sound|loa|am thanh/.test(haystack)) {
      score += 8;
      reasons.push('có điểm mạnh về âm thanh');
    }
    if (need.preferences.includes('hinh anh dep') && /4k|qled|oled|mini led|hdr|quantum|triluminos/.test(haystack)) {
      score += 8;
      reasons.push('hình ảnh đẹp trong tầm giá');
    }
    if (need.preferences.includes('bao hanh lau') && product.warranty) {
      score += 8;
      reasons.push('có thông tin bảo hành rõ');
    }

    const stockStatus = normalizeVietnameseText(product.stockStatus || '');
    if (stockStatus.includes('available') || stockStatus.includes('con hang') || stockStatus.includes('coming_soon') || stockStatus.includes('sap ve')) score += 6;
    if (product.isFeatured) score += 5;
    if (product.warranty) score += 5;
    if (!need.brand && !need.type && !need.requestedSize && !need.recommendedRange && !need.maxBudget && !need.usage.length && product.isFeatured) {
      score += 10;
      reasons.push('sản phẩm nổi bật trên website');
    }

    return { product, score, reasons: Array.from(new Set(reasons)).slice(0, 3) };
  };

  const buildUnderstandingText = (need) => {
    const filterParts = [];
    if (need.brand) filterParts.push(need.brand);
    if (need.seriesLabel) filterParts.push(`dòng ${need.seriesLabel}`);
    if (need.requestedSize) filterParts.push(`khoảng ${need.requestedSize} inch`);
    if (need.budgetLabel) filterParts.push(`ngân sách ${need.budgetLabel}`);
    if (need.type) filterParts.push(need.type.toLowerCase());
    if (filterParts.length) return `Dạ, mình sẽ lọc theo ${filterParts.join(', ')}.`;

    const parts = [];
    if (need.roomType === 'bedroom') parts.push('phòng ngủ');
    if (need.roomType === 'livingroom') parts.push('phòng khách');
    if (need.roomArea) parts.push(`khoảng ${need.roomArea}m²`);
    if (need.recommendedRange) parts.push(`kích thước gợi ý ${need.recommendedRange.label}`);
    if (!parts.length) return 'Dạ, mình đã hiểu bạn đang cần tư vấn chọn tivi phù hợp.';
    return `Dạ, mình hiểu bạn đang tìm tivi cho ${parts.join(', ')}.`;
  };

  const buildRecommendationSummary = (need, hasStrongMatch) => {
    if (need.brand && need.seriesLabel && !need.requestedSize && !need.budgetLabel) return `Dạ, mình sẽ ưu tiên ${need.brand} ${need.seriesLabel} trong dữ liệu sản phẩm đang có.`;
    if (need.budgetLabel && !need.brand && !need.seriesLabel && !need.requestedSize && !need.recommendedRange && !need.type) return `${need.budgetLabel.charAt(0).toUpperCase()}${need.budgetLabel.slice(1)} thì hiện trên web mình có vài mẫu phù hợp. Mình gợi ý bạn xem trước các mẫu này:`;
    if (need.recommendedRange) return `Dựa trên nhu cầu này, mình gợi ý ưu tiên tivi ${need.recommendedRange.label} để xem cân đối với không gian.`;
    if (need.usage.includes('elderly')) return 'Với nhu cầu mua cho người lớn tuổi, mình ưu tiên tivi dễ dùng, chữ rõ, âm thanh nghe rõ và có YouTube/ứng dụng cơ bản.';
    if (need.seriesLabel && !need.brand) return `Mình sẽ ưu tiên dòng ${need.seriesLabel} trong dữ liệu sản phẩm đang có.`;
    if (need.requestedSize) return `Mình sẽ ưu tiên các mẫu ${need.requestedSize} inch đang có trong dữ liệu sản phẩm của Anh Minh Store.`;
    if (need.usage.includes('sports')) return 'Với nhu cầu xem bóng đá/World Cup, mình ưu tiên tivi màn hình lớn, 4K và có công nghệ chuyển động tốt.';
    if (need.usage.includes('movies')) return 'Với nhu cầu xem phim, mình ưu tiên tivi 4K, QLED/OLED/Mini LED hoặc mẫu có HDR khi dữ liệu sản phẩm có thông tin này.';
    if (need.usage.includes('cheap')) return 'Với nhu cầu giá rẻ, mình ưu tiên mẫu có giá thấp hơn hoặc tivi cũ đã kiểm tra.';
    if (!hasStrongMatch) return 'Dữ liệu hiện có chưa khớp thật mạnh, nên mình hiển thị các mẫu gần nhất để bạn tham khảo thêm.';
    return 'Trong dữ liệu hiện có trên website, các mẫu phù hợp nhất là:';
  };

  const debugChatbotRecommendations = (sourceSummary, products, need, recommendations) => {
    const ua43u8500f = products.find((product) => normalizeVietnameseText(product.model).replace(/\s+/g, '') === 'ua43u8500f');
    console.debug('[AM AI] product sources', { ...sourceSummary, UA43U8500F: ua43u8500f ? { source: ua43u8500f.source, priceNumber: ua43u8500f.priceNumber, priceText: ua43u8500f.priceText, oldPriceText: ua43u8500f.oldPriceText } : null });
    console.debug('[AM AI] normalized final products', products);
    console.debug('[AM AI] parsed need', need);
    console.debug('[AM AI] recommendations', recommendations);
  };

  const getProductRecommendationKey = (product = {}) => {
    const id = normalizeVietnameseText(product.id || '');
    const model = normalizeVietnameseText(product.model || '').replace(/\s+/g, '');
    const name = normalizeVietnameseText(product.name || product.fullName || '').replace(/\s+/g, '');
    return id || model || name;
  };

  const productMatchesExplicitNeed = (product, need = {}) => {
    const haystack = product.searchableText || normalizeVietnameseText(JSON.stringify(product));
    if (need.brand && !haystack.includes(normalizeVietnameseText(need.brand))) return false;
    if (need.seriesLabel && !productMatchesSeries(product, need)) return false;
    if (need.requestedSize) {
      const size = product.sizeNumber || parseSizeToNumber([product.size, product.name, product.model].join(' '));
      if (size !== need.requestedSize) return false;
    }
    return true;
  };

  const selectBalancedBudgetRecommendations = (scoredProducts = [], need = {}) => {
    const hasBudgetSignal = Boolean(need.maxBudget || need.targetBudget || need.budgetLabel);
    const obeysStrictBudget = (item) => !need.isMaxBudgetStrict || !need.maxBudget || (item.product.priceNumber && item.product.priceNumber <= need.maxBudget);
    const candidates = scoredProducts.filter(obeysStrictBudget);
    const selected = [];
    const selectedKeys = new Set();
    const addItem = (item) => {
      if (!item || selected.length >= 3) return false;
      const key = getProductRecommendationKey(item.product);
      if (key && selectedKeys.has(key)) return false;
      selected.push(item);
      if (key) selectedKeys.add(key);
      return true;
    };
    const addFrom = (items, limit) => {
      let added = 0;
      items.some((item) => {
        if (added >= limit || selected.length >= 3) return true;
        if (addItem(item)) added += 1;
        return false;
      });
    };

    if (need.type) {
      const preferredTypeMatches = candidates.filter((item) => productMatchesType(item.product, need.type));
      preferredTypeMatches.forEach(addItem);
      candidates.forEach(addItem);
      return selected.slice(0, 3);
    }

    if (hasBudgetSignal) {
      const newTvMatches = candidates.filter((item) => productMatchesType(item.product, 'Tivi mới'));
      const oldTvMatches = candidates.filter((item) => productMatchesType(item.product, 'Tivi cũ'));
      addFrom(newTvMatches, 2);
      addFrom(oldTvMatches, 1);
      candidates.forEach(addItem);
      return selected.slice(0, 3);
    }

    return candidates.slice(0, 3);
  };

  const recommendProductsForMessage = (message = '') => {
    const need = parseTvCustomerNeed(message);
    if (!need.hasBuyingIntent) return null;
    if (!hasFinancialContext(conversationState, need)) return buildBudgetDiscoveryReply(message, need);

    if (need.isVagueAdvice) {
      return {
        text: 'Dạ được ạ 😊 Bạn cho AM AI xin thêm ngân sách khoảng bao nhiêu, kích thước mong muốn và bạn muốn tivi mới hay tivi cũ để mình gợi ý sát hơn nha.',
        actions: [callAction(), zaloAction()],
        quickReplies: SMART_RECOMMENDER_QUICK_REPLIES,
        products: [],
      };
    }

    const products = getAvailableProductsForChatbot();
    const sourceSummary = summarizeProductSources(products);
    if (!products.length) {
      debugChatbotRecommendations(sourceSummary, products, need, []);
      return getNoMatchingProductsReply();
    }

    const eligibleProducts = products.filter((product) => {
      if (need.isMaxBudgetStrict && need.maxBudget && (!product.priceNumber || product.priceNumber > need.maxBudget)) return false;
      if (need.type && !productMatchesType(product, need.type)) return false;
      if (need.brand && !need.brandIsSoft && !productBrandMatches(product, need.brand)) return false;
      if (need.requestedSize && !need.sizeIsSoft && product.sizeNumber !== need.requestedSize) return false;
      if (need.technology && !need.technologyIsSoft && !getProductTechnologies(product).includes(need.technology)) return false;
      if ((need.excludedBrands || []).some((brand) => productBrandMatches(product, brand))) return false;
      return true;
    });

    if (need.isMaxBudgetStrict && need.maxBudget && !eligibleProducts.length) {
      const emptyRecommendations = [];
      debugChatbotRecommendations(sourceSummary, products, need, emptyRecommendations);
      return getNoMatchingProductsReply();
    }

    const scored = eligibleProducts
      .map((product) => scoreProductForNeed(product, need))
      .sort((a, b) => b.score - a.score);
    const explicitMatches = scored.filter((item) => productMatchesExplicitNeed(item.product, need));
    const scoredMatches = (need.brand || need.seriesLabel || need.requestedSize) ? explicitMatches : scored;
    const strongMatches = scoredMatches.filter((item) => item.score >= 25);
    const positiveMatches = strongMatches.length ? strongMatches : scoredMatches.filter((item) => item.score > 0);
    const selected = selectBalancedBudgetRecommendations(positiveMatches, need);

    if (!selected.length) {
      debugChatbotRecommendations(sourceSummary, products, need, []);
      return getNoMatchingProductsReply();
    }

    const recommendedProducts = selected.map((item) => ({
      ...item.product,
      reason: item.reasons.length ? item.reasons.join(', ') : 'phù hợp nhất theo dữ liệu hiện có',
      score: item.score,
    }));
    debugChatbotRecommendations(sourceSummary, products, need, recommendedProducts);
    const intro = buildUnderstandingText(need);
    const summary = buildRecommendationSummary(need, strongMatches.length > 0);
    const budgetMixText = need.budgetLabel && !need.type && !need.brand && !need.seriesLabel && !need.requestedSize
      ? `Dạ, với ngân sách ${need.budgetLabel}, AM AI gợi ý ${recommendedProducts.length} mẫu trong tầm giá${recommendedProducts.length >= 3 ? ': ưu tiên 2 tivi mới và 1 tivi cũ để bạn dễ so sánh' : ' phù hợp nhất theo dữ liệu hiện có'}.`
      : '';
    const detailHint = strongMatches.length
      ? 'Bạn có thể bấm “Xem chi tiết” để xem hình ảnh, thông số.'
      : 'Các mẫu này là lựa chọn gần nhất; nếu muốn chắc hơn, bạn có thể gọi hoặc nhắn Zalo để cửa hàng kiểm tra tồn kho và tư vấn nhanh.';

    return {
      text: budgetMixText || `${intro}\n${summary}\nTrong dữ liệu hiện có của Anh Minh Store, mình gợi ý 3 mẫu sau:\n${detailHint}`,
      actions: [callAction(), zaloAction()],
      products: recommendedProducts,
    };
  };

  const findMatchingProducts = (message = '') => {
    const normalizedMessage = normalizeText(message);
    const products = getAvailableProductsForChatbot();
    if (!normalizedMessage || !products.length) return [];
    if (!hasFinancialContext(conversationState, parseTvCustomerNeed(message))) return [];

    const strictModelMatches = findStrictModelMatches(message, products);
    if (strictModelMatches.length) return strictModelMatches.slice(0, 3);

    const words = normalizedMessage.split(' ').filter((word) => word.length >= 2);
    const brandHits = TV_BRANDS.filter((brand) => normalizedMessage.includes(brand));
    const sizeHits = normalizedMessage.match(/\b\d{2}\s*(inch|in|inh|")?\b/g) || [];
    const typeHits = ['tivi moi', 'tv moi', 'hang moi', 'tivi cu', 'tv cu', 'second hand'].filter((type) => normalizedMessage.includes(type));

    const scored = products.map((product) => {
      const haystack = product.searchableText;
      const haystackCompact = haystack.replace(/\s+/g, '');
      let score = 0;
      brandHits.forEach((brand) => { if (haystack.includes(brand)) score += 5; });
      sizeHits.forEach((size) => { if (haystackCompact.includes(normalizeText(size).replace(/\s+/g, ''))) score += 3; });
      typeHits.forEach((type) => { if (haystack.includes(type)) score += 3; });
      words.forEach((word) => { if (haystack.includes(word)) score += word.length > 3 ? 1 : 0.4; });
      const normalizedModel = normalizeText(product.model).replace(/\s+/g, '');
      const normalizedMessageCompact = normalizedMessage.replace(/\s+/g, '');
      if (normalizedModel && (normalizedMessageCompact.includes(normalizedModel) || normalizedModel.includes(normalizedMessageCompact))) score += 8;
      return { product, score };
    }).filter((item) => item.score >= 3);

    return scored.sort((a, b) => b.score - a.score).slice(0, 3).map((item) => item.product);
  };

  const normalizeModelToken = (value = '') => normalizeVietnameseText(value).toUpperCase().replace(/[^A-Z0-9]/g, '');

  const MODEL_QUERY_STOP_TOKENS = new Set([
    '4K', '8K', 'HD', 'FHD', 'UHD', 'TV', 'TIVI', 'QLED', 'OLED', 'MINILED', 'SMART', 'GOOGLETV', 'ANDROIDTV',
  ]);

  const extractModelQueries = (message = '') => {
    const normalized = normalizeVietnameseText(message).toUpperCase();
    const candidates = normalized.match(/[A-Z0-9][A-Z0-9-]{2,}/g) || [];
    return Array.from(new Set(candidates
      .map(normalizeModelToken)
      .filter((token) => token.length >= 4
        && /[A-Z]/.test(token)
        && /\d/.test(token)
        && !MODEL_QUERY_STOP_TOKENS.has(token)
        && !/^\d+(TR|TRIEU|M|CU|K|NGHIN|NGAN|INCH|INH)$/.test(token))));
  };

  const productMatchesModelToken = (product = {}, token = '') => {
    const normalizedToken = normalizeModelToken(token);
    if (!normalizedToken) return false;
    const model = normalizeModelToken(product.model);
    if (model && model.includes(normalizedToken)) return true;
    const name = normalizeModelToken(product.name || product.fullName);
    return Boolean(name && name.includes(normalizedToken));
  };

  const findStrictModelMatches = (message = '', products = getAvailableProductsForChatbot()) => {
    if (!hasFinancialContext(conversationState, parseTvCustomerNeed(message))) return [];
    const tokens = extractModelQueries(message);
    if (!tokens.length) return [];
    return products.filter((product) => tokens.some((token) => productMatchesModelToken(product, token)));
  };

  const saveConversationState = () => {
    safeSessionStorage.set(STATE_KEY, JSON.stringify(conversationState));
  };

  const loadConversationState = () => {
    const raw = safeSessionStorage.get(STATE_KEY);
    if (!raw) return createConversationState();
    try {
      const parsed = JSON.parse(raw);
      const clean = createConversationState();
      return {
        ...clean,
        ...(parsed && typeof parsed === 'object' ? parsed : {}),
        budget: { ...clean.budget, ...(parsed?.budget || {}) },
        useCases: Array.isArray(parsed?.useCases) ? parsed.useCases.slice(0, 8) : [],
        priorities: Array.isArray(parsed?.priorities) ? parsed.priorities.slice(0, 8) : [],
        excludedBrands: Array.isArray(parsed?.excludedBrands) ? parsed.excludedBrands.slice(0, 8) : [],
        previouslyRecommendedModels: Array.isArray(parsed?.previouslyRecommendedModels) ? parsed.previouslyRecommendedModels.slice(-12) : [],
        comparedModels: Array.isArray(parsed?.comparedModels) ? parsed.comparedModels.slice(-6) : [],
        lastRecommendationPrices: Array.isArray(parsed?.lastRecommendationPrices) ? parsed.lastRecommendationPrices.slice(-6) : [],
      };
    } catch (error) {
      return createConversationState();
    }
  };

  const hasFinancialContext = (state = conversationState, parsedNeed = {}) => Boolean(
    state?.budget?.mode === 'unrestricted'
    || state?.budget?.min
    || state?.budget?.max
    || state?.budget?.target
    || parsedNeed?.budgetMode === 'unrestricted'
    || parsedNeed?.minBudget
    || parsedNeed?.maxBudget
    || parsedNeed?.targetBudget
  );

  const isBudgetRefusal = (normalizedMessage = '') => hasAny(normalizedMessage, [
    'khong biet', 'chua biet', 'cu tu van di', 'tien khong quan trong', 'bao nhieu cung duoc',
  ]);

  const buildBudgetDiscoveryReply = (message = '', parsedNeed = {}) => {
    const normalizedMessage = normalizeVietnameseText(message);
    conversationState.lastIntent = 'budget_discovery';
    saveConversationState();
    if (isBudgetRefusal(normalizedMessage)) {
      return {
        id: 'budget_discovery',
        text: 'Không sao ạ. Mình chọn khoảng ngân sách trước nhé: dưới 7 triệu, khoảng 7–12 triệu hoặc trên 12 triệu. Anh/chị muốn mình đi theo tầm nào?',
        actions: [],
        quickReplies: ['Dưới 7 triệu', 'Tầm 10 triệu', 'Tầm 15 triệu'],
        products: [],
      };
    }
    const knownNeed = [
      parsedNeed.brand || conversationState.brand,
      (parsedNeed.requestedSize || conversationState.size) ? `${parsedNeed.requestedSize || conversationState.size} inch` : '',
      (parsedNeed.technology || conversationState.technology) ? getTechnologyLabel(parsedNeed.technology || conversationState.technology) : '',
    ].filter(Boolean).join(' ');
    return {
      id: 'budget_discovery',
      text: knownNeed
        ? `Dạ được ạ. Anh/chị dự kiến ngân sách khoảng bao nhiêu cho TV ${knownNeed} để mình lọc đúng phân khúc?`
        : 'Dạ được ạ. Anh/chị dự kiến khoảng bao nhiêu tiền cho chiếc TV này để mình lọc đúng phân khúc trước?',
      actions: [],
      quickReplies: ['Dưới 7 triệu', 'Tầm 10 triệu', 'Tầm 15 triệu'],
      products: [],
    };
  };

  const NON_PRODUCT_SUPPORT_INTENTS = new Set([
    'contact_phone', 'contact_zalo', 'store_overview', 'promotion_query', 'repair_symptom', 'repair_tv', 'warranty',
    'trade_in', 'delivery_installation', 'payment', 'store_trust', 'human_support', 'off_topic_admin_web', 'address', 'opening_hours',
  ]);

  const isProductDiscoveryIntent = (message = '', normalizedMessage = '', parsedNeed = {}, detectedIntent = 'unknown') => {
    if (NON_PRODUCT_SUPPORT_INTENTS.has(detectedIntent)) return false;
    const isPureTechnologyFaq = detectedIntent === 'technology_question'
      && hasAny(normalizedMessage, ['la gi', 'khac gi', 'khac nhau', 'giai thich', 'hoat dong the nao'])
      && !parsedNeed.brand
      && !parsedNeed.requestedSize
      && !parsedNeed.type
      && !parsedNeed.minBudget
      && !parsedNeed.maxBudget
      && !parsedNeed.targetBudget
      && !parsedNeed.usage?.length;
    if (isPureTechnologyFaq) return false;
    if (extractModelQueries(message).length) return true;
    if (['price_query', 'product_availability', 'size_recommendation', 'brand_question', 'series_comparison', 'buy_new_tv', 'buy_used_tv', 'budget_recommendation'].includes(detectedIntent)) return true;
    if (conversationState.lastIntent === 'budget_discovery' && (parsedNeed.minBudget || parsedNeed.maxBudget || parsedNeed.targetBudget || parsedNeed.budgetMode || isBudgetRefusal(normalizedMessage))) return true;
    if (/\b(tivi|tv)\b/.test(normalizedMessage)) return true;
    return Boolean(
      parsedNeed.hasBuyingIntent
      || parsedNeed.brand
      || parsedNeed.requestedSize
      || parsedNeed.technology
      || parsedNeed.type
      || parsedNeed.minBudget
      || parsedNeed.maxBudget
      || parsedNeed.targetBudget
      || parsedNeed.budgetMode
      || parsedNeed.usage?.length
    );
  };

  const uniqueValues = (values = []) => Array.from(new Set(values.filter(Boolean)));
  const BRAND_DISPLAY_VALUES = Object.values(TV_BRAND_LABELS);

  const mergeConversationState = (message = '', parsedNeed = parseTvCustomerNeed(message)) => {
    const normalizedMessage = normalizeVietnameseText(message);
    if (hasAny(normalizedMessage, ['bat dau lai', 'tu van lai', 'xoa nhu cau', 'reset nhu cau'])) {
      conversationState = createConversationState();
    }

    const isBrandChange = hasAny(normalizedMessage, ['doi qua', 'chuyen qua', 'thoi chon', 'thoi doi', 'hang khac']);
    if (parsedNeed.brand) {
      conversationState.brand = parsedNeed.brand;
      conversationState.brandIsSoft = Boolean(parsedNeed.brandIsSoft);
      if (isBrandChange) conversationState.excludedBrands = conversationState.excludedBrands.filter((brand) => brand !== parsedNeed.brand);
    }
    if (parsedNeed.excludedBrands?.length) {
      conversationState.excludedBrands = uniqueValues([...conversationState.excludedBrands, ...parsedNeed.excludedBrands]);
      if (conversationState.excludedBrands.includes(conversationState.brand)) conversationState.brand = '';
    }
    if (parsedNeed.requestedSize) {
      conversationState.size = parsedNeed.requestedSize;
      conversationState.sizeIsSoft = Boolean(parsedNeed.sizeIsSoft);
    }
    if (parsedNeed.technology) {
      conversationState.technology = parsedNeed.technology;
      conversationState.technologyIsSoft = Boolean(parsedNeed.technologyIsSoft);
    }
    if (parsedNeed.type) conversationState.condition = parsedNeed.type;
    if (parsedNeed.usage?.length) conversationState.useCases = uniqueValues([...conversationState.useCases, ...parsedNeed.usage]);
    if (parsedNeed.preferences?.length) conversationState.priorities = uniqueValues([...conversationState.priorities, ...parsedNeed.preferences]);
    if (parsedNeed.roomArea) conversationState.roomSize = parsedNeed.roomArea;
    if (parsedNeed.roomType) conversationState.roomType = parsedNeed.roomType;
    if (parsedNeed.viewingDistance) conversationState.viewingDistance = parsedNeed.viewingDistance;
    if (parsedNeed.budgetMode === 'unrestricted') {
      conversationState.budget = { min: null, max: null, target: null, strictMax: false, label: parsedNeed.budgetLabel || 'không giới hạn ngân sách', mode: 'unrestricted' };
    } else if (parsedNeed.minBudget || parsedNeed.maxBudget || parsedNeed.targetBudget) {
      conversationState.budget = {
        min: parsedNeed.minBudget || null,
        max: parsedNeed.maxBudget || null,
        target: parsedNeed.targetBudget || null,
        strictMax: Boolean(parsedNeed.isMaxBudgetStrict),
        label: parsedNeed.budgetLabel || '',
        mode: 'structured',
      };
    }

    if (hasAny(normalizedMessage, ['mac qua', 'dat qua', 'gia cao qua', 're hon', 'giam ngan sach'])) {
      const referencePrice = conversationState.budget.max
        || Math.min(...conversationState.lastRecommendationPrices.filter((price) => Number.isFinite(price) && price > 0));
      if (Number.isFinite(referencePrice)) {
        const stricterMax = Math.max(1000000, Math.floor((referencePrice * 0.88) / 100000) * 100000);
        conversationState.budget = { min: null, max: stricterMax, target: stricterMax, strictMax: true, label: `không quá ${Math.round(stricterMax / 1000000)} triệu`, mode: 'structured' };
      }
    }

    const commonSizes = [32, 40, 43, 49, 50, 55, 58, 60, 65, 70, 75, 77, 85, 86, 98];
    if (conversationState.size && hasAny(normalizedMessage, ['to qua', 'nho hon'])) {
      conversationState.size = [...commonSizes].reverse().find((size) => size < conversationState.size) || conversationState.size;
      conversationState.sizeIsSoft = false;
    }
    if (conversationState.size && hasAny(normalizedMessage, ['nho qua', 'to hon', 'lon hon'])) {
      conversationState.size = commonSizes.find((size) => size > conversationState.size) || conversationState.size;
      conversationState.sizeIsSoft = false;
    }

    conversationState.lastQuery = String(message || '').slice(0, 240);
    saveConversationState();
    return conversationState;
  };

  const stateToNeed = (state = conversationState, parsedNeed = {}) => ({
    ...parsedNeed,
    brand: state.brand || parsedNeed.brand || '',
    brandIsSoft: Boolean(state.brandIsSoft),
    requestedSize: state.size || parsedNeed.requestedSize || null,
    sizeIsSoft: Boolean(state.sizeIsSoft),
    technology: state.technology || parsedNeed.technology || '',
    technologyIsSoft: Boolean(state.technologyIsSoft),
    type: state.condition || parsedNeed.type || '',
    usage: uniqueValues([...(state.useCases || []), ...(parsedNeed.usage || [])]),
    preferences: uniqueValues([...(state.priorities || []), ...(parsedNeed.preferences || [])]),
    excludedBrands: state.excludedBrands || [],
    roomArea: state.roomSize || parsedNeed.roomArea || null,
    roomType: state.roomType || parsedNeed.roomType || '',
    viewingDistance: state.viewingDistance || parsedNeed.viewingDistance || null,
    minBudget: state.budget?.min || parsedNeed.minBudget || null,
    maxBudget: state.budget?.max || parsedNeed.maxBudget || null,
    targetBudget: state.budget?.target || parsedNeed.targetBudget || null,
    isMaxBudgetStrict: Boolean(state.budget?.strictMax),
    budgetLabel: state.budget?.label || parsedNeed.budgetLabel || '',
    budgetMode: state.budget?.mode || parsedNeed.budgetMode || '',
  });

  const productBrandMatches = (product = {}, brand = '') => normalizeVietnameseText(product.brand) === normalizeVietnameseText(brand)
    || new RegExp(`(^|[^a-z0-9])${escapeRegExp(normalizeVietnameseText(brand))}([^a-z0-9]|$)`).test(product.searchableText || '');

  const getTechnologyLabel = (technology = '') => ({
    'qd-mini-led': 'QD‑Mini LED',
    'mini-led': 'Mini LED',
    qled: 'QLED',
    oled: 'OLED',
    led: 'LED',
    'full-hd': 'Full HD',
    hd: 'HD',
    '4k': '4K',
  }[technology] || technology);

  const productMatchesSmartNeed = (product, need = {}) => {
    if (product.isActive === false) return false;
    if ((need.excludedBrands || []).some((brand) => productBrandMatches(product, brand))) return false;
    if (need.brand && !need.brandIsSoft && !productBrandMatches(product, need.brand)) return false;
    const size = product.sizeNumber || parseSizeToNumber([product.size, product.name, product.model].join(' '));
    if (need.requestedSize && !need.sizeIsSoft && size !== need.requestedSize) return false;
    const technologies = getProductTechnologies(product);
    if (need.technology && !need.technologyIsSoft && !technologies.includes(need.technology)) return false;
    if (need.type && !productMatchesType(product, need.type)) return false;
    if (need.isMaxBudgetStrict && need.maxBudget && (!product.priceNumber || product.priceNumber > need.maxBudget)) return false;
    return true;
  };

  const scoreSmartProduct = (product, need = {}) => {
    let score = 0;
    const reasons = [];
    const size = product.sizeNumber || parseSizeToNumber([product.size, product.name, product.model].join(' '));
    const technologies = getProductTechnologies(product);
    const searchable = product.searchableText || '';
    if (need.brand && productBrandMatches(product, need.brand)) { score += 40; reasons.push(`đúng hãng ${need.brand}`); }
    if (need.requestedSize && size) {
      const diff = Math.abs(size - need.requestedSize);
      if (diff === 0) { score += 45; reasons.push(`đúng ${need.requestedSize} inch`); }
      else if (need.sizeIsSoft && diff <= 5) { score += 18; reasons.push(`gần ${need.requestedSize} inch`); }
    }
    if (need.technology && technologies.includes(need.technology)) { score += 45; reasons.push(`đúng công nghệ ${getTechnologyLabel(need.technology)}`); }
    if (need.type && productMatchesType(product, need.type)) { score += 30; reasons.push(need.type.toLowerCase()); }
    if (product.priceNumber) {
      if (need.maxBudget && product.priceNumber <= need.maxBudget) { score += 36; reasons.push(`trong mức ${need.budgetLabel || 'ngân sách'}`); }
      if (need.targetBudget) score += Math.max(0, 24 - Math.round(Math.abs(product.priceNumber - need.targetBudget) / Math.max(500000, need.targetBudget * 0.06)));
    } else if (need.maxBudget || need.targetBudget) score -= 80;
    const featureRules = [
      ['movies', /hdr|dolby|oled|qled|mini led|4k/, 'phù hợp xem phim theo thông tin sản phẩm'],
      ['sports', /120hz|144hz|motion|memc|qled|mini led|4k/, 'hợp xem thể thao theo thông tin sản phẩm'],
      ['gaming', /120hz|144hz|allm|freesync|hdmi 2\.1|game/, 'có tính năng hỗ trợ chơi game'],
      ['youtube', /youtube|google tv|android tv|smart|webos|tizen/, 'phù hợp xem YouTube'],
      ['elderly', /youtube|google tv|android tv|smart|webos|tizen/, 'có nền tảng smart phổ biến'],
    ];
    featureRules.forEach(([useCase, pattern, reason]) => {
      if ((need.usage || []).includes(useCase) && pattern.test(searchable)) { score += 10; reasons.push(reason); }
    });
    if (product.isFeatured) score += 4;
    if (product.invalidPrice) score -= 30;
    return { product, score, reasons: uniqueValues(reasons).slice(0, 2) };
  };

  const selectSmartRecommendations = (need = {}, limit = 3) => {
    if (!hasFinancialContext(conversationState, need)) return [];
    let candidates = getAvailableProductsForChatbot().filter((product) => productMatchesSmartNeed(product, need));
    if (!candidates.length && (need.brandIsSoft || need.sizeIsSoft || need.technologyIsSoft)) {
      const relaxedNeed = { ...need, brand: need.brandIsSoft ? '' : need.brand, requestedSize: need.sizeIsSoft ? null : need.requestedSize, technology: need.technologyIsSoft ? '' : need.technology };
      candidates = getAvailableProductsForChatbot().filter((product) => productMatchesSmartNeed(product, relaxedNeed));
    }
    const scored = candidates.map((product) => scoreSmartProduct(product, need));
    scored.sort((a, b) => {
      if (need.valuePreference === 'cheapest') return (a.product.priceNumber || Infinity) - (b.product.priceNumber || Infinity);
      const scoreDiff = b.score - a.score;
      if (scoreDiff) return scoreDiff;
      if (need.targetBudget) return Math.abs((a.product.priceNumber || Infinity) - need.targetBudget) - Math.abs((b.product.priceNumber || Infinity) - need.targetBudget);
      return (a.product.priceNumber || Infinity) - (b.product.priceNumber || Infinity);
    });
    return scored.slice(0, Math.max(1, Math.min(limit, 3))).map((item) => ({
      ...item.product,
      reason: item.reasons.join(' • ') || 'khớp gần nhất với nhu cầu đã trao đổi',
    }));
  };

  const getFullSearchAction = (query = '') => createAction('Xem toàn bộ kết quả', `index.html?search=${encodeURIComponent(String(query || '').trim())}#tivi-cu`, false);

  const describeProductForComparison = (product = {}) => {
    const technologies = getProductTechnologies(product).map(getTechnologyLabel);
    return [
      product.model || product.name,
      product.sizeNumber ? `${product.sizeNumber} inch` : '',
      technologies.join(', '),
      product.type || '',
      product.priceNumber ? product.priceText : 'giá cần xác nhận',
      product.warranty ? `BH ${product.warranty}` : '',
    ].filter(Boolean).join(' • ');
  };

  const getStrictModelReply = (message = '') => {
    const products = getAvailableProductsForChatbot();
    const tokens = extractModelQueries(message);
    if (!tokens.length) return null;
    const parsedNeed = parseTvCustomerNeed(message);
    if (!hasFinancialContext(conversationState, parsedNeed)) return buildBudgetDiscoveryReply(message, parsedNeed);
    if (parsedNeed.minBudget || parsedNeed.maxBudget || parsedNeed.targetBudget || parsedNeed.budgetMode) mergeConversationState(message, parsedNeed);
    const normalizedMessage = normalizeVietnameseText(message);
    const matchesByToken = tokens.map((token) => ({ token, products: products.filter((product) => productMatchesModelToken(product, token)) }));
    const matchedGroups = matchesByToken.filter((group) => group.products.length);
    if (!matchedGroups.length) {
      return {
        id: 'strict_model_no_match',
        text: `Mình chưa thấy model “${tokens.join(' / ')}” trong danh mục đang hoạt động. AM AI không tự đoán model gần giống để tránh tư vấn nhầm ạ.`,
        actions: [getFullSearchAction(message), salesZaloAction(false)],
        products: [],
      };
    }
    const isCompare = tokens.length >= 2 && hasAny(normalizedMessage, ['so sanh', 'voi', 'hay', 'khac gi', 'chon']);
    if (isCompare && matchedGroups.length >= 2) {
      const compared = matchedGroups.slice(0, 2).map((group) => group.products[0]);
      conversationState.comparedModels = compared.map((product) => product.model).filter(Boolean);
      saveConversationState();
      return {
        id: 'strict_model_comparison',
        text: `So nhanh theo dữ liệu hiện có:\n• ${describeProductForComparison(compared[0])}\n• ${describeProductForComparison(compared[1])}\nKhông có mẫu nào tốt tuyệt đối: nên chọn theo kích thước, công nghệ và mức giá hợp nhu cầu hơn. Tình trạng còn hàng có thể thay đổi.`,
        actions: [getFullSearchAction(message), salesZaloAction(false)],
        products: compared.map((product) => ({ ...product, reason: 'model được chọn để so sánh' })),
      };
    }
    const matched = uniqueValues(matchedGroups.flatMap((group) => group.products).map(getProductRecommendationKey))
      .map((key) => products.find((product) => getProductRecommendationKey(product) === key))
      .filter(Boolean)
      .slice(0, 3);
    return {
      id: 'strict_model_match',
      text: matched.length === 1
        ? `Mình tìm thấy đúng mẫu ${matched[0].model || matched[0].name}. Giá hiển thị theo dữ liệu hiện tại; tình trạng còn hàng có thể thay đổi.`
        : `Mình tìm thấy ${matched.length} mẫu khớp đúng chuỗi model bạn nhập.`,
      actions: [getFullSearchAction(message), salesZaloAction(false)],
      products: matched.map((product) => ({ ...product, reason: 'khớp đúng model bạn nhập' })),
    };
  };

  const getSmartSalesReply = (message = '') => {
    const normalizedMessage = normalizeVietnameseText(message);
    const parsedNeed = parseTvCustomerNeed(message);
    const detectedIntent = detectCustomerIntent(normalizedMessage);
    const productDiscoveryIntent = isProductDiscoveryIntent(message, normalizedMessage, parsedNeed, detectedIntent);
    if (productDiscoveryIntent && !hasFinancialContext(conversationState, parsedNeed)) {
      mergeConversationState(message, parsedNeed);
      return buildBudgetDiscoveryReply(message, parsedNeed);
    }
    if (productDiscoveryIntent && (parsedNeed.minBudget || parsedNeed.maxBudget || parsedNeed.targetBudget || parsedNeed.budgetMode)) {
      mergeConversationState(message, parsedNeed);
    }
    const strictModelReply = getStrictModelReply(message);
    if (strictModelReply) return strictModelReply;

    const hasContext = Boolean(conversationState.brand || conversationState.size || conversationState.technology || conversationState.condition || hasFinancialContext(conversationState) || conversationState.useCases.length);
    const isObjection = hasAny(normalizedMessage, ['mac qua', 'dat qua', 'gia cao qua', 're hon', 'to qua', 'nho qua', 'doi qua', 'chuyen qua', 'khong samsung', 'khong lg', 'khong sony']);
    const hasCurrentSignal = Boolean(parsedNeed.brand || parsedNeed.requestedSize || parsedNeed.technology || parsedNeed.type || parsedNeed.minBudget || parsedNeed.maxBudget || parsedNeed.targetBudget || parsedNeed.budgetMode || parsedNeed.usage.length || parsedNeed.hasBuyingIntent);
    if (!hasCurrentSignal && !isObjection && !hasContext) return null;
    if (!hasCurrentSignal && !isObjection && !hasAny(normalizedMessage, ['mau nao', 'con mau', 'chon cai nao', 'goi y tiep', 'con nua khong'])) return null;

    const state = mergeConversationState(message, parsedNeed);
    const need = stateToNeed(state, parsedNeed);
    const isNewVsUsed = hasAny(normalizedMessage, ['tivi moi hay cu', 'tivi cu hay moi', 'mua cu hay mua moi', 'moi voi cu']);
    if (isNewVsUsed) {
      return {
        id: 'new_vs_used',
        text: 'Tivi mới phù hợp khi bạn ưu tiên bảo hành rõ và ít phải kiểm tra tình trạng. Tivi cũ tiết kiệm hơn nhưng nên xem kỹ màn hình, lịch sử sửa chữa và bảo hành riêng của từng máy. Nếu ngân sách là ưu tiên chính, mình có thể lọc cả hai nhóm để bạn so giá.',
        actions: [newTvAction(), oldTvAction(), salesZaloAction(false)],
        products: [],
      };
    }

    if (hasFinancialContext(state, parsedNeed) && !need.requestedSize) {
      conversationState.lastIntent = 'size_discovery';
      saveConversationState();
      return {
        id: 'size_discovery',
        text: `Mình đã ghi nhận ngân sách ${need.budgetLabel || 'không giới hạn'}. Anh/chị muốn chọn khoảng bao nhiêu inch?`,
        actions: [],
        quickReplies: ['43 inch', '55 inch', '65 inch'],
        products: [],
      };
    }

    const meaningful = Boolean(need.brand || need.requestedSize || need.technology || need.type || need.maxBudget || need.targetBudget || need.usage.length || need.roomArea || need.roomType || need.viewingDistance);
    if (!meaningful) {
      return {
        id: 'single_follow_up',
        text: 'Dạ được ạ. Ngân sách dự kiến của anh/chị khoảng bao nhiêu để AM AI lọc mẫu sát nhất?',
        actions: [salesZaloAction(false)],
        quickReplies: ['Dưới 5 triệu', 'Tầm 10 triệu', 'Khoảng 15 triệu'],
        products: [],
      };
    }

    const recommendations = selectSmartRecommendations(need, parsedNeed.requestedRecommendationCount || 3);
    if (!recommendations.length) {
      const constraints = [need.brand, need.requestedSize ? `${need.requestedSize} inch` : '', need.technology ? getTechnologyLabel(need.technology) : '', need.budgetLabel].filter(Boolean).join(', ');
      return {
        id: 'smart_no_match',
        text: `Hiện danh mục đang hoạt động chưa có mẫu khớp đủ${constraints ? ` các điều kiện: ${constraints}` : ' nhu cầu này'}. Mình không nới điều kiện cứng hoặc đưa mẫu sai công nghệ; anh/chị có thể đổi một tiêu chí hoặc nhờ shop kiểm tra thêm.`,
        actions: [getFullSearchAction(message), salesZaloAction(false), salesCallAction(false)],
        products: [],
      };
    }

    conversationState.previouslyRecommendedModels = uniqueValues([...conversationState.previouslyRecommendedModels, ...recommendations.map((product) => product.model)]).slice(-12);
    conversationState.lastRecommendationPrices = recommendations.map((product) => product.priceNumber).filter(Boolean);
    conversationState.lastIntent = 'product_recommendation';
    saveConversationState();
    const understood = [need.brand, need.requestedSize ? `${need.requestedSize} inch` : '', need.technology ? getTechnologyLabel(need.technology) : '', need.type, need.budgetLabel, need.usage.includes('sports') ? 'xem thể thao' : '', need.usage.includes('movies') ? 'xem phim' : ''].filter(Boolean).join(', ');
    return {
      id: 'smart_product_recommendation',
      text: `Mình hiểu bạn đang ưu tiên ${understood || 'mẫu phù hợp trong danh mục hiện có'}. Đây là ${recommendations.length} lựa chọn khớp nhất theo dữ liệu sản phẩm đang hoạt động. Tình trạng còn hàng có thể thay đổi.`,
      actions: [getFullSearchAction(message), salesZaloAction(false)],
      products: recommendations,
    };
  };

  const getBrandReply = (normalizedMessage) => {
    const mentionedBrands = TV_BRANDS.filter((brand) => normalizedMessage.includes(brand)).map((brand) => TV_BRAND_LABELS[brand] || brand);
    const hasComparison = mentionedBrands.length >= 2 || hasAny(normalizedMessage, ['voi', 'so sanh', 'khac gi', 'cai nao tot', 'hang nao tot']);
    if (hasComparison) {
      return 'Dạ nếu so sánh nhanh: Samsung thường màu rực, smart tốt và nhiều mẫu; LG dễ dùng, màu ổn, webOS thân thiện; Sony xử lý hình ảnh tốt, màu tự nhiên; TCL/Coocaa/Casper/Xiaomi giá dễ tiếp cận và nhiều tính năng; Toshiba/Panasonic/Sharp thường bền, dễ dùng tuỳ model. Anh/chị cho bên em thêm kích thước và ngân sách, mình sẽ gợi ý mẫu cụ thể hơn ạ.';
    }

    if (hasAny(normalizedMessage, ['qled', 'oled', 'mini led', 'led voi qled', 'qled voi oled', 'oled voi qled', 'led khac qled'])) {
      return 'Dạ nói ngắn gọn: LED dễ mua và giá mềm; QLED cho màu rực, sáng tốt, hợp phòng khách/phòng sáng; OLED cho độ đen sâu, xem phim đẹp hơn nhưng thường giá cao hơn; Mini LED là LCD cao cấp hơn, sáng mạnh và kiểm soát vùng sáng tốt. Mình nên chọn theo ngân sách, phòng xem và model cụ thể ạ.';
    }

    const brandReplies = {
      samsung: 'Samsung thường mạnh về màu sắc rực, giao diện smart tốt và nhiều mẫu từ Crystal UHD đến QLED/Neo QLED. Hợp nếu anh/chị thích hình ảnh sáng, nhiều lựa chọn và dễ tìm mẫu theo ngân sách.',
      lg: 'LG thường dễ dùng, màu sắc ổn, webOS thân thiện; dòng OLED của LG cũng rất mạnh về xem phim. Hợp nếu anh/chị thích giao diện đơn giản và trải nghiệm gia đình.',
      sony: 'Sony thường nổi bật về xử lý hình ảnh, màu tự nhiên và xem phim/thể thao tốt. Giá thường cao hơn một chút tuỳ dòng, nên mình nên so theo model và ngân sách.',
      tcl: 'TCL có nhiều mẫu giá dễ tiếp cận, nhiều tính năng như Google TV/QLED/Mini LED tuỳ dòng. Mình nên kiểm tra kỹ model, bảo hành và nhu cầu sử dụng.',
      toshiba: 'Toshiba thường được chọn vì dễ dùng, bền và giá hợp lý tuỳ model. Anh/chị gửi kích thước/ngân sách, bên em sẽ lọc mẫu phù hợp hơn.',
      panasonic: 'Panasonic thường thiên về độ bền và trải nghiệm dễ dùng tuỳ model. Mình nên so thêm kích thước, giá và bảo hành thực tế.',
      sharp: 'Sharp thường dễ dùng, có nhiều mẫu phổ thông đến trung cấp tuỳ thời điểm hàng. Anh/chị cho mình ngân sách để shop tư vấn sát hơn ạ.',
      xiaomi: 'Xiaomi thường có giá dễ tiếp cận, nhiều tính năng smart. Mình nên chọn theo kích thước, độ phân giải và bảo hành từng model.',
      casper: 'Casper thường có mức giá dễ mua và tính năng đủ dùng cho nhu cầu cơ bản. Anh/chị nên so model, bảo hành và kích thước trước khi lựa chọn.',
      coocaa: 'Coocaa thường giá mềm, nhiều tính năng smart cơ bản. Hợp nhu cầu tiết kiệm chi phí, nhưng nên kiểm tra model và bảo hành cụ thể.',
      skyworth: 'Skyworth thường có nhiều lựa chọn smart TV giá dễ tiếp cận. Anh/chị nên chọn theo kích thước, hệ điều hành, bảo hành và tình trạng hàng thực tế.',
      philips: 'Philips có một số dòng nổi bật về trải nghiệm hình ảnh và Ambilight tuỳ model. Mình nên kiểm tra mẫu cụ thể, kích thước và bảo hành trước khi lựa chọn.',
      hitachi: 'Hitachi thường được hỏi ở nhóm tivi dễ dùng, bền và phù hợp nhu cầu gia đình tuỳ model. Anh/chị gửi kích thước/ngân sách để shop lọc mẫu sát hơn ạ.',
      hisense: 'Hisense có nhiều mẫu cấu hình tốt trong tầm giá, có dòng QLED/Mini LED tuỳ thời điểm hàng. Mình nên so model cụ thể và bảo hành thực tế trước khi mua.',
    };
    const matchedBrand = TV_BRANDS.find((brand) => normalizedMessage.includes(brand));
    if (!matchedBrand) return null;
    return brandReplies[matchedBrand] || 'Dạ thương hiệu này có nhiều mẫu theo từng phân khúc. Anh/chị gửi giúp em kích thước, ngân sách hoặc model cụ thể để shop tư vấn sát hơn ạ.';
  };

  const formatProductText = (products) => products.map((product, index) => {
    const name = product.name || product.fullName || product.model || 'Sản phẩm tivi';
    const model = product.model ? ` – Model ${product.model}` : '';
    const price = product.priceText ? ` – Giá: ${product.priceText}` : '';
    const warranty = product.warranty ? ` – BH: ${product.warranty}` : '';
    return `${index + 1}. ${name}${model}${price}${warranty}`;
  }).join('\n');

  const isMainlyGreeting = (normalizedMessage = '') => {
    const compactMessage = normalizedMessage.replace(/[!?.。]+/g, '').trim();
    return /^(xin chao|chao|hello|hi|alo|chao shop|shop oi|em oi|anh oi)(?:\s+(shop|am ai|anh minh|ban|nha|a|ạ))*$/.test(compactMessage);
  };

  const isMainlyThanks = (normalizedMessage = '') => {
    const compactMessage = normalizedMessage.replace(/[!?.。]+/g, '').trim();
    return /^(ok\s*)?(cam on|thank you|thanks|thank)(\s+(shop|ban|em|anh|am ai|nha|nhe|a|ạ))*$/.test(compactMessage);
  };

  const getConversationIntent = (normalizedMessage = '') => {
    if (!normalizedMessage) return null;
    const hasPurchaseSignal = RECOMMENDATION_INTENT_KEYWORDS.some((keyword) => normalizedMessage.includes(normalizeVietnameseText(keyword)))
      || /\b\d+(?:[.,]\d+)?\s*(trieu|tr\b|m\b)/.test(normalizedMessage);
    if (hasPurchaseSignal) return null;

    const compactMessage = normalizedMessage.replace(/[!?.。]+/g, '').trim();
    if (isMainlyGreeting(normalizedMessage)) {
      return {
        text: 'Dạ AM AI chào bạn 👋 Bạn muốn tìm hiểu tivi mới, tivi cũ hay muốn tư vấn theo ngân sách ạ?',
        actions: [newTvAction(), oldTvAction(), zaloAction()],
        products: [],
      };
    }

    if (isMainlyThanks(normalizedMessage)) {
      return {
        text: 'Dạ AM AI cảm ơn bạn ạ 😊 Khi cần xem giá, chọn tivi theo ngân sách hoặc hỏi về thu cũ đổi mới/sửa tivi, bạn cứ nhắn mình nha.',
        actions: [callAction(), zaloAction()],
        products: [],
      };
    }

    if (/^(ok|oke|okay|tam biet|bye|goodbye)(\s+(shop|ban|em|anh|nha|nhe|a|ạ))*$/.test(compactMessage)) {
      return {
        text: 'Dạ vâng ạ. Khi cần tư vấn thêm về tivi, bạn cứ nhắn AM AI nha.',
        actions: [callAction(), zaloAction()],
        products: [],
      };
    }

    return null;
  };

  const getRoomSizeProducts = (normalizedMessage = '') => {
    const need = parseTvCustomerNeed(normalizedMessage);
    const range = need.recommendedRange || getRecommendedRangeForArea(need.roomArea, need.roomType);
    if (!range) return [];
    return getAvailableProductsForChatbot()
      .filter((product) => product.sizeNumber && product.sizeNumber >= range.min && product.sizeNumber <= range.max)
      .slice(0, 3)
      .map((product) => ({ ...product, reason: `phù hợp khoảng ${range.label}` }));
  };

  const getNoMatchingProductsReply = () => ({
    text: `Hiện mình chưa thấy đủ mẫu khớp hoàn toàn, bạn có thể gọi ${formatPhoneGroup(SALES_PHONES)} để shop kiểm tra hàng thực tế giúp bạn nhanh hơn.`,
    actions: [salesCallAction(true), salesZaloAction(false), featuredAction()],
    products: [],
  });

  const buildStoreOverviewReply = () => ({
    id: 'store_overview',
    text: `Dạ Anh Minh Store chuyên tư vấn tivi mới, tivi cũ, thu cũ đổi mới và sửa tivi tại Đà Nẵng ạ.\nAnh/chị có thể xem sản phẩm trên web, hoặc nhắn Zalo/gọi shop để được lọc mẫu theo hãng, kích thước, ngân sách và tình trạng hàng thực tế.`,
    actions: [newTvAction(), oldTvAction(), salesZaloAction(false), salesCallAction(false)],
    quickReplies: ['Tivi mới', 'Tivi cũ', 'Thu cũ đổi mới', 'Sửa tivi'],
    products: [],
  });

  const buildPriceReply = () => ({
    id: 'price_query',
    text: 'Dạ giá tivi sẽ tuỳ model, kích thước, tình trạng và ưu đãi hiện tại. Anh/chị có thể lọc theo hãng/kích thước trên web hoặc bấm Zalo/Gọi để shop báo đúng mẫu còn hàng nha.',
    actions: [featuredAction(), salesZaloAction(true), salesCallAction(false)],
    products: [],
  });

  const buildPromotionReply = () => ({
    id: 'promotion_query',
    text: 'Dạ một số sản phẩm có tem/voucher ưu đãi như mã 300K hoặc chương trình theo từng thời điểm. Anh/chị xem tem ưu đãi trên sản phẩm, hoặc nhắn Zalo để shop kiểm tra mẫu đang áp dụng chính xác nha.',
    actions: [featuredAction(), salesZaloAction(true), salesCallAction(false)],
    products: [],
  });

  const buildRepairSymptomReply = (normalizedMessage = '') => {
    const symptom = (() => {
      if (hasAny(normalizedMessage, ['khong len nguon', 'mat nguon', 'bat khong len', 'khong vao dien'])) return 'không lên nguồn';
      if (hasAny(normalizedMessage, ['mat hinh con tieng', 'co tieng khong hinh', 'den man con tieng'])) return 'mất hình còn tiếng';
      if (hasAny(normalizedMessage, ['soc man', 'man hinh soc', 'soc ngang', 'soc doc'])) return 'sọc màn hình';
      if (hasAny(normalizedMessage, ['nhay man', 'chop man', 'man hinh nhap nhay', 'man hinh chop'])) return 'nhảy/chớp màn hình';
      if (hasAny(normalizedMessage, ['xanh man', 'do man', 'xanh do', 'man hinh xanh', 'man hinh do', 'am mau'])) return 'màn hình bị xanh/đỏ hoặc ám màu';
      if (hasAny(normalizedMessage, ['vo man', 'be man', 'nut man', 'bam man'])) return 'vỡ/bể màn hình';
      return 'lỗi tivi';
    })();
    return {
      id: 'repair_symptom',
      text: `Dạ lỗi ${symptom} thường có thể liên quan màn hình, cáp, bo, đèn nền hoặc nguồn tuỳ tình trạng thực tế. Ca này nên kiểm tra trực tiếp mới kết luận chắc được.\nAnh/chị gửi ảnh/video lỗi, hãng, kích thước và khu vực qua Zalo để kỹ thuật Anh Minh tư vấn trước nha.`,
      actions: [repairZaloAction(true), repairCallAction(false)],
      products: [],
    };
  };

  const buildTechnologyReply = (normalizedMessage = '') => {
    if (hasAny(normalizedMessage, ['qled']) && hasAny(normalizedMessage, ['oled'])) {
      return {
        id: 'technology_question',
        text: 'Dạ QLED thường sáng tốt, màu rực và hợp phòng sáng/xem bóng đá. OLED mạnh về màu đen sâu, tương phản cao và xem phim phòng tối rất đẹp. Nên chọn theo ngân sách, không gian phòng và model cụ thể ạ.',
        actions: [featuredAction(), salesZaloAction(false), salesCallAction(false)],
        products: [],
      };
    }
    if (hasAny(normalizedMessage, ['google tv']) && hasAny(normalizedMessage, ['android tv'])) {
      return {
        id: 'technology_question',
        text: 'Dạ Google TV và Android TV đều là nền tảng tivi thông minh. Google TV thường có giao diện gợi ý nội dung mới hơn, còn Android TV quen thuộc và nhiều app. Độ mượt phụ thuộc cấu hình từng model ạ.',
        actions: [featuredAction(), salesZaloAction(false), salesCallAction(false)],
        products: [],
      };
    }
    if (hasAny(normalizedMessage, ['qled']) && (/\bled\b/.test(normalizedMessage) || hasAny(normalizedMessage, ['crystal uhd', 'uhd']))) {
      return {
        id: 'technology_question',
        text: 'Dạ LED/UHD/Crystal UHD thường là nhóm 4K phổ thông, dễ mua. QLED nâng cấp hơn về màu sắc và độ sáng, hợp phòng sáng hoặc xem thể thao hơn. Mình nên so theo model, giá và bảo hành thực tế ạ.',
        actions: [featuredAction(), salesZaloAction(false), salesCallAction(false)],
        products: [],
      };
    }
    const techReplies = [
      {
        keywords: ['oled'],
        text: 'Dạ OLED mạnh về màu đen sâu, tương phản cao, xem phim rất đẹp, hợp phòng tối hơn. Giá thường cao hơn nên mình nên chọn theo ngân sách và bảo hành từng model.',
      },
      {
        keywords: ['mini led', 'miniled', 'neo qled'],
        text: 'Dạ Mini LED dùng nhiều vùng đèn nền nhỏ nên sáng tốt, HDR tốt và hợp phòng khách sáng hoặc xem thể thao. Chất lượng còn tuỳ model cụ thể ạ.',
      },
      {
        keywords: ['qled', 'quantum dot'],
        text: 'Dạ QLED thường cho màu rực, độ sáng tốt, hợp phòng sáng và xem bóng đá. Nếu cần màu đen sâu như xem phim phòng tối thì có thể cân nhắc OLED tuỳ ngân sách.',
      },
      {
        keywords: ['crystal uhd', 'crystal', 'uhd', '4k'],
        text: 'Dạ Crystal UHD/UHD là nhóm tivi 4K phổ thông, dễ dùng và giá mềm hơn QLED/OLED. Hợp nhu cầu gia đình, YouTube, truyền hình và xem phim cơ bản.',
      },
      {
        keywords: ['google tv'],
        text: 'Dạ Google TV là hệ điều hành tivi thông minh, dễ dùng với YouTube, Netflix, tìm kiếm giọng nói và tài khoản Google. Độ mượt còn tuỳ chip/bộ nhớ từng model.',
      },
      {
        keywords: ['android tv'],
        text: 'Dạ Android TV là nền tảng smart TV nhiều ứng dụng, quen thuộc và dễ cài app. Khi chọn nên xem thêm đời máy, bộ nhớ, bảo hành và nhu cầu dùng thực tế.',
      },
      {
        keywords: ['smart tv', 'smart tivi'],
        text: 'Dạ Smart TV là tivi có kết nối mạng và ứng dụng như YouTube/Netflix. Anh/chị nên chọn theo kích thước, độ phân giải, hệ điều hành và ngân sách.',
      },
    ];
    const matched = techReplies.find((item) => hasAny(normalizedMessage, item.keywords));
    return {
      id: 'technology_question',
      text: `${matched?.text || 'Dạ mỗi công nghệ tivi sẽ hợp nhu cầu khác nhau ạ.'}\nAnh/chị cho em thêm ngân sách, diện tích phòng và nhu cầu xem phim/bóng đá/YouTube để shop gợi ý mẫu sát hơn nha.`,
      actions: [featuredAction(), salesZaloAction(false), salesCallAction(false)],
      products: [],
    };
  };

  const buildOffTopicReply = () => ({
    id: 'off_topic_admin_web',
    text: 'Dạ phần này có vẻ không phải câu hỏi tư vấn tivi cho khách ạ. AM AI hỗ trợ tốt nhất về tivi mới, tivi cũ, sửa tivi, bảo hành, giao lắp và liên hệ Anh Minh Store. Anh/chị cần em tư vấn mục nào ạ?',
    actions: [newTvAction(), oldTvAction(), repairCallAction(false), salesZaloAction(false)],
    quickReplies: FALLBACK_QUICK_REPLIES,
    products: [],
  });

  const buildPhoneReply = (normalizedMessage = '') => {
    const preferRepair = hasAny(normalizedMessage, ['sua', 'ky thuat', 'bao hanh', 'loi', 'hong', 'man hinh', 'nguon']);
    const preferSales = hasAny(normalizedMessage, ['mua', 'ban', 'thu doi', 'thu cu', 'doi moi', 'tu van mua', 'gia']);
    const preferred = preferRepair && !preferSales ? 'sửa chữa' : 'tư vấn sản phẩm và dịch vụ';
    const lines = [`Hotline chính thức (${preferred}; dùng chung cho các hoạt động): ${formatPhoneGroup(SALES_PHONES)}`];
    return {
      id: 'contact_phone',
      text: `Dạ anh/chị liên hệ Anh Minh Store qua hotline chính thức ạ:\n${lines.join('\n')}\nNếu cần kiểm tra hàng hoặc tình trạng máy trước khi ghé, mình nên gọi/nhắn Zalo trước nha.`,
      actions: contactActions(preferRepair && !preferSales ? 'repair' : 'sales'),
      products: [],
    };
  };

  const buildZaloReply = (normalizedMessage = '') => {
    const reply = buildPhoneReply(normalizedMessage);
    return {
      ...reply,
      id: 'contact_zalo',
      text: `Dạ anh/chị có thể nhắn Zalo qua hai số chính thức dùng chung cho tư vấn sản phẩm, sửa chữa, bảo hành và thu hư đổi mới: ${formatPhoneGroup(SALES_PHONES)}.\nAnh/chị gửi thêm hình ảnh/model hoặc nhu cầu để shop hỗ trợ nhanh hơn nha.`,
    };
  };

  const buildAddressHoursReply = (intentId = 'address') => ({
    id: intentId,
    text: `Dạ Anh Minh Store hiện có một cơ sở tại Đà Nẵng: ${STORE_ADDRESSES[0]}.\nThời gian làm việc: ${WORKING_HOURS}.\nBạn có thể gọi trước để bên mình kiểm tra tình trạng máy hoặc sản phẩm còn hàng trước khi ghé.`,
    actions: [salesCallAction(true), salesZaloAction(false)],
    products: [],
  });

  const getCurrentProductContext = () => {
    const title = document.querySelector('h1, .product-title, .product-name, [data-product-name]')?.textContent?.trim() || '';
    const id = new URLSearchParams(window.location.search || '').get('id') || '';
    return { title, id, isDetailPage: /product-detail\.html/i.test(window.location.pathname || '') || Boolean(id) };
  };

  const buildAvailabilityReply = (message = '') => {
    const currentProduct = getCurrentProductContext();
    const matches = findMatchingProducts(message).slice(0, 4).map((product) => ({ ...product, reason: 'gần với mẫu/kích thước/hãng anh/chị hỏi' }));
    const productLine = currentProduct.isDetailPage && currentProduct.title
      ? `Mẫu anh/chị đang xem là “${currentProduct.title}”. `
      : '';
    return {
      id: 'product_availability',
      text: `${productLine}Dạ dữ liệu trên web được cập nhật thường xuyên nhưng tồn kho thực tế có thể thay đổi. Bạn nên gọi hoặc nhắn Zalo để shop kiểm tra tồn thực tế trước khi ghé.\nTư vấn sản phẩm và thu đổi tivi: ${formatPhoneGroup(SALES_PHONES)}${matches.length ? '\nEm có gợi ý vài mẫu gần nhu cầu bên dưới ạ.' : ''}`,
      actions: [salesCallAction(true), salesZaloAction(false), featuredAction()],
      products: matches,
    };
  };

  const buildRepairReply = (normalizedMessage = '') => {
    const asksHomeService = hasAny(normalizedMessage, ['sua tai nha', 'sua tan nha', 'den nha sua', 'qua nha sua', 'co sua tai nha']);
    const repairDetails = 'Việc sửa chữa thực hiện tại công ty; cửa hàng có nhận máy tại nhà khách hàng. Khu vực nhận máy và phí vận chuyển cần xác nhận trước. Nếu đồng ý sửa, miễn phí kiểm tra máy; nếu không sửa, phí kiểm tra từ 100.000 đến 150.000 đồng. Bảo hành sửa chữa 3 tháng; trường hợp thay mới linh kiện hoặc bộ phận bảo hành 6 tháng, phạm vi và điều kiện cụ thể cần xác nhận.';
    return {
      id: 'repair_tv',
      text: asksHomeService
        ? `Dạ cửa hàng không sửa tivi tại nhà; việc sửa chữa thực hiện tại công ty. Cửa hàng có nhận máy tại nhà khách hàng, nhưng khu vực và phí vận chuyển cần gọi xác nhận trước ạ. ${repairDetails}\nHotline: ${formatPhoneGroup(REPAIR_PHONES)}.`
        : `Dạ Anh Minh Store nhận sửa các hãng tivi phổ biến hiện hành; việc tiếp nhận model và lỗi cụ thể cần xác nhận. Anh/chị có thể gửi hãng, model và tình trạng lỗi qua Zalo để được hướng dẫn tiếp nhận. ${repairDetails}\nHotline: ${formatPhoneGroup(REPAIR_PHONES)}.`,
      actions: [repairZaloAction(true), repairCallAction(false)],
      products: [],
    };
  };

  const buildWarrantyReply = (normalizedMessage = '') => {
    const asksNew = hasAny(normalizedMessage, ['tivi moi', 'tv moi', 'hang moi', 'moi 100']);
    const asksUsed = hasAny(normalizedMessage, ['tivi cu', 'tv cu', 'da qua su dung', 'second hand']);
    const asksRepaired = hasAny(normalizedMessage, ['sau sua', 'qua sua chua', 'da sua', 'loi da sua']);
    let policy = 'Tivi mới bảo hành 2 năm, tivi cũ màn mới bảo hành 6 tháng. Sửa chữa bảo hành 3 tháng; thay mới linh kiện hoặc bộ phận bảo hành 6 tháng.';
    if (asksNew) policy = 'Tivi mới được bảo hành 2 năm theo chính sách hiện đăng trên website và điều kiện áp dụng của sản phẩm.';
    if (asksUsed) policy = 'Tivi cũ màn mới bảo hành 6 tháng. Với tivi cũ khác, hãy xác nhận thời hạn theo từng sản phẩm.';
    if (asksRepaired) policy = 'Sửa chữa được bảo hành 3 tháng; trường hợp thay mới linh kiện hoặc bộ phận bảo hành 6 tháng. Phạm vi và điều kiện cụ thể cần đối chiếu với cửa hàng.';
    return {
      id: 'warranty',
      text: `Dạ ${policy}\nĐể kiểm tra đúng trường hợp, anh/chị gửi model TV, số điện thoại mua hàng và phiếu bảo hành/phiếu sửa nếu có. Bộ phận bảo hành: ${formatPhoneGroup(REPAIR_PHONES)}.`,
      actions: [repairCallAction(true), repairZaloAction(false)],
      products: [],
    };
  };

  const buildTradeInReply = () => ({
    id: 'trade_in',
    text: `Dạ Anh Minh Store có thể xem xét thu mua tivi hỏng thuộc các dòng phổ biến tùy từng trường hợp. Việc xem xét dựa trên tình trạng màn hình và khả năng màn hình hiển thị sáng. Anh/chị có thể bán tivi riêng, không bắt buộc mua hoặc đổi sang mẫu khác.\nShop cần xác nhận trường hợp cụ thể trước khi trao đổi phương án; không cam kết nhận mọi tivi hỏng hoặc báo giá chắc chắn chỉ qua ảnh.\nHotline Anh Minh Store: ${formatPhoneGroup(SALES_PHONES)}.`,
    actions: [salesCallAction(true), salesZaloAction(false)],
    products: [],
  });

  const buildBroadBuyingReply = (type = '') => ({
    id: type === 'old' ? 'buy_used_tv' : type === 'new' ? 'buy_new_tv' : 'budget_recommendation',
    text: 'Dạ được ạ. Ngân sách dự kiến của anh/chị khoảng bao nhiêu để AM AI lọc mẫu sát nhất?',
    actions: [newTvAction(), oldTvAction(), salesCallAction(false), salesZaloAction(false)],
    quickReplies: ['Dưới 5 triệu', 'Tầm 10 triệu', 'Khoảng 15 triệu'],
    products: [],
  });

  const buildSizeRecommendationReply = (normalizedMessage = '') => {
    const need = parseTvCustomerNeed(normalizedMessage);
    const range = need.recommendedRange || getRecommendedRangeForArea(need.roomArea, need.roomType);
    const distance = parseViewingDistanceFromMessage(normalizedMessage);
    const distanceRange = getRecommendedRangeForDistance(distance);
    const leading = distanceRange
      ? `Dạ khoảng cách xem ${distance}m thì mình nên chọn ${distanceRange.label}.`
      : range
        ? `Dạ với không gian này, mình nên ưu tiên khoảng ${range.label}.`
        : 'Dạ gợi ý nhanh: phòng ngủ/phòng nhỏ 32–43 inch, phòng vừa 43–55 inch, phòng khách 55–65 inch, phòng khách lớn 65–75 inch, rất rộng thì 75–85 inch.';
    return {
      id: 'size_recommendation',
      text: `${leading}\nMốc tham khảo theo khoảng cách: 1.5–2m chọn 43–50 inch; 2–2.5m chọn 50–55 inch; 2.5–3m chọn 55–65 inch; 3–4m chọn 65–75 inch; 4m+ chọn 75–85 inch. Anh/chị gửi thêm ngân sách để bên em lọc mẫu phù hợp hơn ạ.`,
      actions: [newTvAction(), oldTvAction(), salesZaloAction(false)],
      products: getRoomSizeProducts(normalizedMessage),
    };
  };

  const buildDeliveryReply = () => ({
    id: 'delivery_installation',
    text: 'Dạ, anh/chị muốn tìm hiểu cách treo tường hay đặt tivi trên kệ? Cho mình biết kích thước hoặc mã tivi để mình tư vấn cách bố trí phù hợp.',
    actions: [],
    products: [],
  });

  const buildPaymentReply = () => ({
    id: 'payment',
    text: 'Anh/chị có thể đến cửa hàng Anh Minh Store để xem và lựa chọn sản phẩm trực tiếp.',
    actions: [],
    products: [],
  });

  const buildStoreTrustReply = () => ({
    id: 'store_trust',
    text: `Dạ Anh Minh Store là cửa hàng của Công ty kỹ thuật điện tử Anh Minh tại Đà Nẵng. Anh/chị có thể ghé tại ${STORE_ADDRESSES[0]}.\nGiờ làm việc: ${WORKING_HOURS}. Hotline ${formatPhoneGroup(SALES_PHONES)} được dùng chung cho tư vấn sản phẩm, sửa chữa, bảo hành và thu hư đổi mới. Bảo hành tùy sản phẩm hoặc trường hợp cụ thể ạ.`,
    actions: [salesCallAction(true), repairCallAction(false), salesZaloAction(false)],
    products: [],
  });

  const buildHumanSupportReply = () => ({
    id: 'human_support',
    text: `Dạ nếu anh/chị muốn gặp nhân viên tư vấn trực tiếp, có thể gọi hoặc nhắn hai số chính thức dùng chung cho tư vấn sản phẩm, sửa chữa, bảo hành và thu hư đổi mới: ${formatPhoneGroup(SALES_PHONES)}.`,
    actions: [salesCallAction(true), repairCallAction(false), salesZaloAction(false), repairZaloAction(false)],
    products: [],
  });

  const CUSTOMER_FAQ_INTENTS = [
    {
      id: 'off_topic_admin_web',
      keywords: ['admin', 'dang nhap quan tri', 'quan tri web', 'sua code', 'github', 'deploy', 'database', 'supabase', 'loi web khong lien quan'],
    },
    {
      id: 'store_overview',
      keywords: ['shop ban gi', 'ben minh ban gi', 'anh minh store ban gi', 'cua hang co gi', 'shop co dich vu gi', 'ben minh co dich vu gi'],
    },
    {
      id: 'promotion_query',
      keywords: ['khuyen mai', 'uu dai', 'voucher', 'ma giam gia', 'giam gia 300k', '300k', '300 k', 'tem uu dai', 'click2', 'world cup'],
    },
    {
      id: 'price_query',
      keywords: ['gia bao nhieu', 'bao nhieu tien', 'xin gia', 'cho xin gia', 'bao gia', 'gia cua mau', 'gia model', 'co gia chua'],
    },
    {
      id: 'repair_symptom',
      keywords: [
        'tivi bi soc', 'soc man', 'man hinh soc', 'soc ngang', 'soc doc',
        'tivi bi nhay man', 'nhay man', 'chop man', 'man hinh nhap nhay',
        'mat hinh con tieng', 'co tieng khong hinh', 'den man con tieng',
        'xanh man', 'do man', 'xanh do man', 'man hinh xanh', 'man hinh do', 'am mau',
        'khong len nguon', 'mat nguon', 'bat khong len', 'khong vao dien',
        'sua man hinh', 'vo man', 'be man', 'nut man',
      ],
    },
    {
      id: 'technology_question',
      keywords: ['qled la gi', 'oled la gi', 'mini led la gi', 'crystal uhd la gi', 'google tv la gi', 'android tv la gi', 'smart tv la gi', 'smart tivi la gi', 'qled khac oled', 'qled khac led', 'google tv khac android tv'],
    },
    {
      id: 'size_recommendation',
      keywords: ['chon kich thuoc', 'chon size', 'kich thuoc tivi', 'phong nho mua bao nhieu inch', 'phong 30 40m2', 'phong 30-40m2'],
    },
  ];

  const detectLocalFaqIntent = (normalizedMessage = '') => {
    const matched = CUSTOMER_FAQ_INTENTS.find((intent) => hasAny(normalizedMessage, intent.keywords));
    return matched?.id || 'unknown';
  };

  const detectCustomerIntent = (normalizedMessage = '') => {
    if (!normalizedMessage) return 'unknown';
    const faqIntent = detectLocalFaqIntent(normalizedMessage);
    if (faqIntent !== 'unknown') return faqIntent;
    if (
      hasAny(normalizedMessage, ['qled', 'oled', 'mini led', 'crystal uhd', 'google tv', 'android tv', 'smart tv', 'smart tivi']) &&
      hasAny(normalizedMessage, ['la gi', 'co tot khong', 'co tot', 'khac gi', 'nen chon', 'nen mua', 'tu van'])
    ) return 'technology_question';
    if (hasAny(normalizedMessage, ['gap nhan vien', 'tu van vien', 'goi nguoi that', 'admin dau', 'gap shop', 'noi chuyen voi nguoi', 'khong hieu', 'tu van truc tiep'])) return 'human_support';
    if (hasAny(normalizedMessage, ['zalo', 'nhan zalo', 'tu van zalo'])) return 'contact_zalo';
    if (hasAny(normalizedMessage, ['sdt', 'so dien thoai', 'hotline', 'alo', 'goi shop', 'lien he', 'goi sua', 'goi mua'])) return 'contact_phone';
    if (hasAny(normalizedMessage, ['dia chi', 'shop o dau', 'cua hang o dau', 'cong ty o dau', 'den xem truc tiep', 'xem truc tiep duoc khong'])) return 'address';
    if (hasAny(normalizedMessage, ['may gio mo cua', 'gio lam viec', 'hom nay mo khong', 'chu nhat mo khong', 'mo cua', 'dong cua'])) return 'opening_hours';
    if (hasAny(normalizedMessage, ['bao hanh', 'chinh sach bao hanh', 'tra cuu bao hanh', 'con bao hanh', 'doi tra', 'loi thi sao', 'loi thi doi', 'doi duoc khong', 'tra hang'])) return 'warranty';
    if (hasAny(normalizedMessage, ['sua tivi', 'sua tv', 'tivi bi soc', 'soc man', 'khong len nguon', 'mat hinh', 'co tieng khong hinh', 'vo man', 'be man', 'man hinh bi den', 'bi nhay', 'bi chop', 'bi treo logo', 'remote khong bam', 'wifi tivi loi', 'youtube khong vao', 'sua tai nha', 'sua tan nha', 'den nha sua', 'qua nha sua', 'kiem tra tivi', 'tivi hong'])) return 'repair_tv';
    if (hasAny(normalizedMessage, ['thu tivi cu', 'thu cu doi moi', 'doi tivi', 'ban tivi cu', 'mua lai tivi', 'tivi hu co thu', 'thu xac tivi', 'dinh gia tivi', 'cu doi moi'])) return 'trade_in';
    if (hasAny(normalizedMessage, ['con hang', 'mau nay con', 'con mau', 'co san', 'con tivi', 'con samsung', 'con lg', 'con sony'])) return 'product_availability';
    if (hasAny(normalizedMessage, ['giao hang', 'giao tan nha', 'giao tan noi', 'giao lap tan noi', 'giao lap', 'lap dat', 'treo tuong', 'ship da nang', 'ship', 'giao trong ngay', 'lap chan de'])) return 'delivery_installation';
    if (isTransactionIntent(normalizedMessage)) return 'payment';
    if (hasAny(normalizedMessage, ['uy tin', 'co cua hang', 'dia chi that', 'anh minh store la gi', 'cong ty', 'co bao hanh khong'])) return 'store_trust';
    if (hasAny(normalizedMessage, ['phong ngu', 'phong khach', 'phong nho', 'phong lon', 'may inch', 'bao nhieu inch', 'khoang cach', 'ngoi cach', 'nen mua 55 hay 65']) || /\bphong\s*\d{1,2}\s*(m2|m\s*2|met vuong)\b/.test(normalizedMessage) || /\b\d(?:[.,]\d)?\s*m\b/.test(normalizedMessage)) return 'size_recommendation';
    if (hasAny(normalizedMessage, ['qled', 'oled', 'led voi qled', 'samsung voi lg', 'sony voi samsung', 'khac gi', 'so sanh'])) return 'series_comparison';
    if (TV_BRANDS.some((brand) => normalizedMessage.includes(brand)) && hasAny(normalizedMessage, ['tot khong', 'nen mua', 'hang nao', 'co tot', 'voi'])) return 'brand_question';
    if (hasAny(normalizedMessage, ['tivi moi', 'tv moi', 'hang moi', 'moi 100'])) return 'buy_new_tv';
    if (hasAny(normalizedMessage, ['tivi cu', 'tv cu', 'da qua su dung', 'second hand'])) return 'buy_used_tv';
    if (hasAny(normalizedMessage, ['mua tivi', 'mua tv', 'tu van tivi', 'can mua tivi', 'tivi gia re', 'duoi', 'gia bao nhieu', 'co mau nao'])) return 'budget_recommendation';
    if (hasAny(normalizedMessage, ['khieu nai', 'phan nan', 'khong hai long', 'bi loi', 'co van de'])) return 'complaint_or_problem';
    return 'unknown';
  };

  const getSupportIntentReply = (normalizedMessage = '', originalMessage = normalizedMessage) => {
    if (!normalizedMessage) return null;
    const intent = detectCustomerIntent(normalizedMessage);

    if (intent === 'contact_phone') return buildPhoneReply(normalizedMessage);
    if (intent === 'contact_zalo') return buildZaloReply(normalizedMessage);
    if (intent === 'store_overview') return buildStoreOverviewReply();
    if (intent === 'price_query') return buildPriceReply();
    if (intent === 'promotion_query') return buildPromotionReply();
    if (intent === 'repair_symptom') return buildRepairSymptomReply(normalizedMessage);
    if (intent === 'technology_question') return buildTechnologyReply(normalizedMessage);
    if (intent === 'off_topic_admin_web') return buildOffTopicReply();
    if (intent === 'address') return buildAddressHoursReply('address');
    if (intent === 'opening_hours') return buildAddressHoursReply('opening_hours');
    if (intent === 'repair_tv' || intent === 'complaint_or_problem') return buildRepairReply(normalizedMessage);
    if (intent === 'warranty') return buildWarrantyReply(normalizedMessage);
    if (intent === 'trade_in') return buildTradeInReply();
    if (intent === 'product_availability') return buildAvailabilityReply(originalMessage);
    if (intent === 'delivery_installation') return buildDeliveryReply();
    if (intent === 'payment') return buildPaymentReply();
    if (intent === 'store_trust') return buildStoreTrustReply();
    if (intent === 'human_support') return buildHumanSupportReply();
    if (intent === 'size_recommendation') return buildSizeRecommendationReply(normalizedMessage);
    if (intent === 'brand_question' || intent === 'series_comparison') {
      const brandReply = getBrandReply(normalizedMessage);
      if (brandReply) return { id: intent, text: brandReply, actions: [featuredAction(), salesZaloAction(false), salesCallAction(false)], products: [] };
    }
    if (intent === 'buy_new_tv' || intent === 'buy_used_tv' || intent === 'budget_recommendation') {
      return buildBroadBuyingReply(intent === 'buy_used_tv' ? 'old' : intent === 'buy_new_tv' ? 'new' : '');
    }

    return null;
  };

  const hasClearIntent = (message = '') => Boolean(getSupportIntentReply(normalizeText(message)));

  const hasStrongProductRecommendationIntent = (message = '') => {
    const need = parseTvCustomerNeed(message);
    const hasNumericBudget = Boolean(need.minBudget || need.targetBudget || (need.maxBudget && need.budgetPreference !== 'cheap'));
    const hasSpecificProductFilter = Boolean(need.brand || need.seriesLabel || need.type || hasNumericBudget);
    return Boolean(hasSpecificProductFilter || (need.requestedSize && hasNumericBudget) || need.roomArea || need.roomType || (need.viewingDistance && hasNumericBudget));
  };

  const isTransactionIntent = (message) => {
    const text = message.replace(/[^a-z0-9]+/g, ' ').trim();
    // Match requests to transact before product/model and contact recommendations.
    if (/\b(len don|tao don|gui don|gio hang|them vao gio|checkout|order|mua ngay|dat (hang|mua|don|truoc|coc|giup|ho|online|may|mau|con nay))\b/.test(text)) return true;
    if (/\bchot\b(?! (?:lai |nhanh )?(?:nen|chon|so sanh|giua)\b)/.test(text)) return true;
    if (/\b(giu|de danh) (hang|may|cho|mau|giup|ho|lai|tv|tivi|san pham|con nay|cai nay)\b/.test(text)) return true;
    if (/\b(thanh toan|chuyen khoan|tra gop|tien mat|coc|quet the|cod|ship|giao (hang|tan nha|tan noi|cho minh|cho toi))\b/.test(text)) return true;
    const shopping = text.replace(/\b(hoc|xem phim|choi game) (online|truc tuyen)\b/g, '');
    // "Bạn" and "bán" normalize to the same word. Do not match "bạn ... bảo hành online".
    if (/\bban (?:hang |tivi |tv )?(?:online|truc tuyen|qua mang|tu xa)\b/.test(shopping)) return true;
    if (/\b(mua|dat)\b.*\b(online|truc tuyen|tu xa|(?:tren|qua) (?:trang )?(?:web|website|mang|zalo|app|dien thoai|day))\b/.test(shopping)) return true;
    if (/\bdat (?:mot|\d+) (?:chiec|cai|con|tivi|tv)\b/.test(text)) return true;
    // "Lắp đặt tivi" and questions about placement are not purchase requests.
    return /\bdat (tivi|tv)\b/.test(text) && !/\b(lap dat|tren ke|dat ke|treo tuong|phong khach|phong ngu|cach ghe)\b/.test(text);
  };

  const getBotReply = (message) => {
    const normalizedMessage = normalizeText(message);
    if (isTransactionIntent(normalizedMessage)) {
      return buildPaymentReply();
    }
    const homeReply=window.AMAppliances?.query(message,window.AnhMinhSearchRuntime?.getProducts() || chatbotCatalogCache);
    if (homeReply) return {id:'appliances',text:homeReply,actions:[],products:[]};
    const earlyConversationReply = (normalizedMessage !== 'alo' && (isMainlyGreeting(normalizedMessage) || isMainlyThanks(normalizedMessage))) ? getConversationIntent(normalizedMessage) : null;
    if (earlyConversationReply) return earlyConversationReply;

    const parsedNeed = parseTvCustomerNeed(message);
    const detectedIntent = detectCustomerIntent(normalizedMessage);
    if (isProductDiscoveryIntent(message, normalizedMessage, parsedNeed, detectedIntent) && !hasFinancialContext(conversationState, parsedNeed)) {
      mergeConversationState(message, parsedNeed);
      return buildBudgetDiscoveryReply(message, parsedNeed);
    }

    const supportIntentReply = getSupportIntentReply(normalizedMessage, message);
    const modelReply = getStrictModelReply(message);
    if (modelReply) return modelReply;

    const hasExplicitBudgetSignal = /(?:duoi|khong qua|toi da|tam|khoang|ngan sach|muc gia)\s*\d+(?:[.,]\d+)?|\b\d+(?:[.,]\d+)?\s*(trieu|tr\b|m\b|cu\b)\b/.test(normalizedMessage);
    const hasExplicitSizeSignal = /\b(32|40|42|43|49|50|55|58|60|65|70|75|77|85|86|98)\s*(inch|in|inh|\")?\b/.test(normalizedMessage);
    const isTechnologyInfoQuestion = supportIntentReply?.id === 'technology_question' && !hasExplicitBudgetSignal && !hasExplicitSizeSignal;
    if (isTechnologyInfoQuestion) return supportIntentReply;

    const immediateSupportIds = new Set([
      'contact_phone', 'contact_zalo', 'store_overview', 'promotion_query', 'repair_symptom', 'repair_tv', 'warranty',
      'trade_in', 'product_availability', 'delivery_installation', 'payment', 'store_trust', 'human_support', 'off_topic_admin_web',
    ]);
    if (supportIntentReply && immediateSupportIds.has(supportIntentReply.id)) return supportIntentReply;

    const comparisonReply = getComparisonReply(message);
    if (comparisonReply && !hasExplicitBudgetSignal && !hasExplicitSizeSignal) return comparisonReply;

    const smartSalesReply = getSmartSalesReply(message);
    if (smartSalesReply) {
      if (hasDurabilityIntent(normalizedMessage) && smartSalesReply.products?.length) {
        return {
          ...smartSalesReply,
          text: `${smartSalesReply.text}\nLưu ý về độ bền: nên so theo model, tình trạng máy và bảo hành; AM AI không khẳng định hãng nào bền tuyệt đối.`,
        };
      }
      return smartSalesReply;
    }

    const conversationReply = getConversationIntent(normalizedMessage);
    if (conversationReply) return conversationReply;
    if (supportIntentReply) return supportIntentReply;

    const isPriceObjection = hasAny(normalizedMessage, [
      'đắt quá',
      'mắc quá',
      'giá cao quá',
      'có giảm không',
      'bớt được không',
      'giảm giá không',
      'có khuyến mãi không',
      'có quà tặng không',
      'giá tốt hơn được không',
    ]);
    if (isPriceObjection) {
      return {
        text: 'Dạ em hiểu ạ 😊 Giá sẽ tuỳ model, kích thước, tình trạng và chương trình hiện tại. Anh/chị gửi giúp em ngân sách hoặc model đang xem, shop sẽ kiểm tra mẫu còn hàng và báo đúng ưu đãi nếu có nha.',
        actions: [zaloAction(), callAction(), featuredAction()],
        products: [],
      };
    }

    const matchedProducts = findMatchingProducts(message);
    const likelyProductSearch = /\d{2}|qled|oled|mini led|4k|smart|model|gia|inch|inh|ua|qa|kd|tcl|sony|samsung|lg/i.test(message);

    if (matchedProducts.length && likelyProductSearch) {
      return {
        text: `Mình tìm thấy vài sản phẩm phù hợp:\n\n${formatProductText(matchedProducts)}\n\nBạn có thể bấm xem chi tiết để kiểm tra hình ảnh, bảo hành.`,
        actions: [featuredAction(), zaloAction()],
        products: matchedProducts.map((product) => ({ ...product, reason: 'khớp với từ khóa bạn vừa hỏi' })),
      };
    }

    if (hasAny(normalizedMessage, ['tivi mới', 'tv mới', 'hàng mới', 'chính hãng', 'mới 100%'])) {
      return { text: 'Dạ, Anh Minh Store có các mẫu tivi mới chính hãng. Bạn có thể xem mục Tivi mới để lọc theo hãng, kích thước và giá. Nếu cần tư vấn nhanh, bạn có thể gửi ngân sách và kích thước mong muốn.', actions: [newTvAction(), zaloAction()], products: [] };
    }

    if (hasAny(normalizedMessage, ['tivi cũ', 'tv cũ', 'đã qua sử dụng', 'second hand'])) {
      return { text: 'Dạ, Anh Minh Store có tivi cũ đã qua sử dụng, phù hợp nếu bạn muốn tiết kiệm chi phí. Mỗi sản phẩm sẽ có thông tin tình trạng và bảo hành riêng. Bạn nên xem kỹ ảnh, model và bảo hành trước khi đặt.', actions: [oldTvAction(), zaloAction()], products: [] };
    }

    if (hasAny(normalizedMessage, ['thu cũ đổi mới', 'thu cũ', 'đổi tivi', 'đổi mới', 'bán tivi cũ', 'thu mua tivi cũ'])) {
      return { text: 'Dạ Anh Minh Store xem xét thu mua tivi hỏng thuộc các dòng phổ biến tùy từng trường hợp. Khách có thể bán riêng, không bắt buộc mua hoặc đổi; việc xem xét dựa trên tình trạng màn hình và khả năng hiển thị sáng. Anh/chị liên hệ để cửa hàng xác nhận trường hợp cụ thể, không có cam kết báo giá chắc chắn chỉ qua ảnh.', actions: [contactChoiceAction('Liên hệ tư vấn thu đổi', 'sales', true)], products: [] };
    }

    if (hasAny(normalizedMessage, ['sửa tivi', 'sửa tv', 'tivi hỏng', 'không lên nguồn', 'mất hình', 'mất tiếng', 'màn hình sọc', 'bể màn', 'lỗi màn', 'đèn nền', 'main', 'bo nguồn'])) {
      return { text: 'Dạ, Anh Minh Store có hỗ trợ sửa tivi tại Đà Nẵng. Bạn có thể mô tả lỗi, gửi ảnh hoặc video tình trạng tivi qua Zalo để kỹ thuật viên tư vấn và báo hướng xử lý trước.', actions: [contactChoiceAction('Liên hệ kỹ thuật/sửa chữa', 'repair', true)], products: [] };
    }

    if (hasAny(normalizedMessage, ['bảo hành', 'bảo hành bao lâu', 'sp mới bảo hành mấy năm', 'tivi mới bảo hành', 'sản phẩm qua sửa chữa bảo hành', 'qua sửa chữa bảo hành mấy tháng', 'đã sửa bảo hành bao lâu', 'đổi trả', 'lỗi', 'hậu mãi'])) {
      return { text: 'Dạ bảo hành sẽ tuỳ từng sản phẩm, model và tình trạng thực tế. Anh/chị xem trong chi tiết sản phẩm, dùng mục tra cứu bảo hành nếu đã mua hàng, hoặc gửi model/số điện thoại mua hàng qua Zalo để shop kiểm tra chính xác nha.', actions: [featuredAction(), contactChoiceAction('Liên hệ bảo hành/sửa chữa', 'repair', true)], products: [] };
    }


    if (hasAny(normalizedMessage, ['địa chỉ', 'ở đâu', 'hotline', 'số điện thoại', 'liên hệ', 'cửa hàng', 'giờ làm', 'đà nẵng'])) {
      return { text: `Bạn có thể liên hệ Anh Minh Store qua hotline ${formatPhoneGroup(SALES_PHONES)}. Cơ sở duy nhất hiện hoạt động: ${STORE_ADDRESSES[0]}. Giờ làm việc: ${WORKING_HOURS}.`, actions: [callAction(), zaloAction()], products: [] };
    }

    const brandReply = getBrandReply(normalizedMessage);
    if (brandReply) return { text: brandReply, actions: [featuredAction(), zaloAction()], products: [] };

    if (hasAny(normalizedMessage, ['tư vấn', 'chọn tivi', 'phòng ngủ', 'phòng khách', 'diện tích', 'mấy inch', 'bao nhiêu inch', '20m2', '25m2', '30m2', '40m2', 'giá rẻ', 'dưới 10 triệu', 'dưới 15 triệu', 'cao cấp'])) {
      return { text: 'Nếu bạn dùng cho phòng ngủ nhỏ, mình gợi ý 32–43 inch. Phòng khách khoảng 20–25m² nên chọn 43–50 inch. Phòng 30–40m² nên chọn 55–65 inch để xem đã hơn; phòng khách rộng có thể chọn từ 65 inch trở lên. Nếu hay xem phim/thể thao, bạn nên ưu tiên 4K, QLED/OLED/mini LED khi ngân sách cho phép. Bạn có thể cho mình biết ngân sách và diện tích phòng để mình gợi ý sát hơn nha.', actions: [newTvAction(), oldTvAction(), featuredAction()], products: [] };
    }

    if (likelyProductSearch && !matchedProducts.length) {
      return getNoMatchingProductsReply();
    }

    return { text: 'Em chưa chắc câu này ạ. Anh/chị bấm Gọi hoặc Zalo để Anh Minh Store tư vấn nhanh và chính xác hơn nha.', actions: [salesCallAction(true), salesZaloAction(false), repairCallAction(false), repairZaloAction(false)], products: [], quickReplies: FALLBACK_QUICK_REPLIES };
  };

  const saveChatHistory = () => {
    const safeHistory = chatHistory.slice(-MAX_HISTORY).map((item) => ({
      role: item.role,
      content: item.content,
      actions: item.actions || [],
      quickReplies: item.quickReplies || [],
    }));
    safeSessionStorage.set(HISTORY_VERSION_KEY, AM_CHATBOT_HISTORY_VERSION);
    safeSessionStorage.set(HISTORY_KEY, JSON.stringify(safeHistory));
  };

  const loadChatHistory = () => {
    if (safeSessionStorage.get(HISTORY_VERSION_KEY) !== AM_CHATBOT_HISTORY_VERSION) {
      safeSessionStorage.remove(HISTORY_KEY);
      safeSessionStorage.set(HISTORY_VERSION_KEY, AM_CHATBOT_HISTORY_VERSION);
      return [];
    }
    const raw = safeSessionStorage.get(HISTORY_KEY);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.slice(-MAX_HISTORY) : [];
    } catch (error) {
      return [];
    }
  };

  const scrollChatToBottom = () => {
    if (!elements.body) return;
    elements.body.scrollTop = elements.body.scrollHeight;
  };

  const renderActions = (actions = []) => {
    if (!actions.length) return '';
    return `<div class="am-chatbot-actions">${actions.map((action) => {
      const isZaloAction = action.zaloChoice || normalizeText(action.label).includes('zalo');
      const contactChoiceAttribute = action.contactChoice ? ` data-contact-choice="${escapeHtml(action.contactChoice)}"` : '';
      return `<a class="am-chatbot-action-btn${action.primary ? ' am-chatbot-action-btn--primary' : ''}" href="${escapeHtml(action.href)}"${contactChoiceAttribute}${isZaloAction ? ' data-zalo-choice' : ''}>${escapeHtml(action.label)}</a>`;
    }).join('')}</div>`;
  };

  const renderQuickReplyButtons = (quickReplies = []) => {
    if (!quickReplies.length) return '';
    return `<div class="am-chatbot-quick-replies am-chatbot-quick-replies--inline">${quickReplies.map((reply) => `<button class="am-chatbot-quick-btn" type="button" data-chatbot-quick="${escapeHtml(reply)}">${escapeHtml(reply)}</button>`).join('')}</div>`;
  };

  const renderProductSuggestionCards = (products = []) => {
    if (!products.length || !hasFinancialContext(conversationState)) return '';
    return `<div class="am-chatbot-product-list">${products.map((product) => {
      const name = product.name || product.fullName || product.model || 'Sản phẩm tivi';
      const technology = getProductTechnologies(product).map(getTechnologyLabel).join(', ');
      const size = product.sizeNumber ? `${product.sizeNumber} inch` : product.size;
      const meta = [product.brand, product.model, size, technology, product.type].filter(Boolean).join(' • ');
      const reason = product.reason || 'Phù hợp với nhu cầu bạn vừa hỏi.';
      const href = product.detailUrl || product.href || createProductDetailUrl(product);
      const image = product.image || '';
      const imageHtml = image
        ? `<img src="${escapeHtml(image)}" alt="${escapeHtml(name)}" loading="lazy" decoding="async">`
        : '<span class="am-chatbot-product-placeholder" aria-hidden="true">TV</span>';
      const detailButton = href ? `<a class="am-chatbot-product-detail" href="${escapeHtml(href)}">Xem chi tiết</a>` : '';
      const oldPrice = product.oldPriceNumber ? formatPriceNumberForChatbot(product.oldPriceNumber) : '';
      const oldPriceHtml = oldPrice ? `<span class="am-chatbot-product-old-price">Giá cũ: ${escapeHtml(oldPrice)}</span>` : '';
      return `<article class="am-chatbot-product-card"><div class="am-chatbot-product-thumb">${imageHtml}</div><div class="am-chatbot-product-info"><strong>${escapeHtml(name)}</strong><span class="am-chatbot-product-meta">${escapeHtml(meta || 'Sản phẩm tivi')}</span><span class="am-chatbot-product-price">${escapeHtml(product.priceText || product.price || 'Giá đang cập nhật')}</span>${oldPriceHtml}<p>${escapeHtml(reason)}</p>${detailButton}</div></article>`;
    }).join('')}</div>`;
  };

  const renderProducts = renderProductSuggestionCards;

  const appendMessage = (role, content, actions = [], products = [], shouldSave = true, quickReplies = []) => {
    if (!elements.body) return;
    const messageEl = document.createElement('div');
    messageEl.className = `am-chatbot-message ${role}`;
    messageEl.innerHTML = `<div class="am-chatbot-bubble">${escapeHtml(content)}${role === 'bot' ? renderActions(actions) + renderProducts(products) + renderQuickReplyButtons(quickReplies) : ''}</div>`;
    elements.body.appendChild(messageEl);

    if (shouldSave) {
      chatHistory.push({ role, content, actions, quickReplies });
      chatHistory = chatHistory.slice(-MAX_HISTORY);
      saveChatHistory();
    }
    scrollChatToBottom();
  };

  const renderQuickReplies = () => {
    if (!elements.body || hasRenderedQuickReplies) return;
    const quickWrap = document.createElement('div');
    quickWrap.className = 'am-chatbot-quick-replies';
    quickWrap.innerHTML = QUICK_REPLIES.map((reply) => `<button class="am-chatbot-quick-btn" type="button" data-chatbot-quick="${escapeHtml(reply)}">${escapeHtml(reply)}</button>`).join('');
    elements.body.appendChild(quickWrap);
    hasRenderedQuickReplies = true;
    scrollChatToBottom();
  };

  const showTypingIndicator = () => {
    const typing = document.createElement('div');
    typing.className = 'am-chatbot-message bot am-chatbot-typing-wrap';
    typing.innerHTML = '<div class="am-chatbot-bubble am-chatbot-typing">AM AI đang trả lời...</div>';
    elements.body.appendChild(typing);
    scrollChatToBottom();
    return typing;
  };

  const handleUserMessage = async (message) => {
    const trimmed = String(message || '').trim();
    if (!trimmed) return;
    appendMessage('user', trimmed);
    const typing = showTypingIndicator();
    const startedAt = performance.now();
    try {
      await loadAuthoritativeChatbotCatalog();
      if (!window.AMAppliances) await import('/assets/v3/appliances.js?v=2');
    } catch (error) {
      console.warn('[AM AI] Catalog fallback được sử dụng.', { stage: 'message_catalog', message: error?.message || String(error) });
    }
    const remainingDelay = Math.max(0, 260 - (performance.now() - startedAt));
    window.setTimeout(() => {
      typing.remove();
      const reply = getBotReply(trimmed);
      appendMessage('bot', reply.text, reply.actions, reply.products, true, reply.quickReplies || []);
    }, remainingDelay);
  };

  const openChatbot = () => {
    elements.window?.classList.add('open');
    elements.button?.classList.add('is-open');
    elements.button?.setAttribute('aria-expanded', 'true');
    window.setTimeout(() => elements.input?.focus(), 120);
  };

  const closeChatbot = (restoreFocus = false) => {
    elements.window?.classList.remove('open');
    elements.button?.classList.remove('is-open');
    elements.button?.setAttribute('aria-expanded', 'false');
    if (restoreFocus) elements.button?.focus();
  };

  const toggleChatbot = () => {
    if (elements.window?.classList.contains('open')) closeChatbot();
    else openChatbot();
  };

  const resetChatbotConversation = (welcomeText = WELCOME_MESSAGE) => {
    chatHistory = [];
    hasRenderedQuickReplies = false;
    conversationState = createConversationState();
    safeSessionStorage.remove(HISTORY_KEY);
    safeSessionStorage.remove(STATE_KEY);
    safeSessionStorage.set(HISTORY_VERSION_KEY, AM_CHATBOT_HISTORY_VERSION);
    elements.body.innerHTML = '';
    appendMessage('bot', welcomeText);
    renderQuickReplies();
  };

  const clearChatHistory = () => {
    resetChatbotConversation(WELCOME_MESSAGE);
  };

  const startChatbotConversation = () => {
    resetChatbotConversation(START_MESSAGE);
  };

  const injectChatbot = () => {
    if (document.getElementById(CHATBOT_ID)) return;
    const root = document.createElement('div');
    root.id = CHATBOT_ID;
    root.className = 'am-chatbot-root';
    root.innerHTML = `
      <section class="am-chatbot-window" role="dialog" aria-modal="false" aria-label="AM AI - Trợ lý tư vấn">
        <header class="am-chatbot-header">
          <span class="am-chatbot-avatar-frame am-chatbot-avatar-frame--small"><img class="am-chatbot-avatar" src="${AVATAR_SRC}" alt="AM AI" loading="lazy" decoding="async"></span>
          <span class="am-chatbot-title-wrap"><strong class="am-chatbot-title">AM AI</strong><span class="am-chatbot-subtitle">Trợ lý tư vấn của Anh Minh Store</span><span class="am-chatbot-header-status">Trợ lý tự động</span></span>
          <button class="am-chatbot-close" type="button" aria-label="Đóng chatbot">×</button>
        </header>
        <div class="am-chatbot-body" role="log" aria-live="polite"></div>
        <footer class="am-chatbot-footer">
          <div class="am-chatbot-footer-actions">
            <button class="am-chatbot-clear" type="button">Xoá hội thoại</button>
            <button class="am-chatbot-start" type="button">Bắt đầu</button>
          </div>
          <form class="am-chatbot-form">
            <input class="am-chatbot-input" type="text" placeholder="Nhập câu hỏi của bạn..." aria-label="Nhập câu hỏi cho AM AI" autocomplete="off">
            <button class="am-chatbot-send" type="submit">Gửi</button>
          </form>
          <p class="am-chatbot-note">AM AI trả lời tự động. Với thông tin chính xác nhất, vui lòng gọi hoặc nhắn Zalo cho cửa hàng.</p>
        </footer>
      </section>
      <div class="am-chatbot-button-wrap">
        <span class="am-chatbot-label">Hỏi AM AI</span>
        <button class="am-chatbot-button" type="button" aria-label="Mở AM AI" aria-expanded="false">
          <span class="am-chatbot-avatar-frame"><img class="am-chatbot-avatar" src="${AVATAR_SRC}" alt="Mascot AM AI" loading="lazy" decoding="async"><span class="am-chatbot-status-dot" aria-hidden="true"></span></span>
        </button>
      </div>`;
    document.body.appendChild(root);
  };

  const bindEvents = () => {
    elements.button.addEventListener('click', toggleChatbot);
    elements.close.addEventListener('click', () => closeChatbot(true));
    elements.clear.addEventListener('click', clearChatHistory);
    elements.start.addEventListener('click', startChatbotConversation);
    elements.form.addEventListener('submit', (event) => {
      event.preventDefault();
      const value = elements.input.value.trim();
      if (!value) return;
      elements.input.value = '';
      handleUserMessage(value);
    });
    elements.body.addEventListener('click', (event) => {
      const quickButton = event.target.closest('[data-chatbot-quick]');
      if (quickButton) handleUserMessage(quickButton.dataset.chatbotQuick);
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && elements.window?.classList.contains('open')) closeChatbot(true);
    });
  };

  const initAnhMinhChatbot = () => {
    injectChatbot();
    const root = document.getElementById(CHATBOT_ID);
    elements = {
      root,
      window: root.querySelector('.am-chatbot-window'),
      button: root.querySelector('.am-chatbot-button'),
      close: root.querySelector('.am-chatbot-close'),
      body: root.querySelector('.am-chatbot-body'),
      form: root.querySelector('.am-chatbot-form'),
      input: root.querySelector('.am-chatbot-input'),
      clear: root.querySelector('.am-chatbot-clear'),
      start: root.querySelector('.am-chatbot-start'),
    };

    try { window.localStorage.removeItem(HISTORY_KEY); } catch (error) { /* Legacy history may be unavailable. */ }
    conversationState = loadConversationState();
    chatHistory = loadChatHistory();
    if (chatHistory.length) {
      chatHistory.forEach((item) => appendMessage(item.role, item.content, item.actions, item.products, false, item.quickReplies || []));
    } else {
      appendMessage('bot', WELCOME_MESSAGE);
      renderQuickReplies();
    }
    bindEvents();
    loadAuthoritativeChatbotCatalog();
  };

  window.initAnhMinhChatbot = initAnhMinhChatbot;
  window.getBotReply = getBotReply;
  window.findMatchingProducts = findMatchingProducts;
  window.normalizeText = normalizeText;
  window.normalizeVietnameseText = normalizeVietnameseText;
  window.parseVietnamesePriceToNumber = parseVietnamesePriceToNumber;
  window.parseSizeToNumber = parseSizeToNumber;
  window.normalizeProductForChatbot = normalizeProductForChatbot;
  window.getAvailableProductsForChatbot = getAvailableProductsForChatbot;
  window.detectTvSeriesFromMessage = detectTvSeriesFromMessage;
  window.isComparisonIntent = isComparisonIntent;
  window.hasDurabilityIntent = hasDurabilityIntent;
  window.hasDurabilityComparisonIntent = hasDurabilityComparisonIntent;
  window.buildDurabilityComparisonReply = buildDurabilityComparisonReply;
  window.detectComparedBrands = detectComparedBrands;
  window.detectComparedSeries = detectComparedSeries;
  window.detectComparisonEntities = detectComparisonEntities;
  window.getComparisonReply = getComparisonReply;
  window.parseTvCustomerNeed = parseTvCustomerNeed;
  window.scoreProductForNeed = scoreProductForNeed;
  window.recommendProductsForMessage = recommendProductsForMessage;
  window.renderProductSuggestionCards = renderProductSuggestionCards;
  window.AnhMinhSalesAssistant = Object.freeze({
    getState: () => JSON.parse(JSON.stringify(conversationState)),
    reset: () => {
      conversationState = createConversationState();
      safeSessionStorage.remove(STATE_KEY);
      return JSON.parse(JSON.stringify(conversationState));
    },
    parseNeed: parseTvCustomerNeed,
    parsePrice: parseVietnamesePriceToNumber,
    getProductTechnologies,
    findStrictModelMatches,
    loadCatalog: loadAuthoritativeChatbotCatalog,
    reply: getBotReply,
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAnhMinhChatbot, { once: true });
  } else {
    initAnhMinhChatbot();
  }
})();

