// 11.4 cover art: the approved 300x400 vector recipe of tasarim/proto/11-4-proto.js (R7 hero mascot, R8 four
// compositions), unchanged coordinates. Pure string builder: no DOM, no storage, no images; every text is escaped.
// Generated once from the prototype; keep the two in step (tasarim/11-4-kapaklar.md is the source of truth).
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// [title, reward, palette ground, accent, third, condition, sample progress, slogan]
const covers = [
  ['İLK KOŞU',100,'#e0262c','#ffd23a','#bde8ff','Bir koşuyu bitir','1 / 1','HER KAHRAMANIN|BİR İLK SAYISI VAR.'],
  ['İLK KİLOMETRE',100,'#1a3cb0','#ffd23a','#bde8ff','Tek koşuda 1 km koş','1.000 / 1.000 m','MAHALLEYİ|ARKADA BIRAKTIN.'],
  ['BEŞ KİLOMETRE',250,'#5d3591','#ffb85c','#e6d5ff','Tek koşuda 5 km koş','3,2 / 5 km','BİR TUR DAHA|DİYE BAŞLADI.'],
  ['ON KİLOMETRE',500,'#18294e','#ffe082','#fdf7e6','Tek koşuda 10 km koş','3,2 / 10 km','AYAKKABILAR|İKİNCİ CİLT İSTİYOR.'],
  ['GECEYİ GÖREN ADAM',100,'#191c56','#d3beff','#fff3be','Neon geceye ulaş · 3.700 m','1 / 1','UYKUSU GELMEDİ.|GECE GELDİ.'],
  ['KARLI GECE',1000,'#8090c0','#eef5ff','#b6d5ff','Üçüncü gecede karı gör','2 / 3 tur','ÜÇÜNCÜ GECE.|BİR SICAK ÇAY ŞART.'],
  ['ŞEHİR TURU',250,'#2c7277','#ffd23a','#c3ece4','Altı mahalleye gir','4 / 6','HER MAHALLEDE|BİR AYAK İZİN VAR.'],
  ['ON KAT',100,'#e99029','#fff0a8','#a42c2c','Tepe çarpanı ×10 yap','10 / 10','BÜYÜK PUANIN|BÜYÜK PUNTOSU OLUR.'],
  ['TEMİZ HAMLE',100,'#14141b','#c4d0ff','#b8283c','Venom Hamlesi’ni darbesiz bitir','1 / 1','MÜREKKEP SIÇRADI.|ÜSTÜNE GELMEDİ.'],
  ['CİN AVCISI',100,'#347b42','#ffb642','#ba94d8','Cin baskınını darbesiz bitir','0 / 1','CİN DÜŞÜNDÜ.|SEN ŞERİT DEĞİŞTİRDİN.'],
  ['SENDELEMEDEN',100,'#247b61','#c9ffb2','#fdf7e6','İlk 2 km’de hiç sendeleme','1,4 / 2 km','İKİ KİLOMETRE.|TEK BİR TÖKEZ YOK.'],
  ['ALTIN AVCISI',100,'#ad6a12','#ffd23a','#fff0a8','Bir koşuda 500 altın kazan','318 / 500','ALTINLARIN|PEŞİNDEN KOŞTUĞU ADAM.'],
  ['KUMBARA',500,'#bf5e84','#ffccdf','#ffe082','Koşularda toplam 10.000 altın kazan','6.840 / 10.000','HARCADIĞIN DA|EMEĞİNE DAHİL.'],
  ['GÖREV USTASI',250,'#336e9a','#bde8ff','#ffd23a','Beş görev setini bitir','3 / 5','BEŞ SET.|BOLCA ONAY İŞARETİ.'],
  ['KAHRAMANLAR TOPLANSIN',250,'#6846a4','#ffccdf','#ffd23a','Sekiz özel gücü de kullan','5 / 8','KADRO TAM.|MAHALLE RAHAT.'],
  ['ZIRHLI',100,'#8e2f32','#ffd23a','#bde8ff','Iron Spider zırhını 10 kez aç','7 / 10','ON KEZ ZIRH.|HÂLÂ PARLIYOR.'],
  ['VAPUR',100,'#2f86cc','#fdf7e6','#e0262c','İstanbul vapurunu gör','1 / 1',"İSTANBUL'DAN|BİR SELAM GELDİ."],
  ['EJDERHA DANSI',100,'#a4161a','#f6c445','#2546a8','Chinatown ejderhasını gör','1 / 1','RİTMİ TUTTUN.|KUYRUĞA BASMADIN.'],
  ['GÜNÜN KAHRAMANI',100,'#275b8f','#ffd23a','#fdf7e6','Günlük bir parkur koşusunu bitir','0 / 1','AYNI YOL.|SENİN HİKÂYEN.'],
  ['YUTULDUN!',100,'#14141b','#b8283c','#c4d0ff','Venom’a 10 kez yakalan','3 / 10',"VENOM'A|SADAKAT KARTI ÇIKAR."]
];

const ink = '#0d0d14', cream = '#fdf7e6';
const path = (d,fill=ink,stroke=ink,w=3) => `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const rect = (x,y,w,h,f=cream,s=ink,sw=3) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${f}" stroke="${s}" stroke-width="${sw}"/>`;
const ellipse = (x,y,rx,ry,f=ink,s=ink,w=3) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f}" stroke="${s}" stroke-width="${w}"/>`;
const circle = (x,y,r,f=cream,s=ink,w=3) => ellipse(x,y,r,r,f,s,w);
// Bangers is ~.48em per glyph; long strings are squeezed to fit (R8 title/giant-word rule).
const text = (x,y,t,size=24,f=cream,anchor='middle',outline=.6,max=0) => `<text x="${x}" y="${y}" font-family="Bangers,Impact,cursive" font-size="${size}" fill="${f}" text-anchor="${anchor}" stroke="${ink}" stroke-width="${outline}" paint-order="stroke"${max&&String(t).length*size*.48>max?` textLength="${max}" lengthAdjust="spacingAndGlyphs"`:''}>${esc(t)}</text>`;
// R7: 11.2 token colours (ui.css .skin-ico) + one identifying shape (<=3 paths) per hero.
const HEROES = {
  spider:{name:'SPIDER-MAN',body:'#d3202f',eyes:'drop'}, raimi:{name:'SPIDER-MAN 2002',body:'#d3202f',eyes:'lens'},
  mcu:{name:'SPIDER-MAN MCU',body:'#e23636',eyes:'slit'}, gwen:{name:'SPIDER-GWEN',body:'#ec2f93',head:'#fff',eyes:'almond'},
  miles:{name:'MILES MORALES',body:'#0d0f19',eyes:'sharp'}, kitty:{name:'HELLO KITTY',body:'#fff',eyes:'dot'},
  batman:{name:'BATMAN',body:'#1c1c24',eyes:'bat'}, hulk:{name:'HULK',body:'#3f8f2f',eyes:'small'},
  cap:{name:'CAPTAIN AMERICA',body:'#1d4ed8',eyes:'plain'}, ironman:{name:'IRON MAN',body:'#f2b705',eyes:'plain'},
  panther:{name:'BLACK PANTHER',body:'#2b2d42',eyes:'plain'},
};
const mirror = (d) => d.replace(/(\d+(?:\.\d+)?) (\d+(?:\.\d+)?)/g,(m,x,y)=>`${300-Number(x)} ${y}`);
const EYES = {
  drop:['M127 160 Q141 160 148 172 Q138 182 128 176 Z','#fff',3], lens:['M127 170 Q127 160 137 160 Q147 160 147 170 Q147 180 137 180 Q127 180 127 170 Z','#c4d0ff',4],
  slit:['M126 166 L147 172 L128 175 Z','#fff',2], almond:['M127 170 Q137 160 147 170 Q137 178 127 170 Z','#fff',3],
  sharp:['M126 162 L148 171 L131 178 Z','#fff',2], dot:['M133 172 Q133 166 137 166 Q141 166 141 172 Q141 178 137 178 Q133 178 133 172 Z',ink,1],
  bat:['M130 168 L146 171 L132 174 Z','#fff',2], small:['M133 172 Q133 169 137 169 Q141 169 141 172 Q141 175 137 175 Q133 175 133 172 Z',ink,1],
  plain:['M129 164 L147 170 L133 180 Z','#fff',2],
};
const starPath = (x,y,a,b,n=5) => 'M'+Array.from({length:n*2},(_,i)=>{const r=i%2?b:a,t=i*Math.PI/n-Math.PI/2;return (x+Math.cos(t)*r).toFixed(1)+' '+(y+Math.sin(t)*r).toFixed(1);}).join(' L')+' Z';
const EXTRA = {
  kitty:{before:path('M122 152 L126 124 L144 141 Z M178 152 L174 124 L156 141 Z','#fff'),after:path('M120 140 Q104 128 118 118 Q126 124 130 130 Q134 122 144 120 Q154 132 136 140 Q132 134 130 132 Q126 136 120 140 Z','#e0262c')},
  batman:{before:path('M124 152 L128 124 L141 142 Z M176 152 L172 124 L159 142 Z','#1c1c24')},
  hulk:{torso:'M115 204 L185 204 L197 262 L176 282 L124 282 L103 262 Z',after:path('M124 262 L176 262 L182 284 L172 277 L163 285 L155 277 L146 285 L137 277 L127 285 L118 283 Z','#6846a4')},
  cap:{after:path(starPath(150,238,13,5.5),cream)},
  ironman:{after:circle(150,236,9,'#bde8ff',ink,3)},
  panther:{before:path('M122 152 A10 10 0 1 1 138 140 Z M178 152 A10 10 0 1 0 162 140 Z','#2b2d42'),after:path('M128 210 Q150 230 172 210','none','#c4d0ff',5)},
};
const TORSO = 'M127 204 L173 204 L184 265 L169 280 L132 280 L115 258 Z';
// The newspaper's linocut portrait uses the same mask, lenses and colours as the album.
export function drawCoverPortrait(g, skin) {
  const h = HEROES[skin], eye = EYES[h.eyes];
  const shape = (d, fill, width = 3) => {
    const p = new Path2D(d);
    g.fillStyle = fill; g.fill(p); g.strokeStyle = ink; g.lineWidth = width; g.stroke(p);
  };
  shape('M84 245 Q85 212 126 204 L175 204 Q214 209 218 245 Z', h.body);
  const head = new Path2D();
  head.ellipse(150, 169, 39, 43, 0, 0, 2 * Math.PI);
  g.fillStyle = h.head || h.body; g.fill(head); g.lineWidth = 4; g.stroke(head);
  if (skin === 'batman' || skin === 'panther' || skin === 'kitty')
    shape('M114 155 L112 120 L136 136 M164 136 L188 120 L186 155', h.body);
  if (skin === 'hulk') shape('M112 158 Q106 122 148 123 Q186 119 189 155 L176 145 L167 152 L159 143 L147 149 L138 142 L129 151 L121 145 Z', '#212927');
  if (skin === 'ironman') shape('M120 145 L139 151 L161 151 L179 145 L177 178 L164 198 L136 198 L123 178 Z', '#ffe19a');
  if (skin === 'kitty') shape('M132 137 Q104 115 109 139 Q108 152 130 143 Q153 156 153 138 Q155 120 132 137 Z', '#ed3152');
  if (skin === 'cap') shape(starPath(150, 145, 10, 4), cream, 1.5);
  if (['spider','mcu','raimi','miles'].includes(skin)) {
    g.save(); g.clip(head); g.strokeStyle = skin === 'miles' ? '#ad3042' : '#83212a'; g.lineWidth = 1.3;
    g.stroke(new Path2D('M150 174 L126 123 M150 174 L151 119 M150 174 L179 121 M150 174 L196 154 M150 174 L188 190 M150 174 L162 216 M150 174 L130 215 M150 174 L106 190 M150 174 L104 148 M112 150 Q128 152 132 139 Q142 147 150 135 Q162 145 173 137 Q177 151 187 150 M114 189 Q126 176 137 193 Q145 183 158 197 Q167 180 184 188'));
    g.restore();
  }
  shape(eye[0] + ' ' + mirror(eye[0]), eye[1], eye[2]);
  g.strokeStyle = ink; g.lineWidth = 2.5;
  if (skin === 'hulk') g.stroke(new Path2D('M124 164 Q133 162 144 169 M155 169 Q165 162 176 163 M140 192 Q151 187 163 191 M132 216 L148 223 L170 214'));
  if (skin === 'kitty') {
    shape('M146 181 Q150 178 154 181 Q151 186 146 182 Z', '#ffc72a', 1);
    g.stroke(new Path2D('M124 178 L105 174 M124 184 L104 186 M176 178 L195 174 M176 184 L196 186'));
  }
  if (skin === 'panther') g.stroke(new Path2D('M120 150 L129 157 M180 150 L171 157 M120 182 L136 194 M180 182 L164 194'));
}
// H mascot: generic grey (locked) or the earned hero. Every hero sits on a cream sticker outline so dark suits read on dark covers.
const hero = (s=1,dx=0,dy=0,skin=null) => {
  const h = skin && HEROES[skin], x = skin && EXTRA[skin] || {}, torso = x.torso || TORSO;
  const body = h ? h.body : ink, headFill = h ? (h.head || h.body) : ink;
  const limbs = 'M128 216 L95 250 L77 226 M172 216 L204 239 L224 209 M140 273 L119 315 M163 273 L185 311';
  const eye = h ? EYES[h.eyes] : EYES.plain, eyes = eye[0]+' '+mirror(eye[0]);
  const figure = h
    ? path(limbs,'none',cream,32)+ellipse(150,172,39,40,cream,cream,0)+path(torso,cream,cream,10)
      +(x.before||'')+path(limbs,'none',ink,27)+path(limbs,'none',body,19)+path(torso,body)+ellipse(150,172,34,35,headFill)
      +path(eyes,eye[1],ink,eye[2])+(x.after||'')
    : ellipse(150,172,34,35)+path(TORSO)+path('M128 216 L95 250 L77 226','none',ink,20)+path('M172 216 L204 239 L224 209','none',ink,20)+path('M140 273 L119 315 M163 273 L185 311','none',ink,22)+path('M129 164 L147 170 L133 180 Z M171 164 L153 170 L167 180 Z',cream,cream,1);
  return `<g data-hero="${h?skin:'generic'}" transform="translate(${150+dx} ${230+dy}) scale(${s}) translate(-150 -230)">${figure}</g>`;
};
const star = (x,y,a=28,b=13,f='#ffd23a') => {
  const pts = Array.from({length:20},(_,i) => {const r=i%2?b:a, a0=i*Math.PI/10-Math.PI/2;return `${x+Math.cos(a0)*r},${y+Math.sin(a0)*r}`;}).join(' ');
  return `<polygon points="${pts}" fill="${f}" stroke="${ink}" stroke-width="3"/>`;
};
const road = (horizon=225) => horizon===225 ? path('M135 225 L165 225 L270 330 L30 330 Z')+'<path d="M150 244V319" stroke="#fdf7e6" stroke-width="4" stroke-dasharray="12 10"/>'
  : path(`M142 ${horizon} L158 ${horizon} L250 331 L50 331 Z`)+`<path d="M150 ${horizon+6}V329" stroke="#fdf7e6" stroke-width="4" stroke-dasharray="10 8"/>`;
const buildings = (f,base=320) => Array.from({length:5},(_,i) => {const h=50+(i*29)%83,x=25+51*i;return rect(x,base-h,35,h,f)+rect(x+6,base+8-h,6,10,cream,cream,0)+rect(x+22,base+8-h,6,10,cream,cream,0);}).join('');
const coin = (x,y,f) => circle(x,y,22,f,ink,4)+circle(x,y,14,'none',cream,2)+text(x,y+9,'A',24,ink);
// R8: A rays + centred hero, B wide scene/low horizon/small hero, C giant word + peeking hero, D diagonal split.
const COMPOSITION = {1:'A',5:'A',9:'A',16:'A',2:'B',3:'B',4:'B',6:'B',17:'B',18:'B',8:'C',12:'C',13:'C',20:'C',7:'D',10:'D',11:'D',14:'D',15:'D',19:'D'};
const HORIZON = 286;
const giant = (t,f=cream) => text(150,280,t,110,f,'middle',6,256);
// Motif only (no hero); the composition places the hero.
function motif(n,a,b) {
  switch(n) {
    case 1:return road()+star(66,158,28,13,a)+rect(188,230,77,44)+path('M209 274L209 286L224 274',cream)+text(226,260,'İLK!',24,ink);
    case 2:case 3:case 4:return (n>2?buildings(a,HORIZON):'')+road(HORIZON)+rect(30,155,56,106,cream,ink,4)+text(58,211,[0,0,'1','5','10'][n],n===4?38:46,ink)+text(58,246,'km',24,ink)+(n===4?star(210,130,28,13,a)+star(120,140,20,9,a):'');
    case 5:return circle(210,137,35,b,b)+buildings(a)+star(67,132,20,9,a);
    case 6:return circle(210,137,35,b,b)+buildings(a,HORIZON)+Array.from({length:9},(_,i)=>{const x=34+29*i,y=115+(i*37)%130;return path(`M${x-7} ${y}h14 M${x-4} ${y-6}l8 12 M${x-4} ${y+6}l8-12`,'none',a,3);}).join('');
    case 7:return path('M66 164H222V234H66','none',a,6)+Array.from({length:6},(_,i)=>rect(38+78*(i%3),140+70*Math.floor(i/3),56,48)+text(66+78*(i%3),173+70*Math.floor(i/3),i+1,26,ink)).join('');
    case 8:return giant('×10');
    case 9:return Array.from({length:4},(_,i)=>{const x=25+82*i;return path(`M${x} 327Q${x-25} 220 ${x+28} 155`,'none',a,15)+path(`M${x} 327Q${x-25} 220 ${x+28} 155`,'none',b,4);}).join('');
    case 10:return Array.from({length:3},(_,i)=>{const x=54+91*i,y=135+30*(i%2);return circle(x,y,22,a)+path(`M${x-8} ${y-17}Q${x-17} ${y} ${x-8} ${y+18} M${x+8} ${y-17}Q${x+17} ${y} ${x+8} ${y+18}`,'none',ink,2)+rect(x-3,y-34,6,12,b);}).join('');
    case 11:return road()+circle(215,147,32,cream,ink,4)+path('M195 146L210 163L238 124','none','#247b61',8);
    case 12:return Array.from({length:7},(_,i)=>coin(45+35*i,140+(i%2)*16,a)).join('')+giant('500');
    case 13:return `<g transform="translate(228 160) scale(.42) translate(-150 -242)">${ellipse(150,242,86,60,a,ink,5)+ellipse(229,246,20,18,a)+[98,130,182,211].map(x=>rect(x,281,12,28,a)).join('')+rect(125,180,50,6,ink)}</g>`+coin(70,150,b)+giant('10.000');
    case 14:return Array.from({length:5},(_,i)=>star(64+43*i,163+(i%2)*26,22,11,a)).join('')+text(150,282,'SET 5',30);
    case 15:return Array.from({length:8},(_,i)=>{const x=54+64*(i%4),y=165+63*Math.floor(i/4);return circle(x,y,22,ink,a,4)+path(`M${x-15} ${y-3}l12 5-9 6Z M${x+15} ${y-3}l-12 5 9 6Z`,cream,cream,1);}).join('')+text(150,303,'8 KAHRAMAN',26);
    case 16:return [0,1,2,3].map(i=>{const side=i%2?-1:1,x=150+side*36,end=150+side*123;const d=`M${x} 218Q${150+side*108} ${i<2?160:290} ${end} ${i<2?190:300}`;return path(d,'none',ink,14)+path(d,'none',a,9);}).join('');
    case 17:return [292,306,320].map(y=>path(`M15 ${y}q25-12 50 0t50 0t50 0t50 0t50 0`,'none',a,4)).join('')+path('M40 246H260L232 280H67Z',a,ink,4)+rect(75,202,145,44,a)+rect(95,177,18,30,b)+rect(173,177,18,30,b)+Array.from({length:5},(_,i)=>rect(86+25*i,215,14,17,ink)).join('');
    case 18:return Array.from({length:7},(_,i)=>circle(52+28*i,226+Math.sin(i*.9)*24,23,i%2?a:'#d62828',ink,4)).join('')+ellipse(232,196,35,27,a)+path('M209 174L212 152L224 174 M243 174L257 150L258 182',a)+[220,235,250].map(x=>path(`M${x} 216l8 0-4-10Z`,cream,cream,1)).join('')+Array.from({length:5},(_,i)=>path(`M${58+i*34} 241l-6 30`,'none',a,4)).join('');
    case 19:return rect(53,132,194,155,cream,ink,5)+rect(53,132,194,43,a)+path('M90 125V151 M210 125V151','none',ink,10)+text(150,229,'BUGÜN',34,ink);
    case 20:return Array.from({length:12},(_,i)=>{const x=46+17.5*i;return path(`M${x} 111h14l-7 26Z`,cream,ink,2);}).join('')+giant('GULP!')+text(250,166,'×10',26,a);
    default:throw new Error('Unknown cover '+n);
  }
}
function composition(n,a,b,c,skin,locked) {
  const kind=COMPOSITION[n], m=motif(n,a,b), who=locked?null:skin;
  if(kind==='A')return Array.from({length:16},(_,i)=>`<path d="M150 230L120 -10H180Z" transform="rotate(${i*22.5} 150 230)" fill="${a}" opacity=".16"/>`).join('')+m+hero(n===5?.86:n===9?.78:1,0,n===5?16:n===9?20:0,who);
  if(kind==='B')return `<rect x="14" y="${HORIZON}" width="272" height="${331-HORIZON}" fill="${a}" opacity=".35"/><path d="M14 ${HORIZON}H286" stroke="${ink}" stroke-width="3"/>`+m+hero(.42,70,62,who);
  if(kind==='C')return m+hero(.9,0,118,who);
  return path('M14 111 L286 331 L14 331 Z',c,'none',0)+path('M14 111 L286 331','none',ink,4)+`<g transform="translate(212 192) scale(.6) translate(-150 -230)">${m}</g>`+hero(.6,-70,45,who);
}
function titleLines(title) {
  if(title.length<=17)return [title];
  const words=title.split(' ');let lines=[''];
  words.forEach(w=>{const i=lines.length-1;if((lines[i]+' '+w).trim().length>19)lines.push(w);else lines[i]=(lines[i]+' '+w).trim();});return lines;
}
// R8 #5 fix: one line centred (baseline 92/24px), two lines 20px at 81/101; every line squeezed to <=260 px.
const titleSvg = title => {const lines=titleLines(title);return lines.map((v,i)=>text(150,lines.length===1?92:81+i*20,v,lines.length===1?24:20,ink,'middle',.6,260)).join('');};
let artSerial=0;
function coverArt(n,{locked=false,skin='spider',name='ADSIZ'}={}) {
  if(!HEROES[skin])skin='spider';
  const [title,reward,bg,a,b,,,slogan]=covers[n-1];
  const id='cover-clip-'+n+'-'+(++artSerial);
  const baseText=locked?ink:cream;
  const inner=locked?`<g class="locked-motif" fill="#333545">${composition(n,'#333545','#333545','#bdb8ac',null,true)}</g>`:composition(n,a,b,b,skin,false);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400" role="img" aria-label="${esc('Örümcek Koşusu #'+n+': '+title+' · '+name+(locked?'':' · '+HEROES[skin].name))}" data-issue="${n}" data-locked="${locked}" data-composition="${COMPOSITION[n]}"><defs><clipPath id="${id}"><rect x="14" y="111" width="272" height="220"/></clipPath></defs>${rect(3,3,294,394,locked?'#ded8c5':bg,ink,6)}${text(18,27,'ÖRÜMCEK KOŞUSU',24,cream,'start')}${text(18,51,String(name).toLocaleUpperCase('tr-TR')+' SUNAR',24,baseText,'start',.6,220)}${rect(14,61,272,46,locked?'#eee9dc':a,ink,3)}${titleSvg(title)}<g clip-path="url(#${id})">${rect(14,111,272,220,locked?'#bdb8ac':bg,ink,4)}${inner}${locked?rect(35,287,230,32,cream)+text(150,311,'HENÜZ BASILMADI',24,ink):''}</g>${slogan.split('|').map((v,i)=>text(150,349+i*22,v,24,baseText)).join('')}<g transform="rotate(-4 225 383)">${rect(143,377,151,20,cream,ink,2)}${text(218,397,'+'+reward+' ALTIN',24,ink)}</g><g transform="rotate(5 264 33)">${rect(240,9,48,48,cream)}${text(264,43,'#'+n,28,ink)}</g></svg>`;
}

export { covers as COVER_ART, HEROES, COMPOSITION, coverArt, titleLines };
