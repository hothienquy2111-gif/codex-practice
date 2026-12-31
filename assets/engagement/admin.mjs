const tabs={overview:'Tổng quan',products:'Sản phẩm',daily:'Daily Deal',sources:'Nguồn truy cập',contacts:'Liên hệ',log:'Nhật ký sự kiện'};
const sources={catalog:'Danh mục',seo:'Trang SEO',search:'Tìm kiếm',daily_deal:'Daily Deal',tet:'BOX Tết',related:'Liên quan',direct:'Trực tiếp'};
const labels={product_impression:'Hiển thị',product_detail_click:'Nhấn chi tiết',product_detail_view:'Xem chi tiết',
  zalo_contact_click:'Nhấn Zalo',phone_contact_click:'Nhấn gọi',contact_copy:'Sao chép',product_share:'Nhấn chia sẻ'};
const metrics={impressions:'Hiển thị',clicks:'Nhấn chi tiết',views:'Xem chi tiết',zalo:'Nhấn Zalo',phone:'Nhấn gọi',copies:'Sao chép',shares:'Chia sẻ'};
const dateFormat=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh',dateStyle:'short'});
const clock=new Intl.DateTimeFormat('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',dateStyle:'short',timeStyle:'medium'});
const day=ago=>dateFormat.format(Date.now()-ago*86400000);
const el=(tag,text='')=>{const n=document.createElement(tag);n.textContent=text;return n};
function columns(tab){
  if(tab==='log')return {occurred_at:'Thời gian',event:'Sự kiện',model:'Model',brand:'Hãng',category:'Ngành',source:'Nguồn',device:'Thiết bị',product_id:'Mã sản phẩm',campaign_id:'Chiến dịch'};
  const first=tab==='overview'?{label:'Ngày'}:tab==='sources'?{label:'Nguồn'}:{model:'Model',label:'Mã sản phẩm'};
  if(tab==='daily')first.campaign='Chiến dịch';
  return tab==='contacts'?{...first,zalo:metrics.zalo,phone:metrics.phone,copies:metrics.copies}:{...first,...metrics};
}
function values(row,tab){
  return Object.keys(columns(tab)).map(k=>{
    const v=row[k];
    if(k==='occurred_at')return clock.format(new Date(v));
    if(k==='event')return labels[v]||v;
    if(k==='source'||(k==='label'&&tab==='sources'))return sources[v]||v;
    return v??'';
  });
}
export function csvLine(cells){
  return cells.map(v=>{
    const s=String(v).replace(/[\r\n]+/g,' ');
    return '"'+(/^\s*[=+\-@\t]/.test(s)?"'":'')+s.replaceAll('"','""')+'"';
  }).join(',');
}
export function mount(host,client,signal){
  const box=el('div');box.className='am-stats';
  box.innerHTML='<div class="stats-line"><h2>Thống kê</h2><button type="button" data-export>Xuất CSV</button></div>'+
    '<nav aria-label="Chế độ thống kê"></nav><form>'+
    '<label>Thời gian<select name="period"><option value="1">Hôm nay</option><option value="y">Hôm qua</option><option value="7">7 ngày</option><option value="30">30 ngày</option><option value="custom">Tùy chỉnh</option></select></label>'+
    '<label hidden>Từ ngày<input name="from" type="date" required></label><label hidden>Đến ngày<input name="to" type="date" required></label>'+
    '<label>Ngành hàng<select name="category"></select></label><label>Thương hiệu<select name="brand"></select></label>'+
    '<label>Model<input type="search" name="model" maxlength="150"></label><label>Kích cỡ Tivi<select name="size"></select></label>'+
    '<button type="submit">Lọc</button><button type="button" data-reset>Xóa lọc</button></form>'+
    '<div class="stats-line"><output role="status"></output><div><button type="button" data-prev aria-label="Trang trước">‹</button> <span data-page></span> <button type="button" data-next aria-label="Trang sau">›</button></div></div>'+
    '<div class="stats-scroll"><table></table></div>';
  host.replaceChildren(box);
  const get=s=>box.querySelector(s),form=get('form'),f=form.elements,status=get('output'),table=get('table');
  const prev=get('[data-prev]'),next=get('[data-next]'),download=get('[data-export]');
  let tab='overview',page=0,ticket=0,active=null,exact='',busy=false;
  const opts=(field,list)=>{
    const v=field.value;
    field.replaceChildren(new Option('Tất cả',''));
    for(const value of new Set([...(list||[]),v].filter(Boolean)))field.add(new Option(value,value));
    field.value=v;
  };
  function period(){
    const v=f.period.value;
    for(const field of [f.from,f.to])field.parentElement.hidden=v!=='custom';
    if(v!=='custom'){f.from.value=day(v==='y'?1:+v-1);f.to.value=day(v==='y'?1:0)}
  }
  f.period.onchange=period;
  async function query(filters){
    const {data,error}=await client.functions.invoke('customer-engagement',{body:{op:'report',filters},signal});
    if(error||!Array.isArray(data?.rows))throw Error('report');
    return data;
  }
  function show(result){
    const head=table.createTHead().insertRow();
    for(const label of Object.values(columns(tab)))head.append(el('th',label));
    const body=table.createTBody();
    for(const row of result.rows){
      const tr=body.insertRow();
      values(row,tab).forEach((value,i)=>{
        const cell=tr.insertCell();
        if(i===0&&row.model&&tab!=='log'){
          const btn=el('button',value);btn.type='button';
          btn.onclick=()=>{exact=row.label;f.model.value=row.model;select('log')};
          cell.append(btn);
        }else cell.textContent=value;
      });
    }
    if(!result.total)table.replaceChildren();
    for(const [field,list] of [[f.brand,result.brands],[f.category,result.categories],[f.size,result.sizes]])opts(field,list);
    prev.disabled=page===0;next.disabled=(page+1)*50>=result.total;
    get('[data-page]').textContent=(page+1)+' / '+Math.max(1,Math.ceil(result.total/50));
    status.textContent=result.total?result.total+' dòng · Giờ Việt Nam':'Chưa có sự kiện trong khoảng này.';
    download.disabled=!result.total;
  }
  async function load(){
    const id=++ticket;
    table.replaceChildren();prev.disabled=next.disabled=download.disabled=true;
    status.textContent='Đang tải…';get('[data-page]').textContent='';
    const filters={...Object.fromEntries(new FormData(form)),tab,page,id:exact};
    if(filters.from>filters.to||Date.parse(filters.to)-Date.parse(filters.from)>92*86400000){
      status.textContent='Chọn khoảng hợp lệ, tối đa 93 ngày.';return;
    }
    try{
      const result=await query(filters);
      if(signal.aborted||ticket!==id)return;
      active=filters;
      show(result);
    }catch{if(!signal.aborted&&ticket===id)status.textContent='Không tải được thống kê. Kiểm tra dịch vụ và phiên quản trị.'}
  }
  function select(key){
    tab=key;page=0;
    for(const btn of get('nav').children)btn.setAttribute('aria-pressed',String(btn.dataset.key===tab));
    load();
  }
  for(const [key,name] of Object.entries(tabs)){
    const btn=el('button',name);btn.type='button';btn.dataset.key=key;
    btn.onclick=()=>{exact='';select(key)};
    get('nav').append(btn);
  }
  form.onsubmit=e=>{e.preventDefault();exact='';select(tab)};
  get('[data-reset]').onclick=()=>{form.reset();period();exact='';select(tab)};
  prev.onclick=()=>{page--;load()};
  next.onclick=()=>{page++;load()};
  download.onclick=async()=>{
    if(busy||!active)return;
    const id=ticket, filters=active, lines=[csvLine(Object.values(columns(tab)))];
    busy=true;download.disabled=true;
    try{
      for(let n=0;!signal.aborted&&ticket===id;n++){
        const result=await query({...filters,page:n});
        if(signal.aborted||ticket!==id)return;
        lines.push(...result.rows.map(row=>csvLine(values(row,tab))));
        if(lines.length>result.total||!result.rows.length)break;
      }
      const a=el('a');
      a.download='anh-minh-'+tab+'-'+filters.from+'-'+filters.to+'.csv';
      a.href=URL.createObjectURL(new Blob(['\uFEFF'+lines.join('\r\n')],{type:'text/csv;charset=utf-8'}));
      a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
    }catch{if(id===ticket&&!signal.aborted)status.textContent='Không thể xuất CSV.'}
    finally{busy=false;if(id===ticket)download.disabled=false}
  };
  period();select(tab);
}
