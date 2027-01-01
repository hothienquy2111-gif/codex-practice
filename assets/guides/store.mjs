import {card} from './view.mjs';
import {slugify} from './content.mjs';

async function getJson(path){
 const r=await fetch(path,{signal:AbortSignal.timeout(7000)});
 if(!r.ok)throw Error('HTTP '+r.status);
 return r.json();
}
const home=document.querySelector('[data-guide-home]');
if(home){
 getJson('/cam-nang/index.json').then(({rows})=>{
   home.querySelector('.guide-grid').innerHTML=rows.slice(0,4).map(card).join('');
   home.hidden=!rows.length;
 }).catch(()=>{});
}
const filters=document.querySelector('[data-guide-filters]');
if(filters){
 const list=document.querySelector('[data-guide-list]'),note=document.querySelector('[data-guide-status]'),
   more=document.querySelector('[data-guide-more]'),featured=document.querySelector('[data-guide-featured]');
 let page=1,ticket=0;
 const show=text=>{note.textContent=text;note.hidden=!text};
 let catalog,words;
 const apply=async()=>{
   const current=++ticket;
   const {q,category}=Object.fromEntries(new FormData(filters));
   const query=slugify(q);
   show('Đang tải bài viết…');
   try{
     catalog??=await getJson('/cam-nang/index.json');
     if(query)words??=await getJson('/cam-nang/search.json');
     if(current!==ticket)return;
     const found=catalog.rows.filter(r=>(!category||r.category_slug===category)&&
       (!query||words[r.slug]?.includes(query)));
     if(featured)featured.hidden=Boolean(query||category);
     list.innerHTML=found.slice(0,page*12).map(card).join('');
     more.hidden=page*12>=found.length;
     show(found.length?'':(query||category?'Không tìm thấy bài viết phù hợp.':'Chưa có bài viết.'));
   }catch{if(ticket===current)show('Không tải được bài viết. Mời thử lại.')}
 };
 filters.addEventListener('submit',e=>{e.preventDefault();page=1;void apply()});
 filters.elements.category.addEventListener('change',()=>{page=1;void apply()});
 more.addEventListener('click',()=>{page++;void apply()});
}
const share=document.querySelector('[data-guide-share]');
share?.addEventListener('click',async()=>{
 const status=document.querySelector('[data-guide-share-status]');
 const url=document.querySelector('link[rel=canonical]')?.href||location.href;
 try {
   if(navigator.share)await navigator.share({title:document.title,url});
   else if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(url);status.textContent='Đã sao chép liên kết.';}
   else status.textContent=url;
 }catch(error){if(error.name!=='AbortError')status.textContent=url}
});
const related=document.querySelector('[data-guide-products]');
if(related){
 try{
   const ids=JSON.parse(related.dataset.guideProducts);
   const client=window.supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY);
   const {data,error}=await client.from('products').select('*').in('id',ids).eq('is_active',true);
   if(!error&&data.length){
     await import('/product-url-map.js').catch(()=>{});
     const products=new Map(data.map(p=>[p.id,p]));
     const grid=related.querySelector('.guide-grid');
     grid.innerHTML=ids.filter(id=>products.has(id)).map(id=>window.AnhMinhCard.render(products.get(id),{
       href:window.AnhMinhProductUrlMap?.[id]?.url||'/product-detail.html?id='+encodeURIComponent(id)
     })).join('');
     related.hidden=false;
     await import('/assets/daily-deal/home.mjs?v=33').catch(()=>{});
   }
 }catch{ /* Articles stay available when catalog data is unavailable. */ }
}
