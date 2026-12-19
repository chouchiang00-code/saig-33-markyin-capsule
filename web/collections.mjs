// All drawings are original. The three names reference the public Mark印 home page.
// No product images, official logo, card serial numbers, or registration data are used.
export const collections = {
  phoenix: { title:'凤求凰', emblem:'双凤衔月', color:'#9f3221', dark:'#3a1112', light:'#ee8051', accent:'#5bb7a3', art:'river',
    prompts:['出发前，最想和谁一起去看什么？','在展柜前，哪个瞬间让你想起了一个人？','今天，有哪一刻想留给十年后的自己？'],
    follow:'如果回到那个瞬间，你还会记得哪一个细节？' },
  sword: { title:'遥遥领先', emblem:'青锋破晓', color:'#125956', dark:'#092424', light:'#68bbb1', accent:'#dc5d3f', art:'stars',
    prompts:['下一段旅程，你想给自己定一个什么小目标？','眼前这件展品，有哪一点让你停下了脚步？','回头看今天，哪一步值得为自己记住？'],
    follow:'这一步里，哪一点最像现在的你？' },
  cup: { title:'微醺', emblem:'云纹金樽', color:'#654477', dark:'#231a39', light:'#be7e9d', accent:'#b5dbb8', art:'window',
    prompts:['想象下一段旅程，你期待遇到什么气味或声音？','展厅里的哪一抹颜色、哪一种声音让你难忘？','今天，有哪一点微小的欢喜值得收藏？'],
    follow:'闭上眼睛，那一刻还有什么声音、气味或颜色？' }
};
export const journeys = { before:'行前心愿', during:'馆中一刻', after:'行后留印' };
export const official = Object.freeze({
  home:'https://www.markyin.com/home',
  products:'https://www.markyin.com/showProduct',
  privacy:'https://www.markyin.com/museum/muse_privacy.html',
  agreement:'https://www.markyin.com/museum/muse_userinfo.html'
});
export function officialLink(key,label,id,cls='') {
  if(!Object.hasOwn(official,key)) throw new Error('Unknown official page');
  return `<a id="${id}" class="official ${cls}" href="${official[key]}" target="_blank" rel="noopener noreferrer external" referrerpolicy="no-referrer">${label}<span aria-hidden="true">↗</span></a>`;
}
export function guidedPrompt(index, draft, original) {
  const collection=collections[draft.series];
  if (index===0) return collection.prompts[Object.keys(journeys).indexOf(draft.journey)];
  // Emotional tone and explicit corrections take precedence over decorative prompts.
  if (index===1 && original.startsWith('说起「')) {
    if (draft.journey==='before') return '如果一切如愿，你想让未来的自己记住什么？';
    if (draft.journey==='during') return '离开展厅后，最想带走的是哪一个细节？';
    return collection.follow;
  }
  return original;
}
let sequence=0;
const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
function bird(id,tint) {
  const gold='url(#gold'+id+')', core='url(#color'+id+')';
  return `<g stroke="${gold}" stroke-linecap="round" stroke-linejoin="round">
    <path d="M-6-72Q-13-80-24-78C-39-94-60-85-78-107Q-72-82-44-76Q-84-80-98-91Q-80-62-54-62Q-78-34-52-12Q-24 11-40 26Q-75 51-98 5Q-104 50-64 61Q-22 70-7 35Q9-5-25-28C-58-54-32-65-6-72Z" fill="${gold}" stroke-width="1.5"/>
    <path d="M-19-71Q-58-66-40-36Q-38-57-19-71" fill="${core}" stroke="none"/>
    <circle cx="-31" cy="-72" r="3.8" fill="#281817" stroke="none"/><circle cx="-31" cy="-72" r="1.2" fill="#fff4c1"/>
    <path d="M-50-66Q-94-76-110-46Q-87-59-67-51M-41-13Q-100-41-102-106Q-76-29-48-33Z" fill="none" stroke-width="2.1"/>
    <path d="M-32 25Q-92 36-119-41Q-123 46-71 63Q-43 69-32 25Z" fill="${tint}" stroke-width="3"/>
    ${repeat(5,i=>`<path d="M${-36-i*5} ${30+i*2}Q${-83-i*4} ${35+i*7} ${-110+i*1.5} ${-18+i*11}" fill="none" stroke-width="1.6"/>`)}
    <path d="M-45 55C-43 82-118 63-103 115C-93 145-37 125-57 97C-67 84-87 96-78 105C-70 113-63 108-67 103" fill="none" stroke-width="4"/>
    <path d="M-26 55C-38 90-7 101-23 130C-36 157-86 158-102 139Q-37 155-43 107Q-53 88-26 55Z" fill="${gold}" stroke-width="1.2"/>
    <path d="M-73 63Q-144 75-125 129M-23 55C-2 90-10 134-35 154" fill="none" stroke-width="1.5"/>
  </g>`;
}
function phoenix(id,tint){
  return `<g transform="translate(180 244) scale(.95)">${bird(id,tint)}
    <g transform="scale(-1 1)">${bird(id,'#d95637')}</g>
    <path d="M0-140Q-29-119 0-91Q29-119 0-140" fill="url(#gold${id})"/><path d="M0-127Q-13-116 0-103Q13-116 0-127" fill="${tint}"/>
    <path d="M0 58Q-21 90 0 125Q21 90 0 58" fill="url(#gold${id})"/><path d="M0 72Q-9 91 0 110Q9 91 0 72" fill="${tint}"/>
    <circle cy="-42" r="17" fill="url(#gold${id})"/><circle cy="-42" r="12" fill="#ac3825"/><circle cy="-42" r="8" fill="#f9c982"/>
    <path d="M0-21l6 23-6 13-6-13z" fill="url(#gold${id})"/>
  </g>`;
}
function sword(id,tint) {
  const gold='url(#gold'+id+')';
  return `<g transform="translate(180 243) rotate(22)">
    <g fill="none" stroke="${gold}"><ellipse rx="116" ry="69" transform="rotate(-50)" stroke-width="2"/><ellipse rx="122" ry="75" transform="rotate(-50)"/>
    ${repeat(14,i=>`<path transform="rotate(${i*360/14})" d="M0-112v-24m0 3l-3 4m3-4 3 4" stroke-width="1.2"/>`)}</g>
    <path d="M0-160L22-103 17 65H-17L-22-103Z" fill="${gold}" stroke="#fff4bd" stroke-width="1.4"/>
    <path d="M0-149L16-104 13 63H0Z" fill="#3c6961"/><path d="M0-149L-17-104 -13 63H0Z" fill="#7bb29d"/>
    ${repeat(10,i=>`<path d="M-14 ${-102+15*i}l14-9 14 9-14 10z" fill="none" stroke="${gold}" stroke-width="1.3"/>`)}
    <path d="M0-152V58" stroke="#fff5bc" stroke-width="2.3"/>
    <path d="M-43 48q42 12 86 0l-3 18-40 14-40-14z" fill="${gold}" stroke="#ffdeb1" stroke-width="1.7"/>
    <path d="M-36 56q37 7 72 0l-30 12h-13z" fill="#22564f"/><circle cy="64" r="9" fill="${tint}" stroke="#ffe2a5" stroke-width="2"/>
    <path d="M-10 75h20v56h-20z" fill="${gold}"/>
    ${repeat(6,i=>`<path d="M-13 ${81+i*8}h26" stroke="#834b2d" stroke-width="4"/>`)}
    <path d="M-22 127h44l-6 12h-32z" fill="${gold}"/><path d="M0 139q8 27 36 15t36-17q-31 36-61 28Z" fill="${tint}"/>
  </g>`;
}
function cup(id,tint) {
  const gold='url(#gold'+id+')';
  return `<g transform="translate(180 253)" stroke="${gold}" stroke-linejoin="round" stroke-width="3">
    ${repeat(2,i=>`<g transform="scale(${i?-1:1} 1)" fill="none">
      <path d="M50-56Q53-94 94-107T125-76Q111-41 80-78Q108-71 104-89Q79-97 78-79L61-30"/>
      <path d="M75-27Q134-56 119 2T58 30Q66 2 84 12T99-9Q99-16 91-11" stroke-width="6"/>
      <path d="M59 80Q115 86 102 120Q95 142 49 117Q21 88 0 108" stroke-width="4"/>
      <path d="M-16-98C-36-145-70-91-82-133Q-64-109-50-131Q-15-152-17-119"/>
    </g>`)}
    <path d="M-54-73Q-45-35-64-25Q-92-7-73 28Q-62 51-31 60L-24 81 -51 98Q0 110 51 98L24 81 31 60Q62 51 73 28Q92-7 64-25Q45-35 54-73Z" fill="url(#color${id})" stroke-width="5"/>
    <ellipse cy="-73" rx="67" ry="15" fill="${gold}"/><ellipse cy="-74" rx="53" ry="7" fill="#411f3a" stroke="none"/>
    <path d="M-49-50Q0-41 49-50M-53-39Q0-30 53-39M-66-21Q0-14 66-21M-64 33Q0 44 64 33M-33 59Q0 65 33 59M-25 80Q0 87 25 80" fill="none"/>
    ${repeat(5,i=>`<g transform="translate(${(i-2)*27} 8)"><path d="M0-20l13 20L0 22-13 0Z" fill="${i%2?gold:tint}" stroke-width="2"/><circle r="4" fill="#4f375c" stroke="none"/></g>`)}
    <path d="M-34 94Q0 99 34 94" stroke-width="5"/>
    <circle cy="-126" r="12" fill="${tint}" stroke-width="2"/>
  </g>`;
}
function cloud(x,y,sign,stroke) {
  return `<g transform="translate(${x} ${y}) scale(${sign} 1)" fill="none" stroke="${stroke}" stroke-width="1.4">
   <path d="M0 0q22 0 24-13q12-28 36-9Q75-4 55-1Q38-3 46-15Q54-22 56-13M4 5h62q25 0 17 13Q71 26 72 15M68-7q21-9 31 15h14"/>
  </g>`;
}
export function foil(key,small=false) {
  const c=collections[key], id='c'+(++sequence), gold='url(#gold'+id+')';
  const icon={phoenix,sword,cup}[key](id,c.accent);
  const points=small?'':repeat(200,i=>`<circle cx="${(137*i+23)%355}" cy="${(97*i*i+23*i+20)%508}" r="${.3+i%3*.32}" opacity="${.13+i%6*.055}" fill="#ffefb8"/>`);
  return `<div class="foil foil-${key}" role="img" aria-label="${c.title}系列灵感 · ${c.emblem}，AI 辅助原创卡面">
    <svg aria-hidden="true" viewBox="0 0 360 510" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="gold${id}" x1=".1" x2=".9" y1="0" y2="1"><stop stop-color="#a15c2b"/><stop offset=".23" stop-color="#f2bc68"/><stop offset=".43" stop-color="#fff2bb"/><stop offset=".55" stop-color="#c78940"/><stop offset=".78" stop-color="#ffe4a5"/><stop offset="1" stop-color="#b16d30"/></linearGradient>
      <radialGradient id="color${id}" cx=".44" cy=".34" r=".8"><stop stop-color="${c.light}"/><stop offset=".42" stop-color="${c.color}"/><stop offset="1" stop-color="${c.dark}"/></radialGradient>
      <pattern id="texture${id}" width="44" height="44" patternUnits="userSpaceOnUse" patternTransform="rotate(-25)"><path d="M0 0L22 22 44 0M0 22l22 22 22-22M0 0l44 44M0 44L44 0" stroke="#ffd890" stroke-width=".55" fill="none" opacity=".17"/><circle cx="22" cy="22" r="4" fill="none" stroke="#ffd890" opacity=".18"/></pattern>
    </defs>
    <rect x="0" y="0" width="360" height="510" rx="18" fill="url(#color${id})"/>
    <rect width="360" height="510" rx="18" fill="url(#texture${id})"/>${points}
    <g fill="none" stroke="${gold}">
      <rect x="6" y="6" width="348" height="498" rx="14" stroke-width="2.3"/><rect x="10" y="10" width="340" height="490" rx="12" opacity=".76"/>
      <path d="M19 53Q52 53 52 20H308Q308 53 341 53V456Q308 456 308 490H52Q52 456 19 456Z" stroke-width="1.2"/>
      ${repeat(4,i=>`<g transform="translate(${i%2?360:0} ${i>1?510:0}) scale(${i%2?-1:1} ${i>1?-1:1})"><path d="M20 40Q42 42 41 20Q21 20 20 40ZM24 34L38 22M15 46Q47 46 47 16" stroke-width="2"/></g>`)}
      <circle cx="180" cy="243" r="142" stroke-width="2.1"/><circle cx="180" cy="243" r="136" opacity=".67"/>
      <circle cx="180" cy="243" r="115" opacity=".46"/><circle cx="180" cy="243" r="102" fill="${c.dark}" opacity=".44"/>
      ${repeat(60,i=>`<path d="M180 106v${i%5?6:13}" transform="rotate(${i*6} 180 243)" stroke-width="${i%5?1:2.5}"/>`)}
      ${repeat(24,i=>`<path d="M180 157l16 45-16 42-16-42Z" transform="rotate(${i*15} 180 243)" stroke-width=".65" opacity=".32"/>`)}
    </g>
    ${cloud(20,98,1,gold)}${cloud(340,98,-1,gold)}
    ${cloud(20,390,1,gold)}${cloud(340,390,-1,gold)}
    ${icon}
    <g fill="${gold}">
      <path d="M180 55l5 13 13 4-13 5-5 13-5-13-13-5 13-4zM82 430h52v2H82zM226 430h52v2h-52z"/>
      <path d="M180 399l5 13 13 4-13 5-5 13-5-13-13-5 13-4z"/>
    </g>
    </svg>
    <span class="foil-brand" aria-hidden="true">M A R K　印</span>
    <strong aria-hidden="true">${c.title}</strong>
  </div>`;
}
export function seriesPicker(draft) {
 return `<div class="series-picker" role="group" aria-label="选择系列灵感">${Object.entries(collections).map(([k,c])=>
   `<button type="button" id="series-${k}" data-series="${k}" aria-pressed="${draft.series===k}"><i class="dot dot-${k}"></i>${c.title}</button>`).join('')}</div>`;
}
export function journeyPicker(draft) {
 return `<div class="journeys" role="group" aria-label="选择写信场景">${Object.entries(journeys).map(([k,label])=>
   `<button type="button" id="journey-${k}" data-journey="${k}" aria-pressed="${draft.journey===k}">${label}</button>`).join('')}</div>`;
}
export function displayCase(draft) {
 const others=Object.keys(collections).filter(k=>k!==draft.series);
 return `<aside class="desk showcase" aria-label="Mark印系列原创卡面">
   <div class="collect-top"><span>楚文化 · 系列灵感</span>${officialLink('products','官网产品展示','official-products')}</div>
   <div class="deck">
      <div class="flare"></div><div class="ring"></div>
      <div class="back-card behind-left" aria-hidden="true">${foil(others[0],true)}</div>
      <div class="back-card behind-right" aria-hidden="true">${foil(others[1],true)}</div>
      <div class="featured" id="chosen-card">${foil(draft.series)}</div>
   </div>
   <div class="collection-bottom">
    <p class="collection-label"><span>${collections[draft.series].emblem}</span>AI 辅助原创卡面</p>
    ${seriesPicker(draft)}
    <p class="product-source">取材于官网 12 个主题系列中的 3 款</p>
   </div>
 </aside>`;
}
export function guideCopy() {
 return `<div class="guide">
   <p>Mark印 官网介绍了以 56 件楚文化文物为灵感的 12 个主题系列。这里选取三个系列名，自绘卡面，陪你从参观前的期待写到回程的记忆。</p>
   <h3>有 Mark印 名片</h3>
   <p>按产品说明用手机轻触原卡，体验官方导览。需查验产品时，请自行前往官网首页的「防伪查询」。这里不索取产品编号，也不改写、绑定或验证原卡。</p>
   <div class="guide-links">${officialLink('home','官网首页与防伪查询','guide-home')}${officialLink('products','产品展示','guide-products')}</div>
   <h3>把时间胶囊随卡带走</h3>
   <p>本人确认后下载独立的二维码卡套签，放在卡套内。也可用另一张空白 NFC 标签写入 NDEF 网址。两种入口都只指向锁定页。</p>
   <p>本机地址仅在本机有效。手机回读要使用获准、可达的 HTTPS 地址和相同密文库，不能承诺长期在线。</p>
   <h3>外部链接与隐私</h3>
   <p>本工具是独立参赛原型。点击才会另开官网，链接固定，不附带本页地址、口令或信件。外站有独立的服务条款。</p>
   <div class="guide-links">${officialLink('privacy','官网隐私政策','guide-privacy')}${officialLink('agreement','官网用户协议','guide-agreement')}</div>
 </div>`;
}

