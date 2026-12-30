(() => {
  const root=document.querySelector('[data-appliances]');
  if(!root) return;
  const H=window.AMAppliances, cards=window.AnhMinhCard, runtime=window.AnhMinhSearchRuntime;
  const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const category=new URLSearchParams(location.search).get('category');
  const state={brand:'',type:'',metric:'',sort:'',limit:20};
  let items=[];
  const page=root.dataset.appliances==='page';
  const heading=page?'h1':'h2';
  root.innerHTML=`<div class="container">
    <div class="ap-head"><div><span class="ap-tag">${cards.icon('grid')} GIA DỤNG</span>
      <${heading}>Sản phẩm tiện ích gia đình</${heading}>
      <p>Khám phá tủ lạnh, máy giặt, điều hòa và các thiết bị tiện ích phù hợp với nhu cầu gia đình.</p>
      <a href="${page?'#ap-filters':'/san-pham-gia-dinh.html'}">Xem danh mục sản phẩm gia đình</a></div>
      <div class="ap-support"><a href="tel:0905111223">${cards.icon('headset')}<span>Tư vấn theo nhu cầu<small>Hỗ trợ lựa chọn phù hợp</small></span></a>
      <a href="/lien-he.html" data-zalo-choice>${cards.icon('message')}<span>Hỗ trợ chọn sản phẩm<small>Giải đáp và gợi ý nhanh chóng</small></span></a></div></div>
    <div id="ap-filters"></div>
    <div class="ap-results"><span role="status">Đang tải sản phẩm…</span>
    <select hidden aria-label="Sắp xếp sản phẩm gia đình"><option value="">Mặc định</option><option value="low">Giá thấp đến cao</option><option value="high">Giá cao đến thấp</option><option value="recent">Mới cập nhật</option></select></div>
    <div class="ap-grid"></div><div class="load-more-wrap" hidden><button type="button" class="load-more-button">Xem thêm sản phẩm</button></div></div>`;
  const get=s=>root.querySelector(s), filters=get('#ap-filters'), grid=get('.ap-grid'), sort=get('select'), more=get('.load-more-wrap');
  const count=get('[role=status]');
  function group(key,title,icon,rows){
    const totals=new Map([['',rows.length]]);
    for(const item of rows) if(item[key]) totals.set(item[key],(totals.get(item[key])||0)+1);
    if(totals.size===1) return '';
    const options=Array.from(totals,([name,n])=>`<button type="button" data-key="${key}" data-value="${esc(name)}" aria-pressed="${state[key]===name}">${key==='brand'&&name?cards.brandMarkup(name):esc(name||'Tất cả')}<span class="filter-count-badge">${n}</span></button>`);
    return `<div class="ap-set ap-${key}"><h3>${cards.icon(icon)}${esc(title)}</h3>${key==='type'?'<small>Đang chọn: '+esc(state.type||'Tất cả')+'</small>':''}<div class="ap-row" role="group" aria-label="${esc(title)}">${options.join('')}</div></div>`;
  }
  function draw(){
    const byBrand=H.select(items,{brand:state.brand});
    const byType=H.select(byBrand,{type:state.type}).sort((a,b)=>a.amount-b.amount);
    const scroll=Array.from(filters.querySelectorAll('.ap-row'),r=>r.scrollLeft);
    filters.innerHTML=group('brand','Chọn thương hiệu','tag',items)+group('type','Loại sản phẩm','grid',byBrand)
      +(state.type && byType[0]?.unit?group('metric',byType[0].label,'grid',byType):'');
    filters.querySelectorAll('.ap-row').forEach((row,i)=>row.scrollLeft=scroll[i]||0);
    const hits=H.select(items,state);
    if(state.sort==='recent') hits.sort((a,b)=>(Date.parse(b.p.updated_at)||0)-(Date.parse(a.p.updated_at)||0));
    else if(state.sort) hits.sort((a,b)=>{
      const x=cards.priceAmount(a.p.price),y=cards.priceAmount(b.p.price);
      return !x||!y?Number(!x)-Number(!y):(x-y)*(state.sort==='low'?1:-1);
    });
    const visible=hits.slice(0,state.limit);
    sort.hidden=!items.length;
    sort.querySelector('[value=recent]').hidden=!items.some(x=>Date.parse(x.p.updated_at));
    more.hidden=visible.length>=hits.length;
    count.textContent=!items.length?(window.amCatalogError?'Không tải được danh mục. Vui lòng tải lại trang.':'Chưa có sản phẩm gia đình được công bố.'):
      !hits.length?'Không có sản phẩm phù hợp.':'Đang hiển thị: '+visible.length+' / '+hits.length+' sản phẩm';
    grid.innerHTML=visible.map(({p})=>cards.render(p,{href:'/product-detail.html?id='+encodeURIComponent(p.id)})).join('');
    runtime.bindProductImages?.(grid);
  }
  filters.addEventListener('click',event=>{
    const b=event.target.closest('button[data-key]');
    if(!b) return;
    const {key,value}=b.dataset;
    if(key==='brand') state.type='';
    if(key!=='metric') state.metric='';
    state[key]=value;
    state.limit=20;
    draw();
    Array.from(filters.querySelectorAll('button')).find(x=>x.dataset.key===key&&x.dataset.value===value)?.focus({preventScroll:true});
  });
  sort.onchange=()=>{state.sort=sort.value;state.limit=20;draw()};
  more.querySelector('button').onclick=()=>{state.limit+=20;draw()};
  function load(){
    items=runtime.getProducts().filter(H.isHome).map(p=>({p,...H.info(p)}));
    if(page && Object.hasOwn(H.schemas,category)) {
      items=items.filter(x=>x.p.subcategory===category);
      const types=new Set(items.map(x=>x.type));
      if(types.size===1) state.type=items[0].type;
      const link=get('.ap-head a');
      link.href='/san-pham-gia-dinh.html';
      link.textContent='Xem tất cả sản phẩm gia đình';
    }
    draw();
  }
  // The home grid sits below both TV grids. Keep the category page immediate.
  let near=page || !window.IntersectionObserver;
  if(!near){
    const observer=new IntersectionObserver(entries=>{
      if(!entries.some(entry=>entry.isIntersecting)) return;
      near=true;
      observer.disconnect();
      if(runtime.isReady()) load();
    },{rootMargin:'1400px 0px'});
    observer.observe(root);
  }
  const renderReady=()=>{
    // Settle empty/error states even when the home section is below the fold.
    if(near || !runtime.getProducts().some(H.isHome)) load();
  };
  window.addEventListener('storefrontproductsready',renderReady);
  if(runtime.isReady()) renderReady();
})();
