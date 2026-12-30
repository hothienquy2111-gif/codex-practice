const test = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {resolve} = require('node:path');
const vm = require('node:vm');
const source = file => readFileSync(resolve(__dirname, '../..', file), 'utf8');
const storefront = source('script.js');

test('legacy fixtures cannot publish into browser globals, even with the old opt-in flag', () => {
  const window = {ENABLE_DEMO_PRODUCTS:true};
  vm.runInNewContext(source('products.js'), {window});
  assert.deepEqual(Object.keys(window), ['ENABLE_DEMO_PRODUCTS']);
  for (const file of ['script.js','chatbot.js','v2-showcase.js','assets/v3/home-catalog.js']) {
    assert.doesNotMatch(source(file), /\b(V2Products|demoProducts|TET2027_CAMPAIGN_PREVIEW_IDS|FEATURED_BOX_PREVIEW_KEY)\b/);
  }
});

test('only explicitly published rows enter the public catalog', () => {
  const start = storefront.indexOf('const isPublishedRow =');
  const end = storefront.indexOf('const publishProductsForChatbot', start);
  assert(start >= 0 && end > start);
  const visible = vm.runInNewContext(storefront.slice(start, end) + '\nisPublishedRow');
  const product = {id:'example',is_active:true};
  assert(visible(product));
  for (const patch of [{id:''},{is_active:false},{is_active:undefined},{is_active:'true'},
    {is_hidden:true},{is_draft:true},{is_demo:true},{test_only:true},{is_test:true},
    {source:'mock'},{source:'fixture'},{status:'TEST_ONLY'},{visibility:'private'},{stock_status:'sold'}]) {
    assert.equal(visible({...product,...patch}),false);
  }
});

test('registry supplies logos only; brands must be present in this section', () => {
  const start = storefront.indexOf('const catalogBrands =');
  const end = storefront.indexOf('const renderBrandPanel', start);
  assert(start >= 0 && end > start);
  const logos = [{name:'Known',logo:'brand.png'},{name:'Absent'}];
  const brands = vm.runInNewContext(storefront.slice(start,end) + '\ncatalogBrands', {
    BRAND_DATA:logos, normalizeBrand:value=>value.trim().toLowerCase()
  });
  assert.equal(brands([]).length,0);
  const items = brands([{brand:'Other'},{brand:' known '},{brand:'OTHER'},{brand:''}]);
  assert.equal(items[0],logos[0]);
  assert.deepEqual(Array.from(items,b=>b.name),['Known','OTHER']);
});
