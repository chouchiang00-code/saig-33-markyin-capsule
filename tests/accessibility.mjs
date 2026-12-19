/** Optional, separate check. Supply an installed axe-core file or npm install axe-core locally. */
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { launch, startServer } from './browser.mjs';
const require=createRequire(import.meta.url);
const file = process.argv[2] || require.resolve('axe-core/axe.min.js');
const source = fs.readFileSync(file,'utf8');
const out='work/accessibility-'+Date.now()+'.json';
const site=await startServer(process.cwd(),8133);
let browser;
const tags=['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa'];
try {
  browser=await launch();
  const page=await browser.newPage({locale:'zh-CN'});
  page.setDefaultTimeout(6000);
  await page.goto(site.origin+'/');
  await page.waitForSelector('#answer');
  await page.evaluate(source);
  const report={at:new Date().toISOString(),browser:browser.version(),axe:await page.evaluate(()=>window.axe.version),tags,states:[]};
  async function check(label) {
    for (const width of [390,1440]) {
      await page.setViewportSize({width,height:870});
      const stats=await page.evaluate(async tags=>{
        const x=await window.axe.run(document,{ runOnly:{type:'tag',values:tags}});
        return {passes:x.passes.length,manualReview:x.incomplete.map(v=>v.id),violations:x.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>[n.target.join(' '),n.failureSummary])}))};
      },tags);
      console.log(label,width,stats.violations.length,JSON.stringify(stats.violations));
      report.states.push({label,width,...stats});
      fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');
    }
  }
  await check('chat');
  await page.fill('#answer','小纸船停在了桥边。');await page.click('#next');
  await page.fill('#answer','想继续画画。');await page.click('#next');
  await page.fill('#answer','去看一次日出。');await page.click('#next');
  await check('edit');
  await page.click('#preview');
  await check('confirm');
  const phrase=crypto.randomUUID();
  await page.fill('#pass',phrase);await page.fill('#again',phrase);await page.click('#save');
  await page.waitForSelector('#card-url');await check('entry');
  await page.click('#open-lock');
  await check('locked');
  await page.fill('#unlock-pass',phrase);await page.click('#unlock');
  await page.waitForSelector('#remove');
  await check('unlocked');
  await page.click('#remove');await page.click('#confirm-delete');await page.waitForSelector('.gone');
  console.log(out);
  assert.ok(report.states.every(s=>!s.violations.length));
} finally { if(browser)await browser.close();site.server.kill(); }

