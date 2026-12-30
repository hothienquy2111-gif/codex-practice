import {paint,position,defaults} from './global-sticker.mjs?v=position1'

export async function compress(file,tools){
 const fail=()=>{throw Error('Chọn PNG hoặc WebP có vùng trong suốt, tối đa 16 MB.')}
 if(!file||file.size>16*1024*1024)fail()
 const bytes=new Uint8Array(await file.slice(0,32).arrayBuffer())
 const png=file.type==='image/png'&&[137,80,78,71,13,10,26,10].every((n,i)=>bytes[i]===n)
 const webp=file.type==='image/webp'&&String.fromCharCode(...bytes.slice(0,4),...bytes.slice(8,12))==='RIFFWEBP'
 if(!png&&!webp)fail()
 const img=await tools.loadBannerImage(file).catch(fail)
 try{
  if(!img.width||!img.height||img.width*img.height>32000000)fail()
  for(const max of [768,512,320]){
   const scale=Math.min(1,max/Math.max(img.width,img.height))
   const canvas=tools.drawBannerCanvas(img.source,{width:Math.max(1,Math.round(img.width*scale)),height:Math.max(1,Math.round(img.height*scale))})
   const pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data
   let transparent=false,visible=false
   for(let i=3;i<pixels.length;i+=4){
    if(pixels[i]<255)transparent=true
    if(pixels[i])visible=true
   }
   if(!transparent||!visible)fail()
   for(const q of [.93,.82,.68]){
    const blob=await tools.canvasToBannerBlob(canvas,'image/webp',q)
    if(blob.type!=='image/webp')fail()
    if(blob.size>=200000)continue
    // Chrome may attach an sRGB ICC profile. Keep only the encoded pixels and alpha.
    const bytes=new Uint8Array(await blob.arrayBuffer())
    const view=new DataView(bytes.buffer)
    let output=blob
    if(bytes.length>38&&view.getUint32(12)===0x56503858&&view.getUint32(30)===0x49434350){
     const size=view.getUint32(34,true)
     const end=38+size+(size%2)
     if(end>=bytes.length)fail()
     bytes[20]&=~32
     view.setUint32(4,bytes.length-8-(end-30),true)
     output=new Blob([bytes.slice(0,30),bytes.slice(end)],{type:'image/webp'})
    }
    const reader=new FileReader()
    return await new Promise((resolve,reject)=>{
     reader.onload=()=>resolve(String(reader.result).split(',')[1])
     reader.onerror=()=>reject(Error('Lỗi đọc ảnh.'))
     reader.readAsDataURL(output)
    })
   }
  }
  throw Error('Không thể nén ảnh dưới 200.000 byte.')
 }finally{img.close?.()}
}
const names={tv:'Tivi',home:'Sản phẩm gia đình'}
const url=data=>'data:image/webp;base64,'+data
export function mount(host,client,signal,products,isHome,isTV,tools){
 host.innerHTML='<h2>Sticker</h2><p role="status"></p><fieldset class="gsm"><div class="gsm-head"></div><div class="gsm-layout"><div><div class="gsm-upload"><input type="text" placeholder="Tên sticker" maxlength="80" aria-label="Tên sticker"><input type="file" accept="image/png,image/webp" aria-label="Ảnh sticker"><img alt="Xem trước" hidden><button type="button" class="btn btn--primary">Thêm ảnh</button></div><div class="gsm-search"><input type="search" placeholder="Tìm sticker" aria-label="Tìm sticker"></div><div class="gsm-grid"></div><div class="gsm-pages"></div></div><aside><h3>Xem trước</h3><div class="gsm-preview"></div><div class="gsm-angle"></div><div class="gsm-save"></div></aside></div></fieldset>'
 const find=s=>host.querySelector(s)
 const form=find('.gsm'),msg=find('[role=status]'),grid=find('.gsm-grid'),head=find('.gsm-head'),pages=find('.gsm-pages')
 const file=find('[type=file]'),title=find('[type=text]'),sample=find('.gsm-upload img'),search=find('[type=search]')
 const preview=find('.gsm-preview').attachShadow({mode:'open'})
 let scope='tv',selected=null,settings={...defaults},page=0,library,upload,busy=false
 function add(parent,tag,text){
  const node=document.createElement(tag)
  if(text!=null)node.textContent=text
  parent.append(node)
  return node
 }
 function button(parent,label,fn){
  const b=add(parent,'button',label)
  b.type='button';b.className='btn btn--secondary';b.onclick=fn
  return b
 }
 function radio(parent,group,label,checked,choose){
  const wrap=add(parent,'label')
  const r=add(wrap,'input')
  r.type='radio';r.name=group;r.checked=checked;r.onchange=choose
  wrap.append(label)
  return wrap
 }
 async function call(op,args={}){
  const {data,error}=await client.functions.invoke('global-sticker',{body:{op,...args},signal})
  if(error?.context?.status===422)throw Error('Ảnh không hợp lệ hoặc thiếu vùng trong suốt.')
  if(error||!data)throw Error(error?.context?.status===409?'Cấu hình đã đổi hoặc ảnh đang được dùng. Hãy tải lại.':'Không thể kết nối. Kiểm tra phiên Admin và PIN.')
  return data
 }
 async function run(task,label='Đang lưu…'){
  if(busy||signal.aborted)return
  busy=form.disabled=true;msg.textContent=label
  try{msg.textContent=await task()||''}
  catch(e){msg.textContent=e.message}
  finally{busy=form.disabled=false}
 }
 const affected=k=>products().filter(p=>k==='home'?isHome(p):isTV(p)&&!isHome(p))
 for(const css of ['review','appliances']){
  const link=add(preview,'link');link.rel='stylesheet';link.href='/assets/v3/'+css+'.css?v=features1'
 }
 add(preview,'style','*{box-sizing:border-box}.am-card{width:100%;max-width:310px;margin:auto}.am-card-media{position:relative}.ap-card .am-card-media{aspect-ratio:1}')
 const box=add(preview,'div')
 function show(){
  box.replaceChildren()
  const p=affected(scope)[0]
  if(p){
   box.innerHTML=window.AnhMinhCard.render(p,{})
   const media=box.querySelector('.am-card-media')
   if(selected)editPosition(media)
  }else add(box,'p','Chưa có sản phẩm công khai.')
  if(!selected||!p)find('.gsm-angle').replaceChildren()
  const save=find('.gsm-save')
  save.replaceChildren()
  add(save,'p',(selected?.name||'Không hiển thị sticker')+' · '+names[scope]+' · '+affected(scope).length+' sản phẩm')
  button(save,'Áp dụng sticker',()=>run(async()=>{
   await call('apply',{scope,revision:library.scopes[scope].revision,id:selected?.id??null,version:selected?.version,...settings})
   if('BroadcastChannel' in window){
    const channel=new BroadcastChannel('am-global-sticker');channel.postMessage('refresh');channel.close()
   }
   await load(true)
   return 'Đã lưu cấu hình '+names[scope]+'.'
  })).className='btn btn--primary'
 }
 function selectScope(){
  const active=library.scopes[scope]
  selected=active.id?active:null
  settings=Object.fromEntries(Object.entries(defaults).map(([k,v])=>[k,active[k]??v]))
  render()
 }
 function editPosition(media){
  const controls=find('.gsm-angle')
  controls.replaceChildren()
  const asset={data:selected.data,...settings}
  const fields={},presets=new Map()
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,Math.round(n)))
  function update(patch){
   Object.assign(settings,patch)
   Object.assign(asset,patch)
   for(const [key,{slider,value}] of Object.entries(fields)){
    slider.value=settings[key]
    if(document.activeElement!==value)value.value=settings[key]
   }
   for(const [n,b] of presets)b.setAttribute('aria-pressed',String(settings.angle===n))
   position(media)
  }
  for(const [key,label,min,max] of [['x','Ngang X',0,100],['y','Dọc Y',0,100],['scale','Kích thước',10,65],['angle','Góc xoay',-180,180]]){
   const row=add(controls,'label')
   add(row,'span',label)
   const slider=add(row,'input')
   Object.assign(slider,{type:'range',min,max,step:1})
   slider.setAttribute('aria-label',label)
   const value=add(row,key==='angle'?'input':'output')
   if(key==='angle'){
    Object.assign(value,{type:'number',min,max,step:1})
    value.setAttribute('aria-label','Nhập góc xoay')
    value.oninput=()=>{if(Number.isFinite(value.valueAsNumber))update({angle:clamp(value.valueAsNumber,min,max)})}
    value.onblur=()=>{value.value=settings.angle}
    value.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();value.blur()}}
   }
   fields[key]={slider,value}
   add(row,'span',key==='angle'?'°':'%')
   slider.oninput=()=>update({[key]:Number(slider.value)})
  }
  const group=add(controls,'div')
  for(const n of [-90,-45,-30,-15,0,15,30,45,90])presets.set(n,button(group,n+'°',()=>update({angle:n})))
  button(controls,'Đặt lại vị trí',()=>update({x:defaults.x,y:defaults.y}))
  update({})
  const handle=document.createElement('span')
  handle.textContent='↻'
  handle.title='Kéo để xoay'
  handle.dataset.rotate=''
  add(box,'style','[data-am-promo]{outline:1px dashed #183f6b;cursor:grab;touch-action:none;user-select:none}[data-am-promo]:active{cursor:grabbing}[data-rotate]{position:absolute;display:grid;place-items:center;cursor:crosshair;color:white;background:#062b56;border:2px solid white;border-radius:50%;width:28px;height:28px;font:22px/1 system-ui;touch-action:none;transform:translate(-50%,-50%)}')
  let frame,drag
  paint(media,asset,{
   error(){msg.textContent='Không đọc được ảnh xem trước.'},
   layout(mark,box){
    frame=box
    const above=box.top>34
    handle.style.top=(above?-15:box.height+15)+'px'
    handle.style.left=Math.max(15-box.left,Math.min(box.width/2,media.clientWidth-box.left-15))+'px'
    if(!above&&box.top+box.height+30>media.clientHeight){
     handle.style.top=box.height/2+'px'
     handle.style.left=(box.left>34?-15:box.width+15)+'px'
    }
   },
   attach(mark){
    mark.append(handle)
    const polar=(e,d)=>Math.atan2(e.clientY-d.cy,e.clientX-d.cx)*180/Math.PI
    mark.onpointerdown=e=>{
     if(drag||busy||e.button!==0||!e.isPrimary)return
     e.preventDefault()
     const rect=mark.getBoundingClientRect()
     drag={...frame,id:e.pointerId,rotate:e.target===handle,x:e.clientX,y:e.clientY,
      cx:rect.left+rect.width/2,cy:rect.top+rect.height/2,angle:settings.angle}
     drag.start=polar(e,drag)
     mark.setPointerCapture(e.pointerId)
    }
    mark.onpointermove=e=>{
     const d=drag
     if(!d||busy||d.id!==e.pointerId)return
     if(d.rotate){
      const angle=Math.round(d.angle+polar(e,d)-d.start)
      update({angle:angle>180?angle-360:angle< -180?angle+360:angle})
     }else update({
      x:d.dx?clamp((d.left-d.pad+e.clientX-d.x)*100/d.dx,0,100):settings.x,
      y:d.dy?clamp((d.top-d.pad+e.clientY-d.y)*100/d.dy,0,100):settings.y
     })
    }
    mark.onlostpointercapture=mark.onpointercancel=mark.onpointerup=e=>{if(drag?.id===e.pointerId)drag=null}
   }
  })
 }
 function render(){
  head.replaceChildren();grid.replaceChildren();pages.replaceChildren()
  for(const [key,label] of Object.entries(names)){
   const a=library.scopes[key]
   const tab=button(head,label,()=>{scope=key;selectScope()})
   tab.setAttribute('aria-pressed',scope===key)
   add(tab,'small',(a.name||'Đang tắt')+' · '+(a.id?affected(key).length:0)+' sản phẩm')
  }
  radio(head,'asset','Không hiển thị sticker',!selected,()=>{selected=null;show()})
  for(const row of library.rows){
   const tile=add(grid,'div')
   const choice=radio(tile,'asset',row.name,selected?.id===row.id,()=>{selected=row;show()})
   const img=add(choice,'img');img.src=url(row.data);img.alt='';choice.prepend(img)
   const used=Object.keys(names).filter(k=>library.scopes[k].id===row.id)
   add(tile,'small',used.map(k=>names[k]).join(' · ')||'Chưa dùng')
   const ops=add(tile,'div')
   const change=(op,more)=>run(async()=>{
    await call(op,{id:row.id,version:row.version,...more})
    await load(true)
    return 'Đã cập nhật thư viện.'
   })
   button(ops,'Đổi tên',()=>{
    const name=prompt('Tên sticker',row.name)?.trim()
    if(name&&name!==row.name&&name.length<=80)change('rename',{name})
   })
   const replacement=add(tile,'input');replacement.type='file';replacement.accept=file.accept;replacement.hidden=true
   replacement.onchange=()=>run(async()=>{
    const data=await compress(replacement.files[0],tools)
    await call('replace',{id:row.id,version:row.version,data});await load(true)
    return 'Đã thay ảnh.'
   },'Đang xử lý ảnh…')
   button(ops,'Thay ảnh',()=>replacement.click()).disabled=!!used.length
   button(ops,'Xóa',()=>{if(confirm('Xóa '+row.name+' khỏi thư viện?'))change('delete')}).disabled=!!used.length
  }
  if(!library.rows.length)add(grid,'p','Không có sticker.')
  button(pages,'Trước',()=>run(async()=>{page--;await load(false)})).disabled=!page
  add(pages,'span','Trang '+(page+1)+' · '+library.total+' ảnh')
  button(pages,'Sau',()=>run(async()=>{page++;await load(false)})).disabled=(page+1)*8>=library.total
  show()
 }
 async function load(reset){
  const result=await call('list',{page,search:search.value.trim()})
  if(signal.aborted)return
  if(!result.rows.length&&page){page=0;return load(reset)}
  const changed=library&&library.scopes[scope].revision!==result.scopes[scope].revision
  library=result
  if(reset||changed)selectScope()
  else render()
 }
 file.onchange=()=>run(async()=>{
  upload=null;sample.hidden=true
  upload=await compress(file.files[0],tools)
  sample.src=url(upload);sample.hidden=false
  return 'Ảnh WebP đã sẵn sàng.'
 },'Đang kiểm tra và nén ảnh…')
 find('.gsm-upload button').onclick=()=>run(async()=>{
  if(!title.value.trim()||!upload)throw Error('Nhập tên và chọn ảnh hợp lệ.')
  await call('add',{name:title.value.trim(),data:upload})
  upload=null;sample.hidden=true;file.value=title.value=search.value='';page=0
  await load(true)
  return 'Đã thêm ảnh vào thư viện.'
 })
 const reload=()=>run(async()=>{page=0;await load(false)},'Đang tải…')
 button(find('.gsm-search'),'Tìm',reload)
 button(find('.gsm-search'),'Tải lại',()=>run(()=>load(true),'Đang tải…'))
 search.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();reload()}}
 run(()=>load(true),'Đang tải thư viện…')
}
