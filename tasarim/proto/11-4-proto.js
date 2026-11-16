/* Design fixtures only. No game imports, storage, timers, server or image assets. */
(() => {
  'use strict';
  const ui = document.querySelector('#ui.four');
  const $ = q => ui.querySelector(q);
  const $$ = q => [...ui.querySelectorAll(q)];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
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
  const earned = new Set([1,2,5,8,9,17,18]);
  // R7 demo: the hero worn when each sample cover was earned (album save `heroes` map in the game).
  const earnedHero = {1:'spider',2:'kitty',5:'hulk',8:'cap',9:'miles',17:'ironman',18:'panther'};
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
  function coverArt(n,locked=false,skin=earnedHero[n]||'spider') {
    const [title,reward,bg,a,b,,,slogan]=covers[n-1];
    const id='cover-clip-'+n+'-'+(++artSerial);
    const baseText=locked?ink:cream;
    const inner=locked?`<g class="locked-motif" fill="#333545">${composition(n,'#333545','#333545','#bdb8ac',null,true)}</g>`:composition(n,a,b,b,skin,false);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400" role="img" aria-label="${esc('Örümcek Koşusu #'+n+': '+title+' · Aslan'+(locked?'':' · '+HEROES[skin].name))}" data-issue="${n}" data-locked="${locked}" data-composition="${COMPOSITION[n]}"><defs><clipPath id="${id}"><rect x="14" y="111" width="272" height="220"/></clipPath></defs>${rect(3,3,294,394,locked?'#ded8c5':bg,ink,6)}${text(18,27,'ÖRÜMCEK KOŞUSU',24,cream,'start')}${text(18,51,'ASLAN SUNAR',24,baseText,'start')}${rect(14,61,272,46,locked?'#eee9dc':a,ink,3)}${titleSvg(title)}<g clip-path="url(#${id})">${rect(14,111,272,220,locked?'#bdb8ac':bg,ink,4)}${inner}${locked?rect(35,287,230,32,cream)+text(150,311,'HENÜZ BASILMADI',24,ink):''}</g>${slogan.split('|').map((v,i)=>text(150,349+i*22,v,24,baseText)).join('')}<g transform="rotate(-4 225 383)">${rect(143,377,151,20,cream,ink,2)}${text(218,397,'+'+reward+' ALTIN',24,ink)}</g><g transform="rotate(5 264 33)">${rect(240,9,48,48,cream)}${text(264,43,'#'+n,28,ink)}</g></svg>`;
  }
  // These checks exercise the very recipes used on all four pages.
  console.assert(covers.length===20 && covers.reduce((sum,c)=>sum+c[1],0)===4300,'Cover catalogue/rewards');
  console.assert(new Set(covers.map(c=>c[0])).size===20,'Unique cover titles');
  console.assert(!coverArt(1).includes('<img'),'Code art only');
  const media=window.matchMedia('(prefers-reduced-motion: reduce)');
  const landscapeButton=document.querySelector('[data-landscape]');
  const motionButton=document.querySelector('[data-motion]');
  let forceLand=false,reduce=media.matches;
  const orientation=window.matchMedia('(orientation: landscape)');
  function applyLayout(){ui.classList.toggle('landscape',forceLand||orientation.matches);ui.classList.toggle('reduced',reduce);landscapeButton.setAttribute('aria-pressed',String(forceLand));motionButton.setAttribute('aria-pressed',String(reduce));motionButton.textContent=reduce?'HAREKET: AZ':'HAREKET: TAM';}
  landscapeButton.addEventListener('click',()=>{forceLand=!forceLand;applyLayout();});
  motionButton.addEventListener('click',()=>{reduce=!reduce;applyLayout();paintCounters();});
  orientation.addEventListener('change',applyLayout);applyLayout();
  const digitFormat = n => Math.round(n).toLocaleString('tr-TR');
  const counterFrames=new Set();
  function paintCounters(){
    counterFrames.forEach(cancelAnimationFrame);counterFrames.clear();
    $$('[data-number]').forEach((node,i)=>{
      const final=Number(node.dataset.number);node.textContent=digitFormat(final);
      if(reduce)return;
      const start=performance.now()+220+i*120;
      const tick=now=>{
        if(reduce){node.textContent=digitFormat(final);return;}
        const t=Math.max(0,Math.min(1,(now-start)/320));
        node.textContent=digitFormat(final*(1-(1-t)**3));
        if(t<1){const id=requestAnimationFrame(tick);counterFrames.add(id);}
      };
      counterFrames.add(requestAnimationFrame(tick));
      // Finite numeric fill and native fade; both settle by 780 ms.
      node.animate([{opacity:.2,transform:'translateY(5px)'},{opacity:1,transform:'translateY(0)'}],{duration:320,delay:220+i*120,easing:'ease-out',fill:'backwards'});
    });
  }
  paintCounters();
  window.addEventListener('pagehide',()=>{counterFrames.forEach(cancelAnimationFrame);counterFrames.clear();});
  $$('.mini-cover').forEach(node=>node.innerHTML=coverArt(Number(node.dataset.cover||5)));
  const grid=$('#cover-grid'),dialog=$('#cover-dialog');let opener=null;
  if(grid){
    grid.innerHTML=covers.map((c,i)=>{const n=i+1,locked=!earned.has(n);return `<button type="button" class="cover-card" data-open-cover="${n}" aria-label="${esc('#'+n+' '+c[0]+'. '+c[5]+'. '+c[6]+'. Ödül '+c[1]+' altın. '+(locked?'Henüz basılmadı.':'Basıldı.'))}"><span class="cover-art">${coverArt(n,locked)}</span><span class="cover-info"><b>#${n} · ${esc(c[0])}</b>${esc(c[5])}<br>${locked?esc(c[6]):'BASILDI'} · +${c[1]} ALTIN</span></button>`;}).join('');
    $$('[data-open-cover]').forEach(button=>button.addEventListener('click',()=>{
      opener=button;const n=Number(button.dataset.openCover),c=covers[n-1],locked=!earned.has(n);
      $('#detail-art').innerHTML=coverArt(n,locked);
      $('#detail-title').textContent='#'+n+' · '+c[0];
      $('#detail-condition').textContent=c[5]+' · '+c[6];
      $('#detail-hero').textContent=locked?'KAHRAMAN: HENÜZ YOK':'KAHRAMAN: '+HEROES[earnedHero[n]||'spider'].name;
      $('#detail-reward').textContent=(locked?'Şart tamamlanınca ':'Kazanıldı: ')+'+'+c[1]+' ALTIN';
      dialog.showModal();$('#detail-close').focus();
    }));
    const close=()=>{dialog.close();opener?.focus();};
    measureAlbum();
    $('#detail-close').addEventListener('click',close);
    dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();}});
    dialog.addEventListener('close',()=>opener?.focus());
  }
  // R1 measured check: real layout boxes (browser); the node DOM mock has no layout and is skipped explicitly.
  function measureAlbum(){
    const cards=$$('.cover-card');if(!cards.length||typeof cards[0].offsetHeight!=='number')return null;
    const land=ui.classList.contains('landscape'),narrow=!land&&ui.getBoundingClientRect().width<389;
    const expect=land?{card:213,art:120,cols:4}:narrow?{card:285,art:216,cols:2}:{card:305,art:236,cols:2};
    const boxes=cards.map(c=>{const r=c.getBoundingClientRect(),art=c.querySelector('.cover-art');return{top:r.top,bottom:r.top+c.offsetHeight,h:c.offsetHeight,art:art.offsetHeight,artW:art.offsetWidth};});
    boxes.forEach((m,i)=>{console.assert(Math.abs(m.h-expect.card)<=1,'R1 card height '+(i+1)+': '+m.h);console.assert(Math.abs(m.art-expect.art)<=1,'R1 art height '+(i+1)+': '+m.art);if(i>=expect.cols)console.assert(m.top>=boxes[i-expect.cols].bottom+11,'R1 cards never overlap '+(i+1));});
    return {expect,boxes};
  }
  landscapeButton.addEventListener('click',measureAlbum);
  $$('[data-demo-again]').forEach(button=>button.addEventListener('click',()=>{const s=$('#demo-status');if(s)s.textContent='YENİ SAYI HAZIR! Bu bir tasarım prototipi; oyun başlamaz.';ui.querySelector('.last-page')?.getAnimations().forEach(a=>a.cancel());paintCounters();}));
  const dailyOpen=$('[data-daily-open]');
  if(dailyOpen)dailyOpen.addEventListener('click',()=>{$('#daily-result').hidden=false;$('#daily-result').scrollIntoView({behavior:reduce?'instant':'smooth',block:'start'});$('#daily-heading').focus();});
  $$('[data-daily-run]').forEach(button=>button.addEventListener('click',()=>{$('#daily-status').textContent='15.11.2026 parkuru seçildi. Bu prototip oyun çalıştırmaz.';}));
  const shareText='ÖRÜMCEK KOŞUSU · GÜNÜN PARKURU\n15.11.2026 · Parkur v1\nAslan: 12.840 puan · 3.720 m · tepe ×10\nAynı yolu koş, sayını yaz!\nÇarpan ve güçler kişisel; mesafeyi de karşılaştır.';
  if($('#share-text'))$('#share-text').value=shareText;
  $$('[data-copy-demo]').forEach(button=>button.addEventListener('click',async()=>{
    const box=$('#share-text');box.focus();box.select();
    try{if(!navigator.clipboard?.writeText)throw new Error('Clipboard unavailable');await navigator.clipboard.writeText(shareText);$('#copy-status').textContent='METİN KOPYALANDI!';}
    catch{$('#copy-status').textContent='KOPYALAMAK İÇİN BASILI TUT · Metin seçildi.';}
  }));

  // Finite storyboard clock; no game/storage imports. SVG is a scale model of the viewport.
  const deaths = [{"id":"train","word":"TAK!","copies":["TRENİN ACİLESİ VARMIŞ.","BİLETİ AYAKTA KESTİK.","BU SEFER RAY KAZANDI."]},{"id":"wagon","word":"TAK!","copies":["VAGONDA YER KALMAMIŞ.","ÇATI GÜZELDİ, ÖNÜ DEĞİL.","YÜK BİRAZ AĞIR GELDİ."]},{"id":"car","word":"KORNA!","copies":["TAKSİYE BİRAZ YAKIN BİNDİK.","TRAFİKTE KAHRAMAN ÖNCELİĞİ YOK.","KAPUTTA YER AYIRTMIŞIZ."]},{"id":"barrier","word":"PAT!","copies":["BARİYER DE SPOR YAPIYORMUŞ.","AYAKLAR BİR SAYFA GERİDE.","BİR ZIPLAYIŞ EKSİK KALDI."]},{"id":"overhead","word":"TOK!","copies":["TABELAYLA TANIŞTIK.","BOYUMUZ FAZLA GELDİ.","EĞİLMEK DE BİR SÜPER GÜÇ."]},{"id":"gap","word":"HOP?","copies":["RAYLAR TATİLE ÇIKMIŞ.","BURADA BİR ZEMİN VARDI.","AŞAĞISI SONRAKİ SAYFA."]},{"id":"gate","word":"DİNG!","copies":["KAPIYI BİRAZ ERKEN ÇALDIK.","SİNYAL: BİR DAHA DENE.","KAPI KAPANDI, SAYI BİTTİ."]},{"id":"girder","word":"DONK!","copies":["KİRİŞİN ŞAKASI AĞIRMIŞ.","VİNÇ YOL HAKKI İSTEDİ.","ŞERİDİ BİR GEÇ KALDIRDIK."]},{"id":"venom","word":"GULP!","copies":["VENOM BU SEFER AÇ DEĞİLDİ.","ATIŞTIRMALIK: BİR KAHRAMAN.","MENÜDE YİNE BİZ VARIZ."]},{"id":"venomEvent","word":"ŞLAP!","copies":["DOKUNAÇLAR İMZA İSTEDİ.","VENOM HAMLESİNİ YAZDI.","SİYAH MÜREKKEP FAZLA KAÇTI."]},{"id":"bomb","word":"POF!","copies":["CİN ŞAKAYI PATLATTI.","YEŞİL CİN, KÖTÜ ZAMANLAMA.","BALKABAĞI FAZLA PİŞTİ."]},{"id":"unknown","word":"PAT!","copies":["BU KARE BİRAZ KARIŞTI.","DEVAMI ÖBÜR SAYIDA.","KAHRAMAN BİR NEFES ALDI."]}];
  const causeSelect=document.querySelector('[data-cause]'),copySelect=document.querySelector('[data-copy]');
  if(causeSelect){causeSelect.innerHTML=deaths.map(d=>'<option value="'+d.id+'">'+d.id+' · '+d.word+'</option>').join('');causeSelect.value='venom';}
  function currentDeath(){return deaths.find(d=>d.id===causeSelect?.value)||deaths.find(d=>d.id==='venom');}
  function paintCopy(){const d=currentDeath(),i=Number(copySelect?.value||0);$$('.cause').forEach(n=>n.textContent=d.copies[i]);$$('.impact').forEach(n=>n.textContent=d.word);$$('.burp').forEach(n=>{n.hidden=!['venom','venomEvent'].includes(d.id);n.getAnimations?.().forEach(a=>{a.cancel();a.play();});});}
  causeSelect?.addEventListener('change',paintCopy);copySelect?.addEventListener('change',paintCopy);paintCopy();
  const scene=$('.closing-stage'),result=$('.closing-result');
  let closeFrame=0,closeStart=0,skipStart=null,closing=false,kitty=false,downAt=-1,lastBeat='';
  const clamp=n=>Math.max(0,Math.min(1,n)),smooth=n=>{n=clamp(n);return n*n*(3-2*n);};
  const attr=(q,name,value)=>$(q)?.setAttribute(name,String(value));
  const opacity=(q,value)=>attr(q,'opacity',clamp(value));
  const beats=[0,180,400,780,1200,1500],reducedBeats=[0,100,220,380,560,800];
  const hooks=['venomLunge','venomGoo','venomWrap','jawSnap@1080','gulp'];
  // G1: every death ends in the gulp; other causes first play a cause beat (300 ms, reduced 150) and then the full gulp.
  function closeLead(low=reduce){const d=currentDeath();return d.id==='venom'||d.id==='venomEvent'?0:low?150:300;}
  function closeAt(ms,low=reduce){
    const lead=closeLead(low);
    if(ms<lead){
      const r=closePart(low?260:180+ms/lead*340,low,true),punch=$('.close-punch');
      if(punch){punch.style.opacity=String(low?1:1-clamp((ms-lead+60)/60));punch.style.transform='scale(.62)';punch.querySelectorAll('strong span').forEach((n,i)=>{n.textContent=[...currentDeath().word][i]||'';n.style.transform='scale(1)';});}
      if(scene)scene.dataset.beat='C';
      const clock=document.querySelector('#close-clock');if(clock)clock.textContent='NEDEN · '+Math.round(ms)+' / '+(lead+(low?800:1500))+' ms · '+currentDeath().word;
      return {...r,beat:'C'};
    }
    return closePart(ms-lead,low,false);
  }
  function closePart(ms,low,asCause){
    const d=currentDeath(),gulp=!asCause,times=low?reducedBeats:beats;
    const index=times.slice(1).findIndex(t=>ms<t),beat='B'+((index<0?4:index)+1),W=kitty?1.1748:1.3765,H=kitty?1.7531:1.6802;
    const px=90/1.3765,heroH=H*px*1.9,heroW=W*px;
    const gooAlpha=clamp((ms-100)/120),wrapAlpha=clamp((ms-220)/160),jawAlpha=clamp((ms-380)/180);
    const dissolve=low?1:smooth((ms-180)/220),wrap=low?1:smooth((ms-400)/220),cocoon=low?1:smooth((ms-620)/160);
    const jaw=low?1:smooth((ms-780)/300),seal=low?clamp((ms-500)/60):clamp((ms-1080)/120);
    const wordBegin=low?560:1200,wordEnd=low?700:1380,total=low?800:1500;
    const wordAlpha=ms<wordBegin?0:ms<wordEnd?clamp((ms-wordBegin)/(low?60:12)):1-clamp((ms-wordEnd)/(total-wordEnd));
    const shake=low||ms<580||ms>=760?0:Math.sin((ms-580)/60*Math.PI*2);
    const center=195,base=666,land=ui.classList.contains('landscape');
    const worldScale=low?1:1+.10*smooth(ms/400)+(gulp?.04*jaw:0);
    const framing=low?(land?1:0):smooth(ms/400),pan=(666-heroH/2-422)*framing;
    attr('[data-world]','transform','translate('+(195*(1-worldScale))+' '+(422*(1-worldScale)-pan)+') scale('+worldScale+')');
    attr('.close-art','viewBox',land?'-227 227 844 390':'0 0 390 844');
    const freezeU=clamp(ms/120);
    attr('[data-road-dash]','stroke-dashoffset',low?0:-.08*(120*freezeU-60*freezeU*freezeU));
    attr('[data-mouth]','transform',land?'translate(195 0) scale(2.1641 1) translate(-195 0)':'translate(0 0)');
    attr('[data-hero-art]','transform','translate('+((!low?shake*.035*heroW:0))+' 0) rotate('+(shake*6)+' 195 555)');
    attr('[data-hero-core]','transform','translate('+center+' '+base+') scale('+(W/1.3765)+' '+(heroH/220)+') translate(-195 -666)');
    attr('[data-kitty-ears]','visibility',kitty?'visible':'hidden');
    attr('[data-arm-left]','transform','rotate('+(shake*25)+' 167 518)');attr('[data-arm-right]','transform','rotate('+(-shake*25)+' 223 518)');
    $$('[data-body-color]').forEach(n=>n.setAttribute(n.dataset.bodyColor,kitty?'#f4f4f6':'#70a64b'));
    scene?.classList.toggle('kitty',kitty);
    opacity('[data-hero-art]',gulp?(low?1-wrapAlpha:ms<760?1:0):1);
    opacity('[data-venom]',gulp?(low?1-gooAlpha:1-dissolve):0);
    const wobble=!low&&ms>=180&&ms<400?2*Math.sin(ms*.025):0;
    attr('[data-venom]','transform','translate('+(low?0:-45*(1-smooth(ms/180)))+' 0) translate(283 625) scale('+(1+.35*dissolve)+' '+(1-.86*dissolve)+') skewX('+wobble+') rotate('+(low?0:-18*smooth(ms/180)*(1-dissolve))+') translate(-283 -625)');
    const radius=heroW*(.25+.85*dissolve);
    attr('[data-goo]','rx',radius);attr('[data-goo]','ry',H*px*.08);opacity('[data-goo]',gulp?(low?gooAlpha:dissolve):0);
    attr('[data-goo-shine]','rx',radius*.7);attr('[data-goo-shine]','ry',H*px*.025);opacity('[data-goo-shine]',gulp?(low?gooAlpha:dissolve):0);
    const struggle=low||ms<580||ms>=760?0:Math.sin(Math.PI*(((ms-580)%60)/60));
    const pulse='translate(195 '+base+') scale('+(1+.08*struggle)+' '+(1-.04*struggle)+') translate(-195 -'+base+')';
    $$('[data-wrap],[data-wrap-shine],[data-cocoon]').forEach(n=>n.setAttribute('transform',pulse));
    $$('[data-wrap]').forEach((node,i)=>{
      const points=Array.from({length:16},(_,j)=>{const q=j/15*wrap,angle=i*Math.PI/3+3*Math.PI*q,r=(.55-.10*q)*heroW;return [center+Math.cos(angle)*r,base-.02*heroH-.70*heroH*q+Math.sin(angle)*6];});
      const path='M'+points.map(p=>p.map(n=>n.toFixed(2)).join(' ')).join('L');node.setAttribute('d',path);node.setAttribute('opacity',gulp?(low?wrapAlpha:wrap>0?1:0):0);node.setAttribute('stroke-width',heroW*.13);
      attr('[data-wrap-shine="'+i+'"]','d',path);opacity('[data-wrap-shine="'+i+'"]',gulp?(low?wrapAlpha:wrap):0);
    });
    attr('[data-cocoon]','cx',center);attr('[data-cocoon]','cy',base-(heroH+20)*cocoon/2);attr('[data-cocoon]','rx',heroW/2+12);attr('[data-cocoon]','ry',(heroH+20)*cocoon/2);opacity('[data-cocoon]',gulp?(low?wrapAlpha:cocoon):0);
    opacity('[data-mouth]',gulp?(low?jawAlpha:jaw):0);
    const halfGap=low?80:(1-jaw)*500+42*(1-seal);attr('[data-upper]','transform','translate(0 '+(422-halfGap)+')');attr('[data-lower]','transform','translate(0 '+(422+halfGap)+')');
    const TEETH=[1,.62,.86,.5,.92,.7,1,.58,.88,.66,.95,.54],toothH=land?39:84.4;
    $$('[data-tooth]').forEach((n,i)=>{const j=i%12,lower=i>=12,x=11+j*32,f=lower?TEETH[11-j]:TEETH[j],lean=(x+7<195?1:-1)*.30*14;n.setAttribute('d','M'+x+' 0h14L'+(x+7+lean)+' '+(toothH*f)+'Z');});
    // R4 tongue: out 780-840 at x=.30W, lick .30W->.70W 840-1000 with a curl, back by 1080.
    const screenH=land?390:844,out=low?1:smooth((ms-780)/60)*(1-smooth((ms-1000)/80)),lick=low?0:smooth((ms-840)/160);
    const tipX=390*(.30+.40*lick),tipY=-(.22*screenH*out+Math.sin(Math.PI*lick)*.04*screenH),curl=Math.sin(Math.PI*lick)*35*Math.PI/180;
    const midX=(195+tipX)/2,midY=tipY*.55,hook=18*out,tongueD=out<=0?'M195 0':'M195 0Q'+midX.toFixed(1)+' '+midY.toFixed(1)+' '+tipX.toFixed(1)+' '+tipY.toFixed(1)+'l'+(Math.cos(curl)*hook).toFixed(1)+' '+(-Math.sin(curl)*hook).toFixed(1);
    attr('[data-tongue]','d',tongueD);attr('[data-tongue-ink]','d',tongueD);opacity('[data-tongue]',out>0?1:0);opacity('[data-tongue-ink]',out>0?1:0);
    const squint=low?1:1-(1-.07/.12)*smooth((ms-1000)/80);attr('[data-eyes]','transform','translate(0 -155) scale(1 '+squint+') translate(0 155)');
    $$('[data-saliva]').forEach((n,i)=>{const x=[.2,.4,.6,.8][i]*390,len=(land?390:844)*(.08+.47*jaw);n.setAttribute('d','M'+x+' '+(422-len/2)+'Q'+(x+10)+' 422 '+x+' '+(422+len/2));n.setAttribute('stroke-width',3-2*jaw);n.setAttribute('vector-effect','non-scaling-stroke');n.setAttribute('opacity',low?.65*jawAlpha*(1-seal):ms<1120&&jaw>0?.65:0);});
    const gag=$('[data-gag]'),rise=low?1:smooth((ms-180)/340),settle=low?1:smooth((ms-520)/260);
    const gagPaths={train:'M250 420q-30-20-40 10M240 450q-30 0-35 25',wagon:'M250 420q-30-20-40 10M240 450q-30 0-35 25',car:'M260 440q-12-12-24 0M270 430q-22-22-44 0M280 420q-32-32-64 0',barrier:'M145 420h100v56H145Z',overhead:'M164 430l10-20 10 20-20-10h20M190 415l10-20 10 20-20-10h20M216 430l10-20 10 20-20-10h20',gate:'M164 430l10-20 10 20-20-10h20M190 415l10-20 10 20-20-10h20M216 430l10-20 10 20-20-10h20',gap:'M20 710H370',girder:'M140 425l110 35M140 460l110-35',bomb:'',unknown:'M150 420h90v56h-90ZM180 435q20-15 30 0t-15 18m0 10v2'};
    if(gag){gag.setAttribute('d',gagPaths[d.id]||'');gag.setAttribute('opacity',!gulp&&ms>=times[1]&&ms<times[3]?rise:0);gag.setAttribute('fill',d.id==='bomb'?'#aeb3bf':d.id==='barrier'?'#fdf7e6':'none');}
    attr('[data-gag]','stroke',['train','wagon','girder'].includes(d.id)?'#fdf7e6':d.id==='barrier'?'#0d0d14':'#ffd23a');
    opacity('[data-gag-word]',d.id==='barrier'&&ms>=times[1]&&ms<times[3]?rise:0);
    opacity('[data-obstacle]',['train','wagon','car','barrier','overhead','gate','girder'].includes(d.id)?1:0);
    $$('[data-object]').forEach(n=>n.setAttribute('opacity',n.dataset.object===d.id?1:0));
    opacity('[data-smoke]',d.id==='bomb'&&ms>=times[1]&&ms<times[3]?rise:0);
    attr('[data-smoke]','transform',low?'translate(0 0)':'translate(195 500) scale('+(.44+.56*rise)+') translate(-195 -500)');
    if(!gulp&&!low){const dy=d.id==='gap'?rise*90:d.id==='barrier'?-Math.sin(rise*Math.PI)*12:['overhead','gate'].includes(d.id)?rise*8:0;attr('[data-hero-art]','transform','translate('+(['train','wagon','car','girder'].includes(d.id)?-rise*12:0)+' '+dy+') rotate('+(d.id==='bomb'?.2*(1-settle)*57.3:0)+' 195 555)');}
    const black=$('.close-black'),vignette=$('.close-vignette'),punch=$('.close-punch');
    const edges=$('.close-edges');if(edges){edges.style.opacity=String(!gulp&&ms>=times[3]?(low?seal:1):0);edges.style.setProperty('--edge',(low?0:100*(1-smooth((ms-780)/420)))+'%');}
    if(black)black.style.opacity=String(seal);
    if(vignette){const r=(1-seal)*100;vignette.style.background='radial-gradient(ellipse '+r+'% '+r+'% at center,transparent 65%,#050509 100%)';vignette.style.opacity=String(!low&&gulp&&ms>=times[3]?1:0);}
    if(punch){punch.style.opacity=String(wordAlpha);const sx=!low&&ms>=1200&&ms<1290?Math.sin((ms-1200)/30*2*Math.PI):0;punch.style.transform='translate('+sx*3+'px,'+sx*2+'px)';
      const glyphs=[...(gulp?'GULP!':d.word)];punch.querySelectorAll('strong span').forEach((n,i)=>{const s=ms-1200-12*i;n.textContent=glyphs[i]||'';n.style.transform='scale('+(low?1:s<0?.78:s<40?.78+.26*smooth(s/40):s<60?1.04-.04*smooth((s-40)/20):1)+')';});}
    const bubble=$('.close-bubble');if(bubble){const show=gulp&&(low?ms>=220&&ms<380:ms>=640&&ms<780);bubble.style.opacity=show?'1':'0';
      if(show){const cries=['İMDAT!','YİNE Mİ?!','HOP HOP!'];bubble.querySelector('b').textContent=cries[Number(copySelect?.value||0)%3];
        const sw=land?844:ui.getBoundingClientRect().width<389?360:390,sh=land?390:sw===360?740:844,bw=sw<=360?96:104,bh=sw<=360?48:52;
        const topY=base-(heroH+20),wx=195*(1-worldScale)+worldScale*195+(land?227:0),wy=422*(1-worldScale)-pan+worldScale*topY-(land?227:0);
        const left=Math.max(12,Math.min(sw-12-bw,wx+12)),top=Math.max(12,Math.min(sh-12-bh,wy-6-bh));
        const u=low?1:clamp((ms-640)/60),pop=low?1:u<2/3?.6+.48*smooth(u*1.5):1.08-.08*smooth((u-2/3)*3);
        bubble.style.transform='translate('+left+'px,'+top+'px) rotate(-4deg) scale('+pop+')';bubble.dataset.box=[left,top,bw,bh].map(Math.round).join(',');}}
    const hint=$('.close-hint');if(hint)hint.textContent=d.id.toUpperCase()+' · '+(kitty?'KITTY':'HULK')+' · '+(gulp?'6 DOKUNAÇ · 24 DİŞ · 4 SALYA':'SON KARE');
    if(scene){scene.dataset.beat=beat;scene.dataset.ms=String(Math.round(ms));}
    const clock=document.querySelector('#close-clock');if(clock)clock.textContent=beat+' · '+Math.round(ms)+' / '+total+' ms · '+(gulp?hooks[index<0?4:index]:d.word)+(low?' · AZ HAREKET':'');
    lastBeat=beat;return {beat,total,W,H,wrap,jaw,wordAlpha,shake};
  }
  function finishClose(event){if(!scene)return;closing=false;cancelAnimationFrame(closeFrame);closeFrame=0;scene.hidden=true;result.hidden=false;$$('[data-world]').forEach(n=>n.setAttribute('opacity',0));$$('[data-mouth]').forEach(n=>n.setAttribute('opacity',0));paintCopy();if(document.hidden||event?.type==='pagehide'){counterFrames.forEach(cancelAnimationFrame);counterFrames.clear();$$('[data-number]').forEach(n=>n.textContent=digitFormat(Number(n.dataset.number)));}else paintCounters();}
  function startClose(){if(!scene)return;cancelAnimationFrame(closeFrame);result.hidden=true;scene.hidden=false;$$('[data-world]').forEach(n=>n.setAttribute('opacity',1));closeStart=performance.now();skipStart=null;downAt=-1;closing=true;lastBeat='';closeAt(0);closeFrame=requestAnimationFrame(closeTick);}
  function closeTick(now){if(!closing)return;const elapsed=now-closeStart;if(skipStart!==null){$('.close-black').style.opacity=String(clamp((now-skipStart)/80));if(now-skipStart>=80){finishClose();return;}}else {closeAt(elapsed);if(elapsed>=(reduce?800:1500)+closeLead()){finishClose();return;}}closeFrame=requestAnimationFrame(closeTick);}
  function skipClose(){if(!closing||performance.now()-closeStart<250||skipStart!==null)return;skipStart=performance.now();}
  if(scene){
    $$('[data-hero-core] [fill="#70a64b"]').forEach(n=>n.setAttribute('data-body-color','fill'));
    $$('[data-hero-core] [stroke="#70a64b"]').forEach(n=>n.setAttribute('data-body-color','stroke'));
    const star=$('[data-close-star]');star.setAttribute('points',Array.from({length:40},(_,i)=>{const a=i*Math.PI/20-Math.PI/2,r=i%2?.52:1;return (160+Math.cos(a)*155*r)+','+(90+Math.sin(a)*85*r);}).join(' '));
    scene.addEventListener('pointerdown',()=>{downAt=performance.now();});scene.addEventListener('pointerup',()=>{if(downAt>=closeStart)skipClose();downAt=-1;});scene.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();skipClose();}});
    document.querySelector('[data-close-replay]')?.addEventListener('click',startClose);
    document.querySelector('[data-hero]')?.addEventListener('click',e=>{kitty=!kitty;e.currentTarget.textContent=kitty?'BOY: KITTY':'BOY: HULK';e.currentTarget.setAttribute('aria-pressed',String(kitty));startClose();});
    causeSelect?.addEventListener('change',startClose);landscapeButton.addEventListener('click',startClose);motionButton.addEventListener('click',startClose);
    document.querySelector('[data-close-pause]')?.addEventListener('click',finishClose);document.querySelector('[data-close-hidden]')?.addEventListener('click',finishClose);
    if(document.addEventListener)document.addEventListener('visibilitychange',()=>{if(document.hidden)finishClose();});window.addEventListener('pagehide',finishClose);
    startClose();
  }
  const stateSelect=document.querySelector('[data-last-state]');
  const targetTexts={mission:'SIRADAKİ: 3 KEZ ZIPLA, BİR ROZET DAHA!',cover:'SIRADAKİ: BEŞ KİLOMETRE · 1.280 m KALDI.',record:'SIRADAKİ: REKORA 761 PUAN!',first:'SIRADAKİ: İLK KİLOMETRE · 1.000 m!',newRecord:'SIRADAKİ: 12.841 PUANLIK YENİ SAYI!'};
  stateSelect?.addEventListener('change',()=>{
    const state=stateSelect.value,empty=state==='empty';$$('.next-target').forEach(n=>n.textContent=targetTexts[state]||targetTexts.mission);
    const badge=$('.run-badges'),unlock=$('.unlock');if(unlock){unlock.classList.toggle('multi',state==='multi');const extras=unlock.querySelector('.extra-unlocks');if(extras)extras.hidden=state!=='multi';}if(badge){badge.querySelector('.eyebrow').textContent=empty?'BU SAYI ISINMAYDI. GÖREVLER SENİ BEKLİYOR.':'BU SAYIDA İLERLEDİN!';badge.querySelector('.badge-row').hidden=empty;}
    if(unlock){unlock.querySelector('.mini-cover').hidden=empty;unlock.querySelector('h2').textContent=empty?'BU SAYI DA ALBÜME GİRDİ.':'GECEYİ GÖREN ADAM';unlock.querySelector('.tiny').textContent=empty?'ALBÜM: 7 / 20 KAPAK':state==='multi'?'KAPAK +100 ALTIN · ALBÜMDE · +2 KAPAK':'KAPAK +100 ALTIN · ALBÜMDE · SAYI #5';unlock.querySelector('.seal').hidden=empty;}
    const label=$('.snapshot-label');if(label)label.textContent=state==='fallback'?'SON KARE ÇİZERDE KALDI.':state==='newRecord'?'YENİ REKOR!':'SON KARE · KOD ÇİZİMİ';
    const status=$('#demo-status');if(status)status.textContent=state==='error'?'KAYIT CİHAZA YAZILAMADI.':state==='migrated'?'ESKİ SAYILAR BULUNDU!':'';
    ui.classList.toggle('show-demo-status',['error','migrated'].includes(state));paintCounters();
  });
  // R9: HEADLINES.generic headlines (src/bugle-logic.js), picked by local day number % 10.
  const GENERIC=['{N} YİNE KAÇTI!','VENOM AÇ KALDI','ÖRÜMCEK: TEHDİT Mİ, TEHLİKE Mİ?','RAYLARDA KOŞAN ADAM KİM?','{N} BİLET ALMADI!','ALTINLAR NEREYE GİDİYOR?','MASKELİ KOŞUCU TRAFİĞİ FELÇ ETTİ','FOTOĞRAF İSTİYORUM!','VENOM: "ÇOK HIZLI"','{N} NE ZAMAN DURACAK?'];
  const MONTHS=['OCAK','ŞUBAT','MART','NİSAN','MAYIS','HAZİRAN','TEMMUZ','AĞUSTOS','EYLÜL','EKİM','KASIM','ARALIK'];
  function paintBugle(y,m,d){const day=Date.UTC(y,m,d)/86400000;const date=$('[data-daily-date]'),sub=$('[data-daily-sub]');if(date)date.textContent=d+' '+MONTHS[m]+' '+y+' · PARKUR v1';if(sub)sub.textContent=GENERIC[day%GENERIC.length].replace('{N}','ASLAN');}
  paintBugle(2026,10,15);
  const midnight=document.querySelector('[data-midnight]');let nextDay=false;
  midnight?.addEventListener('click',()=>{nextDay=!nextDay;document.querySelector('[data-midnight-label]').textContent=nextDay?'YENİ GÜN, YENİ PARKUR · 16.11.2026':'BU KOŞU: 15.11.2026';midnight.setAttribute('aria-pressed',String(nextDay));paintBugle(2026,10,nextDay?16:15);});
  document.querySelector('[data-daily-run]')?.addEventListener('click',()=>{if(nextDay)$('#daily-status').textContent='16.11.2026 parkuru seçildi. Önceki koşunun paylaşımı 15.11.2026 olarak kalır.';});
  const albumState=document.querySelector('[data-album-state]');albumState?.addEventListener('change',()=>{const n=document.querySelector('[data-album-status]');n.textContent=albumState.value;});
  console.assert(deaths.length===12&&deaths.every(d=>d.copies.length===3),'12 causes · 3 copy');
  console.assert(beats.at(-1)===1500&&reducedBeats.at(-1)===800,'Closing totals');
  console.assert(168+6*(15*8*2+8)+352+24+192+24+8+8+12+8===2284,'Pooled triangle budget');

  // Static checker can call these without importing anything into the game.
  window.stage114Fixture={closeLead,covers,coverArt,measureAlbum,HEROES,COMPOSITION,titleLines,shareText,deaths,closeAt,startClose,finishClose,skipClose,beats,reducedBeats,get closing(){return closing;},get closeFrame(){return closeFrame;}};
})();
