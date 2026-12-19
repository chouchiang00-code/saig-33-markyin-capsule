/**
 * Run from the package root. "node tests/walkthrough.mjs --step" pauses on
 * each review screen for an operator, with no fake clock, delays or mock API.
 * Test outputs go to work/walkthrough-* so delivered evidence is not overwritten.
 */
import { createInterface } from 'node:readline/promises';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { launch, startServer } from './browser.mjs';
import { rounds } from './fixtures.mjs';
const stepThrough = process.argv.includes('--step');
const selected = process.argv.indexOf('--round') >= 0 ? process.argv[process.argv.indexOf('--round') + 1] : '';
if (selected && !rounds.some(r=>r.id===selected)) throw new Error('Expected --round A, B or C');
const prompted = stepThrough ? createInterface({ input:process.stdin, output: process.stdout }) : null;
const locationRoot = 'work/walkthrough-' + Date.now();
fs.mkdirSync(locationRoot, { recursive:true });
const save = (n, x) => fs.writeFileSync(path.join(locationRoot,n), JSON.stringify(x,null,2)+'\n');
const local = await startServer(process.cwd(),8133);
let browser;
const metrics = {
  mode:stepThrough?'真实浏览器，逐屏核对后按键继续。文本由脚本填入。无计时模拟。':'真实浏览器自动操作，脚本填入与断言。无计时模拟。',
  startedAt:new Date().toISOString(), origin:local.origin, results:[]
};
const desktop = {width:1440,height:900}, mobile = {width:390,height:844};
const checkURL = (url, origin) => {
  const u=new URL(url);
  assert.equal(u.origin,origin);
  assert.match(u.pathname,/^\/c\/[a-zA-Z0-9_-]{32}$/);
  assert.ok(!u.search && !u.hash);
};
const inspect = async (p,label,n) => {
  const file = path.join(locationRoot,label+'.png');
  const dim = await p.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight}));
  assert.ok(dim.scroll<=dim.width,'Unexpected horizontal scroll on '+label);
  await p.screenshot({path:file,fullPage:true,timeout:30000});
  if (n) fs.copyFileSync(file,path.join(locationRoot,n+'.png'));
  if (stepThrough) {
    fs.copyFileSync(file,'work/current.png');
    const answer = await prompted.question(label+' | '+dim.width+'x'+dim.height+' | [Enter] continue, q abort ');
    if(answer==='q') throw new Error('Operator stopped');
  }
};
function assertLetter(actual, round) {
  assert.equal(actual, round.expected);
  if (round.id==='B') assert.doesNotMatch(actual,/五公里|已经再一起/);
}
function parseNdef(raw) {
  assert.equal(raw[0],0xd1);assert.equal(raw[1],1);assert.equal(raw[2],raw.length-4);
  assert.equal(raw[3],0x55);assert.equal(raw[4],0);
  return raw.subarray(5).toString('utf8');
}
try {
  browser=await launch();
  metrics.browser=browser.version();
  console.log('Writing test output to '+locationRoot);
  for (const round of rounds.filter(r=>!selected||r.id===selected)) {
    const id=round.id, record = id==='B', pass=crypto.randomUUID();
    const ctx=await browser.newContext({viewport:record?desktop:mobile,locale:'zh-CN',acceptDownloads:true,deviceScaleFactor:1});
    const page=await ctx.newPage();
    page.setDefaultTimeout(6000);
    const errors=[], traffic=[];
    page.on('pageerror',e=>errors.push(e.name));
    page.on('request',r=>traffic.push({method:r.method(),url:r.url(),body:r.postData()||''}));
    const openedAt=new Date().toISOString(), t0=performance.now();
    await page.goto(local.origin+'/');
    await page.waitForSelector('#answer');
    const [series,journey]=({A:['sword','before'],B:['phoenix','after'],C:['cup','during']})[id];
    await page.click('#series-'+series);
    await page.click('#journey-'+journey);
    await page.evaluate(()=>Promise.all(document.getAnimations().filter(a=>a.effect?.getTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{}))));
    await inspect(page,id+'-start');
    for(let i=0;i<round.answers.length;i++){
      const phrase=round.answers[i];
      await page.fill('#answer', phrase);
      if(i===2) await inspect(page,id+'-chat',record?'01-对话':null);
      await page.click('#next');
      if(i===0) await inspect(page,id+'-followup');
    }
    assertLetter(await page.locator('#letter-body').textContent(),round);
    await page.click('#art-'+round.art);
    await inspect(page,id+'-edit',record?'02-原句核稿':null);
    assert.equal(await page.locator('#signature').inputValue(),'');
    await page.click('#preview');
    await page.setViewportSize(mobile);
    assertLetter(await page.locator('#letter-body').textContent(),round);
    await inspect(page,id+'-preview',record?'03-图文预览':null);
    assert.equal(traffic.filter(r=>r.method!=='GET'||r.url.includes('/api/')).length,0,'Pre-confirmation traffic');
    await page.fill('#pass',pass);await page.fill('#again',pass);
    const confirmedAt=new Date().toISOString();
    await page.click('#save');
    const url=await page.locator('#card-url').inputValue();
    const ms=Math.round(performance.now()-t0);
    const readyAt=new Date().toISOString();
    checkURL(url,local.origin);
    console.log(id+' saved '+ms+' ms');
    const result={id,answers:round.answers,expected:round.expected,openedAt,confirmedAt,readyAt,ms,within180s:ms<=180000,uiTimer:await page.locator('#sealed-time').textContent(),selected:round.art};
    metrics.results.push(result);
    result.series=series;
    result.journey=journey;
    save('timing.json',metrics);
    if(record) await page.setViewportSize(desktop);
    await inspect(page,id+'-saved',record?'04-私密保存与NFC入口':null);
    const [download]=await Promise.all([page.waitForEvent('download'),page.click('#ndef')]);
    const file = await download.path();
    const raw=fs.readFileSync(file);
    assert.equal(parseNdef(raw),url);
    result.ndefBytes=raw.length;result.ndefMatchesURL=true;
    const guest=await browser.newContext({viewport:mobile,locale:'zh-CN'});
    const viewer=await guest.newPage();
    viewer.setDefaultTimeout(6000);
    await viewer.goto(url);
    await viewer.waitForSelector('#unlock-pass');
    assert.ok(!(await viewer.locator('body').innerText()).includes(round.expected));
    await viewer.fill('#unlock-pass',crypto.randomUUID());
    await viewer.click('#unlock');
    await viewer.waitForSelector('#error:not([hidden])');
    assert.match(await viewer.locator('#error').textContent(),/口令不正确/);
    await inspect(viewer,id+'-locked',record?'05-卡片锁定入口':null);
    result.wrongPasswordDenied=true;
    await viewer.fill('#unlock-pass',pass);await viewer.click('#unlock');
    result.actual=await viewer.locator('#letter-body').textContent();
    assertLetter(result.actual,round);
    assert.equal(await viewer.locator('#signature-output').isVisible(),false);
    result.unsigned=true;
    assert.equal(await viewer.locator('.picture > svg.illustration').getAttribute('aria-label'),'原创插画 · '+({stars:'星夜来信',river:'江岸落日',window:'窗前薄荷'})[round.art]);
    assert.equal(await viewer.locator('#selected-series').textContent(),({sword:'遥遥领先',phoenix:'凤求凰',cup:'微醺'})[series]);
    assert.equal(await viewer.locator('#selected-journey').textContent(),({before:'行前心愿',during:'馆中一刻',after:'行后留印'})[journey]);
    result.seriesAndJourneyPreserved=true;
    result.imagePreserved=true;
    await viewer.click('#relock');
    await viewer.waitForSelector('#unlock-pass');
    assert.equal(await viewer.locator('#letter-body').count(),0);
    await page.click('#open-lock');
    await page.fill('#unlock-pass',pass);await page.click('#unlock');
    await page.click('#remove');await page.click('#confirm-delete');
    await page.waitForSelector('.gone');
    await viewer.reload();
    await viewer.waitForSelector('.gone');
    result.deleted=true;
    assert.ok(!traffic.some(r=>!r.url.startsWith(local.origin)));
    for (const phrase of [...round.answers,pass]) assert.ok(!JSON.stringify(traffic).includes(phrase));
    assert.equal(errors.length,0);
    result.noExternalRequests=true;
    result.noPlaintextInRequests=true;
    result.writes=traffic.filter(r=>r.method==='POST').length;
    assert.equal(result.writes,1);
    await ctx.close(); await guest.close();
    save('timing.json',metrics);
    console.log(id+' verified');
  }
  metrics.finishedAt=new Date().toISOString();
  save('timing.json',metrics);
  console.log('Finished '+locationRoot);
  assert.ok(metrics.results.every(r=>r.within180s));
} finally {
  prompted?.close();
  if(browser)await browser.close();
  local.server.kill();
}

