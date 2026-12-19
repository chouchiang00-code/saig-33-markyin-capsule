// Windows interactive launcher. No login, logs, permanent task or global configuration.
import { spawn } from 'node:child_process';
import http from 'node:http';
import net from 'node:net';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { setTimeout as wait } from 'node:timers/promises';
const root=path.dirname(fileURLToPath(import.meta.url));
const args=process.argv.slice(2), has=k=>args.includes(k);
const value=(k,alt)=>has(k)?args[args.indexOf(k)+1]:alt;
const at=path.resolve(value('--project',root));
const testBrowser=has('--check-browser'), noOpen=has('--no-open')||(!testBrowser&&process.env.MARK_NO_OPEN==='1');
const requested=Number(value('--port','8033'));
const host='127.0.0.1', read=f=>fs.readFileSync(path.join(root,f));
let child,base,closing=false;
function endApp(){
  closing=true;
  if(child&&child.exitCode===null&&!child.killed)child.kill();
}
process.on('exit',endApp);
for(const sig of ['SIGBREAK','SIGTERM','SIGINT'])process.on(sig,()=>{endApp();process.exit(0)});
function hold(){
  if(process.stdin.isTTY&&!testBrowser&&!noOpen&&!has('--batch')){
    console.log('请记录上面的信息，按回车关闭窗口。');
    process.stdin.resume();process.stdin.once('data',()=>process.exit(process.exitCode||0));
  }
}
async function free(port){
  return new Promise(resolve=>{
    const s=net.createServer();s.once('error',()=>resolve(false));s.listen(port,host,()=>s.close(()=>resolve(true)));
  });
}
async function matches(port){
  // Only the local project and its public static files are checked. No user content is read.
  const site='http://'+host+':'+port;
  try{
    for(const entry of ['app.mjs','collections.mjs']){
      const r=await fetch(site+'/'+entry,{redirect:'error',signal:AbortSignal.timeout(1700)});
      const buf=read('web/'+entry);
      if(!r.ok||Number(r.headers.get('content-length'))!==buf.length||!buf.equals(Buffer.from(await r.arrayBuffer())))return false;
    }
    const r=await fetch(site+'/',{redirect:'error',signal:AbortSignal.timeout(1600)});
    return r.ok&&r.headers.get('x-mark-store')==='sqlite-v1'&&Number(r.headers.get('content-length'))<16000&&(await r.text()).includes('楚韵时间胶囊');
  }catch{return false}
}
async function boot(){
  const [major,minor]=process.versions.node.split('.').map(Number);
  if(major<22||(major===22&&minor<13))throw Error('需要 Node.js 22.13 或以上版本。检测到 '+process.version);
  if(!Number.isInteger(requested)||requested<1024||requested>65535)throw Error('端口不正确。');
  for(const rel of ['server.mjs','web/index.html','web/app.mjs','web/collections.mjs','web/box.mjs','web/qr.mjs','web/sleeve.mjs']){
    if(!fs.existsSync(path.join(root,rel)))throw Error('缺少 '+rel+'。请先把整个 ZIP 解压到新文件夹。');
    if(at!==root&&(!fs.existsSync(path.join(at,rel))||(rel!=='web/index.html'&&!read(rel).equals(fs.readFileSync(path.join(at,rel))))))throw Error('原项目文件不完整或版本不同。请使用修复包中的一键启动.cmd。');
  }
  const pool=[...new Set([requested,18333,28333,38333])];
  let candidate;
  for(const p of pool){
    if(await free(p)){candidate??=p;if(p===requested)break;continue}
    if(await matches(p)){
      base='http://'+host+':'+p+'/';
      console.log('已识别正在运行的 Mark印时间胶囊，直接打开已有页面。');
      return false;
    }
    console.log('端口 '+p+' 已被其他服务使用，保留原进程。');
  }
  if(!candidate)throw Error('可用端口已被占用。可在此目录运行 node open.mjs --port 18083。');
  base='http://'+host+':'+candidate+'/';
  process.stdout.write('正在启动本机服务…\n');
  const srv=['--disable-warning=ExperimentalWarning',path.join(at,'server.mjs'),'--port',String(candidate),'--no-open'];
  if(has('--data'))srv.push('--data',value('--data','vault'));
  const env={...process.env,MARK_NO_OPEN:'1'};
  child=spawn(process.execPath,srv,{cwd:at,windowsHide:true,stdio:['ignore','pipe','pipe'],env});
  let error=false,ready=false;
  child.once('error',()=>{error=true});
  child.stdout.on('data',m=>{if(m.toString().includes(base))ready=true});
  child.stderr.on('data',()=>{error=true});
  for(let i=0;i<90&&child.exitCode===null&&!error&&!ready;i++)await wait(100);
  if(!ready||error||child.exitCode!==null||!await matches(candidate))throw Error('本机服务没有就绪。请核对本机端口和 Node.js 版本，完整解压后重试。');
  console.log('本机服务和写信模块已就绪。');
  return true;
}
function programs(){
  const find=(sub,folders)=>folders.filter(Boolean).map(folder=>path.join(folder,sub)).find(x=>fs.existsSync(x));
  const spots=[process.env['ProgramFiles(x86)'],process.env.ProgramFiles,process.env.LOCALAPPDATA];
  const edge=find('Microsoft/Edge/Application/msedge.exe',spots),chrome=find('Google/Chrome/Application/chrome.exe',spots);
  const list=[['Edge',edge],['Chrome',chrome]].filter(a=>a[1]);
  return has('--chrome')?list.reverse():list;
}
async function openWindow(dest){
  const apps=programs();
  if(testBrowser&&!apps.length)throw Error('没有检测到可用于复验的浏览器。');
  // A short-lived loopback-only redirect confirms a real browser request. It cannot redirect to arbitrary destinations.
  const spot='/open/'+randomBytes(16).toString('hex');
  let accepted=false;
  const link=http.createServer({requestTimeout:8000,headersTimeout:7000},(req,res)=>{
    if(req.url!==spot||req.headers.host!==host+':'+link.address().port||req.method!=='GET'){res.writeHead(404);res.end();return}
    res.writeHead(302,{Location:dest,'Cache-Control':'no-store','Referrer-Policy':'no-referrer','Content-Length':'0',Connection:'close'});
    res.end();accepted=true;
  });
  await new Promise((resolve,reject)=>{link.once('error',reject);link.listen(0,host,resolve)});
  const launchUrl='http://'+host+':'+link.address().port+spot;
  try{
    if(!testBrowser)apps.push(['系统浏览器',path.join(process.env.SystemRoot||'C:\\Windows','explorer.exe')]);
    for(const [label,exe] of apps){
      if(accepted)break;
      if(!fs.existsSync(exe))continue;
      console.log('正在打开 '+label+' …');
      const params=testBrowser?['--headless=new','--disable-gpu','--no-first-run','--disable-sync','--disable-background-networking','--no-default-browser-check','--user-data-dir='+fs.mkdtempSync(path.join(os.tmpdir(),'SAIG33-qa-')),'--virtual-time-budget=5000','--dump-dom',launchUrl]:label==='系统浏览器'?[launchUrl]:['--new-window',launchUrl];
      const program=spawn(exe,params,{shell:false,windowsHide:testBrowser,detached:!testBrowser,stdio:testBrowser?['ignore','pipe','ignore']:'ignore'});
      let failed=false,output='';
      program.once('error',()=>{failed=true});
      if(testBrowser)program.stdout.on('data',m=>{output+=m.toString()});else program.unref();
      for(let n=0;n<(testBrowser?300:140)&&!failed;n++){
        if(testBrowser?program.exitCode!==null:accepted)break;
        await wait(100);
      }
      if(testBrowser){
        if(program.exitCode===null&&!program.killed)program.kill();
        const rendered=accepted&&output.includes('id="answer"')&&output.includes('id="series-phoenix"')&&output.includes('id="journey-during"');
        if(!rendered)throw Error('浏览器未成功呈现写信输入区。');
        console.log('CHECKED '+label+' UI_OK');
        return true;
      }
      if(accepted){console.log(label+' 已访问启动入口。');return true}
    }
    return accepted;
  } finally {
    link.close();
  }
}
try{
  process.title='SAIG 33 - Mark';
  console.log('\n  SAIG 33   |   Mark印 · 楚韵时间胶囊\n');
  const owner=await boot();
  const dest=base+(has('--demo')?'demo':'');
  console.log('\n  写信   '+base+'\n  试写   '+base+'demo\n');
  if(owner)console.log('请保留此窗口，结束演示时按 Ctrl+C 停止本次服务。');
  if(!noOpen){
    let opened=false;
    try{opened=await openWindow(dest)}catch(e){if(testBrowser)throw e}
    if(!opened){
      console.warn('浏览器未响应，请将下面的网址粘贴到 Edge 或 Chrome 的地址栏。\n'+dest);
      if(!owner){process.exitCode=2;hold()}
    }
  }
  if(owner&&testBrowser)endApp();
  else if(owner){
    if(child.exitCode!==null)throw Error('应用服务已经退出。');
    child.once('exit',code=>{if(!closing&&code){console.error('服务已退出。请重新启动。');process.exitCode=1;hold()}});
  }
}catch(e){
  endApp();
  process.exitCode=1;
  console.error('\n未能启动。'+e.message);
  hold();
}

