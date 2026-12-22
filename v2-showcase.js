(() => {
  const root = document.querySelector('[data-v2-showcase]');
  if (!root) return;

  const normalizeCampaignProduct = (product = {}) => ({
    ...product,
    fullName: product.fullName || product.full_name || product.name || product.model || 'Sản phẩm đang cập nhật',
    oldPrice: product.oldPrice || product.old_price || '',
    stockStatus: product.stockStatus || product.stock_status || 'available',
    capacityOrSize: product.capacityOrSize || product.capacity_or_size || product.size || '',
  });
  const resolvePreviewCampaign = () => {
    const ids = Array.isArray(window.TET2027_CAMPAIGN_PREVIEW_IDS) ? window.TET2027_CAMPAIGN_PREVIEW_IDS : [];
    const all = Array.isArray(window.V2Products) ? window.V2Products : [];
    return ids.map((id) => all.find((product) => product.id === id)).filter(Boolean);
  };
  let source = (Array.isArray(window.Tet2027CampaignProducts) ? window.Tet2027CampaignProducts : resolvePreviewCampaign())
    .map(normalizeCampaignProduct)
    .filter((product) => product?.id && product?.fullName && product?.image && product?.stockStatus !== 'hidden' && product.isActive !== false && product.is_active !== false);
  const grid = root.querySelector('[data-v2-grid]');
  const viewport = root.querySelector('.v2-showcase__viewport');
  const filterRoot = root.querySelector('[data-v2-filters]');
  const status = root.querySelector('[data-v2-status]');
  const previousButton = root.querySelector('[data-v2-prev]');
  const nextButton = root.querySelector('[data-v2-next]');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const state = {size:'', category:'', start:0, offset:0, visible:5, pointer:null, suppressClickUntil:0};
  const cover = new Image();
  cover.src = '/assets/v3/tet/lucky-card-back.webp';
  const flower = new Image();
  flower.src = '/assets/v3/mai.webp';
  const canvas = document.createElement('canvas');
  canvas.className = 'tet-paper';
  canvas.setAttribute('aria-hidden','true');
  viewport.append(canvas);
  const ctx = canvas.getContext('2d');
  const mobile = matchMedia('(max-width:680px)');
  const colors = ['#B80D22','#E11D36','#D4AF37','#F4D98A','#FFF4D7'];
  let paperFrame = 0;
  function stopPaper() {
    cancelAnimationFrame(paperFrame);
    ctx?.clearRect(0,0,canvas.width,canvas.height);
  }
  function celebrate(card) {
    if (!ctx || reducedMotion.matches) return;
    stopPaper();
    const box = viewport.getBoundingClientRect(), rect = card.getBoundingClientRect();
    const ratio = Math.min(devicePixelRatio,2);
    canvas.width = Math.ceil(box.width*ratio);
    canvas.height = Math.ceil(box.height*ratio);
    ctx.scale(ratio,ratio);
    const start = performance.now(), rand = Math.random;
    const pieces = Array.from({length:mobile.matches ? 16 : 40},(_,i)=>{
      const side = i%2 ? 1 : -1;
      const slow = i%5<1;
      const duration = slow ? 1110+rand()*160 : 790+rand()*260;
      return {
        x:rect.left-box.left+rect.width*(side===1 ? .95 : .05), y:rect.bottom-box.top-16,
        dx:side*rect.width*(rand()*.83-.58), height:rect.height*(.45+rand()*.44),
        delay:slow?130+rand()*80:rand()*75, duration, drag:1.2+rand()*2,
        spin:(rand()-.5)*18, size:3+rand()*4, color:colors[i%5], kind:i%8
      };
    });
    function draw(now) {
      ctx.clearRect(0,0,box.width,box.height);
      for (const item of pieces) {
        const t = (now-start-item.delay)/item.duration;
        if (t<0 || t>=1) continue;
        const x = item.x+item.dx*(1-Math.exp(-item.drag*t))+5*Math.sin(t*9);
        const y = item.y-4*item.height*t*(1-t);
        const s = item.size;
        ctx.save();
        ctx.translate(x,y);
        ctx.rotate(t*item.spin);
        ctx.scale(Math.cos(t*12+item.spin),1);
        ctx.globalAlpha = Math.min(1,(1-t)*4);
        ctx.fillStyle = ctx.strokeStyle = item.color;
        if (item.kind===0 && flower.naturalWidth) ctx.drawImage(flower,-10,-10,22,22);
        else if (item.kind===3 || item.kind===6) {
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(0,-12);
          ctx.bezierCurveTo(-12,-5,12,5,0,12);
          ctx.stroke();
        } else ctx.fillRect(-s/2,-s,s,s*1.7);
        ctx.restore();
      }
      if (now-start<1500) paperFrame=requestAnimationFrame(draw);
      else stopPaper();
    }
    paperFrame=requestAnimationFrame(draw);
  }

  let inView=false, entered=false, cardsEntered=false, frame=0, epoch=0, phase='IDLE', active=null;
  const effects = new Set();
  const ease = 'cubic-bezier(.2,.7,.23,1)';
  function play(node,frames,duration,delay=0,easing=ease) {
    const effect=node.animate(frames,{duration,delay,easing,fill:'both'});
    effects.add(effect);
    return effect.finished.then(()=>true,()=>false);
  }
  function resetMotion() {
    epoch++;
    stopDrift();
    effects.forEach(effect=>effect.cancel());
    effects.clear();
    stopPaper();
    if (active) {
      active.replaceChildren(...active.querySelector('.lucky-face').childNodes);
      active.classList.remove('is-opening');
      active=null;
    }
    phase='IDLE';
  }
  const motionAllowed = () => inView && !document.hidden && !reducedMotion.matches && !!grid.animate;
  function stopDrift() {
    cancelAnimationFrame(frame);
    frame=0;
  }
  // Track motion is independent of the reveal. Carry fractional pixels across seams.
  function schedule() {
    if (frame || !motionAllowed() || nextButton.disabled || state.pointer ||
        phase==='ENTERING' || grid.contains(document.activeElement)) return;
    const step=getStep(), list=getFiltered();
    if (!step || list.length<=state.visible) return;
    const speed=mobile.matches ? 22 : 33;
    let last=performance.now();
    function drift(now) {
      frame=0;
      if (state.pointer || !motionAllowed()) return;
      const incoming=grid.lastElementChild;
      if (cover.naturalWidth && !incoming.classList.contains('is-opening')) wrapGift(incoming);
      state.offset+=Math.max(0,Math.min(now-last,64))*speed/1000;
      last=now;
      if (state.offset>=step) {
        state.offset-=step;
        state.start=(state.start+1)%list.length;
        grid.firstElementChild.remove();
        grid.append(createCardElement(list[(state.start+state.visible)%list.length],true));
        syncCardAccessibility();
        setTransform();
        reveal(incoming);
      } else setTransform();
      if (!frame) frame=requestAnimationFrame(drift);
    }
    frame=requestAnimationFrame(drift);
  }
  function interrupt() {
    const sliding = phase==='ENTERING' || state.pointer;
    resetMotion();
    if (sliding) {
      state.pointer=null;
      state.offset=0;
      renderTrack();
    }
  }
  function rise(el,delay,distance,duration) {
    if (el) play(el,[{opacity:0,transform:'translateY('+distance+'px)'},{opacity:1,transform:'none'}],duration,delay);
  }
  function entrance() {
    if (cardsEntered || !grid.querySelector('.am-card')) return;
    cardsEntered=true;
    if (!motionAllowed()) return;
    Array.from(grid.children).slice(0,state.visible).forEach((el,i)=>rise(el,260+i*85,14,400));
  }

  function wrapGift(card) {
    const face=document.createElement('div'), back=document.createElement('div');
    face.className='lucky-face';
    back.className='lucky-back';
    back.setAttribute('aria-hidden','true');
    const sheen=document.createElement('span');
    back.append(sheen);
    face.append(...card.childNodes);
    card.append(face,back);
    card.classList.add('is-opening');
    return sheen;
  }

  async function move(direction) {
    interrupt();
    stopDrift();
    const step=getStep(), list=getFiltered();
    if (!step || list.length<=state.visible) return;
    const token=epoch;
    const forward=direction>0;
    const partialBack=!forward && state.offset>1;
    const distance=partialBack?0:direction;
    const start=(state.start+distance+list.length)%list.length;
    if (!motionAllowed()) {
      state.offset=0;
      state.start=start;
      renderTrack();
      return;
    }
    phase='ENTERING';
    if (!forward && !partialBack) {
      grid.lastElementChild.remove();
      grid.prepend(createCardElement(list[start],true));
    }
    const card=forward?grid.lastElementChild:grid.firstElementChild;
    try {
      const sheen=cover.naturalWidth && !partialBack ? card.querySelector('.lucky-back span') || wrapGift(card) : null;
      if (sheen) active=card;
      const from=forward || partialBack ? -state.offset : -step, to=forward?-step:0;
      if (sheen) play(card,[{transform:'translateY(14px) scale(.96)'},{transform:'none'}],410);
      const slide=grid.animate([{transform:'translateX('+from+'px)'},{transform:'translateX('+to+'px)'}],
        {duration:430,easing:'cubic-bezier(.32,.05,.19,1)',fill:'forwards'});
      effects.add(slide);
      await slide.finished;
      if (epoch!==token) return;
      state.start=start;
      state.offset=0;
      setTransform();
      if (forward) {
        grid.firstElementChild.remove();
        grid.append(createCardElement(list[(start+state.visible)%list.length],true));
      }
      slide.cancel();
      syncCardAccessibility();
      if (sheen) await reveal(card);
    } catch {
      if (epoch===token) renderTrack();
    } finally {
      if (epoch===token) {
        resetMotion();
        schedule();
      }
    }
  }

  async function reveal(card) {
    const token=epoch;
    active=card.querySelector('.lucky-face') ? card : null;
    phase='SNAP_COMPLETE';
    schedule();
    try {
      const sheen=card.querySelector('.lucky-back span');
      const bounds=viewport.getBoundingClientRect(), r=card.getBoundingClientRect();
      if (!sheen || r.left<bounds.left-1 || r.right>bounds.right+1 || r.top<0 || r.bottom>innerHeight) return;
      phase='ANTICIPATION';
      await play(sheen,[{transform:'translateX(-115%)'},{transform:'translateX(115%)'}],360);
      if (epoch!==token) return;
      phase='FLIPPING';
      const depth=mobile.matches?950:1200;
      await play(card,[0,180].map(angle=>({transform:'perspective('+depth+'px) rotateY('+angle+'deg)'})),
        730,0,'cubic-bezier(.42,.03,.21,1)');
      if (epoch!==token) return;
      phase='REVEAL';
      resetMotion();
      celebrate(card);
      const flash=document.createElement('span');
      flash.className='lucky-flash';
      card.append(flash);
      play(flash,[{opacity:.72},{opacity:0}],190).then(()=>flash.remove());
      ['.am-card-media','.am-card-identity','.am-card-title','.am-card-meta','.am-mini-benefits','.am-card-price']
        .forEach((selector,i)=>rise(card.querySelector(selector),i*40,4,210));
      schedule();
    } catch (error) {
      if (epoch===token) {
        resetMotion();
        renderTrack();
      }
    } finally {
      if (epoch===token) {
        resetMotion();
        schedule();
      }
    }
  }

  const escapeHtml = (value = '') => String(value).replace(/[&<>'"]/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;',
  })[char]);
  const sizeNumber = (value = '') => Number.parseInt(String(value).match(/\d+/)?.[0] || '0', 10);
  const getVisibleCount = () => {
    if (window.innerWidth < 680) return 2;
    if (window.innerWidth < 1080) return 3;
    return 5;
  };
  const normalizeCategoryKey = (value = '') => String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
  const getCategory = (product = {}) => {
    const category = normalizeCategoryKey(product.category);
    const subcategory = normalizeCategoryKey(product.subcategory);
    const type = normalizeCategoryKey(product.type);
    if (category === 'tivi' || type.includes('tivi') || type.includes('tv')) return 'Tivi';
    if (subcategory === 'may-giat' || type.includes('may giat')) return 'Máy giặt';
    if (subcategory === 'tu-lanh' || type.includes('tu lanh')) return 'Tủ lạnh';
    if (subcategory === 'dieu-hoa' || type.includes('dieu hoa')) return 'Điều hòa';
    if (subcategory === 'do-gia-dung' || type.includes('gia dung')) return 'Đồ gia dụng';
    return product.category || product.subcategory || product.type || 'Sản phẩm khác';
  };
  const getFiltered = () => source.filter((product) =>
    (!state.category || getCategory(product) === state.category)
    && (!state.size || (state.category === 'Tivi' && sizeNumber(product.size) === Number(state.size)))
  );
  const getProductUrl = (product) => `product-detail.html?id=${encodeURIComponent(product.id)}`;
  const syncImagePresentation = (image) => {
    if (!image?.naturalWidth || !image?.naturalHeight) return;
    const sourceRatio = image.naturalWidth / image.naturalHeight;
    image.classList.toggle('is-square-source', sourceRatio >= 0.85 && sourceRatio <= 1.15);
  };

  const renderCard = (product, isBuffer = false) => window.AnhMinhCard.render({
    ...product, size: product.capacityOrSize || product.size,
  }, {
    href: getProductUrl(product),
    campaign: true,
    classes: 'v2-product-card',
    attrs: `data-product-id="${escapeHtml(product.id)}"${isBuffer ? ' aria-hidden="true" tabindex="-1"' : ''}`,
  });

  function renderFilters() {
    const categories = [...new Set(source.map(getCategory).filter(Boolean))];
    const tvSource = source.filter((product) => getCategory(product) === 'Tivi');
    const sizes = [...new Set(tvSource.map((product) => sizeNumber(product.size)).filter(Boolean))].sort((a, b) => a - b);
    if (state.category !== 'Tivi' || (state.size && !sizes.includes(Number(state.size)))) state.size = '';
    const categoryButtons = [''].concat(categories).map((category) => {
      const active = category ? state.category === category : !state.category;
      return `<button type="button" class="v2-filter${active ? ' is-active' : ''}" data-v2-category="${escapeHtml(category)}" aria-pressed="${active}">${escapeHtml(category || 'Tất cả')}</button>`;
    });
    const sizeButtons = [0, ...sizes].map((size) => {
      const active = size ? Number(state.size) === size : !state.size;
      return `<button type="button" class="v2-filter${active ? ' is-active' : ''}" data-v2-size="${size || ''}" aria-pressed="${active}">${size ? `${size} inch` : 'Tất cả kích thước'}</button>`;
    });
    filterRoot.innerHTML = `<div class="v2-showcase__filter-group"><span class="v2-showcase__filter-label">Danh mục</span><div class="v2-showcase__filter-row">${categoryButtons.join('')}</div></div>${state.category === 'Tivi' && sizes.length ? `<div class="v2-showcase__filter-group v2-showcase__filter-group--sizes"><span class="v2-showcase__filter-label">Kích thước</span><div class="v2-showcase__filter-row v2-showcase__filter-row--sizes">${sizeButtons.join('')}</div></div>` : ''}`;
    const select = document.createElement('select');
    select.className = 'tet-mobile-filter';
    select.setAttribute('aria-label','Lọc danh mục và kích thước Box Tết');
    select.add(new Option('Tất cả',''));
    for (const category of categories) {
      if (categories.length>1) select.add(new Option(category,'category:'+category));
      if (category==='Tivi') for (const size of sizes) select.add(new Option('Tivi '+size+' inch','size:'+size));
    }
    select.value = state.size ? 'size:'+state.size : categories.length>1 && state.category ? 'category:'+state.category : '';
    select.addEventListener('change',()=>{
      const [kind,value]=select.value.split(':');
      state.category=kind==='size'?'Tivi':value || '';
      state.size=kind==='size'?value:'';
      state.start=0;
      state.offset=0;
      resetMotion();
      renderFilters();
      renderTrack();
      filterRoot.querySelector('.tet-mobile-filter')?.focus({preventScroll:true});
    });
    filterRoot.classList.add('tet-mobile-filter-ready');
    filterRoot.append(select);
  }

  function updateStatus(filtered) {
    if (!filtered.length) {
      status.textContent = 'Không có sản phẩm';
      return;
    }
    const shown = Math.min(state.visible, filtered.length);
    status.textContent = `Đang hiển thị ${shown} / ${filtered.length} mẫu`;
  }

  function setTransform() {
    grid.style.transform = `translate3d(${-state.offset}px, 0, 0)`;
  }

  function createCardElement(product, isBuffer = false) {
    const template = document.createElement('template');
    template.innerHTML = renderCard(product, isBuffer).trim();
    return template.content.firstElementChild;
  }

  function syncCardAccessibility() {
    [...grid.querySelectorAll('.v2-product-card')].forEach((card, index) => {
      const isBuffer = index >= state.visible;
      if (isBuffer) {
        card.setAttribute('aria-hidden', 'true');
        card.setAttribute('tabindex', '-1');
      } else {
        card.removeAttribute('aria-hidden');
        card.removeAttribute('tabindex');
      }
      const image = card.querySelector('.am-card-image');
      if (image?.complete) syncImagePresentation(image);
    });
  }

  function renderTrack() {
    state.visible = getVisibleCount();
    const filtered = getFiltered();
    state.start = filtered.length ? ((state.start % filtered.length) + filtered.length) % filtered.length : 0;
    const canMove = filtered.length > state.visible;
    const staticSlots = Math.min(state.visible, Math.max(filtered.length, Math.min(3, state.visible)));
    grid.style.setProperty('--v2-visible-cards', String(canMove ? state.visible : staticSlots));
    grid.classList.toggle('is-static', !canMove);

    if (!filtered.length) {
      grid.innerHTML = '<p class="v2-showcase__empty">Campaign Tết 2027 hiện chưa có sản phẩm phù hợp. Vui lòng quay lại sau hoặc liên hệ Anh Minh Store để được tư vấn.</p>';
    } else {
      const cardCount = canMove ? state.visible + 1 : filtered.length;
      grid.innerHTML = Array.from({ length: cardCount }, (_, index) => {
        const product = filtered[(state.start + index) % filtered.length];
        return renderCard(product, index >= state.visible);
      }).join('');
    }

    previousButton.disabled = !canMove;
    nextButton.disabled = !canMove;
    syncCardAccessibility();
    updateStatus(filtered);
    setTransform();
    grid.style.minHeight = '';
    if (!nextButton.disabled && grid.offsetHeight) grid.style.minHeight=grid.offsetHeight+'px';
    if (inView) entrance();
    schedule();
  }

  function getStep() {
    const card = grid.querySelector('.v2-product-card');
    if (!card) return 0;
    const styles = window.getComputedStyle(grid);
    return parseFloat(getComputedStyle(card).width) + Number.parseFloat(styles.columnGap || styles.gap || '0');
  }

  const movePrevious=()=>move(-1);
  const moveNext=()=>move(1);

  function preparePreviousCard() {
    const filtered = getFiltered();
    const step = getStep();
    if (filtered.length <= state.visible || !step) return false;
    const previousIndex = (state.start - 1 + filtered.length) % filtered.length;
    grid.prepend(createCardElement(filtered[previousIndex]));
    if (grid.children.length > state.visible + 1) grid.lastElementChild?.remove();
    state.start = previousIndex;
    state.offset += step;
    syncCardAccessibility();
    setTransform();
    return true;
  }

  function settlePointerDrag() {
    const pointer = state.pointer;
    if (!pointer) return;
    state.pointer = null;
    if (pointer.captureId !== undefined && viewport.hasPointerCapture?.(pointer.captureId)) {
      viewport.releasePointerCapture(pointer.captureId);
    }
    if (!pointer.moved) { schedule(); return; }
    const step=getStep();
    const advance=state.offset>=step/2;
    const finish=()=>{
      const list=getFiltered();
      if (advance) state.start=(state.start+1)%list.length;
      state.offset=0;
      resetMotion();
      renderTrack();
    };
    if (!motionAllowed()) finish();
    else {
      phase='ENTERING';
      const token=epoch;
      play(grid,[{transform:grid.style.transform},{transform:'translateX('+(advance?-step:0)+'px)'}],180)
        .then(()=>{if(epoch===token) finish()});
    }
    state.suppressClickUntil = performance.now() + 350;
  }

  root.addEventListener('click', (event) => {
    const category = event.target.closest('[data-v2-category]');
    if (category) {
      state.category = category.dataset.v2Category || '';
      state.size = '';
      state.start = 0;
      state.offset = 0;
      resetMotion();
      renderFilters();
      renderTrack();
      return;
    }
    const size = event.target.closest('[data-v2-size]');
    if (!size) return;
    state.size = size.dataset.v2Size;
    state.start = 0;
    state.offset = 0;
    resetMotion();
    renderFilters();
    renderTrack();
  });

  previousButton.addEventListener('click', movePrevious);
  nextButton.addEventListener('click', moveNext);
  grid.addEventListener('error', (event) => {
    const image = event.target.closest?.('.am-card-image');
    if (!image) return;
    image.closest('.am-card-media')?.classList.add('is-image-error');
  }, true);
  grid.addEventListener('load', (event) => {
    const image = event.target.closest?.('.am-card-image');
    if (!image) return;
    syncImagePresentation(image);
    image.closest('.am-card-media')?.classList.remove('is-image-error');
  }, true);

  if (viewport) {
    viewport.addEventListener('dragstart',e=>e.preventDefault());
    viewport.style.touchAction = 'pan-y';
    viewport.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      const step = getStep();
      if (!step || getFiltered().length <= state.visible) return;
      if (state.pointer) return;
      state.pointer = {
        captureId: event.pointerId,
        startX: event.clientX,
        startOffset: state.offset,
        moved: false,
        preparedPrevious: false,
      };
    }, { passive: true });
    viewport.addEventListener('pointermove', (event) => {
      const pointer = state.pointer;
      if (!pointer || pointer.captureId !== event.pointerId) return;
      const delta = pointer.startX - event.clientX;
      if (Math.abs(delta) < 6 && !pointer.moved) return;
      if (!pointer.moved) {
        viewport.setPointerCapture?.(event.pointerId);
        const sliding=phase==='ENTERING';
        resetMotion();
        if (sliding) renderTrack();
      }
      pointer.moved = true;
      if (pointer.startOffset + delta < 0 && !pointer.preparedPrevious && preparePreviousCard()) {
        pointer.preparedPrevious = true;
        pointer.startOffset = state.offset;
      }
      const step = getStep();
      state.offset = Math.max(0, Math.min(step, pointer.startOffset + delta));
      setTransform();
      event.preventDefault();
    }, { passive: false });
    for (const type of ['pointerup','pointercancel']) window.addEventListener(type,e=>{
      if (state.pointer?.captureId===e.pointerId) settlePointerDrag();
    }, {passive:true});
    grid.addEventListener('click', (event) => {
      if (performance.now() < state.suppressClickUntil) {
        event.preventDefault();
        event.stopPropagation();
      }
    }, true);
  }
  viewport.addEventListener('keydown', (event) => {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    if (event.key === 'ArrowRight') moveNext();
    else movePrevious();
  });
  let lastWidth=viewport.clientWidth;
  const resize = new ResizeObserver(()=>{
    const width=viewport.clientWidth;
    if (lastWidth===width || !width) return;
    lastWidth=width;
    interrupt();
    state.offset=0;
    renderTrack();
  });
  reducedMotion.addEventListener('change',()=>{
    interrupt();
    state.offset=0;
    renderTrack();
  });

  window.addEventListener('tet2027campaignchange', (event) => {
    const next = Array.isArray(event.detail?.products) ? event.detail.products : [];
    source = next.map(normalizeCampaignProduct).filter((product) => product?.id && product?.fullName && product?.image && product?.stockStatus !== 'hidden' && product.isActive !== false && product.is_active !== false);
    resetMotion();
    state.pointer=null;
    state.category = '';
    state.size = '';
    state.start = 0;
    state.offset = 0;
    const saved=window.amNavigation?.saved?.tet;
    if (saved && source.length && !restored) {
      restored=true;
      state.category=source.some(p=>getCategory(p)===saved.category)?saved.category:'';
      state.size=String(saved.size || '');
      renderFilters();
      state.start=Math.max(0,getFiltered().findIndex(p=>p.id===saved.first));
      if (saved.width===innerWidth && !reducedMotion.matches && Number.isFinite(saved.offset)
          && getFiltered().length>getVisibleCount()) state.offset=Math.max(0,saved.offset);
    }
    renderFilters();
    renderTrack();
  });

  let restored=false;
  window.amNavigation?.register('tet',()=>({category:state.category,size:state.size,first:getFiltered()[state.start]?.id,
    offset:state.offset,width:innerWidth}));
  renderFilters();
  renderTrack();
  const observer=new IntersectionObserver(entries=>{
    for (const entry of entries) {
      if (entry.target===root) {
        if (entry.isIntersecting && !entered && grid.querySelector('.am-card')) {
          entered=true;
          if (!reducedMotion.matches && grid.animate) {
            rise(root.querySelector('.tet-campaign-header'),0,24,620);
            rise(root.querySelector('.tet-campaign-copy'),120,10,460);
            rise(root.querySelector('.v2-showcase__toolbar'),185,10,420);
          }
        }
        continue;
      }
      inView=entry.isIntersecting;
      if (!inView) interrupt();
      else {entrance();schedule()}
    }
  });
  function observe() {
    resize.observe(viewport);
    observer.observe(root);
    observer.observe(viewport);
  }
  observe();
  grid.addEventListener('focusin',stopDrift);
  grid.addEventListener('focusout',()=>queueMicrotask(schedule));
  document.addEventListener('visibilitychange',()=>{
    if (document.hidden) interrupt();
    else schedule();
  });
  window.addEventListener('pagehide',()=>{
    inView=false;
    interrupt();
    resize.disconnect();
    observer.disconnect();
  });
  window.addEventListener('pageshow',e=>{if(e.persisted) observe()});
})();

