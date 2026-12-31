(() => {
  const all = (root, q) => Array.from(root.querySelectorAll(q));
  const make = (tag, cls, text) => {
    const el = document.createElement(tag);
    el.className = cls;
    if (text) el.textContent = text;
    return el;
  };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const cards = window.AnhMinhCard;
  const mobile = matchMedia('(max-width: 800px)');
  const header = document.querySelector('.site-header');
  const row = header?.querySelector('.main-header__inner,.warranty-header__inner');
  function mobileIcon(name) {
    const paths = {
      menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
      phone:'<path d="M5 3h4l2 5-3 2a12 12 0 0 0 6 6l2-3 5 2v4c0 2-2 2-4 2A18 18 0 0 1 3 7c0-2 0-4 2-4z"/>',
      shield:'<path d="M12 22s7-3 7-10V5l-7-3-7 3v7c0 7 7 10 7 10Zm-3-10 2 2 4-4"/>',
      close:'<path d="m6 6 12 12M18 6 6 18"/>',
    };
    return '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths[name]+'</svg>';
  }
  if (row && window.HTMLDialogElement?.prototype.showModal) {
    const toggle = make('button','am-mobile-menu');
    toggle.type = 'button';
    toggle.setAttribute('aria-label','Mở danh mục');
    toggle.setAttribute('aria-expanded','false');
    toggle.setAttribute('aria-controls','am-mobile-drawer');
    toggle.innerHTML = mobileIcon('menu');
    const drawer = make('dialog','am-mobile-drawer');
    drawer.id = 'am-mobile-drawer';
    drawer.setAttribute('aria-label','Danh mục');
    const bar = make('div','am-mobile-drawer__head');
    const close = make('button','am-mobile-menu');
    close.type = 'button';
    close.setAttribute('aria-label','Đóng danh mục');
    close.innerHTML = mobileIcon('close');
    bar.append(make('strong','','Danh mục'),close);
    const links = make('nav','am-mobile-drawer__links');
    links.setAttribute('aria-label','Điều hướng chính');
    const primary = [
      ['/', 'Trang chủ'],['/#tivi-moi','Tivi mới'],['/#tivi-cu','Tivi cũ'],
      ['/sua-tivi.html','Sửa tivi'],['/thu-hu-doi-moi.html','Thu hư đổi mới'],
      ['/other-products.html','Sản phẩm khác'],['/lien-he.html','Liên hệ'],
      ['/tra-cuu-bao-hanh.html','Tra cứu bảo hành'],
    ];
    const routeKey = url => (url.pathname.replace(/\/index\.html$/,'/')+url.search+url.hash).replace(/^\/#trang-chu$/,'/');
    const seen = new Set(primary.map(([href,label])=>{
      const item=make('a','',label);
      item.href=href;
      links.append(item);
      return routeKey(new URL(item.href));
    }));
    const accessories = make('details','am-mobile-drawer__accessories');
    accessories.append(make('summary','','Danh mục khác'));
    for (const link of all(header,'.main-nav a[href],.header-actions a[href]')) {
      const url = new URL(link.href);
      const key=routeKey(url);
      if (seen.has(key) || (url.origin !== location.origin) || link.getAttribute('href') === '#') continue;
      seen.add(key);
      const copy = link.cloneNode(true);
      all(copy,'[aria-hidden="true"]').forEach(el=>el.remove());
      const item = make('a','',copy.textContent.trim());
      item.href = link.href;
      (url.searchParams.has('category')?accessories:links).append(item);
    }
    if (accessories.querySelector('a')) links.append(accessories);
    const note = make('p','am-mobile-drawer__note');
    note.append('100 Tiểu La, Đà Nẵng',document.createElement('br'),'0774111223 · 0905111223');
    drawer.append(bar,links,note);
    row.prepend(toggle);
    if (!row.querySelector('form[role="search"]')) {
      const form = make('form','am-v3-search am-mobile-only');
      form.action='/search.html';
      form.setAttribute('role','search');
      form.setAttribute('aria-label','Tìm kiếm tivi');
      const input = make('input','');
      input.type='search';
      input.name='search';
      input.placeholder='Tìm tivi, hãng, model…';
      input.required=true;
      input.setAttribute('aria-label','Từ khóa tìm kiếm');
      const submit = make('button','','Tìm');
      submit.type='submit';
      form.append(input,submit);
      const syncSearch = () => { if (mobile.matches) row.append(form); else form.remove(); };
      mobile.addEventListener('change',syncSearch);
      syncSearch();
    }
    const actions = row.querySelector('.header-actions,.warranty-header__actions');
    if (actions) {
      actions.classList.add('am-mobile-actions');
      const contact = actions.querySelector('.btn--hotline,[data-zalo-choice]');
      let warranty = actions.querySelector('a[href*="tra-cuu-bao-hanh"]');
      if (!warranty) {
        warranty=make('a','btn am-mobile-only');
        warranty.href='/tra-cuu-bao-hanh.html';
        actions.append(warranty);
      }
      for (const [link,key,label] of [[contact,'phone','Liên hệ'],[warranty,'shield','Tra cứu bảo hành']]) {
        if (!link) continue;
        const slot = make('span','am-mobile-action-icon');
        slot.innerHTML = mobileIcon(key);
        link.prepend(slot);
        link.setAttribute('aria-label',label);
      }
    }
    document.body.append(drawer);
    row.classList.add('am-mobile-row');
    header.classList.add('am-mobile-ready');
    toggle.addEventListener('click',()=>{
      drawer.showModal();
      toggle.setAttribute('aria-expanded','true');
      close.focus();
    });
    close.addEventListener('click',()=>drawer.close());
    drawer.addEventListener('click',e=>{
      if (e.target.closest('a')) drawer.close();
      if (e.target===drawer) {
        const r=drawer.getBoundingClientRect();
        if (e.clientX>r.right || e.clientY>r.bottom || e.clientX<r.left || e.clientY<r.top) drawer.close();
      }
    });
    drawer.addEventListener('close',()=>{
      toggle.setAttribute('aria-expanded','false');
      if (mobile.matches) toggle.focus({preventScroll:true});
    });
    mobile.addEventListener('change',()=>{ if (!mobile.matches && drawer.open) drawer.close(); });
  }
  const floating = document.querySelector('.floating-contact');
  const contactLink = floating?.querySelector('[data-zalo-choice]');
  if (contactLink) {
    const trigger = make('button','am-mobile-contact');
    trigger.type = 'button';
    trigger.setAttribute('aria-label','Liên hệ nhanh');
    trigger.innerHTML = mobileIcon('phone');
    trigger.addEventListener('click',()=>contactLink.click());
    floating.append(trigger);
    floating.classList.add('am-mobile-contact-ready');
  }
  let dockFrame;
  const updateTop = () => {
    if (dockFrame) return;
    dockFrame=requestAnimationFrame(()=>{
      dockFrame=0;
      document.body.classList.toggle('am-mobile-deep',scrollY>Math.max(850,innerHeight*1.4));
      // Yield only while floating controls actually cover the appliance area.
      const areas=all(document,'[data-appliances] :is(.ap-support,.ap-set,.ap-results,.ap-card,.load-more-button),.ap-detail :is(.product-detail-gallery-slider,[data-gallery-thumb],.am-fact,.am-card,button,a,h1,h2,h3,p,li)').map(el=>el.getBoundingClientRect())
        .filter(r=>r.width && r.height && r.bottom>0 && r.top<innerHeight);
      if(document.querySelector('[data-appliances],.ap-detail')){
        for(const dock of all(document,'.floating-contact,.back-to-top,.am-chatbot-button')){
          const box=dock.getBoundingClientRect();
          const overlap=areas.some(area=>area.left<box.right && area.right>box.left && area.top<box.bottom && area.bottom>box.top);
          dock.classList.toggle('ap-yield',overlap && !dock.matches(':focus-within,.is-open'));
        }
      }
      if (!mobile.matches) return;
      const protectedControl='main :is(h1,h2,button,select,.btn,.am-actions a,.am-card-price,.product-detail__price,.product-seo-price,.product-seo-actions a),.local-seo-actions a,[data-contact-choice]:not(.am-mobile-contact),[data-am-back]';
      const targets=all(document,protectedControl).filter(el=>!el.closest('.floating-contact,.am-chatbot-root'))
        .map(el=>el.getBoundingClientRect()).filter(r=>r.width && r.height && r.bottom>0 && r.top<innerHeight);
      for (const button of all(document,'.am-mobile-contact,.back-to-top,.am-chatbot-button')) {
        const r=button.getBoundingClientRect();
        const blocked=targets.some(t=>t.left<r.right && t.right>r.left && t.top<r.bottom && t.bottom>r.top);
        button.classList.toggle('am-float-yield',blocked && !button.matches(':focus,.is-open'));
      }
    });
  };
  addEventListener('scroll',updateTop,{passive:true});
  addEventListener('resize',updateTop,{passive:true});
  if (window.ResizeObserver) new ResizeObserver(updateTop).observe(document.body);
  document.addEventListener('focusout',updateTop);
  updateTop();
  const decorate = (element,name) => element?.insertAdjacentHTML('afterbegin',cards.icon(name));
  const trustIcons = ['message','pin','tv','repeat','headset'];
  all(document,'.trust-grid > article > span').forEach((slot,i)=>{
    if (trustIcons[i]) decorate(slot,trustIcons[i]);
  });
  all(document,'.tv-section-size-filter .old-tv-filter-label').forEach(el=>decorate(el,'tv'));
  all(document,'[id$="tv-brand-label"]').forEach(el=>decorate(el,'tag'));
  document.addEventListener('error',event=>{
    if (event.target.matches?.('.am-card-logo')) event.target.replaceWith(event.target.alt);
    if (event.target.matches?.('.am-card-image')) event.target.parentElement.classList.add('is-image-error');
  },true);
  const icons = [
    'M3 15v-4a9 9 0 0 1 18 0v6a3 3 0 0 1-3 3h-5M3 12h4v6H3zM17 12h4v6h-4z',
    'M21 5a6 6 0 0 1-7 8L6 21a2 2 0 0 1-3-3l8-8a6 6 0 0 1 8-7l-4 4 2 2z',
    'M3 8h18l-5-5M21 16H3l5 5',
    'M12 2l9 4v6q-1 7-9 10Q4 19 3 12V6zM8 12l3 3 5-6',
    'M2 17V5h13v12H8M15 9h4l3 5v3h-2M5 15a2 2 0 1 0 .1 0M18 15a2 2 0 1 0 .1 0',
    'M2 4h20v14H2zM8 21h8M12 18v3',
    'M3 10h4l6-6v16l-6-6H3zM16 8q4 4 0 8M19 5q6 7 0 14'
  ];
  function icon(i) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('aria-hidden','true');
    const path = document.createElementNS(svg.namespaceURI,'path');
    path.setAttribute('d',icons[i]);
    svg.append(path);
    return svg;
  }
  all(document,'.am-perks > *').forEach((item,i)=>item.prepend(icon([0,1,2,3,3,4][i])));
  // Static HTML can outlive a verified quote. Never infer evidence from legacy markup.
  for (const old of all(document,'.product-seo-price > del')) {
    const price=old.parentElement.querySelector('strong')?.textContent;
    old.outerHTML=window.AnhMinhCard.referenceHtml({price,oldPrice:old.textContent},true);
  }
  for (const quote of all(document,'.product-seo-price > .am-reference')) {
    if (quote.dataset.kind==='legacy') continue;
    const checked=Date.parse(quote.dataset.checked);
    const age=Math.floor((Date.now()+7*3600000)/86400000)-checked/86400000;
    if (!Number.isInteger(age) || age<0 || age>30) quote.remove();
  }
  for (const price of all(document,'.product-seo-list strong,.product-seo-related strong,.product-seo-price strong,.product-seo-price del')) {
    if (/^\d{1,3}(\.\d{3})+$/.test(price.textContent.trim())) price.append(' đ');
  }
  const menu = document.querySelector('.product-seo-page .menu-wrap');
  if (menu && !document.querySelector('#product-static-data')) {
    const toggle = menu.querySelector('.hamburger');
    const set = open => {
      toggle.setAttribute('aria-expanded', String(open));
      menu.classList.toggle('is-open',open);
    };
    toggle.onclick = () => set(!menu.classList.contains('is-open'));
    document.addEventListener('click',e=>{ if (!menu.contains(e.target)) set(false); });
    document.addEventListener('keydown',e=>{
      if (e.key === 'Escape' && menu.classList.contains('is-open')) {set(false);toggle.focus();}
    });
    for (const button of all(document,'[data-other-products-toggle]')) {
      button.onclick = () => button.setAttribute('aria-expanded',String(button.closest('[data-other-products-menu]').classList.toggle('is-open')));
    }
  }
  const pulse = node => {
    if (node?.animate && !reduced.matches) node.animate([{opacity:.85,translate:'0 3px'}, {opacity:1,translate:'none'}], {duration:220});
  };

  function specs(source) {
    const rows = all(source,'dt').filter(dt => dt.nextElementSibling);
    const priority = /kích thước.*(?:màn hình|tivi)|^kích thước$|độ phân giải|hệ điều hành|tần số quét|công suất loa|bảo hành/i;
    const preferred=window.AMAppliances?.fields[source.dataset.kind];
    if(preferred) {
      const rank=node=>preferred.indexOf(node.textContent.trim());
      rows.sort((a,b)=>rank(a)-rank(b));
      for(let i=rows.length-1;i>=0;i--) if(rank(rows[i])<0) rows.splice(i,1);
    } else rows.sort((a,b)=>Number(priority.test(b.textContent))-Number(priority.test(a.textContent)));
    if (!source.querySelector('dt') || !window.HTMLDialogElement) return;
    const preview = make('dl','am-summary');
    const labels = new Set();
    for (const dt of rows) {
      const label = dt.textContent.trim();
      if (labels.has(label) || dt.nextElementSibling.textContent.length > 115) continue;
      labels.add(label);
      const tile = make('div','am-fact');
      const key = make('dt','',label);
      if(preferred) key.insertAdjacentHTML('afterbegin',cards.icon('grid'));
      else key.prepend(icon(/bảo hành/i.test(label)?3:/loa|âm thanh/i.test(label)?6:5));
      tile.append(key,make('dd','',dt.nextElementSibling.textContent.trim()));
      preview.append(tile);
      if (labels.size === 6) break;
    }
    const dialog = make('dialog','am-dialog');
    dialog.setAttribute('aria-label','Thông số kỹ thuật');
    const close = make('button','am-close','×');
    close.setAttribute('aria-label','Đóng thông số');
    const open = make('button','am-more','Xem toàn bộ thông số kỹ thuật');
    const bar = make('header','am-dialog-bar');
    const model = document.querySelector('.product-detail__model,.product-seo-model');
    bar.append(make('strong','','Thông số kỹ thuật'),make('small','',model?.textContent),close);
    dialog.append(bar);
    for (const dl of all(source,'dl')) {
      const group = make('details','am-group');
      const heading = dl.previousElementSibling;
      group.append(make('summary','',heading?.textContent || 'Thông số'),dl);
      group.open = dialog.children.length === 1;
      dialog.append(group);
    }
    const heading = source.querySelector('h2') || make('h2','','Thông tin sản phẩm');
    source.replaceChildren(heading,preview,open,dialog);
    open.onclick = () => dialog.showModal();
    close.onclick = () => dialog.close();
    dialog.onclose = () => open.focus({preventScroll:true});
  }

  window.amDetail = root => {
    const source = root.querySelector('.product-seo-specs,.am-spec-source');
    const related = root.querySelector('.product-seo-related,.product-reference-section');
    if (!source || source.closest('.am-lower')) return;
    const identity = root.querySelector('.product-seo-identity,.product-detail__info');
    const brand = identity?.querySelector('.product-seo-brand-label,.product-detail__brand');
    if (brand) brand.innerHTML = cards.brandMarkup(brand.textContent);
    const actions = identity?.querySelector('.product-seo-actions,.product-detail__actions');
    actions?.classList.add('am-buy');
    const facts = root.querySelector('.product-specs');
    if (facts) source.prepend(facts);
    const description = root.querySelector('.product-detail__description,.product-seo-description');
    const features = root.querySelector('.product-detail__features');
    const warranty = all(source,'dt').find(dt=>/^bảo hành$/i.test(dt.textContent.trim()))?.nextElementSibling;
    if (warranty?.textContent.trim() && !identity?.querySelector('.product-detail__deal-panel')?.textContent.includes(warranty.textContent.trim())) {
      const benefit = make('p','am-warranty','Bảo hành: '+warranty.textContent.trim());
      benefit.prepend(icon(3));
      actions?.before(benefit);
    }
    const lower = make('div','am-lower');
    source.before(lower);
    lower.append(source);
    if (source.querySelector('dt')) specs(source);
    if (features) lower.after(features);
    if (description) {
      description.classList.add('am-description');
      lower.after(description);
    }
    if (related) {
      lower.append(related);
      const title = related.querySelector('h2');
      if (title) title.textContent = 'Sản phẩm liên quan';
      const rail = related.querySelector('ul,.product-reference-grid');
      rail.classList.add('am-rail');
      bindRail(rail,title);
    }
  };
  function bindRail(rail,title) {
    const controls = make('span','am-rail-controls');
    const step = () => rail.children[1]?.getBoundingClientRect().left - rail.firstElementChild.getBoundingClientRect().left || rail.clientWidth;
    const snap = index => rail.scrollTo({left:index*step(),behavior:reduced.matches?'instant':'smooth'});
    const buttons = [-1,1].map(direction=>{
      const button = make('button','');
      button.type = 'button';
      button.setAttribute('aria-label', direction<0?'Sản phẩm trước':'Sản phẩm tiếp theo');
      button.innerHTML = cards.icon('arrow');
      button.onclick = ()=>snap(Math.round(rail.scrollLeft/step())+direction);
      controls.append(button);
      return button;
    });
    title.append(controls);
    const refresh = () => {
      buttons[0].disabled = rail.scrollLeft < 1;
      buttons[1].disabled = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 1;
    };
    rail.addEventListener('scroll',refresh,{passive:true});
    if (window.ResizeObserver) new ResizeObserver(refresh).observe(rail);
    refresh();
    let drag, suppress = false;
    rail.addEventListener('dragstart',e=>e.preventDefault());
    rail.addEventListener('pointerdown',e=>{
      suppress = false;
      if (e.pointerType==='mouse' && e.button===0) drag = {x:e.clientX,left:rail.scrollLeft};
    });
    rail.addEventListener('pointermove',e=>{
      if (!drag || !e.buttons) return;
      const delta = drag.x-e.clientX;
      if (!suppress && Math.abs(delta)<6) return;
      suppress = true;
      rail.setPointerCapture(e.pointerId);
      rail.classList.add('is-dragging');
      rail.scrollLeft = drag.left+delta;
    });
    const finish = () => {
      drag = null;
      if (!rail.classList.contains('is-dragging')) return;
      const target = Math.round(rail.scrollLeft/step());
      rail.classList.remove('is-dragging');
      snap(target);
    };
    rail.addEventListener('pointerup',finish);
    rail.addEventListener('pointercancel',finish);
    rail.addEventListener('click',e=>{if(suppress && e.detail) e.preventDefault()},true);
  }
  for (const root of all(document,'#product-detail-root')) window.amDetail(root);
  const main = document.querySelector('[data-static-gallery-main]');
  main?.addEventListener('load',()=>pulse(main));

  function upgradeStaticCard(item,compact = false) {
    const a = item.querySelector('a');
    if (!a || item.querySelector('.am-card')) return;
    const brand = a.querySelector('span');
    const size = item.dataset.amSize || a.textContent.match(/\b\d{2,3}\s*inch/i)?.[0] || '';
    const title = [...a.childNodes].filter(node=>node!==brand).map(node=>node.textContent).join('').trim();
    let cardHighlights;
    if(item.dataset.amHighlights) {
      try { cardHighlights=JSON.parse(item.dataset.amHighlights); } catch { /* Older pages fall back to the title. */ }
    }
    const product = {
      cardHighlights,
      fullName: title, brand: item.dataset.amBrand || brand?.textContent.trim(),
      model: item.querySelector('small, :scope > span')?.textContent.trim(),
      size, image: a.querySelector('img')?.getAttribute('src'), price: item.querySelector('strong')?.textContent.trim(),
      oldPrice:item.dataset.amOld, type:item.dataset.amType, condition:item.dataset.amCondition,
      price_reference:item.hasAttribute('data-am-ref') || item.hasAttribute('data-am-checked')
        ? {kind:item.dataset.amRef,checked:item.dataset.amChecked} : null,
      category:item.dataset.amCategory, subcategory:item.dataset.amSubcategory,
      warranty:item.dataset.amWarranty,
    };
    item.dataset.brand = product.brand || '';
    item.dataset.size = size.trim().replace(/\s*inch$/i,' inch');
    item.innerHTML = cards.render(product,{href:a.getAttribute('href'),compact});
  }
  all(document,'.product-seo-related li').forEach(item=>upgradeStaticCard(item,true));
  for (const list of all(document,'.product-seo-list')) {
    const items = all(list,'li');
    const filters = make('div','am-filters');
    const count = make('output','');
    const fields = [];
    const apply = () => {
      let total = 0;
      for (const item of items) {
        item.hidden = fields.some(([select,key]) => select.value && select.value !== item.dataset[key]);
        if (!item.hidden) total++;
      }
      count.textContent = total + ' sản phẩm trên trang';
      pulse(count);
      pulse(list);
    };
    for (const item of items) upgradeStaticCard(item);
    for (const [key,label] of [['brand','Tất cả hãng'],['size','Mọi kích thước']]) {
      const values = [...new Set(items.map(i=>i.dataset[key]).filter(Boolean))];
      if (values.length < 2) continue;
      const select = make('select','');
      select.setAttribute('aria-label',label);
      select.add(new Option(label,''));
      values.sort((a,b)=>a.localeCompare(b,'vi',{numeric:true})).forEach(v=>select.add(new Option(v,v)));
      fields.push([select,key]);
      select.onchange = apply;
      filters.append(select);
    }
    const name = 'list'+all(document,'.product-seo-list').indexOf(list);
    for (const [select,key] of fields) select.value = window.amNavigation?.saved[name]?.[key] || '';
    window.amNavigation?.register(name,()=>Object.fromEntries(fields.map(([select,key])=>[key,select.value])));
    filters.append(count);
    list.before(filters);
    apply();
  }

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => entries.forEach(({target,isIntersecting})=>{
      target.classList.toggle('am-visible',isIntersecting);
      if (isIntersecting) {
        target.classList.add('am-in');
        if (!target.matches('[data-v2-showcase]')) observer.unobserve(target);
      }
    }));
    all(document,'main > section:not(.hero),[data-v2-showcase]').forEach(el=>observer.observe(el));
  }
  if (!document.querySelector('[data-dd31]') &&
      document.querySelector('.product-seo-main,.product-seo-list,[data-search-results-grid],#product-detail-root')) {
    import('/assets/daily-deal/home.mjs?v=33').catch(()=>{ /* Keep regular prices when offline. */ });
  }
  import('/assets/engagement/store.mjs?v=1').catch(()=>{ /* Contact links still work offline. */ });
  const pause = () => document.documentElement.classList.toggle('am-paused',document.hidden);
  document.addEventListener('visibilitychange',pause);
  pause();
  for (const counter of all(document,'.section-product-count')) {
    new MutationObserver(()=>pulse(counter)).observe(counter,{childList:true,characterData:true,subtree:true});
  }
  for (const grid of all(document,'.used-tv-grid')) {
    new MutationObserver(records=>{
      if (records.some(r=>r.removedNodes.length>1 || r.addedNodes.length>1)) pulse(grid);
    }).observe(grid,{childList:true});
  }
})();
