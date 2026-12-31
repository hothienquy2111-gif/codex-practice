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
  root.append(media,elem('span','dd31-size',size+' inch'));
  if (!renderable(item)||paused) {
    root.append(elem('p','dd31-empty',paused?'Tạm ngừng':'Chưa có ưu đãi'));
    return root;
  }
  root.dataset.productId=item.id;
  const identity=elem('div','dd31-identity');
  const logo=elem('span','');
  if(window.AnhMinhCard) logo.innerHTML=window.AnhMinhCard.brandMarkup(item.brand);
  else logo.textContent=item.brand;
  identity.append(logo,elem('h3','',item.model));
  const p=elem('div','dd31-prices');
  p.append(elem('span','dd31-discount','GIẢM '+money(item.before-item.sale)),
    elem('strong','dd31-sale',money(item.sale)),elem('del','dd31-original',money(item.before)));
  const action=elem('a','dd31-cta','Xem chi tiết ');
  const mapped=window.AnhMinhProductUrlMap?.[item.id]?.url;
  action.href=/^\/san-pham\/[a-z0-9-]+\.html$/i.test(mapped)?mapped:'/product-detail.html?id='+encodeURIComponent(item.id);
  action.setAttribute('aria-label','Xem chi tiết '+item.model);
  action.append(elem('span','','→'));
  if (preview) { action.target='_blank'; action.rel='noopener'; }
  root.append(identity,p,action);
  return root;
}
const seen=new WeakSet();
const observers=new WeakMap();
function motion(root,frame,grid) {
  const controller=new AbortController(), {signal}=controller;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const cards=[...grid.children];
  let visible=false, touching=false, scrolling=false, settle, next, running=false;
  const falls=new Map();
  function release(card) {
    clearTimeout(falls.get(card));
    falls.delete(card);
    card.classList.remove('dd31-crest');
  }
  // One timer advances the wave; CSS owns the motion between crests.
  function lift(i) {
    const card=cards[i];
    if(card.dataset.productId && !card.matches(':hover,:focus-within')) {
      card.classList.add('dd31-crest');
      falls.set(card,setTimeout(()=>release(card),360));
    }
    const last=i===cards.length-1;
    next=setTimeout(()=>lift(last?0:i+1),last?8000-i*160:160);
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
      next=setTimeout(()=>lift(0),950);
    } else {
      clearTimeout(next);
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
  title.append(elem('h2','','ƯU ĐÃI MỖI NGÀY'),elem('span','dd31-ribbon','5 DEAL MỖI NGÀY'));
  const clock=elem('div','dd31-countdown');
  const tick=countdown(clock);
  copy.append(title,clock);
  head.append(brand,copy);
  const grid=elem('div','dd31-grid');
  grid.tabIndex=0;
  grid.setAttribute('aria-label','Năm nhóm kích cỡ Tivi mới');
  groups.forEach(group=>grid.append(card(group,preview)));
  const foot=elem('footer','dd31-footer');
  foot.setAttribute('aria-hidden','true');
  frame.append(head,grid,foot);
  root.replaceChildren(frame);
  root.hidden=false;
  if ('IntersectionObserver' in window) observers.set(root,motion(root,frame,grid));
  return tick;
}
