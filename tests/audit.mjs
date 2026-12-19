/**
 * Integration checks against an isolated instance and real Chromium browsers.
 * No letter keys, URLs, passwords or network bodies are written into the report.
 */
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { launch, startServer } from './browser.mjs';
const base = process.cwd();
const dir = path.join(base, 'work', 'audit-'+Date.now());
fs.mkdirSync(dir,{recursive:true});
const report = { at:new Date().toISOString(), platform:os.platform()+' '+os.release(), node:process.version, passed:[], layout:[], scriptErrors:[] };
const metric = (test, observed) => {
  report.passed.push({test,observed});
  fs.writeFileSync(path.join(dir,'audit.json'),JSON.stringify(report,null,2)+'\n');
  console.log('PASS',test);
};
const site = await startServer(base, 8133);
const origin = site.origin;
const envelopes = (section='private') => {
  const db = new DatabaseSync(path.join(site.data,'capsules.sqlite'), {readOnly:true});
  try { return db.prepare('SELECT envelope FROM capsules WHERE demo=?').all(section==='demo'?1:0).map(row=>row.envelope); }
  finally { db.close(); }
};
let chrome, edge;
const makePage = async (browser, opts={}) => {
  const context=await browser.newContext({ viewport:{width:390,height:844},locale:'zh-CN',...opts });
  const p=await context.newPage();
  p.setDefaultTimeout(7000);
  p.on('pageerror',e => report.scriptErrors.push(e.name));
  return p;
};
async function stored(p) {
  return p.evaluate(async()=>({
    localStorage:localStorage.length,
    sessionStorage:sessionStorage.length,
    cookies:document.cookie.length,
    historyState:history.state,
    indexedDB:(await indexedDB.databases()).length,
    webCaches:(await caches.keys()).length,
    workers:(await navigator.serviceWorker.getRegistrations()).length
  }));
}
const empty = {localStorage:0,sessionStorage:0,cookies:0,historyState:null,indexedDB:0,webCaches:0,workers:0};
async function inspectWidth(p, stage, widths=[320,360,390,414,768,820,821,1024,1280,1366,1440,1920]) {
  for(const width of widths) {
    await p.setViewportSize({width,height:width<700?780:850});
    const m=await p.evaluate(()=>{
      const far = [...document.querySelectorAll('button,textarea,input,h1,.letter-body,.paper,.subtitle,.row-editor,.stamp')].filter(el=>{
        const r=el.getBoundingClientRect();
        return r.width>0 && (r.left<-.9 || r.right>innerWidth+.9);
      }).map(e=>e.id||e.className);
      const collide = (a,b)=>{
        const x=document.querySelector(a)?.getBoundingClientRect(), y=document.querySelector(b)?.getBoundingClientRect();
        if(!x || !y || !x.width || !y.width) return false;
        return !(x.left>=y.right||y.left>=x.right||x.top>=y.bottom||y.top>=x.bottom);
      };
      return {width:innerWidth,scrollWidth:document.documentElement.scrollWidth,far,collision:collide('.stamp','.letter-body')||collide('.picture','.letter-body')||collide('#cancel','#privacy')||collide('#back-edit','#save')};
    });
    report.layout.push({stage,...m});
    assert.ok(m.scrollWidth<=m.width && !m.far.length && !m.collision,stage+' '+JSON.stringify(m));
  }
}
async function speak(p, text, btn='#next') { await p.fill('#answer',text);await p.click(btn); }
async function credentials(p,pass) { await p.fill('#pass',pass);await p.fill('#again',pass); }
async function verifyUnlock(p,pass) {
  await p.fill('#unlock-pass',pass);
  await p.click('#unlock');
  await p.waitForSelector('#letter-body');
}
async function verifyLock(p,phrase) {
  await p.waitForSelector('#unlock-pass');
  assert.equal(await p.locator('#letter-body').count(),0);
  assert.ok(!(await p.content()).includes(phrase));
  assert.equal(await p.locator('#unlock-pass').inputValue(),'');
}
const requireCode = async (url,status,options) => { const r=await fetch(url,options); assert.equal(r.status,status); return r; };
try {
  chrome=await launch('chrome');
  edge=await launch('edge');
  report.browsers={chrome:chrome.version(),edge:edge.version()};
  const owner = await makePage(chrome);
  const requests = [], consoleEvents=[];
  owner.on('request',r=>requests.push({method:r.method(),url:r.url(),body:r.postData()||''}));
  owner.on('console',m=>consoleEvents.push(m.text()));
  const marker='蓝纸船733';
  const pass=crypto.randomUUID();
  await owner.goto(origin+'/');
  await owner.waitForSelector('#answer');
  await inspectWidth(owner,'chat');
  await owner.click('#next');
  assert.ok(await owner.isVisible('#error'));
  await speak(owner,marker,'#early');
  await owner.click('#art-window');
  await inspectWidth(owner,'edit-short');
  await owner.click('#preview');
  await inspectWidth(owner,'confirm-short');
  await credentials(owner,pass);
  await owner.press('#again','Enter');
  assert.equal(await owner.locator('#save').count(),1);
  assert.deepEqual(await stored(owner),empty);
  assert.equal(envelopes().length,0);
  await owner.click('#cancel');
  await owner.click('#discard');
  assert.equal(await owner.locator('#answer').inputValue(),'');
  assert.ok(!(await owner.content()).includes(marker));
  await owner.reload();await owner.waitForSelector('#answer');
  const mem=await stored(owner);
  assert.deepEqual(mem,empty);
  assert.ok(![...consoleEvents,...site.logs,JSON.stringify(requests)].join('\n').includes(marker));
  assert.ok(![...consoleEvents,...site.logs,JSON.stringify(requests)].join('\n').includes(pass));
  assert.ok(requests.every(r=>r.method==='GET' && r.url.startsWith(origin) && !r.url.includes('/api/')));
  assert.equal(envelopes().length,0);
  metric('cancel-before-confirmation',{marker,afterCancel:mem,rawContentInLogs:false,apiCalls:0,savedFiles:0});
  await owner.setViewportSize({width:390,height:844});
  await speak(owner,'上周，我陪舅舅跑了11公里。');
  await owner.click('[data-back="0"]');
  await speak(owner,'上周，我陪叔叔跑了11公里。');
  await speak(owner,'更正，是8公里。');
  await speak(owner,'请原样保留“别急，慢慢来”。');
  assert.match(await owner.locator('#letter-body').textContent(), /叔叔跑了8公里/);
  await owner.click('[data-restore="0"]');
  assert.match(await owner.locator('#letter-body').textContent(), /叔叔跑了11公里/);
  await owner.click('[data-suggest="0"]');
  const text='上周，我陪叔叔跑了8公里，途中看到了橙色的树叶。';
  await owner.fill('#line-0',text);
  await owner.fill('#signature','今天的我');
  await owner.click('#art-stars');
  await owner.click('#preview');
  await owner.click('#back-edit');
  assert.equal(await owner.locator('#line-0').inputValue(),text);
  await owner.click('#preview');
  const content=text+'\n别急，慢慢来';
  assert.equal(await owner.locator('#letter-body').textContent(),content);
  await credentials(owner,'123');
  await owner.click('#save');
  assert.ok(await owner.isVisible('#error'));
  await credentials(owner,pass);
  await owner.fill('#again',crypto.randomUUID());
  await owner.click('#save');
  assert.match(await owner.locator('#error').textContent(),/不一致/);
  assert.equal(envelopes().length,0);
  metric('edit-revert-correction-and-confirmation-guards',{final:content,weakRejected:true,mismatchRejected:true,enterDidNotCommit:true});
  // A real server write followed by an intentionally interrupted acknowledgement.
  // A genuine second request is checked for byte-for-byte identity and single storage.
  await credentials(owner,pass);
  let interrupted=false, realResponse=0;
  await owner.route('**/api/c/*',async route=>{
    if (!interrupted && route.request().method()==='POST') {
      interrupted=true;
      realResponse=(await route.fetch()).status();
      return route.abort('connectionreset');
    }
    return route.continue();
  });
  await owner.click('#save');
  await owner.waitForSelector('#retry-save');
  assert.equal(realResponse,201);assert.equal(envelopes().length,1);
  await owner.click('#retry-save');
  const card=await owner.locator('#card-url').inputValue();
  const posts=requests.filter(x=>x.method==='POST');
  assert.equal(posts.length,2);assert.equal(posts[0].body,posts[1].body);
  assert.equal(envelopes().length,1);
  metric('injected-acknowledgement-loss',{firstStatus:realResponse,posts:posts.length,identicalBody:true,envelopesAfterRetry:envelopes().length});
  await inspectWidth(owner,'entry');
  const api=origin+'/api'+new URL(card).pathname;
  const res=await requireCode(api,200);
  const received=await res.json();
  assert.deepEqual(Object.keys(received).sort(),['box','iv','salt','v']);
  const disk=envelopes()[0];
  assert.deepEqual(Object.keys(JSON.parse(disk)).sort(),['box','iv','revoke','salt','v']);
  assert.equal(Buffer.from(received.box,'base64url').length,24592);
  const wire=JSON.stringify(requests);
  for (const secret of [text,'今天的我','别急，慢慢来',pass,'stars']) {
    assert.ok(![wire,disk,JSON.stringify(received),...site.logs,...consoleEvents].join('\n').includes(secret),'Unexpected plaintext');
  }
  assert.equal(res.headers.get('referrer-policy'),'no-referrer');
  assert.match(res.headers.get('cache-control'),/no-store/);
  assert.equal(res.headers.get('access-control-allow-origin'),null);
  const h={'Content-Type':'application/json','Origin':origin};
  await requireCode(api,403,{ method:'DELETE', headers:h, body:JSON.stringify({token:Buffer.alloc(32).toString('base64url')}) });
  await requireCode(api,403,{ method:'DELETE', headers:{...h,Origin:'https://example.invalid'}, body:'{}' });
  await requireCode(api,403,{ method:'DELETE', headers:{'Content-Type':'application/json'}, body:'{}' });
  await requireCode(api,400,{ method:'POST', headers:h, body:JSON.stringify({content:'虚构输入'}) });
  await requireCode(api,409,{ method:'POST', headers:h, body:JSON.stringify({...JSON.parse(disk),salt:Buffer.alloc(16).toString('base64url')}) });
  assert.equal(envelopes()[0],disk);
  for(const endpoint of ['/api/c','/api/list','/preview','/vault/','/tests/fixtures.mjs','/server.mjs','/web/app.mjs','/api'+new URL(card).pathname+'/art',new URL(card).pathname+'/preview']) await requireCode(origin+endpoint,404);
  assert.deepEqual(await stored(owner),empty);
  metric('sealed-envelope-and-access-controls',{ciphertextBytes:24592,returned:['v','salt','iv','box'],plaintextInRequests:false,plaintextInLogs:false,plaintextOnDisk:false,missingAndInvalidDeleteCredentials:403,foreignOrigin:403,rawDataPost:400,replacement:409,staticAndListingRoutes404:9});
  await owner.setViewportSize({width:390,height:844});
  await owner.context().grantPermissions(['clipboard-read','clipboard-write'],{origin});
  await owner.click('#copy-url');
  assert.equal(await owner.evaluate(()=>navigator.clipboard.readText()),card);
  metric('clipboard-entry',{equalsOriginal:true,noPasswordInLink:!card.includes(pass)});
  const guest=await makePage(edge);
  await guest.goto(card);
  await verifyLock(guest,text);
  await inspectWidth(guest,'lock');
  await guest.fill('#unlock-pass',crypto.randomUUID());
  await guest.click('#unlock');
  await guest.waitForSelector('#error:not([hidden])');
  await verifyLock(guest,text);
  await verifyUnlock(guest,pass);
  assert.equal(await guest.locator('#letter-body').textContent(),content);
  assert.equal(await guest.locator('#signature-output').textContent(),'今天的我');
  await inspectWidth(guest,'read');
  await guest.reload();await verifyLock(guest,text);
  await verifyUnlock(guest,pass);
  await guest.goto(origin+'/');
  await guest.goBack();await verifyLock(guest,text);
  await verifyUnlock(guest,pass);
  await guest.keyboard.press('Escape');
  await verifyLock(guest,text);
  assert.deepEqual(await stored(guest),empty);
  metric('cross-browser-and-relock',{newContext:'Edge',firstView:'locked',wrongRejected:true,rightRestoresTextAndSignature:true,refreshLocks:true,browserBackLocks:true,escapeLocks:true});

  const demo=await makePage(chrome);
  await demo.goto(origin+'/');
  await demo.click('#demo');
  assert.match(demo.url(),/\/demo$/);
  await demo.click('#early');
  await demo.click('#preview');
  await credentials(demo,crypto.randomUUID());await demo.click('#save');
  const demoUrl=await demo.locator('#card-url').inputValue();
  const demoApi=origin+'/api'+new URL(demoUrl).pathname;
  assert.equal(envelopes('demo').length,1);
  await requireCode(demoApi,200);
  execFileSync(process.execPath,['server.mjs','--data',path.relative(base,site.data),'--reset-demo'],{windowsHide:true});
  assert.equal(envelopes('demo').length,0);
  assert.equal(envelopes().length,1);
  await requireCode(demoApi,404);await requireCode(api,200);
  metric('demo-only-reset',{demoEnvelopesAfterReset:0,privateEnvelopesAfterReset:1,privateStatus:200,demoStatus:404});
  await verifyUnlock(guest,pass);
  await guest.click('#remove');await guest.click('#dialog-ok');
  await requireCode(api,200);
  await guest.click('#remove');await guest.click('#confirm-delete');await guest.waitForSelector('.gone');
  await requireCode(api,404);
  await owner.reload();await owner.waitForSelector('.gone');
  metric('authenticated-delete',{cancelKept:200,confirmed:404,oldLinkUnavailable:true});
  const longPage=await makePage(chrome,{isMobile:true,hasTouch:true});
  await longPage.goto(origin+'/');
  const longText='一张没寄出去的明信片，'.repeat(110)+'🪁'.repeat(25);
  assert.ok(longText.length<1300);
  await speak(longPage,longText);
  await speak(longPage,'12345'.repeat(240));
  await speak(longPage,'海上的风吹过来，'.repeat(120));
  await longPage.fill('#signature','又一年又一个晴天');
  await longPage.click('#art-window');
  await inspectWidth(longPage,'edit-long',[320,390,768,1024,1366]);
  const expected=await longPage.locator('#letter-body').textContent();
  assert.equal(expected,longText+'\n'+'12345'.repeat(240)+'\n'+'海上的风吹过来，'.repeat(120));
  await longPage.click('#preview');
  await inspectWidth(longPage,'confirm-long',[320,390,768,1024,1366]);
  await longPage.setViewportSize({width:320,height:640});
  const longPass=crypto.randomUUID();
  await credentials(longPage,longPass);
  await longPage.click('#save');
  await longPage.click('#open-lock');
  await verifyUnlock(longPage,longPass);
  assert.equal(await longPage.locator('#letter-body').textContent(),expected);
  await inspectWidth(longPage,'read-long',[320,390,768,1024,1366]);
  await longPage.click('#remove');await longPage.click('#confirm-delete');await longPage.waitForSelector('.gone');
  metric('long-content-and-widths',{utf16Units:expected.length,exactRoundtrip:true,checks:report.layout.length,noOverflow:true,noDetectedOverlap:true,minimumWidth:320});
  const clean=await makePage(chrome);
  await clean.goto(origin+'/');
  await speak(clean,'一只燕子。');
  await clean.click('#skip');
  await speak(clean,'只写“记得天空吗？”不要署名。');
  assert.equal(await clean.locator('#letter-body').textContent(),'记得天空吗？');
  await clean.click('#cancel');await clean.click('#discard');
  await speak(clean,'昨天跑了3公里，今天跑了5公里。');
  await speak(clean,'更正，是7公里。');
  await clean.click('#skip');
  await clean.click('#preview');
  assert.match(await clean.locator('#error').textContent(),/核对/);
  await clean.fill('#line-0','昨天跑了3公里，今天跑了7公里。');
  await clean.fill('#line-1','');
  await clean.check('[data-ack]');
  await clean.click('#preview');
  assert.equal(await clean.locator('#letter-body').textContent(),'昨天跑了3公里，今天跑了7公里。');
  await clean.click('#cancel');await clean.click('#discard');
  const escaped = '<b>纸船</b> "&" &#127;';
  await speak(clean,escaped,'#early');
  assert.equal(await clean.locator('#letter-body').textContent(),escaped);
  assert.equal(await clean.locator('#letter-body b').count(),0);
  assert.equal(envelopes().length,0);
  assert.equal(envelopes('demo').length,0);
  metric('skip-ambiguous-intent-and-plain-text',{skipAsExpected:true,ambiguousChangeRequiresExplicitReview:true,markupRenderedAsText:true});
  assert.equal(report.scriptErrors.length,0);
  report.finishedAt=new Date().toISOString();
  metric('no-script-errors-and-no-residual-records',{scriptErrors:report.scriptErrors.length,remainingPrivate:0,remainingDemo:0});
  console.log('Audit saved',path.relative(base,dir));
} finally {
  if(chrome) await chrome.close();
  if(edge) await edge.close();
  site.server.kill();
}

