import { art, themes } from './art.mjs';
import { collections, journeys, guidedPrompt, foil, officialLink, displayCase, journeyPicker, seriesPicker, guideCopy } from './collections.mjs';
import { sleeve, saveSleeve } from './sleeve.mjs';
import { compose, localDate, decade, question } from './reply.mjs';
import { seal, unseal, ndefURI, validPassword } from './box.mjs';

const $ = selector => document.querySelector(selector);
const top = $('#top'), app = $('#app'), dialog = $('#dialog');
const escapeText = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const icons = {
  lock: '<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>',
  clock: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6M12 2v3m6 2 2-2"/>',
  arrow: '<path d="M4 12h16M14 6l6 6-6 6"/>',
  left: '<path d="M20 12H4m6-6-6 6 6 6"/>',
  edit: '<path d="M12 20h9M4 15 16 3a2.8 2.8 0 0 1 4 4L8 19l-5 1zM14 5l4 4"/>',
  shield: '<path d="M12 2 4 6v5q0 7 8 11 8-4 8-11V6z"/><path d="m8 12 3 3 5-6"/>',
  close: '<path d="M6 6l12 12m0-12L6 18"/>',
  copy: '<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M5 16H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
  nfc: '<path d="M4 9a5 5 0 0 1 0 6m4-9a10 10 0 0 1 0 12M12 4a13 13 0 0 1 0 16M16 2a16 16 0 0 1 0 20"/>',
  check: '<path d="m4 13 5 5L20 6"/>',
  restore: '<path d="m4 5v6h6M4 11a8 8 0 1 1 2 7"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  hide: '<path d="M3 3l18 18M4 7Q2 9 2 12q10 12 15 5M8 5q8-4 14 7l-2 3"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 17v-6m0-4h.01"/>',
  mail: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="m3 6 9 7 9-7"/>',
  pen: '<path d="M4 20q2-15 15-17 0 15-12 14L3 21M7 17l7-8"/>',
  trash: '<path d="M3 6h18M5 6l1 15h12l1-15M9 6V3h6v3M10 10v7m4-7v7"/>'
};
const icon = name => `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
const button = (id, content, cls = '', attr = '') => `<button type="button" id="${id}" class="${cls}" ${attr}>${content}</button>`;
const fields = 'autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" translate="no"';
const badge = (n, label) => `<span class="overline"><span>${n}</span>${label}</span>`;
const isDemo = () => /^\/demo(?:\/|$)/.test(location.pathname);
const isLocal = () => ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
const isCard = () => /^\/(?:demo\/)?c\/[A-Za-z0-9_-]{32}$/.test(location.pathname);
const cardURL = () => location.origin + location.pathname;
const inputLabels = ['此刻的你', '记住细节', '留一句话'];
const demoLines = ['今天，我和朋友第一次听见编钟的声音。', '散场时，雨点也像在敲一串小钟。', '愿你还有时间慢慢听一场雨。'];
const navStart = performance.timeOrigin;
let start = navStart;
let scene = 'chat', draft, opened = null, pending = null, saving = false, generation = 0, spent = 0;
let toastTimer, lockTimer;
let carrier = 'official';
dialog.addEventListener('close', () => { if (!dialog.open) dialog.replaceChildren(); });
function newDraft() {
  return { answers: ['', '', ''], index: 0, rows: [], fingerprint: '', series:'phoenix', journey:'after', art: 'river', date: localDate(), signature: '', only: false };
}
function duration(ms) {
  const n = Math.floor(ms / 1000);
  return String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0');
}
function elapsed() {
  return performance.timeOrigin + performance.now() - start;
}
function tick() {
  const area = $('#elapsed');
  if (area) area.textContent = duration(elapsed());
}
setInterval(tick, 500);
function toast(message) {
  clearTimeout(toastTimer);
  const box = $('#toast');
  box.textContent = message;
  box.hidden = false;
  toastTimer = setTimeout(() => { box.hidden = true; }, 3000);
}
function alertText(message) {
  const box = $('#error');
  if (!box) { toast(message); return; }
  box.textContent = message;
  box.hidden = !message;
  if (message) box.scrollIntoView({ block: 'nearest' });
}
function modal(title, message, actions) {
  dialog.innerHTML = `<div class="modal-head"><h2 id="dialog-title">${title}</h2>${button('close-dialog', icon('close'), 'small round', 'aria-label="关闭"')}</div>
    <div class="modal-copy">${message}</div><div class="modal-actions">${actions}</div>`;
  dialog.showModal();
}
function privacy() {
  modal('只有你能拆开的信', `<h3>开始前</h3>
  <p>三次提问，随时可以跳过或提前成稿。计时只作参考。十年是信笺上的纪念日期，写完后你随时能回读。</p>
  <h3>确认前，只在当前页面</h3>
  <p>本地规则整理文字，不调用外部模型，不自动保存。取消、刷新或关闭页面会丢弃草稿。请使用可信设备，勿输入证件等敏感信息。</p>
  <h3>确认后，保管好两样东西</h3>
  <p>图文在浏览器中加密，本服务只存密文。请分别保管入口和独立长口令。两者齐备即可解锁，切勿转交，遗失无法找回。这里没有公开分享功能。</p>
  <h3>关于 NFC</h3>
  <p>卡片只放入口网址。127.0.0.1 和 localhost 仅本机可用。跨设备需已获准且可达的 HTTPS 服务。服务或密文丢失会使入口失效，无法保证十年在线。</p>`, button('dialog-ok', '知道了', 'primary'));
}
function header() {
  const idx = ['chat', 'edit', 'confirm'].indexOf(scene);
  const progress = idx >= 0 ? `<ol class="steps" aria-label="写信进度">${['聊一聊','核对信笺','私密保存'].map((s, i) =>
    `<li class="${i === idx ? 'active' : i < idx ? 'past' : ''}" ${i === idx ? 'aria-current="step"' : ''}><span>${i < idx ? icon('check') : '0' + (i + 1)}</span>${s}</li>`).join('')}</ol>` : '';
  top.innerHTML = `<div class="head-inner">
    <div class="brand"><img src="/mark.svg" width="40" height="40" alt=""><b>Mark<span>印</span></b><i></i><span>楚韵时间胶囊<small>独立参赛原型</small></span></div>
    ${progress}
    <div class="head-actions">${officialLink('home','Mark印官网','official-home')}${button('card-guide','用卡指引','plain')}
    ${button('privacy', icon('lock') + '<span>仅你可见</span>', 'plain help','aria-label="仅你可见，隐私说明"')}
    ${idx >= 0 ? button('cancel', '取消写信', 'plain cancel') : ''}</div>
    </div>${isDemo() ? '<div class="demo-banner">演示区 · 仅用虚构内容，复位后入口失效</div>' : ''}`;
}
const dateWord = date => date.replaceAll('-', '.');
function stamp(date) {
  return `<div class="stamp" aria-hidden="true"><div class="ink"><span>MARK IN TIME</span><strong>${decade(date).slice(0,4)}</strong><small>十 年 后</small></div><svg viewBox="0 0 70 30"><path d="M0 6Q15 0 33 6T68 6M0 14Q15 8 33 14T68 14M0 22Q15 16 33 22T68 22"/></svg></div>`;
}
function letterData() {
  return { content: draft.rows.map(r => r.text).filter(t => t.trim()).join('\n'), signature: draft.signature.trim(), date: draft.date, art: draft.art, series: draft.series, journey: draft.journey };
}
function postcard(letter, kind) {
  const empty = !letter.content;
  return `<aside class="desk ${kind}" aria-label="信笺预览">
    <article class="paper">
      <div class="picture">${art(letter.art)}<span class="edition" aria-hidden="true">MARK <i>✶</i> POST</span>
        ${letter.series ? `<div class="card-corner">${foil(letter.series,true)}</div>` : ''}</div>
      ${letter.series ? `<div class="collection-strip"><span id="selected-series">${collections[letter.series].title}</span><span>${collections[letter.series].emblem}</span><i></i><b id="selected-journey">${journeys[letter.journey] || '十年纪念'}</b></div>` : ''}
      <div class="paper-body">
        ${stamp(letter.date)}
        <div class="post-route"><time>${dateWord(letter.date)}</time>${icon('arrow')}<time>${dateWord(decade(letter.date))}</time></div>
        <h2>致十年后的我<span>，</span></h2>
        <div id="letter-body" class="letter-body${empty ? ' empty' : ''}">${empty ? '你的话，会慢慢落在这里。' : escapeText(letter.content)}</div>
        <div id="signature-output" class="signature" ${letter.signature ? '' : 'hidden'}>${escapeText(letter.signature)}</div>
      </div>
      <div class="paper-bottom"><span>${icon('mail')} Mark印</span><span>${themes[letter.art]} · AI 辅助原创插画</span></div>
    </article>
    ${kind === 'edit-card' ? '<div class="change-series"><p>系列卡面</p>'+seriesPicker(draft)+'</div>'+artPicker() : ''}
  </aside>`;
}
function artPicker() {
  return `<div class="art-picker" role="group" aria-label="选择配图">${Object.entries(themes).map(([k,name]) =>
    button('art-' + k, `<span class="thumb">${art(k, true)}</span><span>${name}</span>`, 'art-choice', `data-art="${k}" aria-pressed="${draft.art === k}"`)).join('')}</div>`;
}
function clock() {
  return `<div class="timer" role="timer" aria-live="off" aria-label="本次用时">${icon('clock')}<time id="elapsed">${duration(elapsed())}</time><span> / 03:00</span></div>`;
}
const errorArea = '<p class="error" id="error" role="alert" hidden></p>';
function chat() {
  const i = draft.index;
  const prev = draft.answers.slice(0, i).map((a,n) => `<button class="reply" type="button" data-back="${n}" title="修改第 ${n+1} 句">
      <small>0${n+1}</small><span>${escapeText(a || '已跳过')}</span>${icon('edit')}</button>`).join('');
  const placeholder = ['写下一件小事，或此刻的心情…','比如当时的声音、气味，或一句更正…','可以直接写，也可以说「只写“……”」'][i];
  const sample = isDemo() ? button('fill-sample', '填入虚构样例', 'plain example') : button('demo', '试写虚构样例', 'plain example');
  return `<div class="workspace chat">
    <section class="editor">
      <div class="eyebrow">${badge('01', '三分钟 · 留一封私信')}${clock()}</div>
      <h1>写给十年后的自己</h1>
      ${journeyPicker(draft)}
      <div class="answers">${prev}</div>
      <div class="question"><span class="nib">${icon('pen')}</span>
        <div><span class="q-label">第 ${i+1} 问 / 3 &nbsp;·&nbsp; ${inputLabels[i]}</span>
        <h2 id="prompt">${escapeText(guidedPrompt(i,draft,question(i, draft.answers)))}</h2></div>
      </div>
      <div class="compose-box">
        <textarea id="answer" aria-labelledby="prompt" maxlength="1300" ${fields} rows="4" placeholder="${placeholder}">${escapeText(draft.answers[i])}</textarea>
        <div class="compose-tools"><div class="input-hints"><span id="count">${draft.answers[i].length}</span> / 1300</div>
        ${button('next', (i === 2 ? '整理成信' : '下一问') + icon('arrow'), 'primary')}</div>
      </div>${errorArea}
      <div class="chat-actions"><div>${button('skip','跳过这题','plain')}${i < 2 ? button('early','提前成稿','plain') : ''}</div>
        ${(i === 0 && !draft.answers.some(Boolean)) || isDemo() ? sample : ''}</div>
      <div class="footnote">${icon('shield')}<span>本地整理 · 确认前不保存 · 信件不传官网</span></div>
    </section>
    ${displayCase(draft)}
  </div>`;
}
function rowStatus(r) {
  if (r.text === r.suggested) return r.note;
  if (r.text === r.source) return '已还原原句';
  return r.text.trim() ? '已手动修改' : '已从正文移除';
}
function edit() {
  const rows = draft.rows.map((r,i) =>
    `<div class="row-editor" id="row-${i}">
      <div class="row-title"><span>${String(i+1).padStart(2,'0')}</span><b>${escapeText(rowStatus(r))}</b>
      <div><button type="button" class="plain restore" data-restore="${i}">${icon('restore')}原句</button>
      ${r.source !== r.suggested ? `<button type="button" class="plain restore" data-suggest="${i}">整理版</button>` : ''}</div></div>
      <div class="source"><span>原话</span>${escapeText(r.source)}${r.correction ? '<br><span>更正</span>' + escapeText(r.correction) : ''}</div>
      <textarea class="line-area" id="line-${i}" data-line="${i}" aria-label="第 ${i+1} 句成稿" maxlength="4200" rows="1" ${fields}>${escapeText(r.text)}</textarea>
      ${r.check ? `<label class="ack"><input type="checkbox" data-ack="${i}" ${r.checked ? 'checked' : ''}>我已核对这处内容</label>` : ''}
    </div>`).join('');
  return `<div class="workspace edit">
    <section class="editor">
      <div class="eyebrow">${badge('02', '保留你的原意')}${clock()}</div>
      <h1>这封信，像你吗？</h1>
      <p class="subtitle">逐句编辑，点「原句」还原。系列与插画随信加密，不写入原卡。</p>
      ${draft.only ? '<div class="hint">已按要求只保留指定原话。</div>' : ''}
      <div class="rows">${rows}</div>
      <details class="originals"><summary>查看全部对话原文</summary>
        ${draft.answers.map((a,i)=>`<p>${i+1}. ${escapeText(a || '已跳过')}</p>`).join('')}</details>
      <label class="name-field" for="signature">署名 <span>选填</span>
      <input type="text" id="signature" maxlength="32" value="${escapeText(draft.signature)}" ${fields} placeholder="留空即不署名"></label>
      ${errorArea}
      <div class="actions">${button('back-chat',icon('left')+'返回对话','plain')}${button('preview','检查最终图文'+icon('arrow'),'primary')}</div>
    </section>
    ${postcard(letterData(), 'edit-card')}
  </div>`;
}
function passwordField(id, label, placeholder, toggle = true) {
  return `<div class="password-field"><label for="${id}">${label}</label><div class="password-wrap">
    <input type="password" id="${id}" ${fields} maxlength="128" placeholder="${placeholder}" data-lpignore="true" data-1p-ignore="true">
    ${toggle ? button(id+'-visibility', icon('eye'), 'plain eye', `aria-label="显示口令" data-toggle="${id}"`) : ''}</div></div>`;
}
function confirmView() {
  return `<div class="workspace confirm">
    <section class="editor">
      <div class="eyebrow">${badge('03','最后看一遍')}${clock()}</div>
      <h1>给这封信上锁</h1>
      <p class="subtitle">核对图文后，设置这封信的独立口令。请与卡片入口分开保管，丢失后无法找回。</p>
      ${passwordField('pass','解锁口令','至少 10 个字符，含 4 种不同字符')}
      ${passwordField('again','再输入一次','再次输入相同口令')}
      <div class="privacy-note">${icon('shield')}<span>尚未保存。确认后在浏览器加密，只把密文交给本服务。不会上传官网、绑定实体卡或公开展示。</span></div>
      ${errorArea}
      <div class="actions">${button('back-edit',icon('left')+'修改','plain')}${button('save', icon('lock')+'确认内容并私密保存','primary')}</div>
      <p class="center-note">十年是纪念日期，可以提前打开。不承诺十年托管。</p>
    </section>${postcard(letterData(), 'final-card')}</div>`;
}

function envelopeGraphic(kind) {
  return `<div class="envelope-art ${kind}" aria-hidden="true">
      <div class="env-back"></div><div class="env-card">${art('river',true)}</div>
      <div class="env-front"></div><div class="seal">${icon(kind === 'locked' ? 'lock' : kind === 'gone' ? 'mail' : 'check')}</div></div>`;
}
function locked() {
  return `<section class="narrow lock-view">
    ${envelopeGraphic('locked')}
    <div class="center-overline">MARK 印 &nbsp; / &nbsp; PRIVATE LETTER</div><h1>这封信已上锁</h1>
    <p class="subtitle">有了入口，还需要写信时设置的独立口令。</p>
    ${passwordField('unlock-pass','本人解锁口令','在这台设备上解密')}
    ${errorArea}${button('unlock', icon('lock')+'解锁并读信','primary wide')}
    <div class="quiet-row">${button('home','写一封新信','plain')}${button('lost','忘记口令？','plain')}</div>
    <p class="center-note">封面为统一示意图。系列、场景、配图与文字均需解锁。</p>
  </section>`;
}
function gone() {
  return `<section class="narrow">
    ${envelopeGraphic('gone')}<h1>这里没有可打开的信</h1>
    <p class="subtitle">入口有误、已删除，或当前服务中没有这封信。</p>${button('home','开始新信'+icon('arrow'),'primary')}</section>`;
}
function openedView() {
  return `<section class="opened"><div class="open-heading"><span>${icon('shield')} 已在本页解锁</span>${button('relock',icon('lock')+'重新上锁','primary small')}</div>
  ${postcard(opened, 'open-card')}
  <div class="open-actions">${button('entry', icon('nfc')+'锁定并查看入口', 'plain')}${button('remove',icon('trash')+'删除这封信','plain danger')}</div>
  <p class="center-note">切到后台或闲置 5 分钟会重新上锁。</p>${errorArea}</section>`;
}
function entryView() {
  const url = cardURL();
  const local = isLocal();
  const writable = carrier === 'blank' && !local && window.isSecureContext && ('NDEFReader' in window);
  const timing = spent > 0 ? `<p class="seal-time">${icon('clock')} 本次用时 <strong id="sealed-time">${duration(spent)}</strong> · 已加密保存</p>` : '';
  return `<div class="workspace entry">
    <section class="editor">${badge('✓','已私密保存')}<h1>信已封好</h1>
      <p class="subtitle">入口只通向锁定页。请分别保管入口与独立口令。</p>
      <div class="carrier-picker" role="group" aria-label="选择配套方式">
        ${button('carrier-official','已有 Mark印 名片','',`data-carrier="official" aria-pressed="${carrier==='official'}"`)}
        ${button('carrier-blank','另备空白 NFC 卡','',`data-carrier="blank" aria-pressed="${carrier==='blank'}"`)}
      </div>
      <p id="carrier-hint">${carrier==='official'?'保留原卡的官方功能。把二维码卡签另放入卡套，不覆盖芯片，不绑定官方账号。':'用新的空白标签写入 NDEF 网址记录。请勿改写已有 Mark印 卡，不要把口令写在标签上。'}</p>
      <label for="card-url" class="entry-label">卡片入口</label>
      <div class="url-row"><input type="text" id="card-url" readonly ${fields} value="${escapeText(url)}">
      ${button('copy-url',icon('copy')+'复制入口','secondary')}</div>
      <div class="entry-tools">
        ${button('sleeve',icon('download')+'二维码卡签','secondary')}
        ${button('ndef',icon('download')+'下载 NDEF','secondary')}
        ${writable ? button('nfc',icon('nfc')+'写入空白卡','secondary') : button('nfc-help',icon('nfc')+'写卡说明','secondary')}
      </div>
      <div class="privacy-note amber">${icon('info')}<span>${local ? '这是本机入口，不能直接在另一台手机打开。跨设备需从获准的 HTTPS 地址生成入口。' : !writable ? '本浏览器未提供 Web NFC。可用写卡工具把入口写为网址记录，再用手机碰读核验。' : '写卡后请用另一台设备碰读并核对入口。只有本人可凭口令解锁。'} 服务与密文都需保留。</span></div>
      ${errorArea}
      <div class="actions">${button('start-again','再写一封','plain')}${button('open-lock',icon('lock')+'打开锁定页','primary')}</div>
    </section>
    <div class="sealed-illustration">${envelopeGraphic('done')}${timing}
      <div class="services">${officialLink('products','查看官方名片','official-products')} · ${officialLink('home','前往官网查验原卡','official-check')}</div>
    </div></div>`;
}
function waiting() {
  const url = location.origin + pending.path;
  return `<section class="narrow"><h1>暂未确认保存结果</h1><p class="subtitle">连接中断。请重试同一个密封件，不会创建重复信件。若已保存，也能从这个入口解锁。</p>
    <label class="entry-label" for="pending-url">保留备用入口</label><input id="pending-url" readonly value="${escapeText(url)}">
    ${errorArea}${button('retry-save', '重试保存', 'primary wide')}${button('try-open','检查入口','plain')}</section>`;
}
function clearSecrets() {
  clearTimeout(lockTimer);
  carrier = 'official';
  generation++;
  if (dialog.open) dialog.close();
  dialog.replaceChildren();
  for (const item of document.querySelectorAll('input,textarea')) {
    item.value = '';
    item.defaultValue = '';
  }
  draft = opened = pending = null;
  saving = false;
  app.replaceChildren();
  top.replaceChildren();
  $('#toast').hidden = true;
}
function draw(next, focus = '') {
  scene = next;
  document.body.dataset.view = scene;
  header();
  app.innerHTML = ({ chat, edit, confirm: confirmView, done: entryView, locked, opened: openedView, gone, waiting })[scene]();
  window.scrollTo({ top: 0, behavior: 'instant' });
  if (focus && $(focus)) $(focus).focus({ preventScroll: true });
  else app.focus({ preventScroll: true });
  if (scene === 'opened') touch();
}
function enterHome(demo = false) {
  clearSecrets();
  spent = 0;
  start = performance.timeOrigin + performance.now();
  history.replaceState(null, '', demo ? '/demo' : '/');
  draft = newDraft();
  draw('chat');
}
function touch() {
  if (scene !== 'opened') return;
  clearTimeout(lockTimer);
  lockTimer = setTimeout(() => lock(), 5 * 60 * 1000);
}
function init() {
  if (!window.crypto?.subtle || !window.isSecureContext) {
    app.innerHTML = '<section class="narrow"><h1>请从可信入口打开</h1><p>使用新版浏览器，通过本机 localhost、127.0.0.1 或获准的 HTTPS 地址访问，才能在本地加密。</p></section>';
    return;
  }
  if (isCard()) lock();
  else { draft = newDraft(); draw('chat'); }
}
function lock() {
  clearSecrets();
  const n = generation;
  draw('locked');
  fetch('/api' + location.pathname, { method: 'HEAD', cache: 'no-store', redirect: 'error' }).then(r => {
    if (n !== generation || scene !== 'locked') return;
    if (r.status === 404) draw('gone');
    else if (!r.ok) alertText('服务暂时不可用，请稍后再试。');
  }).catch(() => { if (n === generation && scene === 'locked') alertText('连接中断，请检查服务后重试。'); });
}
function refreshLetter() {
  const letter = letterData(), body = $('#letter-body'), signature = $('#signature-output');
  body.textContent = letter.content || '你的话，会慢慢落在这里。';
  body.classList.toggle('empty', !letter.content);
  signature.textContent = letter.signature;
  signature.hidden = !letter.signature;
}
function reviewAnswers(skip = false, early = false) {
  const i = draft.index, text = $('#answer').value.trim();
  if (!skip && !early && !text) return alertText('先写一句，或点「跳过这题」。');
  draft.answers[i] = skip ? '' : text;
  if (i < 2 && !early) {
    draft.index++;
    draw('chat');
    if (matchMedia('(min-width: 821px)').matches) $('#answer').focus({ preventScroll:true });
    return;
  }
  const values = early ? draft.answers.map((a,n) => n <= i ? a : '') : draft.answers.slice();
  const fingerprint = JSON.stringify(values);
  if (fingerprint !== draft.fingerprint) {
    const result = compose(values);
    if (!result.rows.length) return alertText('至少留下一句话。可以直接写你想保留的原话。');
    draft.fingerprint = fingerprint;
    draft.rows = result.rows;
    draft.only = result.only;
    if (early) draft.answers = values;
    if (values.some(s => /(?:不要|不用|不|别|无需)(?:留|写)?(?:署名|签名|名字|落款)/.test(s))) draft.signature = '';
  }
  draw('edit');
}
function checkLetter() {
  const data = letterData();
  if (!data.content.trim()) return alertText('信中至少需要一句话。');
  if (data.content.length > 5200 || new TextEncoder().encode(JSON.stringify(data)).length > 24200) return alertText('这封信有些长，请缩短到 5200 字以内再试。');
  if (draft.rows.some(r => r.check && !r.checked)) return alertText('有一处内容需要你亲自核对，确认后再继续。');
  draw('confirm');
}
function setBusy(value, selector, label) {
  saving = value;
  for (const el of document.querySelectorAll('button,input,textarea')) el.disabled = value;
  if ($(selector)) $(selector).innerHTML = label;
}
async function api(path, method, body) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    return await fetch('/api' + path, {
      method, signal: controller.signal, cache: 'no-store', redirect: 'error', credentials: 'omit',
      ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {})
    });
  } finally { clearTimeout(timeout); }
}
async function commit() {
  if (saving) return;
  const n = generation;
  if (scene === 'confirm') {
    let phrase = $('#pass').value;
    if (!validPassword(phrase)) return alertText('请用至少 10 个字符，包含至少 4 种不同字符。建议用独立长口令。');
    if (phrase !== $('#again').value) return alertText('两次口令不一致，请重新核对。');
    setBusy(true,'#save','正在加密…');
    try {
      const result = await seal(letterData(), phrase, isDemo());
      if (n !== generation) return;
      pending = result;
    } catch {
      if (n !== generation) return;
      setBusy(false,'#save',icon('lock')+'确认内容并私密保存');
      alertText('本地加密没有完成，未上传。请检查信件长度和浏览器支持。');
      return;
    } finally { phrase = ''; }
    $('#pass').value = $('#again').value = '';
  } else if (scene === 'waiting' && pending) setBusy(true, '#retry-save', '正在重试…');
  else return;
  try {
    const { path, body } = pending;
    const response = await api(path, 'POST', body);
    if (n !== generation) return;
    if (!response.ok || !(await response.json()).ok) throw new Error('Save not acknowledged');
    const readback = await api(path, 'GET');
    if (!readback.ok) throw new Error('Cannot verify');
    const verified = await readback.json();
    if (['v','box','salt','iv'].some(k => verified[k] !== body[k])) throw new Error('Mismatch');
    if (n !== generation) return;
    clearSecrets();
    history.replaceState(null, '', path);
    spent = elapsed();
    draw('done');
  } catch {
    if (n !== generation) return;
    saving = false;
    draft = null;
    draw('waiting');
  }
}
async function unlockLetter() {
  if (saving || scene !== 'locked') return;
  let pass = $('#unlock-pass').value;
  if (!pass) return alertText('请输入写信时设置的口令。');
  const n = generation;
  setBusy(true,'#unlock','正在本地解锁…');
  try {
    const response = await api(location.pathname,'GET');
    if (n !== generation) return;
    if (response.status === 404) { clearSecrets(); draw('gone'); return; }
    if (!response.ok) throw new Error('Unavailable');
    const body = await response.json();
    let result;
    try { result = await unseal(location.pathname, body, pass); }
    catch {
      if (n !== generation) return;
      alertText('口令不正确或密封件已损坏，未能解锁。');
      return;
    }
    if (n !== generation) return;
    clearSecrets();
    opened = result;
    draw('opened');
  } catch {
    if (n === generation) alertText('暂时无法读取，请检查本机服务后重试。');
  } finally {
    pass = '';
    if (n === generation && $('#unlock-pass')) {
      $('#unlock-pass').value = '';
      setBusy(false, '#unlock', icon('lock')+'解锁并读信');
      $('#unlock-pass').focus();
    }
  }
}
async function deleteLetter() {
  if (!opened || saving) return;
  const n = generation;
  dialog.close();
  setBusy(true,'#remove','正在删除…');
  try {
    const res = await api(location.pathname,'DELETE',{ token: opened.token });
    if (n !== generation) return;
    if (!res.ok && res.status !== 404) throw new Error('Not confirmed');
    clearSecrets();
    draw('gone');
    toast('这封信的入口已失效。');
  } catch {
    if (n !== generation) return;
    setBusy(false,'#remove',icon('trash')+'删除这封信');
    alertText('删除结果未确认，请检查网络或重新打开入口核实。');
  }
}
async function copyURL() {
  try { await navigator.clipboard.writeText(cardURL()); toast('已复制入口，不含口令。'); }
  catch {
    $('#card-url').focus();
    $('#card-url').select();
    toast('入口已选中，请手动复制。');
  }
}
function downloadNdef() {
  const bytes = ndefURI(cardURL());
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/octet-stream' }));
  const a = document.createElement('a');
  a.href = url; a.download = 'Mark-entry.ndef'; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  toast('已请求下载 NDEF 网址记录，未写入实体卡。');
}
async function writeNFC() {
  if (carrier !== 'blank' || isLocal() || !window.isSecureContext || !('NDEFReader' in window)) return;
  dialog.close();
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 30000);
  $('#nfc').disabled = true;
  alertText('请将一张空白 NFC 卡贴近设备。');
  try {
    const reader = new NDEFReader();
    await reader.write({ records: [{ recordType: 'url', data: cardURL() }] }, { overwrite: false, signal: ctl.signal });
    alertText('设备报告已写入。请用另一台手机碰读核对，确认只出现锁定页。');
  } catch {
    alertText('尚未确认写卡成功。请检查权限、空白卡和设备，或改用 NDEF 文件。');
  } finally {
    clearTimeout(timer);
    if ($('#nfc')) $('#nfc').disabled = false;
  }
}

function goBack(i) {
  draft.answers[draft.index] = $('#answer').value;
  draft.index = i;
  draw('chat');
  $('#answer').focus();
}
function chooseArt(k) {
  if (!Object.hasOwn(themes,k) || scene !== 'edit') return;
  draft.art = k;
  $('.desk').outerHTML = postcard(letterData(), 'edit-card');
  $('#art-' + k).focus({ preventScroll: true });
}
function chooseCollection(k) {
  if (!Object.hasOwn(collections,k) || !['chat','edit'].includes(scene)) return;
  draft.series=k;
  if (scene === 'chat') {
    draft.art=collections[k].art;
    $('.showcase').outerHTML=displayCase(draft);
    $('#prompt').textContent=guidedPrompt(draft.index,draft,question(draft.index,draft.answers));
  } else $('.desk').outerHTML=postcard(letterData(),'edit-card');
  $('#series-'+k).focus({ preventScroll:true });
}
function chooseJourney(k) {
  if (!Object.hasOwn(journeys,k) || scene!=='chat') return;
  draft.journey=k;
  $('.journeys').outerHTML=journeyPicker(draft);
  $('#prompt').textContent=guidedPrompt(draft.index,draft,question(draft.index,draft.answers));
  $('#journey-'+k).focus({ preventScroll:true });
}
function sleeveModal() {
  if(scene !== 'done') return;
  try {
    const canvas=sleeve(cardURL());
    modal('独立二维码卡套签','<div id="sleeve-view"></div><p>二维码仅含锁定页网址，不含口令、信件、系列或官网产品编号。请勿公开卡签，也不要覆盖原卡芯片。</p>'+
      (isLocal()?'<p class="local-warning">当前是本机入口，只能在本机打开。跨手机使用需从获准的 HTTPS 地址重新生成。</p>':'<p>打印前请先扫码确认入口可达，解锁后再核对图文。</p>'),
      button('dialog-ok','返回','secondary')+button('download-sleeve',icon('download')+'保存 PNG 卡签','primary'));
    $('#sleeve-view').append(canvas);
  } catch { alertText('暂时无法生成卡签。请复制入口或下载 NDEF。'); }
}
function setLine(i, value) {
  draft.rows[i].text = value;
  $('#line-' + i).value = value;
  $('#row-' + i + ' b').textContent = rowStatus(draft.rows[i]);
  refreshLetter();
  toast('已更新这句话。');
}
document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b || saving || b.disabled) return;
  const d = b.dataset;
  if (d.back !== undefined) return goBack(Number(d.back));
  if (d.art) return chooseArt(d.art);
  if (d.series) return chooseCollection(d.series);
  if (d.journey) return chooseJourney(d.journey);
  if (d.carrier && scene==='done' && ['official','blank'].includes(d.carrier)) {
    carrier=d.carrier;
    const y=scrollY;
    app.innerHTML=entryView();
    window.scrollTo({top:y,behavior:'instant'});
    $('#carrier-'+carrier).focus({preventScroll:true});
    return;
  }
  if (d.restore !== undefined) return setLine(d.restore, draft.rows[d.restore].source);
  if (d.suggest !== undefined) return setLine(d.suggest, draft.rows[d.suggest].suggested);
  if (d.toggle) {
    const field = $('#' + d.toggle);
    const shown = field.type === 'password';
    field.type = shown ? 'text' : 'password';
    b.setAttribute('aria-label', shown ? '隐藏口令' : '显示口令');
    b.innerHTML = icon(shown ? 'hide' : 'eye');
    return;
  }
  switch (b.id) {
    case 'privacy': return privacy();
    case 'card-guide': return modal('Mark印 名片与时间胶囊',guideCopy(),button('dialog-ok','返回胶囊','primary'));
    case 'dialog-ok': case 'close-dialog': return dialog.close();
    case 'cancel': return modal('清空这封草稿？', '<p>本页的对话、信笺和口令都会清空。已经封存的信不会受到影响。</p>',
      button('dialog-ok','继续写','secondary')+button('discard','清空草稿','primary'));
    case 'discard': enterHome(false); return toast('草稿已清空。');
    case 'demo':
      if (draft.answers.some(Boolean) || $('#answer').value) return modal('切换到虚构试写？','<p>当前草稿会清空。演示区独立存放，请只用虚构内容。</p>',button('dialog-ok','取消','secondary')+button('enter-demo','进入演示区','primary'));
      // falls through
    case 'enter-demo': enterHome(true);
      // falls through
    case 'fill-sample': {
      const input = $('#answer');
      input.value = demoLines[draft.index];
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.focus();
      return;
    }
    case 'next': return reviewAnswers();
    case 'skip':
      if ($('#answer').value.trim()) return modal('跳过这一问？','<p>这一问的内容不会放进信里。</p>',button('dialog-ok','继续写','secondary')+button('skip-confirm','确认跳过','primary'));
      return reviewAnswers(true);
    case 'skip-confirm': dialog.close(); return reviewAnswers(true);
    case 'early': return reviewAnswers(false,true);
    case 'back-chat': return draw('chat');
    case 'preview': return checkLetter();
    case 'back-edit': return draw('edit');
    case 'save': case 'retry-save': return void commit();
    case 'try-open': history.replaceState(null, '', pending.path); return lock();
    case 'start-again': return modal('已经收好入口了吗？','<p>本页没有信件列表。离开前请先保存入口，口令需要另外保管。</p>', button('dialog-ok','留在这里','secondary')+button('home','开始新信','primary'));
    case 'home': return enterHome(false);
    case 'copy-url': return void copyURL();
    case 'sleeve': return sleeveModal();
    case 'download-sleeve': return void saveSleeve($('#sleeve-view canvas')).then(()=>{dialog.close();toast('已请求保存卡签。请把口令另外保管。');}).catch(()=>toast('下载失败，请检查浏览器权限。'));
    case 'ndef': return downloadNdef();
    case 'nfc-help': return modal('把入口写进 NFC 卡', '<p>先在获准且手机可达的 HTTPS 地址打开这项服务。使用同一密文库和相同卡片路径，在那里解锁后查看新入口。</p><p>用支持的工具把复制的网址写为 URI 记录，或导入下载的原始 NDEF 文件。只用空白测试卡，不要写入口令。</p><p>碰读后应先见统一锁定页，输入独立口令才显示图文。本机地址不能在其他手机回读。</p>',button('dialog-ok','知道了','primary'));
    case 'nfc': return modal('准备好空白测试卡', '<p>将把这封信的入口网址写入一张空白卡，不含信件或口令。浏览器可能请求 NFC 权限。</p>',button('dialog-ok','取消','secondary')+button('write-blank','开始写卡','primary'));
    case 'write-blank': return void writeNFC();
    case 'open-lock': case 'relock': return lock();
    case 'lost': return modal('口令无法找回','<p>解锁口令仅在本机派生密钥，服务没有副本。请检查输入法、大小写、空格和你自行保存的口令。</p>', button('dialog-ok','我知道了','primary'));
    case 'unlock': return void unlockLetter();
    case 'entry': clearSecrets(); spent = 0; return draw('done');
    case 'remove': return modal('永久删除这封信？','<p>会删除服务中的这份密封件，已复制的链接和 NFC 卡入口随即失效。此操作无法撤销。</p>',button('dialog-ok','保留这封信','secondary')+button('confirm-delete','确认永久删除','primary'));
    case 'confirm-delete': return void deleteLetter();
  }
});
document.addEventListener('input', e => {
  const t = e.target;
  if ($('#error')) alertText('');
  if (t.id === 'answer') {
    draft.answers[draft.index] = t.value;
    $('#count').textContent = String(t.value.length);
  } else if (t.dataset.line !== undefined) {
    draft.rows[t.dataset.line].text = t.value;
    $('#row-' + t.dataset.line + ' b').textContent = rowStatus(draft.rows[t.dataset.line]);
    refreshLetter();
  } else if (t.dataset.ack !== undefined) {
    draft.rows[t.dataset.ack].checked = t.checked;
  } else if (t.id === 'signature') {
    draft.signature = t.value;
    refreshLetter();
  }
});
document.addEventListener('keydown', e => {
  touch();
  if (e.isComposing || e.keyCode === 229 || e.repeat || dialog.open || saving) return;
  if (e.key === 'Escape' && scene === 'opened') { lock(); return; }
  if (e.key !== 'Enter' || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) return;
  if (e.target.id === 'answer' && !matchMedia('(pointer: coarse)').matches) {
    e.preventDefault();
    reviewAnswers();
  } else if (e.target.id === 'unlock-pass') { e.preventDefault(); void unlockLetter(); }
  else if (e.target.id === 'pass') { e.preventDefault(); $('#again').focus(); }
  // The confirmation button is deliberately the only way to seal a draft.
});
document.addEventListener('pointerdown', touch);
document.addEventListener('scroll', touch, { passive: true });
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden' && (scene === 'opened' || (scene === 'locked' && saving))) lock();
});
window.addEventListener('pagehide', clearSecrets);
window.addEventListener('pageshow', e => { if (e.persisted) init(); });
window.addEventListener('popstate', () => { clearSecrets(); init(); });
init();

