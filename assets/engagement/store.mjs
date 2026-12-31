import {message,productUrl} from './contact.mjs';

const selector='.am-card,.dd31-card[data-product-id],[data-search-suggestion]';
const live=['www.anhminhstore.io.vn','anhminhstore.io.vn'].includes(location.hostname);
const endpoint='https://urmpvtwmjsdptvhuains.supabase.co/functions/v1/customer-engagement';
function allowed(){
  if(!live || navigator.webdriver || navigator.globalPrivacyControl || navigator.doNotTrack==='1' ||
      document.querySelector('[data-admin-tab]'))return false;
  try{return !sessionStorage.getItem('am-admin-activity')}catch{return false}
}
const events=[],seen=new Set();
let timer;
function flush(){
  clearTimeout(timer);
  timer=undefined;
  if(!allowed()){events.length=0;return}
  if(!events.length)return;
  const batch=events.splice(0,20);
  fetch(endpoint,{method:'POST',body:JSON.stringify({events:batch}),keepalive:true,
    credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'}).catch(()=>{});
  if(events.length)timer=setTimeout(flush,500);
}
function record(event,ctx,urgent=false){
  if(!ctx?.id || !allowed() || !crypto.randomUUID)return;
  const {id,source}=ctx;
  if(event==='product_impression'||event==='product_detail_view'){
    const key=JSON.stringify([event,id,source]);
    if(seen.has(key))return;
    seen.add(key);
  }
  events.push({event,id,source,key:crypto.randomUUID(),device:matchMedia('(max-width:800px)').matches?'mobile':'desktop'});
  if(urgent || events.length>=20)flush();
  else timer??=setTimeout(flush,1200);
}
window.addEventListener('pagehide',flush);
let urlIds;
function cardContext(card){
  if(!card)return;
  let id=card.dataset.productId || card.dataset.stickerId;
  if(!id){
    const href=card.getAttribute('href')||card.dataset.productDetailUrl;
    if(!href)return;
    const url=new URL(href,location.href);
    if(!window.AnhMinhProductUrlMap && !url.searchParams.has('id'))return;
    if(!urlIds && window.AnhMinhProductUrlMap)urlIds=new Map(Object.entries(window.AnhMinhProductUrlMap).map(([key,row])=>[row.url,key]));
    id=url.searchParams.get('id')||urlIds?.get(url.pathname);
  }
  const source=card.matches('.dd31-card')?'daily_deal':card.closest('[data-v2-showcase]')?'tet':
    card.closest('[data-search-results-grid],[data-search-suggestion],[data-search-page]')?'search':
    card.closest('#product-detail-root,.product-seo-related')?'related':
    card.closest('.product-seo-list')?'seo':'catalog';
  return id ? {id,source} : null;
}
const navigation='am-contact-ref';
function remember(ctx){
  try{sessionStorage.setItem(navigation,JSON.stringify({...ctx,until:Date.now()+120000}))}catch{}
}
function referrer(id){
  try{
    const ref=JSON.parse(sessionStorage.getItem(navigation));
    sessionStorage.removeItem(navigation);
    if(ref?.id===id && ref.until>Date.now() && ['tet','daily_deal','related','search','seo','catalog'].includes(ref.source))return ref.source;
  }catch{}
  return location.pathname.startsWith('/san-pham/')?'seo':'direct';
}
let detail,contact;
const product=()=>document.getElementById('product-detail-root')?.amContact;
const link=p=>productUrl(p.id,window.AnhMinhProductUrlMap?.[p.id]?.url ||
  (document.getElementById('product-static-data')? location.pathname : ''));
function ready(){
  const p=product();
  if(!p?.id)return;
  if(detail?.id!==p.id)detail={id:p.id,source:referrer(p.id)};
  if(!document.hidden)record('product_detail_view',detail);
}
document.addEventListener('am:detail-ready',ready);
ready();
document.addEventListener('click',e=>{
  const target=e.target;
  const card=target.closest(selector);
  const anchor=target.closest('a[href]');
  const ctx=card?cardContext(card):target.closest('.zalo-choice-modal')?contact:product()?detail:null;
  if(!ctx)return;
  if(anchor?.protocol==='tel:'||target.closest('[data-call-button]'))return record('phone_contact_click',ctx,true);
  if(anchor?.origin==='https://zalo.me')return record('zalo_contact_click',ctx,true);
  if(!card||target.closest('button,input,select,[data-no-card-link]'))return;
  if(!anchor&&!card.dataset.productDetailUrl)return;
  if(anchor && !/^\/(?:san-pham\/|product-detail\.html)/.test(anchor.pathname))return;
  remember(ctx);
  record('product_detail_click',ctx,true);
},true);

let cleanup;
document.addEventListener('am:contact-open',({detail:{modal}})=>{
  cleanup?.();
  const p=product();
  contact=p?detail:null;
  if(!p?.id||!contact)return;
  const block=document.createElement('div');
  block.className='am-contact-note';
  const text=document.createElement('textarea');
  text.readOnly=true;
  text.rows=5;
  text.setAttribute('aria-label','Nội dung tư vấn');
  const button=(label,fn)=>{
    const b=document.createElement('button');
    b.type='button';b.className='zalo-choice-button';b.textContent=label;b.onclick=fn;
    return b;
  };
  const status=document.createElement('span');
  status.role='status';
  const url=link(p), ctx=contact;
  const resize=()=>{
    text.style.height='auto';
    text.style.height=(text.scrollHeight+3)+'px';
  };
  const render=()=>{
    const next=message(p,ctx.source,window.amCurrentDeal?.(p.id),url);
    if(next!==text.value){text.value=next;status.textContent='';requestAnimationFrame(resize)}
  };
  const copy=button('Sao chép tin nhắn',async()=>{
    render();
    try{
      await navigator.clipboard.writeText(text.value);
      status.textContent='Đã sao chép';
      record('contact_copy',ctx,true);
    }catch{ text.focus();text.select();status.textContent='Hãy sao chép phần đã chọn.' }
  });
  const share=button('Chia sẻ',async()=>{
    record('product_share',ctx,true);
    try{
      if(navigator.share)await navigator.share({title:p.name,url});
      else{await navigator.clipboard.writeText(url);status.textContent='Đã sao chép liên kết'}
    }catch(e){if(e.name!=='AbortError')status.textContent='Không thể chia sẻ.'}
  });
  block.append(text,copy,share,status);
  modal.querySelector('.zalo-choice-grid').before(block);
  const subtitle=modal.querySelector('#zalo-choice-subtitle');
  subtitle.textContent=p.model;
  render();
  const interval=setInterval(()=>{if(modal.classList.contains('is-open'))render();else cleanup?.()},500);
  window.addEventListener('resize',resize);
  cleanup=()=>{clearInterval(interval);window.removeEventListener('resize',resize);block.remove();cleanup=null};
});
if(allowed() && 'IntersectionObserver' in window){
  // Track dwell per DOM node, deduplicate confirmed exposures by product and surface.
  const visible=new Map();
  function stop(node){clearTimeout(visible.get(node));visible.delete(node)}
  const io=new IntersectionObserver(entries=>{
    for(const {target,intersectionRatio} of entries){
      stop(target);
      if(intersectionRatio<.35||document.hidden)continue;
      visible.set(target,setTimeout(()=>{
        visible.delete(target);
        if(target.isConnected&&!document.hidden&&!target.closest('[hidden],[aria-hidden="true"]') &&
           (!target.checkVisibility||target.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})))
          record('product_impression',cardContext(target));
      },650));
    }
  },{threshold:[.35]});
  const visit=(n,add)=>{
    if(n.nodeType!==1 || n.closest('.dd31-digits,.am-contact-note,[data-am-promo]'))return;
    const handle=el=>{if(add)io.observe(el);else{stop(el);io.unobserve(el)}};
    if(n.matches(selector))handle(n);
    n.querySelectorAll(selector).forEach(handle);
  };
  if(document.querySelector('.product-seo-list,.product-seo-related')&&!window.AnhMinhProductUrlMap)
    import('/product-url-map.js').catch(()=>{});
  visit(document.body,true);
  new MutationObserver(records=>{
    for(const r of records){
      r.removedNodes.forEach(n=>visit(n,false));
      r.addedNodes.forEach(n=>visit(n,true));
    }
  }).observe(document.body,{subtree:true,childList:true});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){flush();io.disconnect();visible.forEach((_,n)=>stop(n))}
    else{ready();visit(document.body,true)}
  });
}
