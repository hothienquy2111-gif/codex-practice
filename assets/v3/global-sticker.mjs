const endpoint='https://urmpvtwmjsdptvhuains.supabase.co/functions/v1/global-sticker'
const selector='.am-card > .am-card-media'
const watched=new WeakMap()
const sizes=new ResizeObserver(entries=>{
 for(const {target} of entries)position(target)
})
function position(media){
 const mark=watched.get(media)
 if(!mark)return
 const badge=media.querySelector('.am-card-badge')
 const free=media.clientWidth-(badge?badge.offsetLeft+badge.offsetWidth+5:0)-6
 const side=Math.floor(Math.min(108,media.clientWidth*.36,media.clientHeight*.55,free))
 mark.style.width=mark.style.height=Math.max(0,side)+'px'
}
export function paint(media,asset){
 if(!media)return
 media.querySelectorAll(':scope > [data-am-promo]').forEach(node=>node.remove())
 sizes.unobserve(media)
 watched.delete(media)
 if(!asset?.data||![0,45].includes(asset.angle)||!/^UklGR[\w+/=]+$/.test(asset.data))return
 const mark=document.createElement('span')
 mark.dataset.amPromo=''
 mark.setAttribute('aria-hidden','true')
 Object.assign(mark.style,{position:'absolute',right:'6px',top:'6px',pointerEvents:'none',zIndex:'1',
  display:'grid',placeItems:'center',overflow:'hidden'})
 // Fit the rotated bounding box, including asymmetric and pre-rotated artwork.
 const ink=document.createElement('span')
 const fraction=asset.angle===45?'70.7%':'100%'
 Object.assign(ink.style,{width:fraction,height:fraction,background:'center / contain no-repeat url("data:image/webp;base64,'+asset.data+'")',
  transform:'rotate('+asset.angle+'deg)'})
 mark.append(ink)
 media.append(mark)
 watched.set(media,mark)
 sizes.observe(media)
 position(media)
}
let started=false
export function start(){
 if(started)return
 started=true
 let current={},generation=0,requested=false
 function draw(node){
  if(!node.isConnected)return
  const asset=current[node.parentElement.classList.contains('ap-card')?'home':'tv']
  if(asset||node.querySelector('[data-am-promo]'))paint(node,asset)
 }
 async function load(){
  const ticket=++generation
  requested=true
  current={}
  document.querySelectorAll(selector).forEach(draw)
  try{
   const response=await fetch(endpoint,{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(8000)})
   if(!response.ok)return
   const config=await response.json()
   for(const key of ['tv','home']){
    const asset=config[key]
    if(!asset)continue
    const img=new Image()
    img.src='data:image/webp;base64,'+asset.data
    try{await img.decode()}catch{delete config[key]}
   }
   if(ticket!==generation)return
   current=config||{}
   document.querySelectorAll(selector).forEach(draw)
  }catch{ /* Public cards never depend on the promotion service. */ }
 }
 function visit(node){
  if(node.nodeType!==1||node.hasAttribute('data-am-promo'))return
  const media=node.matches(selector)?[node]:node.querySelectorAll(selector)
  if(!media.length)return
  if(!requested)void load()
  else media.forEach(draw)
 }
 new MutationObserver(records=>{
  for(const r of records){
   for(const node of r.removedNodes){
    if(node.nodeType!==1)continue
    if(watched.has(node))sizes.unobserve(node)
    node.querySelectorAll('.am-card-media').forEach(m=>sizes.unobserve(m))
   }
   r.addedNodes.forEach(visit)
  }
 }).observe(document.documentElement,{childList:true,subtree:true})
 visit(document.documentElement)
 const refresh=()=>{if(requested)void load()}
 window.addEventListener('pageshow',e=>{if(e.persisted)refresh()})
 if('BroadcastChannel' in window)new BroadcastChannel('am-global-sticker').onmessage=refresh
}
