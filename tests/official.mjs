/**
 * Offline integration test. External navigations are intercepted before they
 * leave the test browser. Live read-only website checks are documented apart.
 * Requires Playwright, jsqr@1.4.0 and pngjs@7.0.0 for testing only.
 */
import {createRequire} from 'node:module';
import path from 'node:path';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {launch,startServer} from './browser.mjs';
const req=createRequire(import.meta.url);
const dependency=(name)=>req(process.env.MARK_DEV_DEPS?path.join(process.env.MARK_DEV_DEPS,name):name);
const jsQR=dependency('jsqr'), {PNG}=dependency('pngjs');
const proof={at:new Date().toISOString(),mode:'Chrome 本地应用。外链通过路由拦截检查浏览器实际将发出的导航，不访问外网。官网可达性另见 official-public.json。',checks:[]};
const pass=(name,details={})=>{console.log('PASS',name);proof.checks.push({name,...details});};
const service=await startServer();
let browser;
try{
  browser=await launch();
  proof.browser=browser.version();
  const context=await browser.newContext({viewport:{width:390,height:844},acceptDownloads:true,locale:'zh-CN',serviceWorkers:'block'});
  const page=await context.newPage();
  page.setDefaultTimeout(6000);
  let allowed=false;
  const outbound=[],local=[],errors=[],guestErrors=[];
  page.on('pageerror',e=>errors.push(e.name));
  await context.route('**/*',async route=>{
    const req=route.request();
    const url=new URL(req.url());
    if(url.origin===service.origin) {
      local.push({url:req.url(),method:req.method(),body:req.postData()||''});
      return route.continue();
    }
    const headers=await req.allHeaders();
    outbound.push({url:req.url(),method:req.method(),navigation:req.isNavigationRequest(),allowed,referrer:headers.referer||'',origin:headers.origin||'',cookie:headers.cookie||''});
    return route.abort();
  });
  await page.goto(service.origin);
  await page.waitForSelector('#answer');
  for(const selector of ['#official-home','#official-products','#card-guide','#answer']) {
    const box=await page.locator(selector).boundingBox();
    assert.ok(box && box.y>=0 && box.y<844);
  }
  pass('mobile-first-screen',{viewport:[390,844]});
  const marker='我在展柜前听到一阵很轻的钟声。';
  const author='听钟的人';
  const phrase=crypto.randomUUID();
  await page.fill('#answer',marker);
  const prompts=new Set();
  for (const series of ['phoenix','cup','sword']) for(const journey of ['after','before','during']) {
    await page.click('#series-'+series);
    await page.click('#journey-'+journey);
    assert.equal(await page.inputValue('#answer'),marker);
    assert.equal(await page.getAttribute('#series-'+series,'aria-pressed'),'true');
    assert.equal(await page.getAttribute('#journey-'+journey,'aria-pressed'),'true');
    prompts.add(await page.innerText('#prompt'));
  }
  assert.equal(prompts.size,9);
  pass('nine-distinct-guides-preserve-input',{prompts:[...prompts]});
  await page.click('#card-guide');
  assert.match(await page.innerText('dialog'),/防伪查询/);
  assert.match(await page.innerText('dialog'),/不改写/);
  await page.click('#dialog-ok');
  await page.click('#next');
  for(const value of ['铜绿像水面一样亮。','请保留“别忘了听一听。”']) {
    await page.fill('#answer',value);
    await page.click('#next');
  }
  const actual=await page.textContent('#letter-body');
  assert.equal(await page.innerText('#selected-series'),'遥遥领先');
  assert.equal(await page.innerText('#selected-journey'),'馆中一刻');
  await page.fill('#signature',author);
  await page.click('#series-cup');
  await page.click('#art-stars');
  assert.equal(await page.inputValue('#signature'),author);
  await page.click('#preview');
  assert.equal(await page.innerText('#selected-series'),'微醺');
  assert.equal(await page.innerText('#selected-journey'),'馆中一刻');
  assert.equal(await page.textContent('#letter-body'),actual);
  assert.ok(!local.some(r=>r.method!=='GET'||r.url.includes('/api/')));
  pass('catalog-edit-confirm-no-writes');
  await page.fill('#pass',phrase);await page.fill('#again',phrase);await page.click('#save');
  const url=await page.inputValue('#card-url');
  assert.match(new URL(url).pathname,/^\/c\/[a-zA-Z0-9_-]{32}$/);
  assert.equal(new URL(url).origin,service.origin);
  assert.equal(await page.getAttribute('#carrier-official','aria-pressed'),'true');
  assert.match(await page.innerText('#carrier-hint'),/不覆盖/);
  assert.equal(await page.locator('#nfc').count(),0);
  await page.click('#carrier-blank');
  assert.match(await page.innerText('#carrier-hint'),/空白标签/);
  assert.equal(await page.locator('#nfc').count(),0);
  await page.click('#nfc-help');
  assert.match(await page.innerText('dialog'),/空白/);
  await page.click('#dialog-ok');
  await page.click('#carrier-official');
  pass('card-protection-and-blank-tag-guidance',{hardware:'未验证，桌面回环地址无写卡按钮'});
  const download=async id=>{
    const [file]=await Promise.all([page.waitForEvent('download'),page.click(id)]);
    return fs.readFileSync(await file.path());
  };
  await page.click('#sleeve');
  const img=PNG.sync.read(await download('#download-sleeve'));
  const scan=jsQR(new Uint8ClampedArray(img.data),img.width,img.height);
  assert.ok(scan && scan.data===url,'Decoded QR should contain only the locked URL');
  assert.equal(img.width,1200);assert.equal(img.height,760);
  pass('qr-png-decoded',{decoder:'jsQR 1.4.0',size:[img.width,img.height],exactURL:true});
  const ndef=await download('#ndef');
  assert.deepEqual([...ndef.subarray(0,5)],[0xd1,1,ndef.length-4,0x55,0]);
  assert.ok(ndef.subarray(5).toString('utf8')===url);
  pass('ndef-and-qr-same-locked-url',{ndefBytes:ndef.length});
  const guest=await context.newPage();
  guest.on('pageerror',e=>guestErrors.push(e.name));
  await guest.goto(scan.data);await guest.waitForSelector('#unlock-pass');
  for(const secret of [marker,author,'微醺','馆中一刻']) assert.ok(!(await guest.innerText('body')).includes(secret));
  await guest.fill('#unlock-pass',crypto.randomUUID());await guest.click('#unlock');
  await guest.waitForSelector('#error:not([hidden])');
  await guest.fill('#unlock-pass',phrase);await guest.click('#unlock');
  assert.equal(await guest.textContent('#letter-body'),actual);
  assert.equal(await guest.innerText('#signature-output'),author);
  assert.equal(await guest.innerText('#selected-series'),'微醺');
  assert.equal(await guest.innerText('#selected-journey'),'馆中一刻');
  assert.match(await guest.getAttribute('.picture > svg.illustration','aria-label'),/星夜来信/);
  await guest.click('#relock');await guest.waitForSelector('#unlock-pass');
  pass('decoded-qr-opens-lock-and-recovers-edited-metadata');
  assert.equal(outbound.length,0);
  assert.equal(local.filter(r=>r.method==='POST').length,1);
  for(const value of [marker,phrase,author,'微醺','馆中一刻']) assert.ok(!JSON.stringify(local).includes(value));
  pass('ordinary-flow-zero-third-party-requests',{external:outbound.length,saveCount:1});
  const inspectLink=async (selector,path)=>{
    const el=page.locator(selector);
    const href='https://www.markyin.com'+path;
    assert.equal(await el.getAttribute('href'),href);
    assert.equal(await el.getAttribute('target'),'_blank');
    assert.equal(await el.getAttribute('referrerpolicy'),'no-referrer');
    assert.match(await el.getAttribute('rel'),/noopener noreferrer/);
    const count=outbound.length;
    allowed=true;
    const [tab]=await Promise.all([context.waitForEvent('page',{timeout:6000}),el.click()]);
    assert.equal(await tab.evaluate(()=>window.opener===null),true);
    await tab.close();allowed=false;
    assert.equal(outbound.length,count+1);
    assert.deepEqual(outbound.at(-1),{url:href,method:'GET',navigation:true,allowed:true,referrer:'',origin:'',cookie:''});
    assert.ok(page.url()===url);
  };
  await inspectLink('#official-home','/home');
  await inspectLink('#official-products','/showProduct');
  await inspectLink('#official-check','/home');
  await page.click('#card-guide');
  await inspectLink('#guide-home','/home');
  await inspectLink('#guide-products','/showProduct');
  await inspectLink('#guide-privacy','/museum/muse_privacy.html');
  await inspectLink('#guide-agreement','/museum/muse_userinfo.html');
  await page.click('#dialog-ok');
  pass('explicit-website-clicks-only-no-locator-or-referrer',{interceptedBeforeNetwork:outbound.length,offSiteRequestsSent:0,checks:outbound});
  await guest.fill('#unlock-pass',phrase);await guest.click('#unlock');
  await guest.click('#remove');await guest.click('#confirm-delete');
  await guest.waitForSelector('.gone');await page.reload();await page.waitForSelector('.gone');
  assert.equal(errors.length+guestErrors.length,0);
  pass('delete-invalidates-entry');
  proof.finishedAt=new Date().toISOString();
  const target='work/official-check-'+Date.now()+'.json';
  fs.writeFileSync(target,JSON.stringify(proof,null,2)+'\n');console.log(target);
}finally{await browser?.close();service.server.kill()}
