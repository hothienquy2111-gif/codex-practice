const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const { safeUrl, render } = require('../../assets/v3/product-card.js');
const read = file => fs.readFileSync(path.join(__dirname,'../..',file),'utf8');

test('separate link, contact and media destinations without changing relative URLs', () => {
  for (const path of ['/san-pham/laptop.html','product-detail.html?id=TV','../index.html#tivi-moi','#']) {
    assert.equal(safeUrl(path),path);
  }
  for (const value of ['invalid:demo','//other.invalid/path','https://other.invalid','/\\other.invalid','data:text/plain,example']) {
    assert.equal(safeUrl(value),'');
    assert.equal(safeUrl(value,'image'),'');
  }
  assert.equal(safeUrl('tel:0774111223','contact'),'tel:0774111223');
  assert.equal(safeUrl('tel:0774111223','image'),'');
  assert.equal(safeUrl('https://zalo.me/0774111223','contact'),'https://zalo.me/0774111223');
  assert.equal(safeUrl('https://zalo.me/0774111223','image'),'');
  const markup=render({model:'" <fixture>',image:'invalid:asset',full_name:'Thiết bị <fixture> & TV'},{href:'invalid:link'});
  assert.doesNotMatch(markup, /<fixture>|invalid:|<a /);
  assert.match(markup,/Thiết bị &lt;fixture&gt; &amp; TV/);
});

test('storefront never persists or refreshes auth and never handles URL fragments',()=>{
  let calls=0;
  const window={SUPABASE_URL:'https://fixture.invalid',SUPABASE_ANON_KEY:'fixture',
    supabase:{createClient(_url,_key,{auth}) {
      calls++;
      for(const name of ['persistSession','detectSessionInUrl','autoRefreshToken'])assert.equal(auth[name],false);
      return {};
    }}};
  vm.runInNewContext(read('assets/v3/catalog-client.js'),{window});
  assert.equal(window.AnhMinhSupabase,window.anhMinhSupabase);
  assert.equal(calls,1);
});

test('HTML pins the SDK, restricts scripts and authorizes only the expected inline bootstrap', () => {
  const { createHash } = require('node:crypto');
  const url = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/dist/umd/supabase.js';
  for (const dir of ['.', 'san-pham', 'thuong-hieu', 'tivi']) {
    for (const file of fs.readdirSync(path.join(__dirname, '../..', dir)).filter(f=>f.endsWith('.html'))) {
      const html = read(path.join(dir,file));
      const policies = [...html.matchAll(/http-equiv="Content-Security-Policy" content="([^"]+)"/g)];
      assert.equal(policies.length,1,file);
      const sources = policies[0][1].match(/script-src ([^;]+)/)[1];
      assert.ok(policies[0].index < html.indexOf('<script') || !html.includes('<script'),file);
      const sdk = [...html.matchAll(/<script [^>]*src="https:[^"]+"[^>]*>/g)];
      const expected = ["'self'"];
      if (file === 'product-detail.html') {
        const code = html.match(/<script data-product-indexation-bootstrap>([\s\S]*?)<\/script>/)[1];
        expected.push("'sha256-"+createHash('sha256').update(code.replaceAll('\r','')).digest('base64')+"'");
      }
      if (sdk.length) {
        assert.equal(sdk.length,1,file);
        assert.ok(sdk[0][0].includes('src="'+url+'"'),file);
        assert.match(sdk[0][0],/integrity="sha384-[A-Za-z0-9+/]{64}" crossorigin="anonymous"/,file);
        expected.push(url);
      }
      assert.equal(sources,expected.join(' '),file);
      assert.doesNotMatch(html, /src="\/?supabase-client\.js/,file);
    }
  }
});
