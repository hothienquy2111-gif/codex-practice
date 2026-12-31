import {draw, clear, detail, money, renderable} from './deal.mjs?v=33';

const root=document.querySelector('[data-dd31]');
const base=window.SUPABASE_URL || (typeof SUPABASE_URL==='string' ? SUPABASE_URL :
  ['127.0.0.1','localhost'].includes(location.hostname) ? location.origin : 'https://urmpvtwmjsdptvhuains.supabase.co');
const endpoint=base.replace(/\/$/,'')+'/functions/v1/daily-deal-v31';
const selectors='.am-card-price,.product-detail__price-copy,.product-seo-price';
const originals=new Map();
let selected=new Map(), paths=new Map(), signature, expires=0, tick, timer, request=0;
let detailId=new URLSearchParams(location.search).get('id');
const data=document.getElementById('product-static-data');
if(data) {
  try { detailId=JSON.parse(data.textContent).id; } catch { detailId=null; }
}

function productId(node) {
  const card=node.closest('.am-card');
  if (!card) return node.matches('.am-card-price')?null:detailId;
  if (card.closest('[data-v2-showcase]')) return null;
  if (card.dataset.stickerId) return card.dataset.stickerId;
  const href=card.getAttribute('href');
  if (href) {
    if (!URL.canParse(href,location.href)) return null;
    const url=new URL(href,location.href);
    return paths.get(url.pathname)||url.searchParams.get('id');
  }
}

// Keep the original renderer's actual nodes for restoration, including its price source.
function sync() {
  for (const node of originals.keys()) if(!node.isConnected) originals.delete(node);
  for (const node of document.querySelectorAll(selectors)) {
    if (originals.has(node)) continue;
    const item=selected.get(productId(node));
    if (!item) continue;
    const record={children:[...node.childNodes]};
    originals.set(node,record);
    if (node.matches('.am-card-price')) {
      const sale=document.createElement('strong'), before=document.createElement('del');
      sale.textContent=money(item.sale); before.textContent=money(item.before);
      node.replaceChildren(sale,before);
    } else {
      record.tick=detail(node,item);
      record.tick((expires-Date.now())/1000);
    }
  }
}
const observer=new MutationObserver(records=>{
  if (records.some(r=>Array.from(r.addedNodes).some(n=>n.nodeType===1 &&
    (n.matches(selectors)||n.querySelector(selectors))))) sync();
});
function hide() {
  window.amCurrentDeal=undefined;
  observer.disconnect();
  clearInterval(timer);
  signature=undefined;
  if(root) clear(root);
  for (const [node,original] of originals) if(node.isConnected) node.replaceChildren(...original.children);
  originals.clear();
  selected.clear();
}
function update() {
  if(document.hidden) return;
  const seconds=(expires-Date.now())/1000;
  if (seconds<=0) {hide(); void refresh(); return;}
  tick?.(seconds);
  for(const record of originals.values()) record.tick?.(seconds);
}
async function refresh() {
  const generation=++request, started=Date.now();
  let state;
  try {
    const response=await fetch(endpoint,{cache:'no-store',signal:AbortSignal.timeout(6500)});
    if (!response.ok) return;
    state=await response.json();
  } catch {return;}
  if (generation!==request) return;
  const c=state?.campaign;
  if (!Array.isArray(c?.groups)||c.groups.length!==5) return hide();
  const items=c.groups.map(g=>g.item).filter(renderable);
  const deadline=started+Date.parse(c.ends_at)-Date.parse(state.now);
  if (!items.length||!(deadline>Date.now())) return hide();
  expires=deadline;
  const key=JSON.stringify(c);
  if (signature===key) return update();
  hide();
  signature=key;
  selected=new Map(items.map(item=>[String(item.id),item]));
  window.amCurrentDeal=id=>{
    const item=selected.get(String(id));
    return item && expires>Date.now() ? {id:c.id,expires,sale:item.sale,before:item.before} : null;
  };
  if (!root && !document.querySelector('link[href*="/daily-deal/deal.css"]')) {
    const link=document.createElement('link');
    link.rel='stylesheet'; link.href='/assets/daily-deal/deal.css?v=33';
    document.head.append(link);
  }
  if (root) tick=draw(root,c.groups);
  sync();
  observer.observe(document.body,{subtree:true,childList:true});
  timer=setInterval(update,250);
  update();
  if (!window.AnhMinhProductUrlMap && document.querySelector('.product-seo-list')) {
    await import('/product-url-map.js').catch(()=>{});
  }
  if (signature!==key) return;
  paths=new Map(items.map(item=>[window.AnhMinhProductUrlMap?.[item.id]?.url,String(item.id)]));
  sync();
}
function resume() {
  if (document.hidden) return;
  if (signature && expires<=Date.now()) hide();
  else if(signature) update();
  void refresh();
}
resume();
setInterval(resume,30000);
document.addEventListener('visibilitychange',resume);
window.addEventListener('pageshow',event=>{if(event.persisted) resume();});
