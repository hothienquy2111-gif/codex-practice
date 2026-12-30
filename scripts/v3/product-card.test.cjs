const test = require('node:test');
const assert = require('node:assert/strict');
const { render, priceAmount, warrantyFor } = require('../../assets/v3/product-card.js');

test('used TV warranty requires explicit new screen confirmation', () => {
  assert.equal(warrantyFor({ type:'Tivi mới' }), '2 năm');
  assert.equal(warrantyFor({ type:'Tivi cũ', condition:'Màn mới' }), '6 tháng');
  for (const warranty of ['6 tháng','2 năm']) {
    assert.equal(warrantyFor({ type:'Tivi cũ', condition:'Còn hàng', warranty }), 'Xác nhận theo từng máy');
  }
});

test('prices accept Vietnamese groups without repairing malformed source values', () => {
  assert.equal(priceAmount('10.600.000đ'), 10600000);
  assert.equal(priceAmount('11.640.00'), null);
  assert.equal(priceAmount(''), null);
  assert.doesNotMatch(render({ type:'Tivi cũ', price:'11.640.00', oldPrice:'14.490.000' }), /class="am-discount"/);
});

test('used discount requires a valid higher reference price', () => {
  assert.match(render({ type:'Tivi cũ', price:'8.000.000', oldPrice:'10.000.000', price_reference:{kind:'store',checked:new Date().toISOString().slice(0,10)} }), /-20%/);
  assert.doesNotMatch(render({ type:'Tivi cũ', price:'8.000.000', oldPrice:'7.000.000' }), /<del>/);
});

test('new benefits respect product exceptions and are not shown for used TVs', () => {
  const newCard = render({ type:'Tivi mới', warranty:'6 tháng' });
  assert.match(newCard, /Bảo hành 6 tháng/);
  assert.match(newCard, /Giao hàng tận nơi/);
  assert.doesNotMatch(render({ type:'Tivi cũ' }), /class="am-mini-benefits"/);
  assert.doesNotMatch(render({ type:'Tivi mới' }, {compact:true}), /class="am-mini-benefits"/);
});

test('escaped text and unsafe links cannot introduce executable markup', () => {
  const html = render({ name:'<svg onload=foo>', image:'javascript:alert(1)' }, {href:'javascript:alert(1)'});
  assert.match(html, /&lt;svg onload=foo&gt;/);
  assert.doesNotMatch(html, /<svg onload=foo>|javascript:/);
});
