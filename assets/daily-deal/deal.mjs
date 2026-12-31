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
  const nodes=left(0).map(v=>elem('b','',v));
  nodes.forEach((node,i)=>{if(i) digits.append(elem('span','',':')); digits.append(node);});
  clock.append(digits);
  return seconds=>{
    clock.classList.toggle('dd31-last',seconds>0 && seconds<3600);
    left(seconds).forEach((v,i)=>{
      const node=nodes[i];
      if(node.textContent===v) return;
      node.textContent=v;
      if(animate() && node.animate && clock.getBoundingClientRect().bottom>0)
        node.animate([{transform:'rotateX(-58deg)',opacity:.7},{transform:'rotateX(0)',opacity:1}],250);
    });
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
export function clear(root) {
  observers.get(root)?.disconnect();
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
  if (animate() && 'IntersectionObserver' in window) {
    const observer=new IntersectionObserver(([entry])=>{
      frame.classList.toggle('dd31-moving',entry.isIntersecting);
      if(!entry.isIntersecting||seen.has(root)) return;
      seen.add(root);
      frame.classList.add('dd31-arrive');
    });
    observers.set(root,observer);
    observer.observe(frame);
  }
  return tick;
}
