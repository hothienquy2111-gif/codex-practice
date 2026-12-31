const number = new Intl.NumberFormat('vi-VN');
export const money = value => number.format(value)+'đ';
const renderable = x => Number.isSafeInteger(x?.before) && Number.isSafeInteger(x?.sale) &&
  x.sale>0 && x.before>x.sale && Number.isInteger(x.percent) && x.percent>=0 && x.percent<=100;
const elem = (tag, cls, text) => {
  const n=document.createElement(tag);
  if(cls) n.className=cls;
  if(text!==undefined) n.textContent=text;
  return n;
};
const asset = '/assets/daily-deal/';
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
function prices(item, from) {
  const p=elem('div','dd31-prices');
  if (!renderable(item)) return p;
  p.append(elem('span','dd31-percent','−'+item.percent+'%'),
    elem('strong','dd31-sale',(from?'Từ ':'')+money(item.sale)),
    elem('del','dd31-original',money(item.before)));
  return p;
}
function card(group, representative=true, model=null) {
  const item=model??group.first, root=elem('article','dd31-card');
  const media=elem('div','dd31-media');
  const src=safeImage(item?.image);
  if (src) media.append(image(src,item.name||'',''));
  else media.append(elem('span','',item?'Ảnh đang cập nhật':'Chưa có sản phẩm'));
  root.append(media,elem('span','dd31-size',group.size+' inch'),
    elem('h3','',representative?'Smart TV '+group.size+' inch':item.name));
  if (representative && group.count===0) {
    root.append(elem('p','dd31-empty','Chưa có ưu đãi'));
    return root;
  }
  root.append(prices(item,representative&&group.count>1));
  const action=elem(representative?'button':'a','dd31-cta','Xem chi tiết');
  if (representative) {
    action.type='button';
    action.dataset.dd31Size=String(group.size);
    action.setAttribute('aria-label','Xem chi tiết tivi '+group.size+' inch');
  } else action.href='/product-detail.html?id='+encodeURIComponent(item.id);
  root.append(action);
  return root;
}
export function draw(root, groups, {show, preview=false}={}) {
  const frame=elem('div','dd31-frame');
  const head=elem('header','dd31-head');
  const brand=elem('div','dd31-brand');
  brand.append(image('/assets/favicon-am-white-48.png','',''),elem('span','','Anh Minh Store'));
  const copy=elem('div','dd31-head-content');
  const title=elem('div','dd31-title');
  title.append(elem('h2','','ƯU ĐÃI MỖI NGÀY'),elem('span','dd31-ribbon','5 DEAL MỖI NGÀY'));
  const clock=elem('div','dd31-countdown');
  clock.append(elem('span','dd31-clock-label','Kết thúc sau'));
  const digits=elem('div','dd31-digits');
  digits.setAttribute('role','timer');
  digits.setAttribute('aria-label','Thời gian còn lại');
  const nodes=left(0).map(v=>elem('b','',v));
  nodes.forEach((node,i)=>{if(i) digits.append(elem('span','',':')); digits.append(node);});
  clock.append(digits);
  copy.append(title,clock);
  head.append(brand,copy);
  const grid=elem('div','dd31-grid');
  grid.tabIndex=0;
  grid.setAttribute('aria-label','Năm nhóm kích cỡ Tivi mới');
  for (const g of groups) grid.append(card(g));
  grid.addEventListener('click',e=>{
    const target=e.target.closest('button[data-dd31-size]');
    if (target) show?.(Number(target.dataset.dd31Size),target);
  });
  const foot=elem('footer','dd31-footer');
  foot.setAttribute('aria-hidden','true');
  frame.append(head,grid,foot);
  root.replaceChildren(frame);
  if (preview && !show) grid.querySelectorAll('button').forEach(b=>b.disabled=true);
  return seconds => left(seconds).forEach((v,i)=>{nodes[i].textContent=v;});
}

export function showGroup(group) {
  const dialog=elem('dialog','dd31-dialog');
  const top=elem('div','dd31-dialog-head');
  const close=elem('button','dd31-close','×');
  close.type='button'; close.setAttribute('aria-label','Đóng'); close.onclick=()=>dialog.close();
  const title=elem('h2','','Tivi mới '+group.size+' inch');
  title.id='dd31-dialog-title';
  dialog.setAttribute('aria-labelledby',title.id);
  top.append(title,close);
  const list=elem('div','dd31-detail-grid');
  for (const item of group.items??[]) if(renderable(item)) list.append(card(group,false,item));
  if (!list.children.length) list.append(elem('p','','Chưa có tivi đủ điều kiện.'));
  dialog.append(top,list);
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}

export function publicEndpoint() {
  const base=window.SUPABASE_URL || (typeof SUPABASE_URL!=='undefined' ? SUPABASE_URL : '');
  return typeof base==='string'&&base ? base.replace(/\/$/,'')+'/functions/v1/daily-deal-v31':'';
}
export async function start(root) {
  const endpoint=publicEndpoint();
  if (!endpoint) return;
  let stop, dialog, campaignId, signature, tick, expires=0, opening=false, version=0;
  const request=async (size) => {
    try {
      const r=await fetch(endpoint+(size?'?size='+size:''),{cache:'no-store',signal:AbortSignal.timeout(6500)});
      return r.ok?await r.json():null;
    } catch {return null;}
  };
  const hide=()=> {
    clearInterval(stop);
    if(dialog?.open) dialog.close();
    signature=undefined;
    root.hidden=true; root.replaceChildren();
  };
  const refresh=async () => {
    const generation=++version;
    const started=performance.now();
    const state=await request();
    if(generation!==version) return;
    const c=state?.campaign;
    if (state && !c) return hide();
    if (!Array.isArray(c?.groups)||c.groups.length!==5) return;
    const remaining=Date.parse(c.ends_at)-Date.parse(state.now);
    if (!(remaining>0)) return hide();
    clearInterval(stop);
    campaignId=c.id;
    expires=started+remaining;
    if(dialog?.open && dialog.dataset.campaign!==campaignId) dialog.close();
    const nextSignature=JSON.stringify([c.id,c.groups]);
    if(signature!==nextSignature && dialog?.open) dialog.close();
    if(signature!==nextSignature) tick=draw(root,c.groups,{show:async (size,button)=>{
      if (opening||performance.now()>=expires) return;
      opening=true;
      button.setAttribute('aria-busy','true');
      try {
        const detail=await request(size);
        if(performance.now()>=expires||root.hidden) return;
        if(!detail) {
          const note=elem('p','dd31-request-error','Không tải được ưu đãi. Vui lòng thử lại.');
          note.setAttribute('role','status');
          button.parentElement.querySelector('.dd31-request-error')?.remove();
          button.after(note);
          return;
        }
        button.parentElement.querySelector('.dd31-request-error')?.remove();
        const next=detail.campaign;
        if(next?.id!==campaignId) {void refresh();return;}
        const group=next.groups?.find(g=>g.size===size);
        if (group && !dialog?.open) {
          dialog=showGroup(group);
          dialog.dataset.campaign=campaignId;
        }
      } finally { opening=false; button.removeAttribute('aria-busy'); }
    }});
    signature=nextSignature;
    root.hidden=false;
    const update=()=>{
      const ms=expires-performance.now();
      if(ms<=0) { hide(); }
      else tick(ms/1000);
    };
    update(); if(!root.hidden) stop=setInterval(update,250);
  };
  await refresh();
  // Detect newly scheduled or paused campaigns without persisting client state.
  setInterval(()=>{if(document.visibilityState==='visible') void refresh();},60000);
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible') void refresh();});
}
