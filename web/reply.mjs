/** A small, deterministic Chinese writing assistant. Every change is reviewable. */
const SKIP = /^(?:(?:这一?题|这一?问|这个问题|这里|这个|我|想|先|请|可以|暂时|就|直接|还是|要|不如)*)?(?:跳过|略过|不写了?|不答了?|不想回答|不填了?|没有了?|skip)(?:这一?题|这一?问|这个问题|吧|啦|了|一下)?[。！! .，,]*$/i;
const NO_NAME = /^(?:(?:请|我|先|这次|最后|末尾|也|就|此处|希望)*)?(?:不要|不需要|无需|别|不用|不)(?:写|加|留|填|标)?(?:我(?:的)?)?(?:名字|署名|签名|落款)[。！! .]*$/;
const DIRECTIVE = /^(?:(?:请|我|帮我|想|希望|你|把|就|给我|这句|这一句|原话|原句|原封不动|务必|只|最后|原样|一字不差地|要|最想|可以|需要|仅|仅仅|仅需|的|下面|这段|那个|那句|为|是|说|留|下|住|着|写|入|进|去|放进|加上|保留|记得|记住|照抄|信中|信里|一句|话|句子|这|个|字|内容|原文|记下|照着|[：:，,。、\s])+)/;
const NUM = '[0-9０-９一二三四五六七八九十百千万亿两零〇半点廿]+(?:[.．][0-9０-９]+)?';
const UNIT = '(?:公里|千米|厘米|毫升|公斤|千克|分钟|小时半|小时|个月|星期|千瓦|平方米|公里路|元|万|米|克|斤|杯|个|名|次|张|幅|趟|遍|年|月|周|日|天|岁|时|点|分|秒|页|里|朵|只|步|场|站|节|盆|回|本|顿|束|公里路|章|首|条|枚|把|台|套|件|碗|晚|份|颗|株|封|集|座|轮|组|课|季|%|％|km|kg|min|m|h)';
const PERIOD = '每(?:个)?(?:星期|季度|礼拜|天|周|月|年|日|季)';
const FREQ = new RegExp('^(' + PERIOD + ')(' + NUM + UNIT + ')$', 'iu');
const WRITING_NOTE = /^(?:请|希望你|麻烦你)?(?:(?:别|不要|不能|不必|不用)(?:把.{0,18}?)?(?:写成|改成|描述为|写成了|当作)|(?:不|不要|不用|请勿|别)(?:修改|改动|改写|润色)(?:这些|这段|上面|我的|任何)?(?:话|文字|原话|内容)?[。！!\s]*$)/u;
const REL = /(姐姐|妹妹|哥哥|弟弟|妈妈|爸爸|爷爷|奶奶|外公|外婆|姥姥|姥爷|舅舅|叔叔|阿姨|姑姑|伯伯|女儿|儿子|太太|丈夫|爱人|妻子|朋友|同学|同事|老师|闺蜜|家人|小伙伴)/gu;
const FIX = /^(?:(?:等等|等一下|对不起|抱歉|不好意思|那个|哦|啊|不对|不对了|重来|我)?[，,：:\s]*)(?:(?:我)?(?:讲错|写错|记错|说错|打错|弄错|改口|更正|改正|纠正|修改|纠错)(?:了|一下|下|刚才的|前面的)?|不对|改成|改为|应该是|其实是|实际是|准确说(?:是)?|确切地说)[，,。！!：:\s]*(?:应(?:该)?(?:为|是)|实际上是|正确的是|其实是|改(?:成|为)|是|为)?\s*/;
const strip = text => text.trim().replace(/[。.!！,，]+$/u, '').trim();
const isSkip = s => !s.trim() || SKIP.test(s.trim()) || NO_NAME.test(s.trim());
const markup = /[“「『"‘](.*?)[”」』"’]/su;
const excerpt = (s, count) => {
  const chars = [...strip(s).replace(/\s+/g, ' ')];
  return chars.slice(0, count).join('') + (chars.length > count ? '…' : '');
};
export function question(index, answers) {
  if (index === 0) return '今天，有什么小事值得留下？';
  const a = answers[0]?.trim() || '', b = answers[1]?.trim() || '';
  if (index === 1) {
    if (isSkip(a)) return '那就换个角度。十年后，你想记得今天的哪个细节？';
    if (/难过|生气|不想|不愿|拒绝|告别|失望|不再|害怕|着急|痛苦|失去|失败|分开|可惜|遗憾|焦虑|担心|哭|吵架|争吵|离开|去世|离世|过世|离婚|伤心|不开心|难受|疲惫|不安|被迫|讨厌|不喜欢|分手|不要再|不提|算了|不说|不聊/.test(a)) return '不必再讲细节，这题也可以跳过。如果愿意，现在想对自己说什么？';
    if (/还没|没想好|没决定|不确定|犹豫|拿不准|纠结|或许|不知道|还在想|要不要/.test(a)) return '就让答案慢慢来。现在，有什么事是你想继续做的？';
    if (/陪|同行|一起|和我|我们|家人|朋友|伙伴|妈妈|爸爸|同学|老师|姐姐|哥哥|弟弟|妹妹/.test(a)) return '关于你们，有没有一个细节也想留在信里？';
    if (/想要|希望|打算|计划|梦想|决定|准备/.test(a)) return '关于这个心愿，哪一小步值得记住？';
    return '说起「' + excerpt(a, 16) + '」，你最想记住哪个细节？';
  }
  if (!isSkip(b) && (FIX.test(b) || /^不是(?!因为|说|我|为了|所有).+[，,]是/.test(b))) return '更正已记下。哪句话要原样保留？';
  return '十年后，你想让自己原样读到哪句话？';
}
function chunks(text) {
  const out = [];
  let quoted = '', s = '';
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    s += c;
    if (quoted) { if (quoted === c) quoted = ''; continue; }
    if ('“「『"‘'.includes(c)) { quoted = '”」』"’'['“「『"‘'.indexOf(c)]; continue; }
    if (/[。！？!?\n]/.test(c) || (c === '.' && (i + 1 === text.length || /\s/.test(text[i + 1])))) {
      // Keep "说错了。是三公里。" together.
      if (FIX.test(s) && !strip(s.replace(FIX, '')) && text.slice(i + 1).trim()) continue;
      if (s.trim()) out.push(s.trim());
      s = '';
    }
  }
  if (s.trim()) out.push(s.trim());
  return out;
}
function rawRequest(input, index) {
  const prefix = input.match(/^([^，,。；;\n]{2,18})[，,。；;\n]\s*/);
  if (prefix && NO_NAME.test(prefix[1])) input = input.slice(prefix[0].length);
  const isCommand = lead => lead && lead.replace(DIRECTIVE, '') === '' &&
    /(留|写|原样|记住|记下|原话|原句|照抄|说|这句|原文|只要)/.test(lead);
  const match = markup.exec(input);
  if (match) {
    const lead = input.slice(0, match.index).trim();
    const tail = input.slice(match.index + match[0].length).replace(/^[。.！!，,\s]+/, '').trim();
    const command = isCommand(lead);
    if ((command || (index === 2 && !lead)) && (!tail || NO_NAME.test(tail) || /^(?:请)?(?:原样)?保留[。.!！]*$/.test(tail))) {
      return { text: match[1], only: /只|仅/.test(lead) };
    }
  }
  const plain = input.match(/^([^：:\n]{1,36})[：:]\s*(.+)$/s);
  return plain && isCommand(plain[1]) ? { text: plain[2].trim(), only: /只|仅/.test(plain[1]) } : null;
}
function revise(rows, input) {
  if (/^(?:并?不是|不是)(?:因为|说|我|为了|所有|没|不|每|谁|只有|要|想)/u.test(input)) return null;
  const part = strip(input).replace(FIX, '').trim();
  const explicit = FIX.test(input);
  const reverse = explicit ? part.match(/^(?:.{0,15}?是)?([^，,]+)[，,]\s*(?:而)?不是(.+)$/u) : null;
  const change = reverse ? [reverse[0], reverse[2], reverse[1]] : part.match(/^(?:并?不是|不是|并非|不是说|别写|不要写|把|将)(.+?)(?:[，,]\s*(?:而?是|应为|要写|改成|改为)|而是|改成|改为|换成|换为|是)(.+)$/u);
  if (!change && !explicit) return null;
  const schedule = (change ? change[2] : part).match(FREQ);
  const clean = x => x.replace(/^[“「『"‘]|[”」』"’]$/g, '').trim();
  let from, to, selected;
  if (change) {
    from = clean(change[1]);
    to = clean(change[2]);
    selected = rows.filter(r => {
      if (!from || !to || !r.text.includes(from) || r.text.split(from).length !== 2) return false;
      const pos = r.text.indexOf(from);
      if (/^[0-9０-９一二三四五六七八九十百千万亿两零〇半廿]/.test(from) && pos > 0 &&
          /[0-9０-９一二三四五六七八九十百千万亿两零〇半廿.]/.test(r.text[pos-1])) return false;
      return true;
    });
  } else {
    const quantity = (schedule ? schedule[2] : part).match(new RegExp('^(' + NUM + ')(' + UNIT + ')$', 'iu'));
    const relation = part.match(REL);
    if (/^(?:其实是|实际是)/.test(input) && !quantity && relation?.[0] !== part) return null;
    const find = quantity ? new RegExp(NUM + quantity[2], 'giu') :
      relation?.length === 1 && relation[0] === part ? REL : null;
    if (find) {
      const matches = rows.flatMap(r => (r.text.match(find) || []).map(old => ({ r, old })));
      if (matches.length === 1) {
        from = matches[0].old;
        to = part;
        selected = [matches[0].r];
      }
    }
  }
  if (selected?.length === 1 && !selected[0].locked) {
    const r = selected[0];
    let corrected = r.text, before = from;
    // A new frequency is only applied if there is one unambiguous time base.
    if (schedule && !new RegExp('^' + PERIOD).test(from)) {
      const periods = corrected.match(new RegExp(PERIOD,'gu')) || [];
      if (periods.length !== 1) return false;
      before = periods[0]+from;
      corrected = corrected.replace(periods[0],schedule[1]).replace(from,()=>schedule[2]);
    } else corrected = corrected.replace(from, () => to);
    r.text = corrected;
    r.note = '依照更正 · ' + before + ' → ' + to;
    r.correction = input;
    return true;
  }
  // If we cannot identify a unique target, preserve the words and ask the writer to decide.
  return explicit || (change && rows.some(r=>r.text.includes(from))) ? false : null;
}

export function compose(items) {
  const rows = [];
  let only = false;
  const add = (text, source, note, locked = false, check = false) => {
    rows.push({ text, source, note, locked, check });
  };
  items.forEach((answer, index) => {
    const original = answer?.trim() || '';
    if (isSkip(original)) return;
    const exact = rawRequest(original, index);
    if (exact) {
      if (exact.only) { rows.length = 0; only = true; }
      if (exact.text.trim()) {
        const old = rows.find(r => strip(r.text) === strip(exact.text));
        if (old) {
          old.text = exact.text;
          old.note = '指定原话';
          old.locked = true;
        } else add(exact.text, exact.text, exact.only ? '仅保留这句' : '指定原话', true);
      }
      return;
    }
    const parts = chunks(original);
    // Avoid hundreds of controls when a long answer contains many short sentences.
    if (parts.length > 30) {
      add(original, original, '长段原文', index === 2);
      return;
    }
    for (const s of parts) {
      if (isSkip(s)) continue;
      if (WRITING_NOTE.test(s)) {
        add('', s, '写作要求未放入正文，请核对', false, true);
        continue;
      }
      const withTail = s.match(/^(.+?)[，,](然后|之后|以后|还想|希望|十年后|下次|明年|但|也想)(.+)$/u);
      if (withTail && FIX.test(withTail[1]) && revise(rows, withTail[1]) === true) {
        const extra = withTail[2] + withTail[3];
        add(extra, extra, '保留原句');
        continue;
      }
      const fixed = revise(rows, s);
      if (fixed === true) continue;
      if (fixed === false) {
        add(s, s, '更正指向不明，请手动核对', false, true);
      } else if (index === 2) {
        add(s, s, '指定原话', true);
      } else {
        const firstPerson = /^(?:想继续|希望自己|打算去|决定要|准备去|想试试|想再|想把|想去)/.test(s);
        add(firstPerson ? '我' + s : s, s, firstPerson ? '补入主语「我」' : '保留原句');
      }
    }
  });
  for (const r of rows) r.suggested = r.text;
  return { rows, only };
}
const two = n => String(n).padStart(2, '0');
export function localDate(d = new Date()) {
  return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate());
}
export function decade(date) {
  const [year, month, day] = date.split('-').map(Number);
  const y = year + 10, last = new Date(y, month, 0).getDate();
  return y + '-' + two(month) + '-' + two(Math.min(day, last));
}

