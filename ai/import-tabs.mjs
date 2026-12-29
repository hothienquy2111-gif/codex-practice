import {mount as createQueue} from './queue.mjs?v=smartprice1'

function node(parent,tag,text,cls){
 const n=document.createElement(tag)
 if(text!=null)n.textContent=text
 if(cls)n.className=cls
 parent.append(n)
 return n
}
function button(parent,title,fn,primary=false){
 const b=node(parent,'button',title,primary?'btn btn--primary':'btn btn--secondary')
 b.type='button'
 b.onclick=fn
 return b
}
export function mount(root,client,authorized,refresh){
 const previous=[...root.childNodes]
 const bar=node(root,'div',null,'ai-bar')
 const host=node(root,'div')
 host.append(...previous)
 let dispose,active
 function open(index){
  if(active===index||host.getAttribute('aria-busy')==='true')return
  dispose?.()
  active=index
  Array.from(bar.children).forEach((b,i)=>b.setAttribute('aria-pressed',i===index))
  dispose=(index?updateQueue:createQueue)(host,client,authorized,refresh)
 }
 button(bar,'Nhập mới',()=>open(0))
 button(bar,'Cập nhật sản phẩm',()=>open(1))
 open(0)
 return ()=>{dispose?.();root.replaceChildren(...previous)}
}

const fields={price:'Giá bán',description:'Mô tả',overview:'Tổng quan',specifications:'Thông số',image:'Ảnh chính',images:'Gallery'}
const state={REJECTED:'Đã từ chối',PROCESSING:'Đang xử lý',PENDING:'Chờ duyệt',STALE:'Đã thay đổi, cần đối soát',APPLIED:'Đã cập nhật',REVERTED:'Đã hoàn tác'}
const money=v=>v?v+' đ':'Chưa có giá'
function image(parent,url,model){
 if(typeof url!=='string'||!url.startsWith('https://urmpvtwmjsdptvhuains.supabase.co/storage/v1/object/public/product-images/'))return node(parent,'span','Chưa có ảnh')
 const img=node(parent,'img')
 img.loading='lazy';img.alt=model;img.src=url
}
function updateQueue(host,client,authorized,refresh){
 const previous=[...host.childNodes]
 host.replaceChildren()
 const badge=document.querySelector('[data-import-locked]')
 let tab='pending'
 const tabs=node(host,'div',null,'ai-bar')
 const actions=node(host,'div',null,'ai-bar')
 const status=node(host,'p')
 status.role='status'
 const list=node(host,'div')
 const dialog=node(host,'dialog')
 const selected=new Map()
 let page=0,enabled=false,busy=false,closed=false,batch
 function notify(msg){
  const target=dialog.open?dialog.querySelector('p'):status
  target.textContent=msg
 }
 async function call(op,body){
  if(closed||!await authorized()||closed)throw Error('FORBIDDEN')
  const {data,error}=await client.functions.invoke('product-import-v1/update-'+op,{body})
  if(closed)throw Error('FORBIDDEN')
  if(error){
   let code
   try{code=(await error.context.json()).error}catch{}
   throw Error(code||'UNKNOWN')
  }
  if(!data||data.error)throw Error('UNKNOWN')
  return data
 }
 async function run(fn){
  if(busy||closed)return
  busy=true;host.setAttribute('aria-busy','true')
  try{await fn()}
  catch(e){
   if(closed)return
   dialog.close();dialog.replaceChildren()
   selected.clear();list.replaceChildren();enabled=false;draw()
   badge.textContent='Đang khóa cập nhật'
   notify(({STALE:'Hồ sơ đã thay đổi. Cần đối soát lại.',FORBIDDEN:'Cần tài khoản chủ và PIN hợp lệ.',
    APPROVAL:'Yêu cầu duyệt đã dùng hoặc hết hạn.',TOKEN:'Phiên hoặc mã xác thực không hợp lệ.',
    PRODUCTION_IMPORT_DISABLED:'Máy chủ chưa mở cập nhật.'})[e.message]||'Chưa xác nhận được kết quả. Tải lại để kiểm tra biên nhận trước khi thử lại.')
  }finally{busy=false;host.removeAttribute('aria-busy')}
 }
 function act(p,label,fn,primary){return button(p,label,()=>run(fn),primary)}
 function modal(title){
  dialog.replaceChildren()
  const header=node(dialog,'div',null,'ai-bar')
  node(header,'h3',title)
  button(header,'Đóng',()=>dialog.close())
  node(dialog,'p').role='status'
  dialog.showModal()
 }
 function pair(parent,key,before,after){
  node(parent,'h4',fields[key])
  const box=node(parent,'div',null,'update-pair')
  for(const [label,value] of [['Trước',before],['Sau',after]]){
   const col=node(box,'div')
   node(col,'strong',label)
   if(['image','images'].includes(key)&&value){
    for(const url of [].concat(value))image(col,url,label)
   }else node(col,'pre',key==='price'?money(value):typeof value==='string'?value:JSON.stringify(value,null,2))
  }
 }
 async function review(t){
  const data=await call('review',{id:t.id})
  if(data.stamp!==t.stamp)throw Error('STALE')
  modal(t.preview.model+' · '+state[t.status])
  for(const k of t.fields)pair(dialog,k,data.before_data[k],data.patch[k])
  for(const h of data.history)node(dialog,'p',state[h.action]+' · '+new Date(h.at_time).toLocaleString('vi-VN')+' · '+h.approval)
 }
 function confirmBatch(rows,action){
  const rollback=action==='REVERTED'
  if(!enabled||!rows.length)return
  modal((rollback?'Hoàn tác ':'Duyệt và cập nhật ')+rows.length+' sản phẩm')
  for(const t of rows){
   const prices=[money(t.preview.price),money(t.proposed)]
   node(dialog,'div',t.preview.model+' · '+t.fields.map(k=>fields[k]).join(', ')+(t.proposed?' · '+(rollback?prices.reverse():prices).join(' → '):''))
  }
  const label=node(dialog,'label')
  const check=node(label,'input');check.type='checkbox'
  label.append(' Tôi xác nhận các trường thay đổi và quyền sử dụng ảnh nếu có.')
  const ask=act(dialog,'Xác thực lô',async()=>{
   if(!check.checked)return
   const q=await call('challenge',{action,confirmed:true,selection:rows.map(({id,stamp})=>({id,stamp}))})
   if(!dialog.open)return
   ask.remove();check.disabled=true
   const code=node(dialog,'input')
   code.type='password';code.placeholder='Mã Authenticator';code.maxLength=6
   code.autocomplete='one-time-code';code.inputMode='numeric';code.focus()
   const commit=act(dialog,rollback?'Xác nhận hoàn tác':'Xác nhận cập nhật',async()=>{
    if(!/^\d{6}$/.test(code.value))return notify('Nhập đủ 6 chữ số.')
    commit.disabled=true
    const value=code.value;code.value=''
    const result=await call('confirm',{id:q.id,manifest:q.manifest,code:value})
    selected.clear();dialog.close()
    if(result.session?.refresh_token){
     const {error}=await client.auth.setSession(result.session)
     if(error)throw Error('TOKEN')
    }
    await refresh()
    await load()
    notify(state[action]+': '+result.count+' · Biên nhận '+result.receipt)
   },true)
  })
  ask.disabled=true
  check.onchange=()=>{ask.disabled=!check.checked}
 }
 function draw(){
  actions.replaceChildren()
  node(actions,'strong','Đã chọn '+selected.size)
  act(actions,'Duyệt và cập nhật',()=>confirmBatch([...selected.values()],'APPLIED'),true).disabled=!enabled||!selected.size
  act(actions,'Tải lại',async()=>{selected.clear();await load();await refresh()})
  if(!enabled)node(actions,'span','Đang khóa cập nhật')
 }
 async function load(){
  const result=await call('list',{page,tab})
  if(batch!==result.batch)selected.clear()
  batch=result.batch;enabled=result.enabled===true
  badge.textContent=enabled?'Cập nhật cần MFA':'Đang khóa cập nhật'
  list.replaceChildren()
  const count=result.rows[0]?.total||0
  if(!count&&page){page=0;return load()}
  notify(count+' đề xuất')
  for(const t of result.rows){
   const p=t.preview
   const row=node(list,'div',null,'update-row')
   const box=node(row,'input')
   box.type='checkbox';box.setAttribute('aria-label','Chọn '+p.model)
   box.disabled=t.status!=='PENDING'
   if(box.disabled||selected.get(t.id)?.stamp!==t.stamp)selected.delete(t.id)
   box.checked=selected.has(t.id)
   box.onchange=()=>{
    if(box.checked&&selected.size&&selected.values().next().value.batch!==t.batch){
     box.checked=false
     return notify('Chỉ chọn các sản phẩm trong cùng một lô.')
    }
    if(box.checked)selected.set(t.id,t);else selected.delete(t.id);draw()}
   image(row,p.image,p.model)
   const desc=node(row,'div')
   node(desc,'strong',p.title)
   if(t.batch)node(desc,'small','Lô '+t.batch.slice(0,8))
   node(desc,'small',p.brand+' · '+p.model+' · '+(p.active?'Công khai':'Ẩn'))
   node(desc,'small',t.fields.map(k=>fields[k]).join(', ')+' · '+state[t.status])
   const old=node(row,'div'),next=node(row,'div')
   node(old,'small',t.status==='PENDING'?'Hiện hành':'Khi lập đề xuất')
   node(old,'strong',money(p.price))
   node(next,'small','Đề xuất')
   node(next,'strong',t.proposed?money(t.proposed):'Không đổi giá')
   if(t.proposed&&/^[1-9]\d*(?:\.\d{3})*$/.test(p.price)){
    const base=Number(p.price.replaceAll('.','')),delta=Number(t.proposed.replaceAll('.',''))-base
    node(next,'small',delta.toLocaleString('vi-VN',{signDisplay:'always'})+' đ ('+(100*delta/base).toLocaleString('vi-VN',{maximumFractionDigits:2})+'%)')
   }
   const tools=node(row,'div')
   act(tools,'Xem chi tiết',()=>review(t))
   if(t.status==='PENDING')act(tools,'Từ chối',async()=>{
    if(!window.confirm('Từ chối đề xuất '+p.model+'?'))return
    await call('reject',{id:t.id,stamp:t.stamp})
    selected.delete(t.id);await load()
   })
   if(t.status==='APPLIED')act(tools,'Hoàn tác',()=>confirmBatch([t],'REVERTED')).disabled=!enabled
  }
  draw()
  const pager=node(list,'div',null,'ai-bar')
  act(pager,'Trước',()=>{page--;return load()}).disabled=!page
  node(pager,'span','Trang '+(page+1))
  act(pager,'Sau',()=>{page++;return load()}).disabled=(page+1)*20>=count
 }
 for(const [key,label] of Object.entries({pending:'Chờ duyệt',processing:'Đang xử lý',done:'Đã cập nhật',rejected:'Đã từ chối',error:'Lỗi cần xử lý'})){
  const b=act(tabs,label,async()=>{
   tab=key;page=0;selected.clear()
   for(const other of tabs.children)other.setAttribute('aria-pressed',other===b)
   await load()
  })
  b.setAttribute('aria-pressed',key===tab)
 }
 dialog.onclose=()=>dialog.replaceChildren()
 draw();run(load)
 return ()=>{closed=true;dialog.close();selected.clear();host.replaceChildren(...previous)}
}
