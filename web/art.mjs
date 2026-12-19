// Original postcard illustrations. All choices are bundled together, with no per-user asset requests.
export const themes = { river: '江岸落日', window: '窗前薄荷', stars: '星夜来信' };
let sequence = 0;
function repeat(count, draw) { return Array.from({ length: count }, (_, i) => draw(i)).join(''); }
function rng(seed) {
  return () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
}
function waves(n, seed, y, h, colors) {
  const r = rng(seed);
  return repeat(n, () => {
    const x = Math.floor(r() * 860), top = Math.round(y + r() * h), len = 3 + r() * 65;
    return `<path d="M${x} ${top}l${len.toFixed(0)} -.5 -6 ${(0.6 + r() * 2.8).toFixed(1)}z" fill="${colors[Math.floor(r()*colors.length)]}"/>`;
  });
}
function birds(x, y, scale, color) {
  return `<g transform="translate(${x} ${y}) scale(${scale})" fill="${color}">
  <path d="M-37-15Q-7-14 0-1Q12-11 37-7Q10-6-1 6Q-13-9-37-15Z"/>
  <path d="M47 21Q61 18 67 26Q74 19 91 20Q74 23 67 30Q62 24 47 21Z"/>
  <path d="M-53 37Q-38 36-33 42Q-25 37-15 39Q-28 41-33 46Q-38 40-53 37Z"/></g>`;
}
function clouds(color) {
  return `<g fill="${color}">
  <path d="M-20 44C41 44 54 4 149 36C169 42 170 63 203 59C240 55 258 72 326 74L-20 77Z"/>
  <path d="M548 68c32-7 70-3 97-21c40-27 66-15 95-8c44 10 85-45 154-21v57z"/>
  <path d="M139 144q32-6 51-15q36-18 70 2q18 8 47 12l88 3z"/>
  <path d="M716 115c19-3 21-9 48-11c29 0 37-20 96-21v33z"/></g>`;
}
function grass(x, y, amount, color) {
  const r = rng(280);
  return `<g transform="translate(${x} ${y})" fill="${color}">${repeat(amount, i => {
    const tx = Math.round(i*8), h = Math.round(10 + r()*43), dx = Math.round((r()-.75)*46);
    return `<path d="M${tx} 0Q${tx+dx} -${h*.4} ${tx+dx} -${h}Q${tx+3} -${h*.5} ${tx+5} 0Z"/>`;
  })}</g>`;
}
function river(id) {
  const r = rng(993);
  return `
  <defs>
    <linearGradient id="sky${id}" x2="0" y2="1"><stop stop-color="#eb7561"/><stop offset=".62" stop-color="#ffc081"/><stop offset="1" stop-color="#ffe7a7"/></linearGradient>
    <linearGradient id="sea${id}" x2=".2" y2="1"><stop stop-color="#f7a865"/><stop offset=".56" stop-color="#ed7956"/><stop offset="1" stop-color="#b75958"/></linearGradient>
  </defs>
  <path fill="url(#sky${id})" d="M0 0h860v260H0z"/>
  <circle cx="305" cy="171" r="85" fill="#ffdf91" opacity=".32"/>
  <circle cx="305" cy="171" r="73" fill="#ffefb1"/>
  ${clouds('#ffd79c')}
  <path d="M0 136q30-28 66-9q36 19 72 16q33-2 68 32q46 20 77 24q33 4 66 22l68 13H0z" fill="#dd755f"/>
  <path d="M860 113q-54 26-90 37q-65-15-109 11q-72 20-148 31q-85 6-113 24l-68 19h528z" fill="#ce6659"/>
  <path d="M860 177q-65-17-115 0q-27-5-73 12q-31-20-60-6q-69 25-126 23l-110 34h484z" fill="#92545c"/>
  <path d="M0 167l48-4 87 17 94 22 55 23 89 5v14H0Z" fill="#9c5660"/>
  <path fill="#6e4a59" d="M0 202Q116 199 176 221l41 7H0Z"/>
  <path fill="url(#sea${id})" d="M0 228h860v152H0z"/>
  ${waves(128, 20, 229, 131, ['#ffd68f','#b66055','#d26053','#fcaa6e'])}
  <g fill="#ffeab1">${repeat(28, i => {
    const w = Math.round((100-i*1.2)*r()+8), x = 305 + Math.round((r()-.5)*(32+i*3))-w/2;
    return `<path d="M${x} ${229+i*4.85}l${w} -1 -8 ${2 + r()*3}h-${w-5}z"/>`;
  })}</g>
  <g fill="#373f50"><path d="M0 215q39-10 62-3l81 17L0 235z"/><path d="M860 201l-47 6-20 17-60 6 127 2z"/></g>
  <g transform="translate(150 219)"><path d="M-4 24h48l-10 7H5z" fill="#303b4c"/><path d="M17-20v41H-5z" fill="#fff4cb"/><path d="M20-14v35h19z" fill="#d54937"/><path d="M17-21h2v46h-2z" fill="#484250"/></g>
  <g transform="translate(636 203)">
    <path d="M0 10L12-100h32L57 10Z" fill="#fff0bf"/><path d="M31-100h13L57 10H36Z" fill="#db9371"/>
    <path d="M7-54l3-27h37l3 27zM3-15l3-24h45l3 24z" fill="#d64a34"/>
    <path d="M31-81h16l3 27H33zM34-39h17l3 24H35Z" fill="#9f3938"/>
    <path d="M18 10v-13q6-8 12 0v13zM21-72h5v10h-5zM21-46h5v8h-5z" fill="#394052"/>
    <path d="M5-104h47v7H5zM7-107v-10h43v10h-2v-8H9v8z" fill="#283849"/>
    <path d="M12-107v-24h32v24z" fill="#fff1a5"/><path d="M12-131h3v25h-3zM26-131h3v25h-3zM41-131h4v25h-4z" fill="#2d3b4b"/>
    <path d="M6-131L28-148l22 17z" fill="#334052"/><path d="M26-157h3v14h-3z" fill="#344155"/>
    <path d="M33 9v-29l42-14 25 13V9z" fill="#f0c294"/><path d="M62 9v-29l19-11 19 11V9z" fill="#ffedb7"/>
    <path d="M29-19l16-16h40l18 16h-6L82-30 67-19z" fill="#973d38"/>
    <path d="M72-12h6v8h-6zM86-12h6v8h-6zM43-12h6v8h-6z" fill="#243447"/>
  </g>
  <path d="M513 269l40-20 19-26 32-2 24-14 67-2 53 7 18 32 53 21 41 1v39l-164-8-67-22z" fill="#524454"/>
  <path d="M506 272l39-7 48-22 26-4 13-15 45-5 21 20 43 4 31 29 88 30v78H412l61-29 55-6 49-22 56-3 77-20-68-18z" fill="#253948"/>
  <path d="M679 256l34 12 43-6 28 13 76 2v103H556l68-36 74-21 50-28z" fill="#142c3a"/>
  ${grass(695,311,28,'#142c3a')}
  <path d="M-8 300l40-16 31 25 47 8 32 29 82 34H-8z" fill="#243848"/>
  ${grass(-10,320,12,'#243848')}
  ${birds(463,104,.86,'#67454c')}
  ${birds(101,100,.49,'#753f46')}
  `;
}
function windowScene(id) {
  const r = rng(37);
  return `<defs><linearGradient id="air${id}" x2="0" y2="1"><stop stop-color="#5c9da1"/><stop offset="1" stop-color="#ffdf9c"/></linearGradient></defs>
  <path fill="url(#air${id})" d="M0 0h860v380H0z"/>
  <circle cx="557" cy="97" r="53" fill="#fff1ae"/>${clouds('#f0edcd')}
  <path d="M0 147L97 124l150 42 80 23 87-24 85-33 97 21 78-26L860 96v200H0z" fill="#72a7a1"/>
  <path d="M0 169l142-14 193 60 60 6 90-33 112 2 108-21 155-37v182H0z" fill="#518b84"/>
  ${repeat(14,i => {
    const x = i*65-12, y = 211 + Math.round(r()*55);
    return `<g transform="translate(${x} ${y})"><path fill="${['#f3cc8f','#f4dfb5','#e5a67b'][i%3]}" d="M0 0h63v100H0z"/><path d="M-6 0L24-26h19L69 0z" fill="${i%2?'#bf674b':'#913e36'}"/><path fill="#416764" d="M12 10h12v16H12zM40 10h12v16H40zM12 42h12v16H12zM40 42h12v16H40z"/></g>`;
  })}
  <g fill="#fff2c6"><path d="M82 0h18v320H82zM743 0h18v320h-18zM407 0h15v320h-15zM0 303h860v30H0z"/><path d="M0 0h860v19H0zM0 102h860v12H0z"/></g>
  <path d="M0 313h860v67H0z" fill="#eeae70"/><path d="M0 324h860v8H0z" fill="#fed68f"/>
  <path d="M0 0h164q8 139-90 222l11 158H0zM860 0H746q-18 133 64 211l-47 169h97Z" fill="#e5754e"/>
  <path d="M4 0h56q7 148-42 225l27 155H4zM122 0q9 123-64 215Q104 101 122 0M860 0h-44q-27 129 37 216l-42 164h49z" fill="#bd5541"/>
  <ellipse cx="264" cy="344" rx="132" ry="8" fill="#c37d5a"/>
  <ellipse cx="596" cy="345" rx="155" ry="12" fill="#c37d5a"/>
  <g transform="translate(237 267)">
    ${repeat(6, i => `<g transform="rotate(${-61+i*24}) scale(${.6+r()*.6})">
      <path d="M0 0Q10-62 0-137" fill="none" stroke="#275e4c" stroke-width="4"/>
      ${repeat(6,j => `<g transform="translate(5 ${-40-j*15}) scale(${(j%2?-1:1)*(1.3-j*.08)} ${1.3-j*.08})"><path d="M0 0Q-2-33 40-32Q41 1 0 0" fill="${['#216053','#397f60','#538d4b','#859e47'][(j+i)%4]}"/><path d="M0 0L32-24" fill="none" stroke="#a9b957" stroke-width="1.6"/></g>`)}
    </g>`)}
    <path fill="#b94936" d="M-59-8H57L42 73H-43z"/><path fill="#d55837" d="M-59-8H8L-2 73H-43z"/><path fill="#ff9054" d="M-66-11H66V6H-66z"/>
  </g>
  <g transform="translate(457 276)">
    <path d="M65 54Q81-49 167-39Q225-33 229 45Q241 58 216 62H12Q-8 49 17 44Z" fill="#293a42"/>
    <path d="M34 48Q8 17 24-15L21-49 49-28Q72-33 85-25L112-43 104-12Q119 25 83 43Z" fill="#23353f"/>
    <path d="M44 32Q63 27 79 38Q100 41 93 57H41Z" fill="#ffdeae"/>
    <path d="M38 7Q46 17 55 7M70 7Q77 16 87 6" stroke="#f1cc99" stroke-width="3" fill="none"/>
    <path d="M59 15l8 1-4 5Z" fill="#ea7865"/>
    <path d="M205 48Q255 30 224-6Q212-19 227-24Q245-29 255 7Q273 57 213 62Z" fill="#23353f"/>
  </g>${birds(351,65,.58,'#325f61')}`;
}
function stars(id) {
  const r = rng(903);
  return `<defs><linearGradient id="night${id}" x2=".25" y2="1"><stop stop-color="#131e40"/><stop offset=".55" stop-color="#24456b"/><stop offset=".84" stop-color="#946b93"/><stop offset="1" stop-color="#ef977f"/></linearGradient></defs>
  <path fill="url(#night${id})" d="M0 0h860v380H0z"/>
  <path fill="#6988bd" opacity=".19" d="M-112 352Q211 161 409 130T844-40H540Q503 28 338 76T-100 183z"/>
  ${repeat(166, i => `<circle cx="${Math.floor(r()*860)}" cy="${Math.floor(r()*256)}" r="${(.4+r()*1.6).toFixed(1)}" fill="${i%3?'#d0e4ef':'#f9e3a1'}" opacity="${(.4+.6*r()).toFixed(2)}"/>`)}
  ${repeat(18, i => `<path transform="translate(${Math.round(r()*860)} ${Math.round(r()*235)}) scale(${(.3+r()*.64).toFixed(2)})" fill="#ffe5a7" d="M0-12Q1 0 8 0Q1 1 0 14Q-1 1-9 0Q-1 0 0-12Z"/>`)}
  <path d="M208 41A55 55 0 1 0 253 124A51 51 0 0 1 208 41Z" fill="#ffecad"/>
  <path d="M277 186Q450 241 459 153C463 119 399 125 410 166Q420 202 561 133" stroke="#ffd999" stroke-width="2" stroke-dasharray="8 8" fill="none"/>
  <g transform="translate(557 109) rotate(-17)">
    <path d="M-26 0L129-12 26 65 20 26Z" fill="#fae7bb"/>
    <path d="M17 20L129-12 37 31 20 60Z" fill="#cc775f"/>
    <path d="M20 60L37 31 47 43Z" fill="#a45050"/>
    <path d="M37 31L129-12 64 62Z" fill="#ffda9d"/>
  </g>
  <path fill="#544b75" d="M0 210L63 240l75-29 120 62 93-41 90 25 83-39 77 37 127-85 60 42 72-15v183H0Z"/>
  <path fill="#343858" d="M0 240l102 14 92-5 89 33 64-13 81 26 111-29 87 11 93-66 52 25 89-11v155H0Z"/>
  <path d="M0 298h860v82H0z" fill="#776384"/>${waves(85,191,300,80,['#f7b78e','#cc8785','#ac8699','#797599'])}
  <path fill="#212b47" d="M0 183q140 65 169 118l178 36-107 14-29 29H0zM860 224L685 296l-106 29 132 12-65 43h214Z"/>
  ${repeat(27,i => {
    const x = i<14?i*14:860-(i-14)*15, y = i<14 ? 207+i*8 : 231+(i-14)*6;
    return `<path transform="translate(${x} ${y}) scale(${(.35+r()*.8).toFixed(2)})" d="M0-86l15 33h-8l16 29H13L28 3h-54l16-27h-10l14-29h-8z" fill="#202a44"/>`;
  })}
  <path fill="#111d35" d="M0 247l109 36 68 47 84 50H0zM860 302l-83 11-67 67h150z"/>
  <g transform="translate(150 308)"><path d="M-42 10v-34L0-54l44 31v33z" fill="#a35955"/><path d="M-51-18L0-62l53 44h-14L0-50l-39 32Z" fill="#111d35"/><path fill="#ffce7b" d="M-27-16h19V1h-19zM10-16h15v26H10z"/></g>`;
}
export function art(name, compact = false) {
  const id = String(++sequence);
  const renderer = ({ river, window: windowScene, stars })[name] || river;
  const r = rng(6022);
  const texture = compact ? '' : `<defs><pattern id="grain${id}" patternUnits="userSpaceOnUse" width="104" height="97">
    ${repeat(460, i => `<circle cx="${Math.round(r()*104)}" cy="${Math.round(r()*97)}" r="${(.3+r()*.8).toFixed(1)}" fill="${i%2?'#ffeed0':'#462539'}"/>`)}
    </pattern></defs><path d="M0 0h860v380H0z" fill="url(#grain${id})" opacity=".13"/>`;
  return `<svg class="illustration" viewBox="0 0 860 380" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice" ${compact ? 'aria-hidden="true"' : 'role="img" aria-label="原创插画 · ' + themes[name] + '"'}>${renderer(id)}${texture}</svg>`;
}

