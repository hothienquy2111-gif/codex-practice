const number = new Intl.NumberFormat('vi-VN');
export const money = value => number.format(value)+'đ';
export const renderable = x => Number.isSafeInteger(x?.before) && Number.isSafeInteger(x?.sale) &&
  x.sale>0 && x.before>x.sale && Boolean(x.id && x.model);
const elem = (tag, cls, text) => {
  const n=document.createElement(tag);
  if(cls) n.className=cls;
  if(text!==undefined) n.textContent=text;
  return n;
};
function image(path, alt, cls) {
  const img=elem('img',cls);
  img.src=path; img.alt=alt; img.decoding='async';
  return img;
}
function safeImage(path) {
  if (typeof path!=='string'||!path||path.startsWith('//')||/[\u0000-\u001f\\]/.test(path)) return '';
  try {
    const u=new URL(path,location.origin);
    if(u.username||u.password) return '';
    if(u.origin===location.origin&&/^https?:$/.test(u.protocol)) return u.href;
    if(u.origin==='https://urmpvtwmjsdptvhuains.supabase.co'&&u.pathname.startsWith('/storage/v1/object/public/')) return u.href;
  } catch { /* Keep the image slot empty if the destination is invalid. */ }
  return '';
}
export function left(seconds) {
  const n=Math.max(0,Math.ceil(seconds));
  return [Math.floor(n/3600),Math.floor(n/60)%60,n%60].map(v=>String(v).padStart(2,'0'));
}

const animate = () => !matchMedia('(prefers-reduced-motion: reduce)').matches &&
  (navigator.hardwareConcurrency||4)>2 && (navigator.deviceMemory||4)>2 && !navigator.connection?.saveData;

function countdown(clock) {
  clock.append(elem('span','dd31-clock-label','Kết thúc sau'));
  const digits=elem('div','dd31-digits');
  digits.setAttribute('role','timer');
  digits.setAttribute('aria-label','Thời gian còn lại');
  const parts=left(0).map((v,i)=>{
    const box=elem('b','');
    if(i) digits.append(elem('span','',':'));
    digits.append(box);
    return Array.from(v,()=>{
      const slot=elem('span','dd31-digit');
      const previous=elem('span','dd31-out');
      previous.setAttribute('aria-hidden','true');
      const current=elem('span','dd31-in');
      slot.append(previous,current);
      box.append(slot);
      return {previous,current};
    });
  });
  clock.append(digits);
  let last='';
  return seconds=>{
    const values=left(seconds), label=values.join(':');
    if(last===label) return;
    const rect=clock.getBoundingClientRect();
    const move=last && !clock.closest('.dd31-gesture') && !document.hidden && rect.bottom>0 && rect.top<innerHeight && animate();
    last=label;
    digits.setAttribute('aria-label','Thời gian còn lại '+label);
    clock.classList.toggle('dd31-last',seconds>0 && seconds<3600);
    values.forEach((value,i)=>parts[i].forEach(({previous,current},j)=>{
      const next=value[j];
      if(current.textContent===next) return;
      previous.dataset.number=current.textContent;
      current.textContent=next;
      if(!move || !current.animate) return;
      previous.animate([{opacity:1,transform:'translateY(0)'},{opacity:0,transform:'translateY(-14px)'}],
        {duration:380,easing:'cubic-bezier(.3,0,.3,1)'});
      current.animate([
        {opacity:0,transform:'translateY(15px) scale(.96)',easing:'cubic-bezier(.22,.45,.18,1)'},
        {opacity:1,transform:'translateY(-.7px) scale(1)',offset:.76,easing:'ease-out'},
        {opacity:1,transform:'translateY(0) scale(1)'}
      ],420);
    }));
  };
}
export function detail(container,item) {
  const panel=elem('div','dd31-detail');
  const copy=elem('div','');
  copy.append(elem('b','','ƯU ĐÃI MỖI NGÀY'),elem('div','','Tiết kiệm '+money(item.before-item.sale)));
  const clock=elem('div','dd31-countdown');
  const amounts=elem('div','dd31-amounts');
  amounts.append(elem('strong','dd31-sale',money(item.sale)),elem('del','dd31-original',money(item.before)));
  panel.append(copy,clock,amounts);
  container.replaceChildren(panel);
  return countdown(clock);
}
function card({size,item,paused},preview) {
  const root=elem('article','dd31-card');
  const media=elem('div','dd31-media');
  const src=safeImage(item?.image);
  if (src) media.append(image(src,item.name||item.model,''));
  const sizeBadge=elem('span','dd31-size',size+' inch');
  root.append(media);
  if (!renderable(item)||paused) {
    root.append(sizeBadge,elem('p','dd31-empty',paused?'Tạm ngừng':'Chưa có ưu đãi'));
    return root;
  }
  root.dataset.productId=item.id;
  root.dataset.stickerId=item.id;
  const identity=elem('div','dd31-identity');
  const logo=elem('span','');
  if(window.AnhMinhCard) logo.innerHTML=window.AnhMinhCard.brandMarkup(item.brand);
  else logo.textContent=item.brand;
  identity.append(logo,elem('span','dd31-model',item.model));
  const name=elem('h3','dd31-name',item.name?.trim() || item.model);
  name.title=name.textContent;
  if(new RegExp('(?:^|\\D)'+Number(size)+'\\s*(?:inch\\b|["″])','i').test(name.textContent)){
    sizeBadge.classList.add('dd31-size-in-name');
  }
  const p=elem('div','dd31-prices');
  p.append(elem('span','dd31-discount','GIẢM '+money(item.before-item.sale)),
    elem('strong','dd31-sale',money(item.sale)),elem('del','dd31-original',money(item.before)));
  const action=elem('a','dd31-cta','Xem chi tiết ');
  const mapped=window.AnhMinhProductUrlMap?.[item.id]?.url;
  action.href=/^\/san-pham\/[a-z0-9-]+\.html$/i.test(mapped)?mapped:'/product-detail.html?id='+encodeURIComponent(item.id);
  action.setAttribute('aria-label','Xem chi tiết '+item.model);
  action.append(elem('span','','→'));
  if (preview) { action.target='_blank'; action.rel='noopener'; }
  root.append(identity,name,sizeBadge,p,action);
  return root;
}
const svgNS='http://www.w3.org/2000/svg';
function surface(parent,cls,box) {
  const svg=document.createElementNS(svgNS,'svg');
  svg.setAttribute('viewBox',box);
  svg.setAttribute('preserveAspectRatio','none');
  svg.setAttribute('aria-hidden','true');
  svg.classList.add('dd31-art',cls);
  parent.append(svg);
  return svg;
}
function motif(parent,id,transform='',variant='') {
  const layer=document.createElementNS(svgNS,'g');
  if(transform) layer.setAttribute('transform',transform);
  const use=document.createElementNS(svgNS,'use');
  use.setAttribute('href','/assets/daily-deal/living-deco.svg#'+id);
  use.classList.add(id);
  if(variant) use.classList.add(variant);
  layer.append(use);
  parent.append(layer);
}

// Overlay the original WebPs without transforming the bridge, skyline or fan geometry.
function decorate(frame,head,sash,foot) {
  const sky=surface(head,'dd31-water','0 0 2172 539');
  const fan=surface(foot,'dd31-fan','0 0 2172 157');
  for(const side of ['left','right']) {
    const mirror=side==='right'?'translate(2172 0) scale(-1 1) ':'';
    motif(sky,'deco-floating-wave',mirror,side);
    motif(sky,'deco-wave-back',mirror,side);
    motif(sky,'deco-water-reflection',mirror+'translate(46 371)',side);
    motif(sky,'deco-water-reflection',mirror+'translate(219 382) scale(.71 .86)','far');
    motif(sky,'deco-gold-star',mirror+'translate(36 35)','top-'+side);
    motif(sky,'deco-gold-star',mirror+'translate(704 77) scale(.74)','arch-'+side);
    motif(sky,'deco-gold-diamond',mirror+'translate(495 19)','rail-'+side);
    motif(fan,'deco-wave-foot',mirror,side);
    motif(fan,'deco-wave-foot-back',mirror,side);
    motif(fan,'deco-gold-star',mirror+'translate(32 125)','bottom-'+side);
    motif(fan,'deco-gold-diamond',mirror+'translate(585 140)','base-'+side);
    motif(fan,'deco-gold-star',mirror+'translate(952 53) scale(.82)','fan-'+side);
    motif(fan,'deco-gold-star',mirror+'translate(998 114) scale(.57)','inner-'+side);
    motif(surface(sash,'dd31-wing-'+side,'0 0 84 34'),'deco-ribbon-wing');
  }
  for(let ray=-5;ray<=5;ray++) {
    motif(fan,'deco-sun-ray','translate(1086 142) rotate('+(ray*16.3)+')','ray-'+Math.abs(ray));
  }
  const rail=elem('div','dd31-rail');
  rail.setAttribute('aria-hidden','true');
  const stroke=surface(rail,'dd31-trace','0 0 100 4');
  motif(stroke,'deco-light-stroke');
  frame.append(rail);
  return stroke;
}
const seen=new WeakSet();
const observers=new WeakMap();
function pagination(grid) {
  const pages=elem('div','dd31-pages');
  pages.role='group';
  pages.setAttribute('aria-label','Vị trí ưu đãi');
  const cards=[...grid.children];
  // Two cards per view, snapping forward by one card.
  const dots=cards.slice(0,-1).map((card,i)=>{
    const dot=elem('button','');
    dot.type='button';
    dot.setAttribute('aria-label','Xem '+[card,cards[i+1]].map(n=>n.querySelector('.dd31-size').textContent).join(' và '));
    dot.addEventListener('click',()=>grid.scrollTo({
      left:card.offsetLeft-cards[0].offsetLeft,
      behavior:animate()?'smooth':'instant'
    }));
    pages.append(dot);
    return dot;
  });
  let active=0;
  dots[0]?.setAttribute('aria-current','true');
  grid.addEventListener('scroll',()=>{
    if(!pages.offsetWidth)return;
    const end=grid.scrollWidth-grid.clientWidth;
    const index=Math.round(Math.max(0,Math.min(1,grid.scrollLeft/(end||1)))*(dots.length-1));
    if(index===active)return;
    dots[active].removeAttribute('aria-current');
    dots[index].setAttribute('aria-current','true');
    active=index;
  },{passive:true});
  // A two-line title can hide its size on narrow screens or after font loading.
  const names=grid.querySelectorAll('.dd31-name');
  const mobile=matchMedia('(max-width:620px)');
  const titles=typeof ResizeObserver==='undefined'?null:new ResizeObserver(entries=>{
    for(const {target} of entries){
      target.nextElementSibling.classList.toggle('dd31-size-needed',target.scrollHeight>target.clientHeight+1);
    }
  });
  function trackNames(){
    titles?.disconnect();
    if(mobile.matches)names.forEach(name=>titles?.observe(name));
  }
  trackNames();
  mobile.addEventListener('change',trackNames);
  return {pages,dispose(){
    mobile.removeEventListener('change',trackNames);
    titles?.disconnect();
  }};
}
function motion(root,frame,grid,stroke) {
  const controller=new AbortController(), {signal}=controller;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const cards=[...grid.children];
  let visible=false, touching=false, scrolling=false, settle, next, running=false;
  function release(card) {
    card.classList.remove('dd31-crest');
  }
  grid.addEventListener('animationend',event=>{
    if(event.animationName==='dd31-wave') release(event.target);
    if(event.animationName==='dd31-enter' && event.target===cards.at(-1)) frame.classList.remove('dd31-arrive');
  },{signal});
  // Use the border's CSS iteration as the clock so card timers never drift into the fan phase.
  const startWave=()=>{
    clearTimeout(next);
    if(running) next=setTimeout(()=>lift(0),1000);
  };
  stroke.addEventListener('animationstart',startWave,{signal});
  stroke.addEventListener('animationiteration',startWave,{signal});
  function lift(i) {
    const card=cards[i];
    if(card.dataset.productId && !card.matches(':hover,:focus-within')) {
      card.classList.add('dd31-crest');
    }
    if(i+1<cards.length) next=setTimeout(()=>lift(i+1),160);
  }
  function sync() {
    frame.classList.toggle('dd31-gesture',touching||scrolling);
    const active=visible && !document.hidden && !touching && !scrolling && animate();
    if(active===running) return;
    running=active;
    frame.classList.toggle('dd31-moving',active);
    if(active) {
      if(!seen.has(root)) {
        seen.add(root);
        frame.classList.add('dd31-arrive');
      }
    } else {
      clearTimeout(next);
      frame.classList.remove('dd31-arrive');
      cards.forEach(release);
    }
  }
  const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting; sync();});
  observer.observe(frame);
  document.addEventListener('visibilitychange',sync,{signal});
  reduced.addEventListener('change',sync,{signal});
  for(const card of cards) card.addEventListener('pointerenter',()=>release(card),{signal});
  for(const name of ['touchstart','touchend','touchcancel']) {
    grid.addEventListener(name,e=>{touching=e.touches.length>0; sync();},{passive:true,signal});
  }
  grid.addEventListener('scroll',()=>{
    scrolling=true; sync(); clearTimeout(settle);
    settle=setTimeout(()=>{scrolling=false; sync();},180);
  },{passive:true,signal});
  return ()=>{
    controller.abort(); observer.disconnect(); clearTimeout(settle);
    visible=false; sync();
  };
}
export function clear(root) {
  observers.get(root)?.();
  observers.delete(root);
  root.replaceChildren();
  root.hidden=true;
}
export function draw(root, groups, {preview=false}={}) {
  clear(root);
  const frame=elem('div','dd31-frame');
  const head=elem('header','dd31-head');
  const brand=elem('div','dd31-brand');
  brand.append(image('/assets/favicon-am-white-48.png','',''),elem('span','','Anh Minh Store'));
  const copy=elem('div','dd31-head-content');
  const title=elem('div','dd31-title');
  const sash=elem('div','dd31-sash');
  sash.append(elem('span','dd31-ribbon','5 DEAL MỖI NGÀY'));
  title.append(elem('h2','','ƯU ĐÃI MỖI NGÀY'),sash);
  const clock=elem('div','dd31-countdown');
  const tick=countdown(clock);
  copy.append(title,clock);

  const grid=elem('div','dd31-grid');
  grid.tabIndex=0;
  grid.setAttribute('aria-label','Năm nhóm kích cỡ Tivi mới');
  groups.forEach(group=>grid.append(card(group,preview)));
  const foot=elem('footer','dd31-footer');
  foot.setAttribute('aria-hidden','true');
  const pager=pagination(grid);
  frame.append(head,grid,pager.pages,foot);
  const stroke=decorate(frame,head,sash,foot);
  head.append(brand,copy);
  root.replaceChildren(frame);
  root.hidden=false;
  // Share the storefront's sticker cache; Admin preview opts in only its Deal images.
  import('../v3/global-sticker.mjs?v=targets1').then(m=>m.start({dealsOnly:preview})).catch(()=>{});
  const stopMotion='IntersectionObserver' in window?motion(root,frame,grid,stroke):null;
  observers.set(root,()=>{pager.dispose();stopMotion?.();});
  return tick;
}
