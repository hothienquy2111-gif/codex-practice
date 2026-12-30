const {test}=require('node:test')
const assert=require('node:assert/strict')
const cards=require('../../assets/v3/product-card.js')
const product={price:'14.199.000',old_price:'16.230.000',price_reference:{kind:'market',checked:new Date().toISOString().slice(0,10)}}
test('all card variants show only the crossed price and badge after the sale price',()=>{
 for(const kind of ['market','store','legacy','list']){
  const price_reference=kind==='legacy'?null:{...product.price_reference,kind}
  for(const type of ['Tivi mới','Tivi cũ','Máy giặt','Tủ lạnh','Điều hòa','Đồ gia dụng']){
   const item={...product,type,price_reference}
   const pair=cards.referenceHtml(item)
   assert.equal(pair.replace(/<[^>]+>/g,''),'16.230.000đ-13%')
   assert.doesNotMatch(pair,/title=|tham chiếu|đối chiếu|giá cũ/i)
   for(const compact of [false,true])assert.ok(cards.render(item,{compact}).includes('14.199.000đ</strong>'+pair))
  }
 }
})
test('internal suggestions stay private and confirmed list prices are not former sales',()=>{
 const draft={price:5700000,suggestion:6490000}
 assert.equal(cards.referenceHtml(draft),'')
 const approved={...draft,old_price:'6.590.000',price_reference:{kind:'list',checked:new Date().toISOString().slice(0,10)}}
 assert.equal(cards.reference(approved).percent,14)
 assert.match(cards.referenceHtml(approved,true),/Giá niêm yết tại Anh Minh/)
 assert.doesNotMatch(cards.referenceHtml(approved,true),/trước đây|thị trường|6\.490\.000/)
})
test('verified reference computes savings against the reference, across categories',()=>{
 for(const type of ['Tivi mới','Tivi cũ','Máy giặt','Tủ lạnh']){
  const item={...product,type}
  assert.equal(cards.reference(item).saving,2031000)
  assert.equal(cards.reference(item).percent,13)
  assert.match(cards.render(item),/<del>16\.230\.000đ<\/del>.*-13%/)
 }
 assert.match(cards.referenceHtml(product,true),/thị trường.*2\.031\.000đ/i)
 assert.match(cards.referenceHtml({...product,price_reference:{...product.price_reference,kind:'store'}},true),/trước đây/)
 assert.equal(cards.reference({...product,price:15000000}).percent,8)
})
test('legacy prices compare without claiming verified market or store history',()=>{
 for(const price_reference of [undefined,null]){
  const item={...product,price_reference}
  assert.equal(cards.reference(item).kind,'legacy')
  assert.match(cards.render(item),/<del>16\.230\.000đ<\/del><span class="am-discount">-13%/)
  assert.doesNotMatch(cards.referenceHtml(item,true),/data-checked|thị trường|Tiết kiệm|trước đây/)
  assert.equal(cards.reference({...item,price:15000000}).percent,8)
  for(const old_price of [null,'','1.10.00',0,14199000,13000000])assert.equal(cards.referenceHtml({...item,old_price}),'')
 }
 assert.equal(cards.reference({price:'3.375.000 đ',oldPrice:'5.499.000'}).percent,39)
})
test('legacy card and detail show the price pair without a caption or tooltip',()=>{
 const item={...product,price_reference:null}
 for(const html of [cards.render(item),cards.render(item,{compact:true}),cards.referenceHtml(item,true)]){
  assert.doesNotMatch(html,/đối chiếu/i)
  assert.ok(html.includes('data-kind="legacy"><span class="am-pair"><del>16.230.000đ</del><span class="am-discount">-13%</span>'))
 }
 assert.match(cards.referenceHtml(item,true),/Chênh lệch 2\.031\.000đ/)
})
test('invalid and expired verified prices never fall back to legacy',()=>{
 for(const old_price of [null,0,-5,'1.100.00',12000000,14199000,'9e9'])
  assert.equal(cards.referenceHtml({...product,old_price}),'')
 for(const price_reference of [{}, {kind:'market',checked:'2020-02-01'}, {kind:'store',checked:'2099-12-31'}])
  assert.doesNotMatch(cards.render({...product,price_reference}),/<del>|am-discount/)
 assert.doesNotMatch(cards.render({...product,price:16229999}),/am-discount/)
})
