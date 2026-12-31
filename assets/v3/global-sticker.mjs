const endpoint='https://urmpvtwmjsdptvhuains.supabase.co/functions/v1/global-sticker'
const deals='.dd31-card[data-sticker-id] > .dd31-media'
export const defaults={x:100,y:0,scale:26,angle:45}
const watched=new WeakMap()
const decoded=new WeakMap()
const sizes=typeof ResizeObserver==='undefined'?null:new ResizeObserver(entries=>{
 for(const {target} of entries)position(target)
})

// The sliders describe travel within the free area, not the page or the original image.
export function layout(w,h,ratio,settings,badge){
 const {x,y,scale,angle}={...defaults,...settings}
 const rad=angle*Math.PI/180,c=Math.abs(Math.cos(rad)),s=Math.abs(Math.sin(rad))
 const u=Math.min(1,ratio),v=Math.min(1,1/ratio)
 const bw=u*c+v*s,bh=u*s+v*c
 const pad=Math.min(6,w*.035,h*.09)
 const right=w-pad,bottom=h-pad
 const bx=badge?badge.right+4:pad,by=badge?badge.bottom+4:pad
 const fit=Math.max((right-bx)/bw,(bottom-by)/bh)
 const size=Math.max(0,Math.min(w*scale/100,(right-pad)/bw,(bottom-pad)/bh,fit))
 const width=size*bw,height=size*bh
 const dx=Math.max(0,right-pad-width),dy=Math.max(0,bottom-pad-height)
 let left=pad+dx*x/100,top=pad+dy*y/100
 if(left<bx&&top<by){
  if(bx+width<=right+1e-6&&(by+height>bottom+1e-6||bx-left<=by-top))left=bx
  else top=by
 }
 return {left,top,width,height,dx,dy,pad,inkWidth:u*size,inkHeight:v*size}
}

// Scan alpha once per asset, preserving every non-transparent pixel and the source file.
async function bounds(asset){
 const image=new Image()
 image.src='data:image/webp;base64,'+asset.data
 await image.decode()
 const w=image.naturalWidth,h=image.naturalHeight
 if(!w||!h||Math.max(w,h)>1024)throw Error('DIMENSIONS')
 const canvas=document.createElement('canvas')
 canvas.width=w;canvas.height=h
 const ctx=canvas.getContext('2d')
 ctx.drawImage(image,0,0)
 const bytes=ctx.getImageData(0,0,w,h).data
 let l=w,t=h,r=-1,b=-1
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  if(!bytes[4*(y*w+x)+3])continue
  l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)
 }
 if(r<0)throw Error('EMPTY')
 return {image,l,t,w:r-l+1,h:b-t+1}
}
export function position(media){
 const state=watched.get(media)
 if(!state?.ratio)return
 const {mark,ink,ratio,asset,editor}=state
 const badge=media.querySelector('.am-card-badge')
 const box=layout(media.clientWidth,media.clientHeight,ratio,asset,badge&&{
  right:badge.offsetLeft+badge.offsetWidth,bottom:badge.offsetTop+badge.offsetHeight
 })
 const {left,top,width,height,inkWidth,inkHeight}=box
 Object.assign(mark.style,{left:left+'px',top:top+'px',width:width+'px',height:height+'px'})
 Object.assign(ink.style,{width:inkWidth+'px',height:inkHeight+'px',
  transform:'translate(-50%,-50%) rotate('+asset.angle+'deg)'})
 editor?.layout(mark,box)
 return box
}
export async function paint(media,asset,editor){
 if(!media)return
 media.querySelectorAll(':scope > [data-am-promo]').forEach(node=>node.remove())
 sizes?.unobserve(media)
 watched.delete(media)
 if(!asset?.data||!Number.isInteger(asset.angle)||Math.abs(asset.angle)>180||!/^UklGR[\w+/=]+$/.test(asset.data))return
 const mark=document.createElement('span')
 mark.dataset.amPromo=''
 mark.setAttribute('aria-hidden','true')
 Object.assign(mark.style,{position:'absolute',pointerEvents:editor?'auto':'none',zIndex:'1'})
 const ink=document.createElement('canvas')
 Object.assign(ink.style,{position:'absolute',left:'50%',top:'50%',pointerEvents:'none',maxWidth:'none',maxHeight:'none'})
 const state={asset,mark,ink,editor}
 watched.set(media,state)
 if(!decoded.has(asset))decoded.set(asset,bounds(asset))
 let src
 try{src=await decoded.get(asset)}catch{editor?.error();return}
 if(watched.get(media)!==state)return
 const {image,l,t,w,h}=src
 state.ratio=w/h
 ink.width=w;ink.height=h
 ink.getContext('2d').drawImage(image,l,t,w,h,0,0,w,h)
 mark.append(ink)
 media.append(mark)
 editor?.attach(mark)
 sizes?.observe(media)
 position(media)
}
export function assignment(config,id,scope){
 const override=config.items?.[id]
 // A null asset is an explicit opt-out, not permission to fall back to the scope.
 return override?.scope===scope?override:config[scope]
}
let started=false
export function start({dealsOnly=false}={}){
 if(started)return
 started=true
 const selector=dealsOnly?deals:'.am-card > .am-card-media, '+deals
 let current={},generation=0,requested=false,lastCheck=0,checkTimer
 function draw(node){
  if(!node.isConnected)return
  const card=node.parentElement
  const scope=card.classList.contains('ap-card')?'home':'tv'
  const asset=assignment(current,card.dataset.stickerId,scope)
  const prev=watched.get(node)?.asset
  if(prev && node.querySelector('[data-am-promo]') &&
    ['data','angle','x','y','scale'].every(key=>prev[key]===asset?.[key])){
   sizes?.observe(node)
   return
  }
  if(asset||prev||node.querySelector('[data-am-promo]'))paint(node,asset)
 }
 async function load(background=false){
  const ticket=++generation
  requested=true
  lastCheck=Date.now()
  if(!background){
   current={}
   document.querySelectorAll(selector).forEach(draw)
  }
  try{
   const response=await fetch(endpoint,{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(8000)})
   if(!response.ok)return
   const config=await response.json()
   if(ticket!==generation)return
   const shared=new Map()
   for(const [id,item] of Object.entries(config.items||{})){
    const key=JSON.stringify(item)
    if(!shared.has(key))shared.set(key,{...item,data:config.images?.[item.asset]})
    config.items[id]=shared.get(key)
   }
   current=config||{}
   document.querySelectorAll(selector).forEach(draw)
  }catch{ /* Public cards never depend on the promotion service. */ }
 }
 // Admin on another device cannot broadcast to this tab. One timer covers all
 // Deals and stops when the box is removed or the tab is hidden.
 function checkDeals(){
  clearTimeout(checkTimer)
  checkTimer=undefined
  if(document.hidden || !document.querySelector(deals))return
  if(Date.now()-lastCheck>=60000)void load(true)
  checkTimer=setTimeout(checkDeals,Math.max(1000,60000-(Date.now()-lastCheck)))
 }
 function visit(node){
  if(node.nodeType!==1||node.hasAttribute('data-am-promo'))return
  const media=node.matches(selector)?[node]:node.querySelectorAll(selector)
  if(!media.length)return
  if(!requested)void load()
  else media.forEach(draw)
  if(!checkTimer && Array.from(media).some(m=>m.matches(deals)))checkDeals()
 }
 new MutationObserver(records=>{
  for(const r of records){
   for(const node of r.removedNodes){
    if(node.nodeType!==1)continue
    if(watched.has(node))sizes?.unobserve(node)
    node.querySelectorAll('.am-card-media,.dd31-media').forEach(m=>sizes?.unobserve(m))
   }
   r.addedNodes.forEach(visit)
  }
 }).observe(document.documentElement,{childList:true,subtree:true})
 visit(document.documentElement)
 const refresh=()=>{if(requested)void load()}
 window.addEventListener('pageshow',e=>{if(e.persisted)refresh()})
 if('BroadcastChannel' in window)new BroadcastChannel('am-global-sticker').onmessage=refresh
 document.addEventListener('visibilitychange',checkDeals)
}
