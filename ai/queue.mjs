function el(parent,tag,text,cls){
 const n=document.createElement(tag);parent.append(n)
 if(text!=null)n.textContent=text
 if(cls)n.className=cls
 return n
}
function button(p,label,fn,cls){
 const b=el(p,'button',label,cls);b.type='button';b.className=cls||'btn btn--secondary';b.onclick=fn;return b
}
function input(p,label,type='search'){
 const n=el(p,'input');n.type=type;n.placeholder=label;n.setAttribute('aria-label',label);return n
}

const states = {
 PREPARED:'Chờ duyệt', AUTHORIZED:'Đã duyệt', CREATED_INACTIVE:'Đã nhập ẩn',
 PUBLISHED:'Đã phát hành', WITHDRAWN:'Đã thu hồi', REJECTED:'Đã từ chối'
}
const categories = {'tu-lanh':'Tủ lạnh','may-giat':'Máy giặt','dieu-hoa':'Điều hòa','do-gia-dung':'Đồ gia dụng'}
const errors = {
 STALE:'Hồ sơ đã thay đổi hoặc chưa đủ điều kiện. Hãy tải lại.',
 FORBIDDEN:'Cần tài khoản chủ cửa hàng, PIN hợp lệ và Authenticator đã đăng ký.',
 PRODUCTION_IMPORT_DISABLED:'Máy chủ đang khóa nhập liệu.',
 DUPLICATE:'Model đã tồn tại.', CATALOG_CHANGED:'Sản phẩm đã được sửa trong Admin. Cần đối soát.',
 TOKEN:'Kiểm tra lại phiên đăng nhập hoặc mã xác thực.', RATE:'Quá nhiều yêu cầu. Vui lòng thử lại sau.',
 APPROVAL:'Phiên duyệt không còn hợp lệ. Cần duyệt lại.', PRICE_REQUIRED:'Nhập số tiền nguyên dương bằng đồng.',
 UNAVAILABLE:'Dịch vụ nhập liệu chưa sẵn sàng. Hãy kiểm tra lại trạng thái trước khi thử lại.'
}
const ref=t=>({id:t.id,rev:t.rev})
const issue=t=>t.state!=='PREPARED'?'':t.duplicate?'Trùng model':t.blocker?'Cần kiểm tra':t.missing?'Thiếu ảnh':!t.price?'Thiếu giá':''
export function mount(host,client,authorized){
 const badge=document.querySelector('[data-import-locked]')
 const selection=new Map()
 let area='tv',page=0,closed=false,busy=false,connected=false
 const lock=ok=>{
  connected=ok
  badge.textContent=ok?'Chỉ chủ cửa hàng được duyệt':'Đang khóa nhập liệu'
 }
 const defaultView=host.cloneNode(true)
 host.replaceChildren()
 const tabs=el(host,'div',null,'ai-bar')
 const bar=el(host,'form',null,'ai-bar')
 const search=input(bar,'Model hoặc tên sản phẩm')
 const filter=el(bar,'select')
 filter.setAttribute('aria-label','Lọc hồ sơ')
 const status=el(host,'p')
 status.setAttribute('role','status')
 const body=el(host,'div'),actions=el(host,'div',null,'ai-bar')
 const dialog=el(host,'dialog')
 const notify=text=>{(dialog.open?dialog.querySelector('[role=status]'):status).textContent=text}
 function clean(){
  dialog.close()
  dialog.replaceChildren()
 }
 function modal(title){
  clean()
  const top=el(dialog,'div',null,'ai-bar')
  el(top,'h3',title)
  button(top,'Đóng',clean)
  el(dialog,'p').setAttribute('role','status')
  dialog.showModal()
 }
 dialog.oncancel=clean
 async function call(op,data){
  if(closed||!await authorized()||closed)throw Error('FORBIDDEN')
  const {data:result,error}=await client.functions.invoke('product-import-v1/'+op,{body:data})
  if(closed)throw Error('FORBIDDEN')
  if(error){
   let code
   try{code=(await error.context.json()).error}catch{}
   throw Error(code||'UNAVAILABLE')
  }
  if(!result||result.error)throw Error(result?.error||'UNAVAILABLE')
  return result
 }
 const run=async fn=>{
  if(busy||closed)return
  busy=true
  host.setAttribute('aria-busy','true')
  try{ await fn() }
  catch(e){
   if(closed)return
   if(['FORBIDDEN','PRODUCTION_IMPORT_DISABLED'].includes(e.message)){
    lock(false);clean();selection.clear();body.replaceChildren();actions.replaceChildren()
   }
   notify(errors[e.message]||errors.UNAVAILABLE)
  } finally{busy=false;host.removeAttribute('aria-busy')}
 }
 function action(parent,title,fn,primary=false){
  return button(parent,title,()=>run(fn),primary?'btn btn--primary':'btn btn--secondary')
 }
 async function change(op,t,payload={}){
  await call(op,{...ref(t),...payload})
  selection.delete(t.id)
  clean()
  await load()
 }
 async function resume(t){
  for(let n=0;n<17;n++){
   const r=await call('resume',ref(t))
   if(r.state!=='AUTHORIZED')return
   notify(t.model+' · Đã chuyển '+r.uploaded+' / '+t.total+' ảnh')
  }
  throw Error('UNAVAILABLE')
 }
 async function approval(){
  const chosen=[...selection.values()]
  modal('Duyệt nhập ẩn · '+chosen.length+' sản phẩm')
  for(const t of chosen)el(dialog,'p',t.model+' · '+t.price+' đ · bản '+t.rev)
  const label=el(dialog,'label')
  const rights=input(label,'Quyền sử dụng ảnh','checkbox')
  label.append(' Tôi xác nhận nội dung và quyền sử dụng ảnh cho lô này.')
  const request=action(dialog,'Tạo yêu cầu xác thực',async()=>{
   if(!rights.checked||!chosen.length)return
   const q=await call('challenge',{selection:chosen.map(ref),rights:true})
   if(!dialog.open)return
   rights.disabled=true
   request.remove()
   el(dialog,'p','Mã lô: '+q.id+' · SHA-256: '+q.manifest)
   const code=input(dialog,'Mã Authenticator 6 chữ số','password')
   code.autocomplete='one-time-code';code.inputMode='numeric';code.maxLength=6
   code.focus()
   const confirm=action(dialog,'Xác nhận duyệt',async()=>{
    if(!/^\d{6}$/.test(code.value))return notify('Mã cần đủ 6 chữ số.')
    const value=code.value;code.value=''
    const result=await call('approve-batch',{id:q.id,manifest:q.manifest,code:value})
    confirm.disabled=true
    selection.clear()
    clean()
    if(result.session?.refresh_token){
     const {error}=await client.auth.setSession(result.session)
     if(error)throw Error('TOKEN')
    }
    await load()
    notify('Đã duyệt '+result.approved+' hồ sơ. Chọn Nhập ẩn để tiếp tục.')
   },true)
  })
  request.disabled=true
  rights.onchange=()=>{request.disabled=!rights.checked}
 }
 function textField(parent,label,value,multiline=false){
  const wrap=el(parent,'label',label)
  const n=el(wrap,multiline?'textarea':'input')
  n.value=value||''
  return n
 }
 async function detail(t){
  const r=await call('review',ref(t))
  const {product:p,sources,assets}=r.payload
  modal(p.full_name)
  el(dialog,'p',states[r.state]+' · '+(issue({...t,...r})||'Bản '+r.rev)+' · '+r.batch)
  const gallery=el(dialog,'div',null,'ai-gallery')
  const editor=el(dialog,'fieldset')
  editor.disabled=!['PREPARED','AUTHORIZED'].includes(r.state)
  const price=textField(editor,'Giá bán (đồng)',p.price?.replaceAll('.',''))
  price.inputMode='numeric'
  const description=textField(editor,'Mô tả ngắn',p.description,true)
  const section=title=>{const d=el(editor,'details');el(d,'summary',title);return d}
  const overview=section('Tổng quan · '+p.overview.length+' mục')
  const parts=p.overview.map(s=>[textField(overview,'Tiêu đề',s.title),textField(overview,'Nội dung',s.content,true)])
  const specs=section('Thông số kỹ thuật')
  const fields=p.specifications.flatMap(({group,rows},g)=>{
   el(specs,'h4',group)
   return rows.map(({label,value},index)=>{
    const field=textField(specs,label,value)
    field.readOnly=['Kích thước','Hãng','Loại sản phẩm','Bảo hành'].includes(label)
    return {field,group:g,index,value}
   })
  })
  const proof=el(dialog,'details')
  el(proof,'summary','Nguồn nghiên cứu và kiểm định')
  for(const s of sources){
   const a=el(proof,'a',s.model+' · '+s.kind+' · '+s.date+' · '+s.url)
   a.href=s.url;a.target='_blank';a.rel='noopener noreferrer'
   for(const [k,v] of Object.entries(s.facts))el(proof,'p',k+': '+v)
  }
  for(const a of assets)el(proof,'p',a.kind+' · '+a.bytes+' B · '+a.source)
  if(!editor.disabled)action(dialog,'Lưu bản sửa',async()=>{
   const changes={}
   if(price.value!==(p.price?.replaceAll('.','')||'')){
    if(!/^[1-9]\d*$/.test(price.value))throw Error('PRICE_REQUIRED')
    changes.price=Number(price.value)
   }
   if(description.value!==p.description)changes.description=description.value
   const next=parts.map(([title,content])=>({title:title.value,content:content.value}))
   if(next.some((v,i)=>v.title!==p.overview[i].title||v.content!==p.overview[i].content))changes.overview=next
   const rows=fields.filter(v=>v.field.value!==v.value).map(v=>({group:v.group,index:v.index,value:v.field.value}))
   if(rows.length)changes.specifications=rows
   if(!Object.keys(changes).length)return notify('Chưa có thay đổi.')
   if(r.state==='AUTHORIZED'&&!window.confirm('Hồ sơ này sẽ cần duyệt lại. Lưu thay đổi?'))return
   await change('edit',t,{changes})
  },true)
  el(dialog,'h4','Lịch sử nhập liệu')
  if(r.receipt)el(dialog,'p','Biên nhận: '+r.receipt.product_id+' · '+r.receipt.approval+' · '+r.receipt.manifest)
  for(const v of r.events)el(dialog,'p',new Date(v.at_time).toLocaleString('vi-VN')+' · '+(states[v.event]||v.event))
  async function showGallery(){
   for(const [index,a] of assets.entries()){
    if(closed||!gallery.isConnected)return
    try{
     const img=await call('read-image',{...ref(t),index})
     if(closed||!gallery.isConnected)return
     const photo=el(gallery,'img')
     photo.alt=(index?'Ảnh '+(index+1):'Ảnh chính')+' · '+p.model
     photo.src='data:image/webp;base64,'+img.webp
    }catch{el(gallery,'span','Chưa tải được ảnh '+(index+1))}
   }
  }
  void showGallery()
 }

 function drawActions(){
  actions.replaceChildren()
  const chosen=[...selection.values()]
  if(!chosen.length)return
  el(actions,'strong','Đã chọn '+chosen.length)
  action(actions,'Bỏ chọn',async()=>{selection.clear();await load()})
  if(chosen.every(t=>t.state==='PREPARED'))action(actions,'Duyệt theo lô',approval,true)
  if(chosen.every(t=>t.state==='AUTHORIZED'))action(actions,'Nhập ẩn',async()=>{
   if(!window.confirm('Nhập ẩn '+chosen.length+' sản phẩm đã duyệt?'))return
   for(const t of chosen){await resume(t);selection.delete(t.id)}
   await load()
  },true)
 }
 async function load(){
  body.replaceChildren()
  actions.replaceChildren()
  status.textContent='Đang tải hàng chờ…'
  let result
  try{result=await call('owner-queue',{area,page,search:search.value.trim(),filter:filter.value})}
  catch(e){lock(false);throw e}
  if(closed)return
  lock(true)
  status.textContent=result.total+' hồ sơ'
  for(const t of result.rows){
   const row=el(body,'div',null,'ai-row')
   const selected=selection.get(t.id)
   if(selected&&(selected.rev!==t.rev||selected.state!==t.state))selection.delete(t.id)
   const selectable=!issue(t)&&['PREPARED','AUTHORIZED'].includes(t.state)
   const box=input(row,'Chọn '+t.model,'checkbox')
   box.disabled=!selectable
   box.checked=selection.has(t.id)
   box.onchange=()=>{
    if(box.checked&&selection.size&&[...selection.values()][0].state!==t.state){
     box.checked=false;notify('Hãy chọn hồ sơ cùng trạng thái.');return
    }
    if(box.checked)selection.set(t.id,t);else selection.delete(t.id)
    drawActions()
   }
   const meta=el(row,'div')
   action(meta,t.title,()=>detail(t))
   el(meta,'p',t.model+' · '+(t.price?t.price+' đ':'Chưa có giá')+' · '+(categories[t.category]||'Tivi'))
   el(row,'span',states[t.state]+' · '+(issue(t)||t.total+' ảnh')+(t.state==='AUTHORIZED'?' · Đã chuyển '+t.uploaded:''))
   const tools=el(row,'div',null,'ai-bar')
   if(t.state==='AUTHORIZED'){
    action(tools,'Nhập ẩn',async()=>{await resume(t);selection.delete(t.id);await load()})
    action(tools,'Hủy duyệt',async()=>{if(window.confirm('Hủy duyệt '+t.model+'?'))await change('reset',t)})
   }
   if(t.state==='PREPARED')action(tools,'Từ chối',async()=>{if(window.confirm('Từ chối '+t.model+'?'))await change('reject',t)})
   if(['CREATED_INACTIVE','PUBLISHED'].includes(t.state)){
    const publish=t.state==='CREATED_INACTIVE'
    const label=publish?'Phát hành':'Thu hồi'
    action(tools,label,async()=>{
     if(window.confirm(label+' '+t.model+' · '+t.price+' đ trên showroom?'))await change(publish?'publish':'withdraw',t,{confirm:true})
    },publish)
   }
  }
  const pager=el(body,'div',null,'ai-bar')
  action(pager,'Trước',async()=>{page--;await load()}).disabled=page===0
  el(pager,'span','Trang '+(page+1))
  action(pager,'Sau',async()=>{page++;await load()}).disabled=(page+1)*20>=result.total
  drawActions()
 }
 function switchArea(value){
  area=value;page=0;selection.clear();search.value=''
  for(const b of tabs.children)b.setAttribute('aria-pressed',b.dataset.area===area)
  filter.replaceChildren()
  for(const [k,v] of Object.entries({'':'Tất cả',...states,...(area==='home'?categories:{})}))filter.add(new Option(v,k))
  return load()
 }
 for(const [k,v] of Object.entries({tv:'Nhập sản phẩm Tivi',home:'Nhập sản phẩm Gia dụng gia đình'}))
  action(tabs,v,()=>switchArea(k)).dataset.area=k
 const submit=()=>run(async()=>{page=0;await load()})
 button(bar,'Tìm',submit)
 bar.onsubmit=e=>{e.preventDefault();submit()}
 filter.onchange=submit
 action(bar,'Tải lại',load)
 lock(false)
 run(()=>switchArea('tv'))
 return ()=>{
  closed=true;clean();selection.clear();lock(false)
  host.replaceChildren(...defaultView.childNodes)
 }
}
