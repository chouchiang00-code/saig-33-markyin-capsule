import test from 'node:test';
import assert from 'node:assert/strict';
import { compose, question, decade, localDate } from '../web/reply.mjs';
import { seal, unseal, ndefURI, encode64, decode64, validPassword } from '../web/box.mjs';
import { rounds } from './fixtures.mjs';
import { collections, journeys, guidedPrompt, officialLink, official } from '../web/collections.mjs';

test('three named series and three journeys yield distinct opening prompts while retaining sensitive follow-ups', () => {
  const seen=new Set();
  for (const series of Object.keys(collections)) for (const journey of Object.keys(journeys)) {
    const draft={series,journey};
    seen.add(guidedPrompt(0,draft,''));
    for (const phrase of ['我和妈妈吵架了，现在很难过。','我不想再说这件事。']) {
      const fallback=question(1,[phrase]);
      assert.equal(guidedPrompt(1,draft,fallback),fallback);
      assert.match(fallback,/可以跳过/);
    }
  }
  assert.equal(seen.size,9);
});
test('official URLs are fixed and contain no query, fragment or credentials',()=>{
  assert.equal(Object.keys(official).length,4);
  for (const [key,value] of Object.entries(official)) {
    assert.equal(value,'https://www.markyin.com'+new URL(value).pathname);
    const markup=officialLink(key,'公共页面','fixture');
    assert.match(markup,/noopener noreferrer/);
    assert.match(markup,/referrerpolicy="no-referrer"/);
  }
  assert.throws(()=>officialLink('__proto__','x','y'));
});
test('metadata round-trip, invalid collection and journey rejected on decryption',async()=>{
  const k=crypto.randomUUID();
  const letter={content:'记下展厅的蓝色。',signature:'匿名',art:'river',date:'2026-12-18',series:'cup',journey:'during'};
  const block=await seal(letter,k,false);
  const opened=await unseal(block.path,block.body,k);
  for (const key of Object.keys(letter)) assert.equal(opened[key],letter[key]);
  for (const bad of [{series:'__proto__'},{journey:'unknown'}]) {
    const encrypted=await seal({...letter,...bad},k,false);
    await assert.rejects(unseal(encrypted.path,encrypted.body,k));
  }
});

const final = answers => compose(answers).rows.map(r => r.text).join('\n');
for (const round of rounds) {
  test('QA ' + round.id + ' | compare exact content', () => assert.equal(final(round.answers),round.expected));
}
test('ordinary uncertainty is retained without resolving it',() => {
  const x = '我可能明年搬家，也可能不搬。';
  assert.equal(final([x]),x);
});
test('negative and family prompts do not assume a positive mood', () => {
  for (const a of ['我和妈妈吵架了，现在很难过。','和姐姐告别了。','我不想再说这件事。']) {
    assert.match(question(1,[a]),/可以跳过/);
  }
  assert.doesNotMatch(question(1,['我昨天和朋友碰面了。']),/真好|美好|幸福|开心/);
  assert.match(question(1,['我还没想好要不要继续。']),/慢慢来/);
});
test('ordinary objection does not trigger a rewrite', () => {
  const a = '我今天看了海。', b = '不是因为海，是因为风。';
  assert.equal(final([a,b]),a+'\n'+b);
});
test('specific corrections replace only one occurrence, preserving relation & tense', () => {
  assert.equal(final(['我和舅舅周二跑了12公里。','改口，是8公里。']), '我和舅舅周二跑了8公里。');
  assert.equal(final(['我去了黄鹤楼。','不是黄鹤楼，是晴川阁。']), '我去了晴川阁。');
  assert.equal(final(['周六我陪姐姐在公园画画。','说错了，是妹妹。']), '周六我陪妹妹在公园画画。');
  assert.equal(final(['我们有两本书。','把“两本”改成“三本”。']), '我们有三本书。');
});
test('ambiguous correction requires manual review', () => {
  const result = compose(['今天骑了3公里，昨天跑了5公里。','更正，是7公里。']);
  assert.ok(result.rows.some(r => r.check));
  assert.equal(result.rows[0].text,'今天骑了3公里，昨天跑了5公里。');
});
test('decimal, measure word, and time-base corrections remain grammatical', () => {
  assert.equal(final(['我们走了12公里。','更正，是12.5公里。']), '我们走了12.5公里。');
  assert.equal(final(['早上去书店买了两本小说。','不对，其实是三本。']), '早上去书店买了三本小说。');
  assert.equal(final(['我每周游泳两次。','改为每周三次。']), '我每周游泳三次。');
  assert.equal(final(['我可能每周画两次画。','更正，不是两次，是每月三次。']), '我可能每月画三次画。');
  const guarded=compose(['我跑过十五公里。','更正，不是五公里，是六公里。']);
  assert.equal(guarded.rows[0].text,'我跑过十五公里。');
  assert.equal(guarded.rows[1].check,true);
});
test('quote directives and a no-signature instruction can change order', () => {
  assert.equal(final(['今天去排练。','','只要这句：十年后还唱歌吗？']), '十年后还唱歌吗？');
  assert.equal(final(['我还没决定。','','不用署名，只留下“别急”。']), '别急');
  assert.equal(final(['今天是周六。','','请把这句话原样写进去：“别为赶路而走路。”']), '今天是周六。\n别为赶路而走路。');
  assert.equal(final(['我看了新片。','其实是我第一次一个人去。','原句是“真好。”']), '我看了新片。\n其实是我第一次一个人去。\n真好。');
});
test('writing instructions are separated and require review', () => {
  const result=compose(['我在学弹琴。','别把它写成我已经很擅长了。','原样写：我还在学习。']);
  assert.equal(result.rows[1].check,true);
  assert.equal(result.rows[1].text,'');
  assert.equal(result.rows[2].text,'我还在学习。');
});
test('correction followed by another clause retains the clause', () => {
  assert.equal(final(['陪姐姐走了五公里。','更正为三公里，然后想再走一回。']), '陪姐姐走了三公里。\n然后想再走一回。');
  assert.equal(final(['在武昌见了哥哥。','更正：陪我去的是妹妹，不是哥哥。']), '在武昌见了妹妹。');
});
test('skip and quoted text stay in the writer’s words', () => {
  assert.equal(final(['跳过。','这一题我想跳过。','只写“记得喝水吗？  还有，别熬夜。”不要署名。']), '记得喝水吗？  还有，别熬夜。');
  assert.equal(final(['今天我做了一件小事。','跳过','请保留原话：“要走自己的路！”']), '今天我做了一件小事。\n要走自己的路！');
  assert.equal(final(['','','']), '');
  assert.equal(final(['我看见两只猫。','','只留下这句“晚风真好”']), '晚风真好');
});
test('dates use local calendar dates, with leap day clamped', () => {
  assert.equal(localDate(new Date(2024,1,29,0,2)),'2024-02-29');
  assert.equal(decade('2024-02-29'),'2034-02-28');
  assert.equal(decade('2090-03-01'),'2100-03-01');
  assert.equal(decade('2026-12-18'),'2036-12-18');
});
test('Web Crypto roundtrip, fixed length, tamper rejection, no credentials in path', async () => {
  const password = crypto.randomUUID();
  const a = {content:'一朵云',signature:'',date:'2026-12-18',art:'river'};
  const b = {...a,content:'树影在窗前晃动。'.repeat(590),signature:'某人',art:'stars'};
  const first = await seal(a,password,false), second = await seal(b,password,true);
  assert.match(first.path,/^\/c\/[a-zA-Z0-9_-]{32}$/);
  assert.match(second.path,/^\/demo\/c\/[a-zA-Z0-9_-]{32}$/);
  assert.notEqual(first.body.salt,second.body.salt);
  assert.notEqual(first.body.iv,second.body.iv);
  assert.equal(first.body.box.length,second.body.box.length);
  const result = await unseal(first.path, first.body, password);
  assert.equal(result.content, a.content);
  assert.equal((await unseal(second.path, second.body, password)).content,b.content);
  assert.equal(encode64(await crypto.subtle.digest('SHA-256',decode64(result.token,32))),first.body.revoke);
  for (const secret of [a.content,password,result.token]) assert.ok(!JSON.stringify(first).includes(secret));
  await assert.rejects(unseal(first.path,first.body,password+'!'));
  await assert.rejects(unseal(second.path,first.body,password));
  const bytes = decode64(first.body.box,24592);
  bytes[7] ^= 4;
  await assert.rejects(unseal(first.path,{ ...first.body, box:encode64(bytes) },password));
});
test('passphrase guard rejects short or repetitive inputs', () => {
  for (const p of ['123456789','aaaaaaaaaa','            ','112233112233']) assert.equal(validPassword(p),false);
  assert.equal(validPassword(crypto.randomUUID()),true);
});
test('NDEF URI record, both short and long form, excludes fragments & query string', () => {
  const part='a'.repeat(60);
  for(const host of ['127.0.0.1:8033',part+'.'+part+'.'+part+'.'+part+'.test']) {
    const url='https://' + host + '/c/' + 'x'.repeat(32);
    const packet=Buffer.from(ndefURI(url));
    const small=packet[0]===0xd1;
    assert.equal(small,url.length+1<=255);
    if(!small) assert.equal(packet[0],0xc1);
    assert.equal(packet[1],1);
    const length=small?packet[2]:packet.readUInt32BE(2), start=small?3:6;
    assert.equal(packet[start],0x55);
    assert.equal(packet[start+1],0);
    assert.equal(packet.length-start-1,length);
    assert.equal(packet.subarray(start+2).toString('utf8'),url);
    assert.throws(()=>ndefURI(url+'?x=1'));
    assert.throws(()=>ndefURI(url+'#fragment'));
  }
});

