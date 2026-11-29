import { HEADLINES } from './bugle-logic.js';
import { HEROES, drawCoverPortrait } from './cover-art.js';
import { FONT_H, INK } from './city-tex.js';

const paper = '#fff4d8', red = '#bd2635', yellow = '#ffd348';
const number = n => n.toLocaleString('tr-TR');

// The sealed run supplies the edition, even if the player shares after midnight.
export function drawShareCard(canvas, run) {
  const skin = Object.hasOwn(HEROES, run.skin) ? run.skin : 'spider';
  const issue = (run.runsBefore || 0) + 1;
  const [kicker, title, sub] = run.bestScore > 0 && run.score > run.bestScore
    ? HEADLINES.broken[issue % HEADLINES.broken.length] : HEADLINES.skin[skin];
  const player = run.name.toLocaleUpperCase('tr-TR');
  const daily = run.course?.kind === 'daily';
  const day = daily ? run.course.day.split('-').reverse().join('.') : '';
  canvas.width = 960; canvas.height = 1200;
  const g = canvas.getContext('2d');
  g.scale(2, 2); g.lineJoin = g.lineCap = 'round';
  const box = (x, y, w, h, color) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
  const text = (value, x, y, font, color = INK, width = 440) => {
    g.font = font; g.fillStyle = color; g.fillText(value, x, y, width);
  };
  const label = size => `bold ${size}px 'Baloo 2', Arial, sans-serif`;
  const display = size => `${size}px ${FONT_H}`;

  box(0, 0, 480, 600, paper);
  box(14, 12, 452, 4, INK);
  text('ÖRÜMCEK KOŞUSU', 16, 33, label(16));
  g.textAlign = 'right'; text('SAYI  /  ' + String(issue).padStart(3, '0'), 464, 33, label(16));
  box(14, 40, 452, 88, INK); box(17, 43, 446, 82, red);
  g.textAlign = 'center';
  g.save(); g.transform(1, 0, -.10, 1, 10, 0);
  text('DAILY BUGLE', 239, 115, display(83), INK, 423);
  text('DAILY BUGLE', 236, 112, display(83), paper, 423); g.restore();
  text(daily ? `GÜNÜN PARKURU   /   ${day}   /   v${run.course.v}` : 'NEW YORK   /   ŞEHİR BASKISI', 240, 148, label(17));
  box(14, 155, 452, 2, INK);

  g.textAlign = 'left';
  g.save(); g.translate(16, 165); g.rotate(-.025);
  g.font = label(16);
  const tagWidth = g.measureText(kicker).width + 20;
  box(2, 3, tagWidth, 23, INK); box(0, 0, tagWidth, 23, yellow);
  text(kicker, 9, 17, label(16)); g.restore();
  // Split at the most balanced word boundary so long Turkish headlines retain their display size.
  const words = title.split(' ');
  g.font = display(47);
  let split = 1, best = Infinity;
  for (let i = 1; i < words.length; i++) {
    const width = Math.max(g.measureText(words.slice(0, i).join(' ')).width, g.measureText(words.slice(i).join(' ')).width);
    if (width < best) { split = i; best = width; }
  }
  text(words.slice(0, split).join(' '), 16, 235, display(47));
  text(words.slice(split).join(' '), 16, 279, display(47));
  text(sub.replaceAll('{N}', () => player), 17, 305, 'italic bold 17px Georgia, serif');

  // A clipped spot-colour panel, with radiating press lines and a paper nameplate.
  box(14, 317, 216, 225, INK); box(18, 321, 208, 217, yellow);
  g.save(); g.beginPath(); g.rect(18, 321, 208, 217); g.clip();
  g.translate(122, 425); g.save(); g.fillStyle = '#ed9b38';
  for (let i = 0; i < 17; i++) {
    g.rotate(2 * Math.PI / 17); g.beginPath(); g.moveTo(32, 0); g.lineTo(185, -13); g.lineTo(185, 6); g.closePath(); g.fill();
  }
  g.restore(); g.rotate(-.075); g.scale(1.5, 1.5); g.translate(-150, -174);
  drawCoverPortrait(g, skin); g.restore();
  box(18, 497, 208, 41, INK); g.textAlign = 'center';
  text(HEROES[skin].name, 122, 527, display(29), paper, 197);

  box(239, 317, 227, 225, INK); box(243, 321, 219, 110, red);
  g.textAlign = 'left'; text(`SKOR · TEPE ×${run.multiplierPeak || 1}`, 255, 346, label(17), paper, 198);
  text(number(run.score), 252, 417, display(69), paper, 198);
  text('MESAFE', 255, 457, label(17), yellow);
  text(number(run.distance) + ' m', 252, 520, display(59), paper, 199);

  box(14, 551, 452, 2, INK); box(14, 556, 452, 1, INK);
  text(player, 16, 582, display(24), INK, 180);
  g.textAlign = 'right'; text(daily ? 'AYNI YOLU KOŞ. MESAFENİ YAZ!' : 'BU SAYIYI GEÇEBİLİR MİSİN?', 465, 581, label(15), red, 252);
}

// Encode on the tap. Safari can open its native file sheet before returning from the user gesture.
export function printShareCard(run) {
  const canvas = document.createElement('canvas');
  try {
    drawShareCard(canvas, run);
    const url = canvas.toDataURL('image/png');
    if (!url.startsWith('data:image/png;base64,')) throw new Error('PNG unavailable');
    const filename = `daily-bugle-${run.course?.day || 'kosu'}-${run.score}.png`;
    let file = null;
    if (typeof File === 'function' && navigator.share && navigator.canShare) {
      try {
        const bytes = atob(url.slice(url.indexOf(',') + 1));
        const data = new Uint8Array(bytes.length);
        for (let i = 0; i < bytes.length; i++) data[i] = bytes.charCodeAt(i);
        file = new File([data], filename, { type: 'image/png' });
      } catch { /* The printed PNG still supports download and long press. */ }
    }
    return { url, filename, file };
  } finally {
    canvas.width = canvas.height = 0; // Release the backing store on WebKit's limited canvas heap.
  }
}
