// node .github/qa/admin-session.cjs <sdk-file> <playwright-module> [chrome-path]
const fs = require('node:fs');
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require(process.argv[3] || 'playwright');
// Virtual origins: every request is fulfilled locally, never continued.
const origin = 'https://www.anhminhstore.io.vn';
const project = 'urmpvtwmjsdptvhuains.supabase.co';
const user = { id: 'local-fixture', email: 'test@example.invalid', app_metadata: {}, user_metadata: {}, factors: [] };
const dash = '[data-admin-dashboard]:not([hidden])';
const login = '[data-admin-login]:not([hidden])';
const pin = '[data-admin-pin]:not([hidden])';
const notice = '[data-session-notice]:not([hidden])';
const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');

async function main() {
  const browser = await chromium.launch({ executablePath: process.argv[4] });
  try {
    const page = await browser.newPage();
    const errors = [];
    let factorsCreated = 0, approvals = 0;
    let role = 'admin', verified = false, userStatus = 200, profileStatus = 200;
    let logout = 0, refresh = 0, signIn = 0, status = 200, logoutOffline = false;
    page.setDefaultTimeout(5500);
    page.on('pageerror', e => errors.push(e.name));
    await page.route('**/*', async route => {
      const req = route.request(), u = new URL(req.url());
      const p = u.pathname;
      const js = body => route.fulfill({ contentType: 'application/javascript', body });
      if (u.hostname === 'cdn.jsdelivr.net') return js(fs.readFileSync(process.argv[2]));
      if (u.origin === origin) {
        if (p === '/supabase-config.js') return js("window.SUPABASE_URL='https://"+project+"';window.SUPABASE_ANON_KEY='public-test-fixture'");
        const file = path.resolve('.' + p);
        if (file.startsWith(process.cwd() + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()) return route.fulfill({ path: file });
        return route.fulfill({ status: 404, body: '' });
      }
      if (u.hostname !== project) return route.abort();
      const reply = (json, status = 200) => route.fulfill({ status, json, headers: { 'Access-Control-Allow-Origin': '*' } });
      if (p === '/auth/v1/factors') factorsCreated++;
      if (p === '/auth/v1/factors/fixture/challenge') return reply({ id:'challenge' });
      if (p.endsWith('/product-import-v1') && /approve|publish/.test(req.postData() || '')) approvals++;
      if (p === '/auth/v1/token' || p === '/auth/v1/factors/fixture/verify') {
        if (u.searchParams.get('grant_type') === 'refresh_token') refresh++;
        else if (p === '/auth/v1/token') signIn++;
        const exp = Math.floor(Date.now()/1000)+3600;
        const token = [encode({alg:'HS256',typ:'JWT'}),encode({exp,sub:user.id,session_id:'local',aal:'aal1'}),encode('test')].join('.');
        return reply({ user, access_token:token, refresh_token:'fixture', expires_in:3600, expires_at:exp, token_type:'bearer' });
      }
      if (p === '/auth/v1/logout') { logout++; return logoutOffline ? route.abort() : reply({}); }
      if (p === '/auth/v1/user') return reply(userStatus === 200 ? user : {message:'invalid'},userStatus);
      if (p === '/rest/v1/profiles') return reply(profileStatus === 200 ? [{role}] : {message:'unavailable'}, profileStatus);
      if (p.endsWith('/verify-admin-pin')) {
        const {action} = req.postDataJSON();
        if (action === 'verify') verified = true;
        if (action === 'revoke') verified = false;
        return reply({ok:true,verified},status);
      }
      if (p.endsWith('/global-sticker')) return reply({items:{},rows:[],total:0,scopes:{tv:{},home:{}}});
      return reply([]);
    });
    await page.addInitScript(() => {
      window.loginShown = false;
      new MutationObserver(()=>{
        if(document.querySelector('[data-admin-login]:not([hidden])'))window.loginShown=true;
      }).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden']});
    });
    const wait = selector => page.waitForSelector(selector,{state:'attached'});
    const submitPin = async () => {
      await wait(pin);
      await page.locator('[data-pin-form] input').first().fill('000000');
      await page.click('[data-pin-button]');
      await wait(dash);
    };
    const sign = async () => {
      await wait(login);
      await page.fill('[name=email]','test@example.invalid');
      await page.fill('[name=password]','local-test-only');
      await page.click('[data-login-button]');
      await submitPin();
    };
    await page.goto(origin+'/admin.html');
    await sign();
    await page.click('[data-admin-tab=stickers]');
    await page.reload();
    await wait(dash);
    const tab = () => page.locator('[data-admin-tab][aria-selected=true]').getAttribute('data-admin-tab');
    console.log('reload',await tab(),'login visible during restore:',await page.evaluate(()=>window.loginShown));
    if (process.argv.includes('--before')) {
      profileStatus=503;
      await page.reload();
      await page.waitForTimeout(5000);
      console.log('profile 503:',{logout,login:await page.locator(login).count(),errors});
      return;
    }
    for (const mode of ['F5','Ctrl+R','Ctrl+F5']) {
      if (mode==='Ctrl+F5') {
        const session=await page.context().newCDPSession(page);
        await Promise.all([page.waitForNavigation(),session.send('Page.reload',{ignoreCache:true})]);
        await session.detach();
      } else await page.reload();
      await wait(dash);
      await wait('.gsm-picker');
      assert.equal(await tab(),'stickers');
      assert.equal(await page.evaluate(()=>window.loginShown),false);
    }
    assert.equal(signIn,1);
    console.log('reload, hard reload, tab and no flash OK');
    profileStatus=503;
    await page.reload();
    await wait(notice+' button');
    assert.equal(logout,0);
    assert.equal(await page.locator(dash).count(),0);
    profileStatus=200;
    await page.evaluate(()=>window.dispatchEvent(new Event('online')));
    await wait(dash);
    await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));
    await page.waitForTimeout(500);
    await wait(dash);
    assert.equal(logout,0);
    status=503;
    await page.reload();
    await wait(notice+' button');
    status=200;
    await page.click(notice+' button');
    await wait(dash);
    await page.evaluate(()=>window.anhMinhSupabase.client.auth.refreshSession().then(()=>true));
    await page.waitForTimeout(400);
    assert.equal(refresh,1);
    await wait(dash);
    console.log('retry, BFCache recheck, token refresh OK');
    verified=false;
    await page.reload();
    await wait(pin);
    await submitPin();
    await page.click('[data-admin-tab=ai-import]');
    await page.reload();
    await wait(dash);
    assert.equal(await tab(),'ai-import');
    await page.getByText('Đăng ký Authenticator',{exact:true}).first().waitFor();
    user.factors = [{id:'fixture',status:'verified',factor_type:'totp'}];
    await page.reload();
    await wait('#ai-authenticator[data-state=registered]');
    await page.click('#ai-authenticator [data-start]');
    await page.fill('#ai-authenticator input','000000');
    await page.click('#ai-authenticator [data-confirm]');
    await wait('#ai-authenticator[data-state=verified]');
    assert.equal(factorsCreated,0);
    assert.equal(approvals,0);
    assert.equal(await page.inputValue('#ai-authenticator input'),'');
    await page.click('[data-logout-button]');
    await wait(login);
    await page.reload();
    await wait(login);
    assert.equal(verified,false);
    console.log('PIN expiry, MFA panel, logout OK');
    await sign();
    role='user';
    await page.reload();
    await wait(login);
    role='admin';
    await sign();
    userStatus=401;
    await page.reload();
    await wait(login);
    userStatus=200;
    await page.evaluate(()=>{sessionStorage.setItem('am-admin-tab','stickers');sessionStorage.setItem('am-admin-activity',String(Date.now()))});
    await page.reload();
    await wait(login);
    console.log('role, revoked user and browser-only state OK');
    await sign();
    const activity = () => page.evaluate(()=>sessionStorage.getItem('am-admin-activity'));
    const previous = await activity();
    for (const keys of ['Control+r','Control+F5','Meta+r','F5']) {
      await page.keyboard.press(keys);
      assert.equal(await activity(),previous,'Reload keys must not extend idle time');
    }
    await page.evaluate(()=>sessionStorage.setItem('am-admin-activity',String(Date.now()-13*60000)));
    await page.reload();
    await wait(dash);
    await page.waitForFunction(()=>document.querySelector('[data-admin-message]').textContent.includes('sắp hết hạn'));
    await page.evaluate(()=>sessionStorage.setItem('am-admin-activity',String(Date.now()-16*60000)));
    await page.reload();
    await wait(login);
    assert.equal(await page.locator(dash).count(),0);
    assert.deepEqual(errors,[]);
    console.log('idle warning and expiry across reload OK');
    await page.waitForTimeout(300);
    await sign();
    await page.evaluate(()=>window.dispatchEvent(new Event('offline')));
    await wait(notice+' button');
    await page.evaluate(()=>window.dispatchEvent(new Event('online')));
    await wait(dash);
    logoutOffline=true;
    await page.click('[data-logout-button]');
    await page.waitForFunction(()=>!sessionStorage.getItem('anh-minh-admin-auth-session'));
    await page.reload();
    await wait(login);
    assert.deepEqual(errors,[]);
    console.log('offline lock, reconnect and failed network logout OK');
  } finally { await browser.close(); }
}
main().catch(e=>{console.error(e.name,e.stack.split('\n').filter(line=>line.includes('admin-session.cjs:')).slice(-3),e.message.split('\n')[0].slice(0,110));process.exitCode=1});
