(() => {
  const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  const brands = [
    { name: 'Samsung', logo: 'assets/brands/samsung.png', wide: true },
    { name: 'LG', logo: 'assets/brands/lg.png', wide: true },
    { name: 'Sony', logo: 'assets/brands/sony.png', wide: true },
    { name: 'Toshiba', logo: 'assets/brands/toshiba.png', wide: true },
    { name: 'Hisense', logo: 'assets/brands/hisense.svg', wide: true },
    { name: 'TCL', logo: 'assets/brands/tcl.png', wide: true },
    { name: 'Panasonic', logo: 'assets/brands/panasonic.png', wide: true },
    { name: 'Sharp', logo: 'assets/brands/sharp.png', wide: true },
    { name: 'Xiaomi', logo: 'assets/brands/xiaomi.png', wide: true },
    { name: 'Casper', logo: 'assets/v3/branding/casper.webp', wide: true },
    { name: 'Coocaa', logo: 'assets/v3/branding/coocaa.webp', wide: true },
    { name: 'Skyworth', logo: 'assets/v3/branding/skyworth.webp', wide: true },
    { name: 'Philips', logo: 'assets/v3/branding/philips.webp', wide: true },
    { name: 'Hitachi', logo: 'assets/v3/branding/hitachi.webp', wide: true },
  ];
  const logos = new Map(brands.map(({name,logo})=>[name.toLowerCase(), '/'+logo]));
  function brandMarkup(brand) {
    const name = String(brand ?? '').trim();
    const src = logos.get(name.toLowerCase());
    return src ? '<img class="am-card-logo" src="'+src+'" alt="'+escape(name)+'" decoding="async">' : escape(name);
  }
  if (typeof document !== 'undefined') document.addEventListener('error', event => {
    const img=event.target;
    if (img.matches?.('img.am-card-logo')) img.replaceWith(document.createTextNode(img.alt.toUpperCase()));
  },true);
  const paths = {
    resolution:'M3 9V4h5 M16 4h5v5 M21 15v5h-5 M8 20H3v-5 M8 9h8v6H8z',
    panel:'M3 4h18v13H3z M8 21h8 M12 17v4 M14 7l-5 7 M18 7l-5 7',
    rate:'M2 12h5l3-9 4 18 3-9h5',
    picture:'M3 4h18v16H3z M3 17l6-6 4 4 3-3 5 5 M15 8h1',
    audio:'M3 9h4l5-5v16l-5-5H3z M16 8q4 4 0 8 M19 5q6 7 0 14',
    os:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
    gaming:'M8 5h8q4 0 5 6l1 6q-1 5-6-1H8q-5 6-6 1l1-6q1-6 5-6z M6 10h4 M8 8v4 M15 11h.5 M18 9h.5',
    ai:'M5 5h14v14H5z M9 9h6v6H9z M9 2v3 M15 2v3 M9 19v3 M15 19v3 M2 9h3 M2 15h3 M19 9h3 M19 15h3',
    door:'M4 3h16v18H4z M4 7h16 M8 5h1 M12 10a4 4 0 1 0 .1 0z',
    energy:'M13 2L4 14h7l-1 8 10-13h-8z',
    settings:'M3 7h5m4 0h9 M3 17h9m4 0h5 M8 5h4v4H8z M12 15h4v4h-4z',
    message:'M3 21l1.4-4.2A9 9 0 1 1 7.2 19.6z',
    pin:'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0z M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    repeat:'M16 2l4 4-4 4 M20 6H7a4 4 0 0 0-4 4v2 M8 22l-4-4 4-4 M4 18h13a4 4 0 0 0 4-4v-2',
    headset:'M3 14v-3a9 9 0 0 1 18 0v7a3 3 0 0 1-3 3h-6 M3 12h4v6H5a2 2 0 0 1-2-2z M21 12h-4v6h4',
    tv:'M3 4h18v13H3z M8 21h8 M12 17v4',
    shield:'M12 2l8 4v6c0 5-3.5 8-8 10-4.5-2-8-5-8-10V6z M8.5 12l2.5 2.5 5-5',
    truck:'M2 5h13v12H8 M15 9h4l3 5v3h-2 M2 17h2 M8 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0 M20 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
    grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
    tag:'M3 3h8l10 10-8 8L3 11z M7.5 7.5h.01',
    phone:'M5 3h4l2 5-3 2a12 12 0 0 0 6 6l2-3 5 2v4c0 2-2 2-4 2A18 18 0 0 1 3 7c0-2 0-4 2-4z',
    arrow:'M3 12h17m-6-6 6 6-6 6'
  };
  const icon = name => '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="'+paths[name]+'"/></svg>';
  const priceAmount = value => {
    const plain = String(value ?? '').trim().replace(/\s*(?:đ|₫|VND)$/i,'');
    if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+)$/.test(plain)) return null;
    const amount = Number(plain.replaceAll('.',''));
    return Number.isSafeInteger(amount) && amount > 0 ? amount : null;
  };
  const format = amount => new Intl.NumberFormat('vi-VN').format(amount)+'đ';
  function reference(p, now=Date.now()) {
    const meta=p.price_reference;
    const sale=priceAmount(p.price), compare=priceAmount(p.old_price ?? p.oldPrice);
    if (!sale || !compare || compare<=sale) return null;
    const saving=compare-sale;
    const amounts={sale,compare,saving,percent:Math.round(100*saving/compare)};
    // A legacy amount is a comparison only, never evidence of a previous sale.
    if (meta == null) return {...amounts,kind:'legacy',label:'Giá đối chiếu'};
    if (!['market','store','list'].includes(meta.kind)) return null;
    const day=Date.parse(meta.checked);
    const today=Math.floor((now+7*3600000)/86400000)*86400000;
    if (!Number.isFinite(day) || new Date(day).toISOString().slice(0,10)!==meta.checked ||
        day>today || today-day>30*86400000) return null;
    return {...amounts,kind:meta.kind,
      label:meta.kind==='list'?'Giá niêm yết tại Anh Minh':meta.kind==='store'?'Giá trước đây tại Anh Minh':'Giá tham chiếu thị trường'};
  }
  function referenceHtml(p,detail=false) {
    const r=reference(p);
    if (!r) return '';
    const badge=r.percent>0?'<span class="am-discount">-'+r.percent+'%</span>':'';
    const difference={legacy:'Chênh lệch',list:'Chênh lệch',store:'Tiết kiệm',market:'Thấp hơn giá tham chiếu'}[r.kind];
    const amount=detail?'<span class="am-saving">'+difference+' '+format(r.saving)+'</span>':'';
    const heading=r.kind==='legacy'
      ? '<span class="am-reference" data-kind="legacy">'
      : '<span class="am-reference" data-checked="'+p.price_reference.checked+'"'
        +(detail?' title="'+r.label+'"><span>'+r.label+'</span> ':'>');
    return heading+'<span class="am-pair"><del>'+format(r.compare)+'</del>'+badge+'</span>'+amount+'</span>';
  }
  // Validate before escaping. DOM properties need raw URLs, HTML attributes need escaped URLs.
  function safeUrl(value, kind = 'link') {
    if (typeof value !== 'string') return '';
    const src = value.trim();
    if (!src || /[\u0000-\u001f\u007f\\]/.test(src) || src.startsWith('//')) return '';
    const contact = kind === 'contact' || kind === 'banner';
    if (contact && /^(?:tel:\+?\d{7,15}|mailto:[\w.+-]+@[\w.-]+\.[a-z]{2,})$/i.test(src)) return src;
    try {
      const base = globalThis.location?.origin || 'https://www.anhminhstore.io.vn';
      const url = new URL(src, base);
      if (url.username || url.password || !['http:', 'https:'].includes(url.protocol)) return '';
      if (url.origin === base || ['https://www.anhminhstore.io.vn','https://anhminhstore.io.vn'].includes(url.origin)) return src;
      if (kind === 'image' && url.origin === 'https://urmpvtwmjsdptvhuains.supabase.co' &&
          url.pathname.startsWith('/storage/v1/object/public/')) return src;
      if (contact && url.origin === 'https://zalo.me' && /^\/\d+\/?$/.test(url.pathname)) return src;
      if (contact && ['https://www.facebook.com','https://www.google.com','https://maps.google.com'].includes(url.origin)) return src;
    } catch { /* Invalid URL: omit the link or use the existing image placeholder. */ }
    return '';
  }
  // Only positive claims from named specification rows are eligible. Never scan the SEO copy.
  const technologies = {
    resolution: [ ['8K',/\b8k\b|7680\s*[x×]\s*4320/i], ['4K UHD',/\b4k\b|3840\s*[x×]\s*2160/i],
      ['Full HD',/\b(?:full\s*hd|fhd)\b|1920\s*[x×]\s*1080/i], ['HD',/\bhd\b|1366\s*[x×]\s*768/i] ],
    panel: [['QD-OLED',/\bqd[- ]?oled\b/i],['QD-Mini LED',/\bqd[- ]?mini[- ]?led\b/i],
      ['Micro LED',/\bmicro[- ]?led\b/i],['Neo QLED',/\bneo\s*qled\b/i],['Mini LED',/\bmini[- ]?led\b/i],
      ['OLED',/\boled\b/i],['QNED',/\bqned\b/i],['NanoCell',/\bnano\s*cell\b/i],
      ['QLED',/\bqled\b/i],['Crystal UHD',/\bcrystal\s*uhd\b/i],['ULED',/\buled\b/i],['LED',/\bd?led\b/i]],
    picture: [['Dolby Vision IQ',/\bdolby vision iq\b/i],['Dolby Vision',/\bdolby vision\b/i],
      ['IMAX Enhanced',/\bimax enhanced\b/i],['HDR10+',/\bhdr\s*10\+/i],['HDR10',/\bhdr\s*10\b/i],['HLG',/\bhlg\b/i]],
    audio: [['Dolby Atmos',/\bdolby atmos\b/i],['DTS Virtual:X',/\bdts virtual\s*:?\s*x\b/i],
      ['Dolby Audio',/\bdolby audio\b/i],['AI Sound',/\bai sound\b/i],['DTS',/\bdts\b/i]],
    os: [['Google TV',/\bgoogle (?:tv|tivi)\b/i],['Android TV',/\bandroid (?:tv|tivi)\b/i],
      ['Tizen',/\btizen\b/i],['webOS',/\bwebos\b/i],['VIDAA',/\bvidaa\b/i],['Fire TV',/\bfire tv\b/i],['Coolita OS',/\bcoolita\b/i]],
    gaming: [['VRR',/\bvrr\b/i],['HDMI 2.1',/\bhdmi\s*2\.1\b/i],['FreeSync',/\bfree\s*sync\b/i],
      ['ALLM',/\ballm\b/i],['Game Mode',/\bgame mode\b|chế độ chơi game/i],['Độ trễ thấp',/độ trễ thấp|low latency/i]],
    ai: [['AI Upscaling',/\bai upscal(?:e|ing)\b/i],['AI Picture',/\bai picture\b/i],
      ['Bộ xử lý AI',/bộ xử lý .*?\bai\b|\bai processor\b/i],['XR Processor',/\bxr processor\b/i],
      ['Crystal Processor',/\bcrystal processor\b/i],['4K X-Reality PRO',/4k x-reality pro/i]]
  };
  function specRows(specs) {
    if (Array.isArray(specs)) return specs.flatMap(g=>Array.isArray(g?.rows)?g.rows:[]);
    if (!specs || typeof specs!=='object') return [];
    return Object.values(specs).flatMap(g=>g && typeof g==='object'
      ?Object.entries(g).map(([label,value])=>({label,value})):[]);
  }
  function tvFacts(p) {
    const evidence={}, rates=new Set();
    for (const row of specRows(p.specifications)) {
      const key=String(row?.label||'').trim().toLowerCase();
      const value=String(row?.value??'').trim().replace(/\s+/g,' ');
      if (!value || /không(?:\s|$)|chưa |tùy |tuỳ |so với|\b(?:no|not|without|false|unsupported)\b/i.test(value)) continue;
      if (/^(nativehz|native refresh rate|tần số quét thực(?: tế)?|tần số quét gốc)$/.test(key)) {
        const rate=value.match(/^([1-9]\d{1,3})\s*hz$/i);
        if(rate) rates.add(rate[1]+' Hz');
        continue;
      }
      const add=(group,s=value)=>{(evidence[group]??=[]).push(s)};
      if (/^(resolution|độ phân giải(?: màn hình)?)$/.test(key)) add('resolution');
      if (/^(dled|led nền)(?:,| |$)/i.test(key)) add('panel','LED');
      if (/^(panel|backlight|tvtype|series|dòng sản phẩm|loại (?:tivi|màn hình)|công nghệ (?:màn hình|đèn nền)|đèn nền|tấm nền)$/.test(key)) add('panel');
      if (/^(os|hệ điều hành|hệ điều hành, giao diện)$/.test(key)) add('os');
      if (/^(hdr|picture|hình ảnh|công nghệ hình ảnh|xử lý hình ảnh|công nghệ hdr)$/.test(key)) add('picture');
      if (/^(picture|processor|bộ xử lý|công nghệ hình ảnh|xử lý hình ảnh)$/.test(key)) add('ai',key==='bộ xử lý'?'Bộ xử lý '+value:value);
      if (/^(audioformats|công nghệ âm thanh.*|âm thanh vòm|âm thanh|các công nghệ khác)$/.test(key)) add('audio');
      if (/^(vrr|allm|gamemode|game mode|freesync|chế độ chơi game|hdmi 2\.1)$/.test(key) && /^(có|yes|true|hỗ trợ)$/i.test(value)) add('gaming',key==='gamemode'?'game mode':key);
      if (/^(vrr|allm|gamemode|gaming|hdmi|cổng hdmi|cổng nhận hình ảnh, âm thanh|hình ảnh|công nghệ hình ảnh|chế độ chơi game|tính năng chơi game|tiện ích chơi game|freesync)$/.test(key)) add('gaming',/hdmi/.test(key)&&/^2\.1$/.test(value)?'HDMI 2.1':value);
    }
    const title=p.fullName||p.full_name||p.name||'';
    if(title&&!/không |so với|thay vì|chưa |tương đương/i.test(title)){
      for(const k of ['resolution','panel','os']) if(!evidence[k]) evidence[k]=[title];
    }
    const facts={};
    if(rates.size===1) facts.rate=[...rates][0];
    for(const [group,values] of Object.entries(evidence)){
      const source=values.join(' | ');
      if(group==='gaming') {
        facts.gaming=technologies.gaming.filter(([,pattern])=>pattern.test(source)).map(([name])=>name);
        continue;
      }
      const match=technologies[group].find(([,pattern])=>pattern.test(source));
      if(match) facts[group]=match[0];
    }
    if(facts.panel==='LED' && title && !/không |so với|thay vì|chưa |tương đương/i.test(title)){
      facts.panel=technologies.panel.find(([,pattern])=>pattern.test(title))?.[0] || facts.panel;
    }
    return facts;
  }
  function highlights(p,registry=globalThis.AMAppliances) {
    if (p.category==='san-pham-gia-dinh'||p.subcategory) return applianceHighlights(p,registry);
    const facts=tvFacts(p);
    const games=facts.gaming||[];
    const gaming=games.includes('FreeSync') || (games.length && parseInt(facts.rate,10)>=100)
      || (games.includes('VRR') && games.includes('HDMI 2.1'));
    const premium=/OLED|Mini LED|Micro LED|Neo QLED|QNED/.test(facts.panel);
    const used=/cũ/i.test(p.type);
    const priority=used?['resolution','panel','os','rate','picture','audio','ai']:
      gaming?['rate','gaming','panel','resolution','picture','audio','ai','os']:
      premium?['panel','rate','picture','audio','ai','resolution','os','gaming']:
      facts.panel==='QLED'?['panel','resolution','picture','ai','rate','audio','os','gaming']:
      ['resolution','os','panel','picture','audio','ai','rate','gaming'];
    // Size and condition already occupy the identity row on used TVs.
    return priority.flatMap(k=>k==='gaming'?games.slice(0,2).map(v=>[k,v]):facts[k]?[[k,facts[k]]]:[]).slice(0,used?2:4);
  }
  function applianceHighlights(p,registry) {
    if(!registry)return [];
    const {type,metric}=registry.info(p);
    const choices=[];
    for(const key of ['Kiểu cửa','Inverter',...(registry.fields[type]||[])]){
      const raw=registry.value(p,key);
      if(!registry.safe(raw)||String(raw).length>26||(key===registry.fields[type]?.[0]&&metric)||raw===metric||/^(không|không rõ|chưa xác nhận)$/i.test(raw))continue;
      const value=/^có$/i.test(raw)?key:String(raw);
      const text=key==='Khối lượng sấy'?'Sấy '+value:key==='Số cửa'&&/^\d+$/.test(value)?value+' cửa':value;
      if(!choices.some(([,v])=>v===text))choices.push([/cửa|kiểu/.test(key)?'door':/inverter|điện/i.test(key)?'energy':'settings',text]);
      if(choices.length===2)break;
    }
    return choices;
  }
  function highlightHtml(p,compact) {
    const cached=Array.isArray(p.cardHighlights) && p.cardHighlights.every(pair=>Array.isArray(pair)
      && Object.hasOwn(paths,pair[0]) && typeof pair[1]==='string' && pair[1].length<=26);
    const items=(cached?p.cardHighlights:highlights(p)).slice(0,compact?2:4);
    return items.length?'<div class="am-highlights">'+items.map(([k,v])=>'<span>'+icon(k)+escape(v)+'</span>').join('')+'</div>':'';
  }
  function render(p, {href='', attrs='', classes='', compact=false, campaign=false, actions=''} = {}) {
    const name = p.fullName || p.full_name || p.name || p.model || 'Sản phẩm';
    const home = p.category === 'san-pham-gia-dinh' || Boolean(p.subcategory);
    const info = home && globalThis.AMAppliances?.info(p);
    const type = info?.type || p.type || '';
    const mode = String(p.categoryStickerMode ?? p.category_sticker_mode ?? 'auto').trim().toLowerCase();
    const badge = home ? type : mode === 'none' ? '' : mode === 'new' ? 'Tivi mới' : mode === 'used' ? 'Tivi cũ' : type;
    if (home) {
      classes += ' ap-card';
      p = {...p, size:info ? info.metric : p.capacity_or_size || ''};
    }
    const used = type === 'Tivi cũ';
    const fresh = type === 'Tivi mới';
    const price = priceAmount(p.price);
    const status = publicConditionFor(p);
    const url = escape(safeUrl(href));
    const image = escape(safeUrl(p.image,'image'));
    const link = url && !actions;
    const tag = link ? 'a' : 'article';
    const warranty = warrantyFor(p);
    const imageMarkup = image ? '<img class="am-card-image product-card__image" src="'+image+'" alt="" width="480" height="310" loading="lazy" decoding="async"><span class="am-image-empty">Ảnh đang cập nhật</span>' : '<span class="am-image-empty">Ảnh đang cập nhật</span>';
    return '<'+tag+' class="am-card '+classes+(fresh?' am-card-new':'')+(compact?' am-card-compact':'')+(campaign?' am-card-campaign':'')+'" data-sticker-id="'+escape(p.id??'')+'" '+attrs+(link?' href="'+url+'"':'')+'>'
      +'<div class="am-card-media product-card__media">'+imageMarkup+(badge && !compact?'<span class="am-card-badge">'+escape(badge)+'</span>':'')+'</div>'
      +'<div class="am-card-body"><div class="am-card-identity"><span>'+brandMarkup(p.brand)+'</span><span>'+escape(p.model)+'</span></div>'
      +'<h3 class="am-card-title" title="'+escape(name)+'">'+escape(name)+'</h3>'
      +(!compact?'<div class="am-card-meta">'+(p.size ? '<span>'+(home?'':icon('tv'))+escape(p.size)+'</span>':'')+(status ? '<span>'+escape(status)+'</span>':'')+'</div>':'')
      +highlightHtml(p,compact)
      +(fresh && !compact?'<div class="am-mini-benefits"><span>'+icon('shield')+'Bảo hành '+escape(warranty)+'</span><span>'+icon('truck')+'Giao hàng tận nơi</span></div>':'')
      +(!home && !compact && !fresh && warranty==='6 tháng' && status==='Màn mới'?'<div class="am-mini-benefits"><span>'+icon('shield')+'Bảo hành 6 tháng</span></div>':'')
      +'<div class="am-card-price"><strong>'+escape(price===null ? p.price || 'Liên hệ' : format(price))+'</strong>'+referenceHtml(p)+'</div>'
      +'</div>'+actions+'</'+tag+'>';
  }
  function warrantyFor(p) {
    if (p.category === 'san-pham-gia-dinh' || p.subcategory) return '';
    const type = String(p.type || '').trim().toLowerCase();
    if (type === 'tivi mới') return p.warranty || '2 năm';
    if (type === 'tivi cũ màn mới') return '6 tháng';
    if (type === 'tivi cũ') {
      return /^màn(?: hình)? mới$/iu.test(String(p.condition || '').trim())
        ? '6 tháng' : 'Xác nhận theo từng máy';
    }
    return p.warranty || '';
  }
  function conditionFor(p) {
    const raw=String(p.condition || '').trim();
    if (!raw || /^(còn hàng|hết hàng|tạm hết|sắp về|available|out_of_stock|hidden|Liên hệ kiểm tra tình trạng)(?:$|\s|\()/iu.test(raw)) return 'Cần xác nhận';
    return /^(mới|hàng mới|new)$/iu.test(raw) && !/cũ/iu.test(p.type || '') ? 'Hàng mới' : raw;
  }
  // Admin review labels and inventory messages are not product conditions.
  function publicConditionFor(p = {}) {
    const clean = value => String(value ?? '').normalize('NFC').trim().replace(/\s+/g, ' ');
    const type = clean(p.type || p.productType).toLowerCase();
    const raw = clean(p.condition);
    const tv = !p.subcategory && p.category !== 'san-pham-gia-dinh';
    if (tv && /^(tivi|tv) mới$/.test(type)) return 'Hàng mới';
    if (tv && /^(tivi|tv) cũ màn( hình)? mới$/.test(type)) return 'Màn mới';
    const used = tv && /^(tivi|tv) cũ$/.test(type);
    const unknown = !raw || /^(còn hàng|hết hàng|tạm hết|sắp về|available|out_of_stock|hidden|in stock|out of stock|liên hệ kiểm tra tình trạng|chưa xác nhận|chưa cập nhật|cần xác nhận|cần kiểm tra|cần đối soát|needs_review|condition_review|pending)(?:$|[\s(:.-])/iu.test(raw);
    if (unknown) return used ? 'Tivi cũ' : '';
    if (used && /^màn( hình)? mới$/iu.test(raw)) return 'Màn mới';
    if (/^(mới|hàng mới|new)$/iu.test(raw)) return used ? 'Tivi cũ' : 'Hàng mới';
    return raw;
  }
  function inventoryNote(p) {
    const raw=String(p.condition || '').trim();
    return /^(còn hàng|hết hàng|tạm hết hàng|sắp về)(?:$|\s*\([^<>]*\)$)/iu.test(raw) ? raw : '';
  }
  const api = Object.freeze({ safeUrl, render, icon, priceAmount, reference, referenceHtml, brands, brandMarkup, warrantyFor, conditionFor, publicConditionFor, inventoryNote, highlights, tvFacts });
  if (typeof module !== 'undefined') module.exports = api;
  else {
    window.AnhMinhCard = api;
    if (typeof document !== 'undefined' && !document.querySelector('[data-admin-tab]') &&
        !location.pathname.endsWith('/admin.html')) {
      import('./global-sticker.mjs?v=targets1').then(m => m.start()).catch(() => {});
    }
  }
})();
