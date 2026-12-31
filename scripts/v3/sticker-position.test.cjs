const test=require('node:test')
const assert=require('node:assert/strict')

test('sticker rotation stays inside media and clear of the type badge',async()=>{
 const {layout}=await import('../../assets/v3/global-sticker.mjs')
 const badge={right:97,bottom:31}
 for(const [w,h] of [[128,82],[178,116],[260,260],[320,209]]){
  for(const ratio of [.2,1,4]){
   for(let angle=-180;angle<=180;angle++){
    for(const [x,y,scale] of [[0,0,65],[100,0,26],[100,100,65],[33,17,10]]){
     const p=layout(w,h,ratio,{x,y,scale,angle},badge)
     assert(p.width>0&&p.height>0&&p.left>=0&&p.top>=0)
     assert(p.left+p.width<=w&&p.top+p.height<=h)
     assert(p.left>badge.right||p.top>badge.bottom)
     assert(Math.abs(p.inkWidth/p.inkHeight-ratio)<1e-6)
    }
   }
  }
 }
})

test('legacy assignment defaults and quarter turn',async()=>{
 const {layout,defaults}=await import('../../assets/v3/global-sticker.mjs')
 const p=layout(300,200,2,{angle:45})
 assert.deepEqual(p,layout(300,200,2,defaults))
 assert.equal(p.left+p.width,300-p.pad)
 assert.equal(p.top,p.pad)
 const vertical=layout(300,200,2,{angle:90})
 assert(Math.abs(vertical.height-2*vertical.width)<1e-6)
})

test('Daily Deal follows product ID, including a TV opt-out and a new model in the same slot',async()=>{
 const {assignment}=await import('../../assets/v3/global-sticker.mjs')
 const config={tv:{angle:45},home:{angle:15},items:{
  today:{scope:'tv',asset:'A',angle:-37,x:80,y:12,scale:34},
  tomorrow:{scope:'tv',asset:null},
  washer:{scope:'home',asset:'B'}
 }}
 assert.equal(assignment(config,'today','tv'),config.items.today)
 assert.equal(assignment(config,'tomorrow','tv').asset,null)
 assert.equal(assignment(config,'other','tv'),config.tv)
 assert.equal(assignment(config,'washer','home'),config.items.washer)
 assert.equal(assignment(config,'washer','tv'),config.tv)
 assert.equal(assignment({},'today','tv'),undefined)
})

test('Deal media contains rotated ink without a classification badge',async()=>{
 const {layout}=await import('../../assets/v3/global-sticker.mjs')
 for(const w of [120,145,210,295]){
  const h=Math.round(w/1.37)
  for(const angle of [-180,-127,-45,0,32,90,179]){
   const box=layout(w,h,1.3,{x:100,y:100,scale:65,angle})
   assert(box.left>=0&&box.top>=0&&box.left+box.width<w&&box.top+box.height<h)
  }
 }
})
