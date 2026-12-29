import {test} from 'node:test';
import assert from 'node:assert/strict';
import cards from '../../assets/v3/product-card.js';

test('public condition follows classification without changing the inventory or warranty',()=>{
  for (const [type,condition,expected] of [
    ['Tivi mới','Còn hàng','Hàng mới'],['Tivi mới',null,'Hàng mới'],
    ['Tivi cũ màn mới','Còn hàng','Màn mới'],['Tivi cũ','Màn hình mới','Màn mới'],
    ['Tivi cũ','Đã kiểm tra','Đã kiểm tra'],['Tivi cũ','Còn hàng ( số lượng : 2 )','Tivi cũ'],
    ['Tivi cũ',null,'Tivi cũ'],['Máy giặt','Mới','Hàng mới'],['Tủ lạnh','Đã qua sử dụng','Đã qua sử dụng'],
    ['Điều hòa','Cần xác nhận',''],['Tủ lạnh','NEEDS_REVIEW',''],['Gia dụng',null,'']
  ]) {
    const product=Object.freeze({type,condition,stock_status:'available'});
    assert.equal(cards.publicConditionFor(product),expected);
    const html=cards.render(product,{href:'/product-detail.html?id=sample'});
    assert.doesNotMatch(html,/Cần xác nhận|NEEDS_REVIEW|Còn hàng/);
    if(expected)assert.ok(html.includes('>'+expected+'<'));
  }
  assert.equal(cards.inventoryNote({condition:'Còn hàng ( số lượng : 2 )'}),'Còn hàng ( số lượng : 2 )');
  assert.equal(cards.warrantyFor({type:'Tivi cũ',condition:'Màn mới'}),'6 tháng');
});
