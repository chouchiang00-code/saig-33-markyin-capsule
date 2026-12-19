import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,writeFileSync,mkdirSync,rmSync,rmdirSync,existsSync} from 'node:fs';
import {spawn,execFileSync} from 'node:child_process';
import {once} from 'node:events';
import {DatabaseSync} from 'node:sqlite';
import {seal,unseal} from '../web/box.mjs';
import {fileURLToPath} from 'node:url';
import {join,relative} from 'node:path';

test('旧密文导入、跨重启解锁、重复写入、试写复位和授权删除', async t=>{
  const home=fileURLToPath(new URL('..',import.meta.url));
  const work=join(home,'work');
  mkdirSync(work,{recursive:true});
  const dir=mkdtempSync(join(work,'dbtest-')), file=join(dir,'capsules.sqlite');
  const args=['server.mjs','--data',relative(home,dir)];
  const opts={cwd:home,windowsHide:true};
  const run=arg=>execFileSync(process.execPath,[...args,arg],{...opts,stdio:'pipe'});
  const pass=crypto.randomUUID(), text='独立密文测试'+crypto.randomUUID();
  const letter={content:text,signature:'',art:'river',date:'2026-12-18'};
  const old=await seal(letter,pass,false), fresh=await seal(letter,pass,false), demo=await seal(letter,pass,true);
  const folder=join(dir,'private'), legacy=join(folder,old.path.split('/').at(-1)+'.json');
  mkdirSync(folder);
  let child,origin;
  async function stop(){
    if(!child||child.exitCode!==null||child.signalCode!==null)return;
    const stopped=once(child,'exit');
    child.kill();
    await stopped;
  }
  t.after(async()=>{
    await stop();
    for(const path of [legacy,file]) rmSync(path,{force:true});
    rmdirSync(folder);rmdirSync(dir);
  });
  async function start(){
    for(const port of process.env.TEST_PORT?[Number(process.env.TEST_PORT)]:[8133,8233,8333]){
      origin='http://127.0.0.1:'+port;
      child=spawn(process.execPath,[...args,'--port',String(port)],{...opts,stdio:['ignore','pipe','pipe']});
      const ready=await new Promise((resolve,reject)=>{
        child.once('error',reject);
        child.once('exit',()=>resolve(false));
        child.stdout.on('data',s=>{if(s.toString().includes(origin))resolve(true)});
      });
      if(ready)return;
    }
    throw Error('隔离服务启动失败');
  }
  async function call(method,path,status,data){
    const r=await fetch(origin+'/api'+path,{method,headers:{origin,'Content-Type':'application/json'},body:JSON.stringify(data)});
    assert.equal(r.status,status);
    return r.json();
  }
  writeFileSync(legacy,'{}');
  assert.throws(()=>run('--init-db'));
  assert.equal(readFileSync(legacy,'utf8'),'{}');
  writeFileSync(legacy,JSON.stringify(old.body));
  await start();
  assert.equal(readFileSync(legacy,'utf8'),JSON.stringify(old.body));
  await call('POST',fresh.path,201,fresh.body);
  await call('POST',fresh.path,200,fresh.body);
  await call('POST',fresh.path,409,old.body);
  await call('POST',demo.path,201,demo.body);
  await stop();
  const bytes=readFileSync(file);
  for(const value of [pass,text])assert.ok(!bytes.includes(value));
  run('--reset-demo');
  await start();
  await call('GET',demo.path,404);
  for(const row of [old,fresh]){
    const response=await call('GET',row.path,200);
    assert.deepEqual(Object.keys(response).sort(),['box','iv','salt','v']);
    const decoded=await unseal(row.path,response,pass);
    assert.equal(decoded.content,text);
    assert.ok(!bytes.includes(decoded.token));
    await call('DELETE',row.path,403,{token:Buffer.alloc(32).toString('base64url')});
    await call('DELETE',row.path,200,{token:decoded.token});
    await call('GET',row.path,404);
  }
  await stop();
  assert.ok(!existsSync(legacy));
  run('--init-db');
  const db=new DatabaseSync(file,{readOnly:true});
  assert.equal(db.prepare('SELECT count(*) AS n FROM capsules').get().n,0);
  assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
  db.close();
});
