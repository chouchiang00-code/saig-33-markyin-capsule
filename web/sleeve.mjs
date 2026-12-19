import { qrMatrix } from './qr.mjs';

// One downloadable card-sleeve insert. It is deliberately generic: it has no
// personalised illustration, series, signature, dates, story, or product number.
export function sleeve(url) {
  const entry = new URL(url);
  if (entry.origin !== location.origin || entry.href !== location.origin+location.pathname ||
      entry.username || entry.password || entry.search || entry.hash ||
      !/^\/(?:demo\/)?c\/[A-Za-z0-9_-]{32}$/.test(entry.pathname)) throw new Error('Unexpected locator');
  const local = ['localhost','127.0.0.1','[::1]'].includes(entry.hostname);
  const matrix = qrMatrix(entry.href);
  const card = document.createElement('canvas');
  card.width = 1200;
  card.height = 760;
  card.setAttribute('role','img');
  card.setAttribute('aria-label','本地生成的独立卡套签，二维码只包含私密锁定页入口。');
  const g=card.getContext('2d');
  const bg=g.createRadialGradient(270,130,10,540,245,845);
  bg.addColorStop(0,'#883324'); bg.addColorStop(.63,'#421b1d'); bg.addColorStop(1,'#170e18');
  g.fillStyle=bg;g.fillRect(0,0,1200,760);
  const gold='#efcd95', pale='#ffebc8';
  g.strokeStyle=gold; g.lineWidth=3;g.strokeRect(22,22,1156,716);
  g.lineWidth=1.5;g.strokeRect(31,31,1138,698);
  g.save();g.translate(300,230);g.strokeStyle='rgba(238,205,148,.125)';
  for(let i=0;i<36;i++){
    g.rotate(Math.PI/18);
    g.beginPath();g.moveTo(0,-132);g.quadraticCurveTo(170,-279,0,-345);g.quadraticCurveTo(-170,-279,0,-132);g.stroke();
  }
  g.restore();
  const font='"Microsoft YaHei", "PingFang SC", sans-serif';
  const text=(s,x,y,face,color=gold) => {g.font=face;g.fillStyle=color;g.fillText(s,x,y);};
  text('M A R K    印    /    T I M E   C A P S U L E',80,118,'bold 24px Georgia,serif');
  text('十年后的我',76,256,'bold 77px STSong,SimSun,serif',pale);
  text('私密卡套签',78,327,'bold 38px '+font);
  g.fillStyle=gold;g.fillRect(80,371,432,2);
  text('01   扫码打开锁定入口',80,454,'31px '+font,pale);
  text('02   使用独立口令回读',80,515,'31px '+font,pale);
  text('请单独保管口令，卡签勿公开。',80,582,'26px '+font);
  text('独立参赛原型  ·  非官方产品凭证',80,680,'25px '+font);
  const mod=Math.floor(548/(matrix.length+8)), size=mod*matrix.length;
  const x=894-Math.floor(size/2), y=345-Math.floor(size/2);
  g.fillStyle='white';g.fillRect(612,63,564,564);
  g.fillStyle='#121212';
  matrix.forEach((row,i)=>row.forEach((v,j)=>{if(v)g.fillRect(x+j*mod,y+i*mod,mod,mod)}));
  g.textAlign='center';
  text(local?'仅限本机  ·  不能跨手机使用':'请确保入口服务与密文库可用',888,685,'bold 25px '+font,pale);
  return card;
}
export function saveSleeve(canvas) {
  return new Promise((resolve,reject) => {
    canvas.toBlob(blob=>{
      if (!blob) return reject(new Error('Export failed'));
      const url=URL.createObjectURL(blob);
      const a=document.createElement('a');
      a.href=url; a.download='Mark-sleeve.png'; a.click();
      setTimeout(()=>URL.revokeObjectURL(url),15000);
      resolve();
    },'image/png');
  });
}

