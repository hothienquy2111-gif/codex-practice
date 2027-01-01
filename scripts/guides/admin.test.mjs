import assert from 'node:assert/strict';
import test from 'node:test';
import {guideRequestFailure} from '../../assets/guides/admin.mjs';

test('failed Admin verification offers re-verification without overriding authorization',()=>{
 for(const status of [401,403]){
   const result=guideRequestFailure(status);
   assert.equal(result.reverify,true);
   assert.match(result.message,/xác minh lại phiên Admin/i);
 }
});

test('network, service and validation errors do not ask for a new Admin session',()=>{
 for(const [status,message] of [
   [0,/Kiểm tra mạng/],
   [503,/Dịch vụ Cẩm nang/],
   [409,/Slug đã tồn tại/],
 ]){
   const result=guideRequestFailure(status,'Duplicate slug');
   assert.equal(result.reverify,undefined);
   assert.match(result.message,message);
 }
});
