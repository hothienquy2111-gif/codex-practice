const {test} = require('node:test');
const assert = require('node:assert/strict');
const H = globalThis.AMAppliances = require('../../assets/v3/appliances.js');
const cards = globalThis.AnhMinhCard = require('../../assets/v3/product-card.js');
const make=(id,subcategory,rows,brand='LG')=>({
  id,brand,model:id,subcategory,category:'san-pham-gia-dinh',is_active:true,
  specifications:[{group:'Tổng quan',rows:Object.entries(rows).map(([label,value])=>({label,value}))}]
});
const washer=make('W10','may-giat',{'Khối lượng':'60 kg','Khối lượng giặt':'10 kg'});
const fridge=make('F300','tu-lanh',{'Dung tích tổng':'440 lít','Dung tích sử dụng':'300 L'});
const ac=make('AC12','dieu-hoa',{'Công suất làm lạnh':'12.000 BTU/h (1.5 HP)'});
const rows=[washer,fridge,ac];
test('use the primary measurement, never mass, total volume or inferred HP',()=>{
  assert.deepEqual(rows.map(p=>H.info(p).amount),[10,300,12000]);
  assert.equal(H.quantity('1,5 HP','BTU'),0);
  assert.equal(H.quantity('9,5 kg','kg'),9.5);
  assert.equal(H.quantity('9000 BTU','kg'),0);
  assert.equal(H.info(make('F','tu-lanh',{'Dung tích tổng':'440 lít'})).metric,'');
  assert.equal(H.info(make('W','may-giat',{'Khối lượng':'60 kg'})).metric,'');
});
test('three independent filters intersect',()=>{
  const set=[...rows,{...washer,brand:'TQuy'}].map(H.info);
  assert.equal(H.select(set,{brand:'LG',type:'Máy giặt',metric:'10 kg'}).length,1);
  assert.equal(H.select(set,{brand:'LG',type:'Tủ lạnh',metric:'10 kg'}).length,0);
  assert.equal(H.select(set,{brand:'TQUY'})[0].type,'Máy giặt');
});
test('separate dryer, freezer and combination appliances without new DB keys',()=>{
  const other=(kind,m)=>H.info(make('D','do-gia-dung',{'Loại sản phẩm':kind,...m}));
  assert.equal(other('Máy sấy',{'Khối lượng sấy':'8 kg'}).metric,'8 kg');
  assert.equal(other('Tủ đông',{'Dung tích sử dụng':'250 L'}).metric,'250 lít');
  assert.equal(other('Khác',{}).metric,'');
  const combo=H.info(make('C','may-giat',{'Khối lượng giặt':'11 kg','Khối lượng sấy':'7 kg'}));
  assert.equal(combo.type,'Máy giặt sấy');
  assert.equal(combo.metric,'11 kg');
  assert.equal(H.groupKey(combo.type),'may-giat');
});
test('recommendations exclude other types, current and inactive; prefer closest metric',()=>{
  const near=make('W11','may-giat',{'Khối lượng giặt':'11 kg'},'TQuy');
  const far=make('W16','may-giat',{'Khối lượng giặt':'16 kg'});
  assert.deepEqual(H.related(washer,[...rows,far,near,{...washer,id:'H',is_active:false}]).map(x=>x.id),['W11','W16']);
});
test('home card retains price, condition and unknown brand, never the TV policy',()=>{
  const markup=cards.render({...washer,price:'6.920.000',brand:'TQuy',warranty:'24 tháng',condition:'Hàng mới'});
  assert.match(markup,/6\.920\.000đ/);
  assert.match(markup,/Hàng mới/);
  assert.match(markup,/TQUY/i);
  assert.doesNotMatch(markup,/bảo hành|24 tháng|Tivi/i);
  assert.equal(cards.warrantyFor({type:'Tivi mới'}),'2 năm');
});
test('chat filters by units and type; no private inventory or invented warranty',()=>{
  assert.match(H.query('Điều hòa 12.000 BTU',rows),/AC12/);
  assert.match(H.query('Tủ lạnh LG khoảng 300 lít',rows),/F300/);
  assert.match(H.query('Máy giặt LG 10 kg',rows),/W10/);
  assert.doesNotMatch(H.query('Máy giặt 10 kg',[{...washer,isActive:false}]),/W10/);
  assert.doesNotMatch(H.query('bảo hành máy giặt',rows),/tháng|năm/);
  assert.equal(H.query('Tivi 55 inch',rows),null);
});
