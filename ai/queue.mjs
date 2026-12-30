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
 PREPARED:'Chờ duyệt', AUTHORIZED:'Đã duyệt — Chờ phát hành', CREATED_INACTIVE:'Đã nhập ẩn',
 PUBLISHED:'Đã phát hành', WITHDRAWN:'Đã thu hồi', REJECTED:'Đã từ chối'
}
const categories = {'tu-lanh':'Tủ lạnh','may-giat':'Máy giặt','dieu-hoa':'Điều hòa','do-gia-dung':'Đồ gia dụng'}
const errors = {
 FRESH_MFA:'Cần xác thực lại. Chọn Tiếp tục phát hành cả lô.',
 RECEIPT:'Chưa xác minh được biên nhận và sản phẩm công khai.',
 TEMPORARY:'Tạm thời không truy cập được ảnh. Tiếp tục từ điểm đã lưu.',
 HASH:'Ảnh không khớp mã kiểm tra.',OVERWRITE:'Ảnh đích đã tồn tại và không khớp.',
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
export function mount(host,client,authorized,refresh){
 const badge=document.querySelector('[data-import-locked]')
 const selection=new Map()
 let page=0,closed=false,busy=false,connected=false
 const lock=ok=>{
  connected=ok
  badge.textContent=ok&&limit?'Chủ cửa hàng duyệt bằng MFA':'Đang khóa phát hành'
 }
 const defaultView=host.cloneNode(true)
 host.replaceChildren()
 const stages=el(host,'div',null,'ai-bar')
 let tab='pending'
 const bar=el(host,'form',null,'ai-bar')
 const search=input(bar,'Tìm tên hoặc model')
 const filter=el(bar,'select')
 filter.setAttribute('aria-label','Lọc hồ sơ')
 const status=el(host,'p')
 status.setAttribute('role','status')
 const actions=el(host,'div',null,'ai-bar'),body=el(host,'div')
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
 let checking
 async function call(op,data,signal){
  const authorizedOnce=()=>checking??=authorized().finally(()=>{checking=null})
  if(closed||!await authorizedOnce()||closed)throw Error('FORBIDDEN')
  const {data:result,error}=await client.functions.invoke('product-import-v1/'+op,{body:data,signal})
  if(closed)throw Error('FORBIDDEN')
  if(error){
   let code
   try{code=(await error.context.json()).error}catch{}
   const retry=error.context?.headers?.get('Retry-After')
   const retryMs=retry&&/^\d+$/.test(retry)?Number(retry)*1000:Date.parse(retry)-Date.now()
   throw Object.assign(Error(code||'UNAVAILABLE'),{retryMs})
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
    lock(false);clean();selection.clear();clearPage();drawActions()
   }
   notify(errors[e.message]||errors.UNAVAILABLE)
  } finally{busy=false;host.removeAttribute('aria-busy')}
 }
 function action(parent,title,fn,primary=false){
  return button(parent,title,()=>run(fn),primary?'btn btn--primary':'btn btn--secondary')
 }
 async function change(op,t,payload={}){
  const changed=await call(op,{...ref(t),...payload})
  selection.delete(t.id)
  clean()
  const index=rows.indexOf(t)
  if(op==='edit'&&changed.rev===t.rev+1&&index>=0&&(!filter.value||filter.value===changed.state||filter.value===t.category)){
   for(const [key,entry] of [...photos]){
    if(entry.ready&&key.startsWith(t.id+':'+t.rev+':')){
     photos.delete(key)
     photos.set(key.replace(t.id+':'+t.rev+':',t.id+':'+changed.rev+':'),entry)
    }
   }
   const updated={...t,...changed,uploaded:0}
   rows[index]=updated
   const old=body.querySelectorAll('.ai-row')[index]
   render(updated)
   old.replaceWith(body.lastElementChild)
   syncBoxes()
   return
  }
  await load()
 }
 const name=t=>{
  if(!Object.hasOwn(categories,t.category))return 'Tivi'
  const type=t.category==='may-giat'&&t.drying?'Máy giặt sấy':
   t.category==='do-gia-dung'&&t.appliance?t.appliance:categories[t.category]
  return [type,t.capacity,t.category==='may-giat'&&t.drying?'Sấy '+t.drying:''].filter(Boolean).join(' · ')
 }
 const eligible=t=>t.kind==='price'?t.state==='PENDING':t.state==='PREPARED'&&!issue(t)
 const submitText='Duyệt và phát hành'
 let limit=0,pilot=null,allowedBatch=null,rows=[],observer
 const photos=new Map()
 let waiting=[],active=0,controller=new AbortController(),flush
 function pump(){
  while(active<2&&waiting.length){
   const first=waiting.shift()
   const group=[first]
   while(first.thumb&&group.length<4&&waiting[0]?.thumb)group.push(waiting.shift())
   active++
   fetchGroup(group,controller.signal).catch(e=>group.forEach(job=>job.reject(e))).finally(()=>{active--;pump()})
  }
 }
 async function fetchGroup(group,signal){
  const {t,index,thumb}=group[0]
  if(!thumb){
   const data=await call('read-image',{...ref(t),index,format:'binary'},signal)
   group[0].resolve(data instanceof Blob?new Blob([data],{type:'image/webp'}):await (await fetch('data:image/webp;base64,'+data.webp)).blob())
   return
  }
  const data=await call('thumbnails',{rows:group.map(({t})=>({...ref(t),sha:t.thumb_hash}))},signal)
  const buf=data instanceof ArrayBuffer?data:await data.arrayBuffer(),view=new DataView(buf)
  let offset=0
  for(const job of group){
   const n=view.getUint32(offset);offset+=4
   if(n>=8&&offset+n<=buf.byteLength&&view.getUint32(offset)===0x89504e47)job.resolve(new Blob([buf.slice(offset,offset+n)],{type:'image/png'}))
   else job.reject(Error('ASSET'))
   offset+=n
  }
 }
 const photo=async(t,index,img,small=false)=>{
  const thumb=small&&!!t.thumb_hash
  const sha=index===0?t.thumb_hash:t.assets?.[index]?.sha256
  if(thumb&&photos.has([t.id,t.rev,sha||index,false].join(':')))return photo(t,index,img)
  const key=[t.id,t.rev,sha||index,thumb].join(':')
  if(!photos.has(key)){
   const entry={ready:false}
   entry.request=new Promise((resolve,reject)=>{
    waiting.push({t,index,thumb,resolve,reject})
    flush??=setTimeout(()=>{flush=null;pump()},0)
   })
   photos.set(key,entry)
   entry.request.then(()=>{entry.ready=true},()=>{if(photos.get(key)===entry)photos.delete(key)})
   while(photos.size>96)photos.delete(photos.keys().next().value)
  }
  const signal=controller.signal
  let blob
  try{blob=await photos.get(key).request}
  catch(e){
   if(thumb&&!signal.aborted&&img.isConnected&&!closed&&!['TOKEN','FORBIDDEN','RATE','STALE'].includes(e.message))return photo(t,index,img)
   throw e
  }
  if(closed||!img.isConnected)return
  const url=URL.createObjectURL(blob)
  const release=()=>URL.revokeObjectURL(url)
  img.addEventListener('load',release,{once:true})
  img.onerror=()=>{
   release()
   if(thumb&&!signal.aborted&&img.isConnected&&!closed){
    photos.delete(key)
    photo(t,index,img).then(src=>{if(src&&img.isConnected)img.src=src}).catch(()=>{img.alt='Lỗi tải ảnh'})
   }
  }
  return url
 }
 function clearPage(){
  observer?.disconnect()
  controller.abort()
  controller=new AbortController()
  for(const job of waiting.splice(0))job.reject(Error('STALE'))
  for(const [k,v] of photos)if(!v.ready||closed||!connected)photos.delete(k)
  rows=[]
  body.replaceChildren()
 }
 function blocked(list){
  if(body.querySelector('.ai-price input'))return 'Lưu giá trước khi duyệt.'
  if(!connected)return 'Chưa kết nối hàng chờ.'
  if(!limit)return 'Máy chủ đang khóa phát hành.'
  if(!list.length)return 'Chọn hồ sơ đủ điều kiện.'
  if(list.length>limit||list.some(t=>(pilot&&t.id!==pilot)||(allowedBatch&&t.batch!==allowedBatch)))return 'Ngoài phạm vi lô được phép.'
  if(list.some(t=>!eligible(t)))return 'Chọn hồ sơ hợp lệ.'
  return ''
 }
 async function finish(list,summary='',pricesChanged=false){
  let done=0,images=0,retries=0,current=''
  const failures=[],start=performance.now()
  const progress=()=>notify(summary+'Phát hành '+done+'/'+list.length+' · '+current+' · '+images+' ảnh · '+Math.floor((performance.now()-start)/1000)+' giây · '+retries+' lần thử lại'+(failures.length?' · '+failures.join('; '):''))
  const timer=setInterval(progress,1000)
  try{
   for(const t of list){
    if(closed)return
    let uploaded=0
    current=t.model
    progress()
    try{
     for(let step=0;step<=t.total;step++){
      let r
      for(let attempt=0;;attempt++){
       if(closed)return
       try{r=await call('resume',ref(t));break}
       catch(e){
        if(attempt>=3||!['RATE','TEMPORARY','TIMEOUT','UNAVAILABLE'].includes(e.message))throw e
        retries++
        const ms=Math.max(e.retryMs||0,600*2**attempt)+Math.random()*300
        await new Promise(resolve=>setTimeout(resolve,ms))
       }
      }
      const count=r.state==='PUBLISHED'?t.total:r.uploaded
      images+=Math.max(0,count-uploaded);uploaded=count
      if(r.state==='PUBLISHED'){
       if(r.receipt?.item!==t.id||r.receipt.rev!==t.rev||!r.receipt.product_id||!r.receipt.approval)throw Error('RECEIPT')
       done++;break
      }
      if(r.state!=='AUTHORIZED'||step===t.total)throw Error('UNAVAILABLE')
     }
     progress()
    }catch(e){
     failures.push(t.model+': '+(errors[e.message]||(/^[A-Z_]{2,40}$/.test(e.message)?e.message:errors.UNAVAILABLE)))
     if(['TOKEN','FORBIDDEN','PRODUCTION_IMPORT_DISABLED','RATE','FRESH_MFA','APPROVAL'].includes(e.message)||!navigator.onLine)break
    }
   }
  }finally{
   clearInterval(timer)
   if(!closed){
    await load()
    if(done||pricesChanged)await refresh()
    progress()
   }
  }
  notify(summary+'Đã phát hành '+done+'/'+list.length+'. '+images+' ảnh · '+Math.round(performance.now()-start)+' ms. '+failures.join('; '))
 }
 async function continueJob(t,single=false){
  const plan=await call('recovery',{approval:t.approval})
  const pending=plan.rows.filter(v=>!single||v.id===t.id&&v.rev===t.rev)
  if(!pending.length)return load()
  if(plan.renew)return approval(pending.map(v=>({...v,kind:'new'})),false,t.approval)
  await finish(pending)
 }
 async function recover(){
  await load()
  if(!limit)return
  for(const area of ['tv','home']){
   const pending=await call('recovery',{area})
   if(pending.rows.length){notify('Đang tiếp tục lô đã duyệt…');await finish(pending.rows)}
  }
 }
 const money=price=>price?price+' đ':'Chưa có giá'
 const isReference=t=>t.mode==='REFERENCE_PRICE_ONLY'
 const suggestionText=t=>'AI đề xuất '+money(t.suggestion.toLocaleString('vi-VN'))+' · chưa xác lập'
 function listEditor(t){
  const label=el(dialog,'label','Giá niêm yết thực tế · '+t.model+' ')
  const field=input(label,'Giá niêm yết '+t.model,'text')
  field.inputMode='numeric'
  field.value=t.suggestion.toLocaleString('vi-VN')
  field.style.maxWidth='100%'
  const info=el(dialog,'p')
  const read=()=>{
   const amount=window.AnhMinhCard.priceAmount(field.value)
   const pair=window.AnhMinhCard.reference({price:t.price,old_price:amount})
   info.textContent=pair?'Chênh lệch '+money(pair.saving.toLocaleString('vi-VN'))+' ('+pair.percent+'%)':'Cần giá niêm yết cao hơn giá bán.'
   return pair&&amount<1e15?amount:null
  }
  read()
  return {field,read}
 }
 const priceChange=(t,undo=false)=>isReference(t)
  ? 'Giữ giá bán '+money(t.price)+' · '+(undo?'Gỡ tham chiếu ':'Thêm tham chiếu ')+money(t.proposed)
  : [money(undo?t.proposed:t.price),money(undo?t.price:t.proposed)].join(' → ')
 function showEvidence(t){
  const proof=t.evidence
  if(!proof)return
  el(dialog,'p','Giá niêm yết thị trường · '+proof.checked+' · '+proof.model)
  if(/^https:\/\/[a-z0-9.-]+\.[a-z]+\//i.test(proof.source)){
   const link=el(dialog,'a',proof.source)
   link.href=proof.source
   link.target='_blank'
   link.rel='noopener noreferrer'
   link.style.overflowWrap='anywhere'
  }
 }
 const referenceText=t=>{
  const r=window.AnhMinhCard.reference(t)
  return r?r.label+': '+money(t.old_price)+(r.percent?' (-'+r.percent+'%)':''):''
 }
 async function priceDetail(t){
  const detail=await call('update-review',{id:t.id})
  if(detail.stamp!==t.stamp)throw Error('STALE')
  modal(t.title)
  el(dialog,'p',t.suggestion?'Giữ giá bán '+money(t.price)+' · '+suggestionText(t):priceChange(t))
  if(isReference(t))showEvidence({...t,evidence:detail.patch.price_reference})
  else el(dialog,'p','Chỉ đổi giá bán. Giá tham chiếu giữ nguyên: '+(referenceText({...t,price:t.proposed})||'không hiển thị'))
  for(const entry of detail.history)el(dialog,'p',(entry.action==='APPLIED'?'Đã cập nhật':'Đã hoàn tác')+' · '+new Date(entry.at_time).toLocaleString('vi-VN')+' · Biên nhận '+entry.approval)
 }
 async function approval(chosen,undo=false,renew=null){
  if(!renew&&!undo&&blocked(chosen))return notify(blocked(chosen))
  const editors=new Map()
  const multiple=!!renew||chosen.length>1||(!undo&&chosen.some(t=>t.suggestion))
  const price=chosen.every(t=>t.kind==='price')
  const mixed=!price&&chosen.some(t=>t.kind==='price')
  const title=mixed?'Duyệt nhập mới và cập nhật giá':undo?'Hoàn tác giá':price?'Duyệt và cập nhật':submitText
  modal(title+' · '+chosen.length+' sản phẩm')
  for(const t of chosen){
   if(renew){
    el(dialog,'p',t.model+' · '+money(t.price)+(t.listAmount?' · Niêm yết '+money(t.listAmount.toLocaleString('vi-VN')):'')+' · bản '+t.rev)
    continue
   }
   if(!undo&&t.suggestion){
    el(dialog,'p',t.model+' · '+money(t.price)+' · '+suggestionText(t))
    editors.set(t.id,listEditor(t))
    continue
   }
   if(isReference(t)){
    el(dialog,'p',t.model+' · '+priceChange(t,undo))
    showEvidence(t)
    continue
   }
   el(dialog,'p',t.model+' · '+(t.kind==='price'?priceChange(t,undo):name(t)+' · '+t.price+' đ · '+t.total+' ảnh · bản '+t.rev)+(referenceText({...t,price:t.proposed||t.price})?' · '+referenceText({...t,price:t.proposed||t.price}):''))
  }
  const label=el(dialog,'label')
  const rights=input(label,price?'Xác nhận giá':'Quyền sử dụng ảnh','checkbox')
  label.append(mixed?' Tôi xác nhận nội dung, quyền sử dụng ảnh và các thay đổi giá trên.':price?' Tôi xác nhận các thay đổi giá trên.':' Tôi xác nhận nội dung và quyền sử dụng ảnh cho lô này.')
  if(editors.size)label.append(' Tôi xác lập các giá niêm yết đã kiểm tra ở trên là giá thực tế của Anh Minh Store, không phải giá bán trước đây.')
  const request=action(dialog,'Tạo yêu cầu xác thực',async()=>{
   if(!rights.checked||!chosen.length)return
   const entries=chosen.map(t=>{
    const item=t.kind==='price'?{kind:'price',id:t.id,stamp:t.stamp}:{kind:'new',...ref(t)}
    const editor=editors.get(t.id)
    return editor?{...item,established:true,listAmount:editor.read()}:item
   })
   if(entries.some(s=>s.established&&!s.listAmount))return notify('Kiểm tra lại giá niêm yết.')
   for(const e of editors.values())e.field.disabled=true
   rights.disabled=true
   let q
   try{
    if(renew)q=await call('renew-challenge',{approval:renew,confirmed:true,selection:chosen.map(ref)})
    else q=multiple?await call('selection-challenge',{confirmed:true,selection:entries}):price?await call('update-challenge',{selection:chosen.map(({id,stamp})=>({id,stamp})),confirmed:true,action:undo?'REVERTED':'APPLIED'}):await call('challenge',{selection:chosen.map(ref),rights:true,intent:'publish-v1'})
   }catch(error){
    for(const e of editors.values())e.field.disabled=false
    rights.disabled=false
    throw error
   }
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
    const result=await call(!multiple&&price?'update-confirm':'approve-batch',{id:q.id,manifest:q.manifest,code:value})
    confirm.disabled=true
    if(result.session?.refresh_token){
     const {error}=await client.auth.setSession(result.session)
     if(error){clean();await load();throw Error('TOKEN')}
    }
    selection.clear()
    clean()
    if(multiple){
     const outcomes=new Map(result.outcomes.map(r=>[r.id,r.state]))
     const publish=chosen.filter(t=>t.kind==='new'&&outcomes.get(t.id)==='AUTHORIZED')
     const applied=chosen.filter(t=>t.kind==='price'&&outcomes.get(t.id)==='APPLIED')
     const failed=chosen.filter(t=>outcomes.get(t.id)==='STALE')
     const summary='Mã duyệt '+result.receipt+' · Đã cập nhật '+applied.length+' giá. '+(failed.length?'Cần đối soát: '+failed.map(t=>t.model).join(', ')+'. ':'')
     if(publish.length)await finish(publish,summary,applied.length>0)
     else {await load();if(applied.length)await refresh();notify(summary)}
    }else if(price){
     await load()
     await refresh()
     notify((undo?'Đã hoàn tác ':'Đã cập nhật ')+result.count+' · Biên nhận '+result.receipt)
    }else await finish(chosen)
   },true)
  })
  request.disabled=true
  rights.onchange=()=>{request.disabled=!rights.checked}
  for(const e of editors.values())e.field.oninput=()=>{e.read();rights.checked=false;request.disabled=true}
 }
 function textField(parent,label,value,multiline=false){
  const wrap=el(parent,'label',label)
  const n=el(wrap,multiline?'textarea':'input')
  n.value=value||''
  return n
 }
 async function detail(t){
  if(body.querySelector('.ai-price input'))return notify('Hãy lưu hoặc hủy giá đang sửa.')
  const r=await call('review',ref(t))
  const {product:p,sources,assets}=r.payload
  t.assets=assets
  modal(p.full_name)
  el(dialog,'p',states[r.state]+' · '+(issue({...t,...r})||'Bản '+r.rev)+' · '+r.batch)
  const hero=el(dialog,'img',null,'ai-main')
  hero.alt=p.full_name
  const controls=el(dialog,'div',null,'ai-bar')
  const gallery=el(dialog,'div',null,'ai-gallery')
  let active=0
  const show=index=>{
   active=(index+assets.length)%assets.length
   for(const [i,b] of [...gallery.children].entries())b.setAttribute('aria-pressed',i===active)
   hero.removeAttribute('src')
   hero.alt=p.model+' · '+(active+1)+'/'+assets.length
   const current=active
   photo(t,active,hero).then(src=>{if(hero.isConnected&&current===active)hero.src=src})
    .catch(()=>{if(hero.isConnected&&current===active)hero.alt='Không tải được ảnh'})
  }
  assets.forEach((a,i)=>{
   const b=button(gallery,null,()=>show(i),'ai-photo')
   const img=el(b,'img')
   img.alt='Ảnh '+(i+1)+' · '+p.model
   photo(t,i,img).then(src=>{if(img.isConnected)img.src=src}).catch(()=>{img.alt='Lỗi ảnh '+(i+1)})
  })
  if(assets.length>1){
   button(controls,'Ảnh trước',()=>show(active-1))
   button(controls,'Ảnh sau',()=>show(active+1))
  }
  if(assets.length)show(0)
  el(dialog,'strong',p.brand+' · '+p.model+' · '+name(t)+' · '+(p.condition||'Cần xác nhận tình trạng')+' · '+(p.price?p.price+' đ':'Chưa có giá'))
  if(referenceText(p))el(dialog,'p',referenceText(p))
  const picks=window.AnhMinhCard.highlights(p)
  if(picks.length)el(dialog,'p','Thông số trên thẻ: '+picks.map(([,v])=>v).join(' · '))
  el(dialog,'h4','Đặc điểm nổi bật')
  const highlights=el(dialog,'ul')
  for(const value of p.features)el(highlights,'li',value)

  const editor=el(dialog,'fieldset')
  editor.disabled=!['PREPARED','AUTHORIZED'].includes(r.state)
  const price=textField(editor,'Giá bán (đồng)',p.price?.replaceAll('.',''))
  price.inputMode='numeric'
  const priceProof=p.price_reference
  const compare=textField(editor,'Giá niêm yết thị trường (đồng)',p.old_price?.replaceAll('.','')||'')
  compare.inputMode='numeric'
  const source=textField(editor,'Nguồn giá niêm yết (HTTPS)',priceProof?.source||'')
  const day=textField(editor,'Ngày kiểm chứng',priceProof?.checked||'')
  day.type='date'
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
   if(compare.value!==(p.old_price?.replaceAll('.','')||'')||source.value!==(priceProof?.source||'')||day.value!==(priceProof?.checked||'')){
    const amount=window.AnhMinhCard.priceAmount(compare.value)
    const sale=window.AnhMinhCard.priceAmount(price.value)
    if(compare.value&&(!amount||!sale||amount<=sale||!day.value||!source.value))return notify('Kiểm tra giá niêm yết, ngày và nguồn.')
    changes.reference=compare.value?{kind:'market',model:p.model,checked:day.value,source:source.value.trim(),amount}:null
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
 }
 function drawActions(){
  actions.replaceChildren()
  const chosen=[...selection.values()]
  if(tab==='done')return
  const jobs=new Map(rows.filter(t=>t.state==='AUTHORIZED'&&t.approval).map(t=>[t.approval,t]))
  if(limit)for(const t of jobs.values())action(actions,'Tiếp tục phát hành cả lô'+(jobs.size>1?' · '+t.model:''),()=>continueJob(t),true)
  if(chosen.length)el(actions,'strong','Đã chọn '+chosen.length)
  action(actions,'Chọn tất cả hợp lệ',async()=>{
   const data=await call('eligible-selection',{search:search.value.trim(),filter:filter.value})
   if(data.total>limit)return notify('Có '+data.total+' hồ sơ. Lọc còn tối đa '+limit+' để duyệt.')
   if(data.rows.length!==data.total||data.rows.some(t=>!eligible(t)))throw Error('STALE')
   selection.clear()
   for(const t of data.rows)selection.set(t.id,t)
   syncBoxes()
  }).disabled=!limit||!rows.length
  if(!chosen.length)return
  action(actions,'Bỏ chọn',()=>{selection.clear();syncBoxes()}).disabled=!chosen.length
  const why=blocked(chosen)
  action(actions,chosen.every(t=>t.kind==='price')?'Duyệt và cập nhật':chosen.some(t=>t.kind==='price')?'Duyệt nhập mới và cập nhật giá':submitText,()=>approval(chosen),true).disabled=!!why
  if(why)el(actions,'span',why)
 }
 function syncBoxes(){
  body.querySelectorAll('.ai-row input[type=checkbox]').forEach((b,i)=>b.checked=selection.has(rows[i].id))
  drawActions()
 }
 function render(t){
  const row=el(body,'div',null,'ai-row')
  const box=input(row,'Chọn '+t.model,'checkbox')
  box.disabled=!eligible(t)
  box.onchange=()=>{
   if(busy)return syncBoxes()
   if(box.checked&&selection.size>=limit){
    notify('Tối đa '+limit+' hồ sơ mỗi lần duyệt.');return syncBoxes()
   }
   if(box.checked)selection.set(t.id,t);else selection.delete(t.id)
   drawActions()
  }
  if(tab==='done')box.disabled=true
  if(t.kind==='price'){
   const img=el(row,'img',null,'ai-photo')
   img.alt=t.model;img.loading='lazy'
   if(t.image?.startsWith('https://urmpvtwmjsdptvhuains.supabase.co/storage/v1/object/public/product-images/'))img.src=t.image
   const meta=el(row,'div')
   el(meta,'span',t.suggestion?'Đề xuất niêm yết':isReference(t)?'Chỉ giá tham chiếu':'Đã có · Cập nhật giá','ai-kind price')
   el(meta,'strong',t.title)
   el(meta,'p',t.brand+' · '+t.model+' · '+name(t))
   const prices=el(row,'div',null,'ai-price')
   el(prices,'span',isReference(t)?'Giữ giá bán '+money(t.price):money(t.price)+' → ','ai-before')
   if(t.suggestion)el(prices,'strong',suggestionText(t))
   else{
    el(prices,'strong',money(t.proposed))
    el(prices,'small',isReference(t)?referenceText({...t,old_price:t.proposed,price_reference:t.evidence})||'Kiểm tra nguồn và ngày giá':referenceText({...t,price:t.proposed})||'Chỉ đổi giá bán')
   }
   const tools=el(row,'div',null,'ai-tools')
   action(tools,'Xem chi tiết',()=>priceDetail(t))
   if(t.state==='PENDING'){
    action(tools,'Duyệt và cập nhật',()=>approval([t]),true).disabled=!!blocked([t])
    action(tools,'Từ chối',async()=>{
     if(!window.confirm('Từ chối đề xuất '+t.model+'?'))return
     await call('update-reject',{id:t.id,stamp:t.stamp})
     selection.delete(t.id);await load()
    })
   }else if(t.state==='APPLIED')action(tools,'Hoàn tác',()=>approval([t],true))
   else el(meta,'small',t.state==='STALE'?'Dữ liệu đã đổi, cần đối soát':'Đã hoàn tác')
   return
  }
  const preview=button(row,null,()=>run(()=>detail(t)),'ai-photo')
  preview.setAttribute('aria-label','Phóng to '+t.model)
  const img=el(preview,'img')
  img.alt=t.model
  img.loading='lazy'
  const loadImage=()=>photo(t,0,img,true).then(src=>{if(img.isConnected)img.src=src}).catch(()=>{img.alt='Lỗi tải ảnh'})
  if(!t.missing||t.missing<t.total){
   if(observer){img.fetchPhoto=loadImage;observer.observe(img)}
   else void loadImage()
  }else img.alt='Thiếu ảnh'
  const meta=el(row,'div')
  el(meta,'span','Sản phẩm mới','ai-kind')
  el(meta,'strong',t.title)
  el(meta,'p',[t.brand,t.model,name(t),t.condition||'Cần xác nhận tình trạng',t.total+' ảnh'].filter(Boolean).join(' · '))
  const reason=issue(t)
  el(meta,'span',states[t.state]+(reason?' · '+reason:eligible(t)?' · Đủ điều kiện':''),reason?'ai-warning':'')
  const price=el(row,'div',null,'ai-price')
  el(price,'strong',t.price?t.price+' đ':'Chưa có giá')
  if(referenceText(t))el(price,'small',referenceText(t))
  if(t.suggestion)el(price,'small',suggestionText(t))
  if(t.state==='PREPARED'){
   if(!t.condition&&t.type==='Tivi mới'&&t.price){
    action(price,'Lưu Hàng mới',()=>change('edit',t,{changes:{condition:'Hàng mới'}}))
   }
   const edit=button(price,t.price?'Sửa giá':'Nhập giá',()=>{
    if(busy||body.querySelector('.ai-price input'))return
    edit.remove()
    const amount=input(price,'Giá bán '+t.model,'text')
    amount.inputMode='numeric'
    amount.value=t.price?.replaceAll('.','')||''
    amount.focus()
    drawActions()
    const confirmNew=!t.price&&t.category==='tivi'&&!t.condition&&t.type==='Tivi mới'
    const notice=confirmNew?el(price,'small','Lưu cùng tình trạng Hàng mới'):null
    const cancel=button(price,'Hủy',()=>{notice?.remove();amount.remove();save.remove();cancel.remove();price.append(edit);drawActions()})
    const save=action(price,confirmNew?'Lưu giá và Hàng mới':'Lưu giá',async()=>{
     const raw=amount.value.trim()
     if(!/^[1-9](?:\d*|\d{0,2}(?:\.\d{3})+)$/.test(raw)||!Number.isSafeInteger(Number(raw.replaceAll('.','')))){
      amount.setCustomValidity(errors.PRICE_REQUIRED);amount.reportValidity();return
     }
     await change('edit',t,{changes:{...(confirmNew?{condition:'Hàng mới'}:{}),price:Number(raw.replaceAll('.',''))}})
    })
    amount.oninput=()=>amount.setCustomValidity('')
    amount.onkeydown=e=>{if(e.key==='Enter')save.click()}
   })
  }
  const tools=el(row,'div',null,'ai-tools')
  action(tools,'Xem chi tiết',()=>detail(t))
  if(tab==='done')return
  const why=blocked([t])
  if(t.state==='AUTHORIZED'&&t.approval&&limit)action(tools,'Tiếp tục phát hành',()=>continueJob(t,true),true)
  else action(tools,submitText,()=>approval([t]),true).disabled=!!why
  action(tools,'Từ chối',async()=>{
   if(window.confirm('Từ chối '+t.model+'?'))await change('reject',t)
  }).disabled=t.state!=='PREPARED'
  if(eligible(t)&&why)el(meta,'p',why,'ai-warning')
  if(t.state==='AUTHORIZED'&&limit)action(tools,'Hủy duyệt',async()=>{
   if(window.confirm('Hủy duyệt '+t.model+'?'))await change('reset',t)
  })
 }
 async function load(){
  clearPage()
  drawActions()
  status.textContent='Đang tải hàng chờ…'
  for(let i=0;i<3;i++)el(body,'div',null,'ai-loading-row').setAttribute('aria-hidden','true')
  let result
  try{result=await call('combined-queue',{page,search:search.value.trim(),tab,filter:filter.value})}
  catch(e){body.replaceChildren();lock(false);drawActions();throw e}
  body.replaceChildren()
  if(closed)return
  limit=result.publishLimit||0
  pilot=result.pilotItem
  allowedBatch=result.allowedBatch
  lock(true)
  status.textContent=result.total+' hồ sơ'
  rows=result.rows
  if(!rows.length&&page>0){page=0;return load()}
  if(window.IntersectionObserver)observer=new IntersectionObserver(entries=>{
   for(const {target,isIntersecting} of entries){
    if(!isIntersecting||!target.isConnected)continue
    observer.unobserve(target)
    target.fetchPhoto()
   }
  },{rootMargin:'100px'})
  for(const t of rows){
   if(selection.has(t.id)&&(selection.get(t.id).rev!==t.rev||selection.get(t.id).stamp!==t.stamp||!eligible(t)))selection.delete(t.id)
   render(t)
  }
  syncBoxes()
  const pager=el(body,'div',null,'ai-bar')
  action(pager,'Trước',async()=>{page--;await load()}).disabled=page===0
  el(pager,'span','Trang '+(page+1))
  action(pager,'Sau',async()=>{page++;await load()}).disabled=(page+1)*20>=result.total
  drawActions()
 }
 for(const [k,v] of Object.entries({'':'Tất cả danh mục',tivi:'Tivi',...categories}))filter.add(new Option(v,k))
 for(const [key,label] of Object.entries({pending:'Chưa duyệt',done:'Đã duyệt'})){
  const b=action(stages,label,async()=>{
   tab=key;page=0;selection.clear()
   for(const other of stages.children)other.setAttribute('aria-pressed',other===b)
   await load()
  })
  b.setAttribute('aria-pressed',key===tab)
 }
 const submit=()=>run(async()=>{page=0;selection.clear();await load()})
 button(bar,'Tìm',submit)
 bar.onsubmit=e=>{e.preventDefault();submit()}
 filter.onchange=submit
 action(bar,'Tải lại',recover)
 const reconnect=()=>{if(!busy&&!dialog.open)run(recover)}
 window.addEventListener('online',reconnect)
 lock(false)
 run(recover)
 return ()=>{
  closed=true;clearPage();window.removeEventListener('online',reconnect);clean();selection.clear();lock(false)
  host.replaceChildren(...defaultView.childNodes)
 }
}
