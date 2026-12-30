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
