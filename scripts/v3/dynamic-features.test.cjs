const test=require('node:test');
const assert=require('node:assert/strict');
const card=require('../../assets/v3/product-card.js');
const home=require('../../assets/v3/appliances.js');
const tv=(rows,type='Tivi mới')=>({type,specifications:[{group:'Tổng quan',rows:Object.entries(rows).map(([label,value])=>({label,value}))}]});
const labels=p=>card.highlights(p).map(([,text])=>text);
test('importer object and Admin rows use the same priorities',()=>{
  const facts={resolution:'4K',os:'webOS',backlight:'LED',hdr:'HDR10+, HLG'};
  const expected=['4K UHD','webOS','LED','HDR10+'];
  assert.deepEqual(labels(tv(facts)),expected);
  assert.deepEqual(labels({specifications:{Display:facts}}),expected);
  assert.deepEqual(labels({...tv(facts),fullName:'Tivi QLED'}).slice(0,3),['QLED','4K UHD','HDR10+']);
  assert.deepEqual(labels(tv({...facts,panel:'QD-OLED',nativeHz:'165 Hz',hdr:'Dolby Vision IQ',audioFormats:'Dolby Atmos'})),['QD-OLED','165 Hz','Dolby Vision IQ','Dolby Atmos']);
  assert.deepEqual(labels(tv({...facts,vrr:'Có',hdmi:'HDMI 2.1',nativeHz:'240 Hz'})).slice(0,3),['240 Hz','VRR','HDMI 2.1']);
});
test('exclude marketing motion, unsupported claims, editorial keywords and ambiguous rates',()=>{
  const p=tv({'Tần số quét':'144 Hz',motionIndex:'Motion Rate 120',nativeHz:'60 Hz / 120 Hz',hdmi:'3',hdr:'Không hỗ trợ Dolby Vision',vrr:'Không'});
  assert.deepEqual(labels({...p,brand:'Samsung',model:'OLED55',description:'QLED 4K Dolby Atmos',features:['HDR10+']}),[]);
  assert.deepEqual(labels(tv({'Tần số quét thực':'120Hz',nativeHz:'60 Hz'})),[]);
  assert.deepEqual(labels(tv({nativeHz:'Motion Rate 240 Hz'})),[]);
  assert.deepEqual(labels(tv({panel:'Crystal UHD',audioFormats:'DTS Virtual:X'})),['Crystal UHD','DTS Virtual:X']);
});
test('used TV keeps condition and size separate from technology and benefits',()=>{
  const p={...tv({resolution:'Full HD',panel:'LED',os:'VIDAA'},'Tivi cũ'),size:'43 inch',condition:'Màn mới'};
  assert.deepEqual(labels(p),['Full HD','LED']);
  assert.match(card.render(p),/43 inch.*Màn mới.*Full HD.*Bảo hành 6 tháng/);
  assert.doesNotMatch(card.render({...p,condition:'Nguyên bản'}),/Bảo hành 6 tháng/);
});
test('all current TV cards expose only actual features, never a generic placeholder',()=>{
  for(const p of require('../../data/seo/products.current.json').products.filter(p=>/^Tivi /i.test(p.type))){
    const list=labels(p);
    assert.ok(list.length<=4);
    assert.equal(card.render(p).includes('am-highlights'),list.length>0);
    assert.equal(new Set(list).size,list.length);
    assert.doesNotMatch(card.render(p),/path d="undefined"/);
  }
  assert.doesNotMatch(card.render({type:'Tivi mới'}),/am-highlights/);
});
test('appliance facts do not use TV defaults',()=>{
  for(const [subcategory,key,value] of [['tu-lanh','Kiểu tủ','Side by Side'],['may-giat','Kiểu cửa','Cửa trước'],['may-giat','Kiểu cửa','Cửa trên']]){
    const p={...tv({[key]:value},''),subcategory};
    assert.deepEqual(card.highlights(p,home).map(x=>x[1]),[value]);
  }
});
