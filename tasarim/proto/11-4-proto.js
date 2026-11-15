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
  const ink = '#0d0d14', cream = '#fdf7e6';
  const path = (d,fill=ink,stroke=ink,w=3) => `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const rect = (x,y,w,h,f=cream,s=ink,sw=3) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${f}" stroke="${s}" stroke-width="${sw}"/>`;
  const ellipse = (x,y,rx,ry,f=ink,s=ink,w=3) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f}" stroke="${s}" stroke-width="${w}"/>`;
  const circle = (x,y,r,f=cream,s=ink,w=3) => ellipse(x,y,r,r,f,s,w);
  const text = (x,y,t,size=24,f=cream,anchor='middle',outline=.6) => `<text x="${x}" y="${y}" font-family="Bangers,Impact,cursive" font-size="${size}" fill="${f}" text-anchor="${anchor}" stroke="${ink}" stroke-width="${outline}" paint-order="stroke">${esc(t)}</text>`;
  const hero = (s=1,dx=0,dy=0) => `<g transform="translate(${150+dx} ${230+dy}) scale(${s}) translate(-150 -230)">${ellipse(150,172,34,35)}${path('M127 204 L173 204 L184 265 L169 280 L132 280 L115 258 Z')}${path('M128 216 L95 250 L77 226','none',ink,20)}${path('M172 216 L204 239 L224 209','none',ink,20)}${path('M140 273 L119 315 M163 273 L185 311','none',ink,22)}${path('M129 164 L147 170 L133 180 Z M171 164 L153 170 L167 180 Z',cream,cream,1)}</g>`;
  const star = (x,y,a=28,b=13,f='#ffd23a') => {
    const pts = Array.from({length:20},(_,i) => {const r=i%2?b:a, a0=i*Math.PI/10-Math.PI/2;return `${x+Math.cos(a0)*r},${y+Math.sin(a0)*r}`;}).join(' ');
    return `<polygon points="${pts}" fill="${f}" stroke="${ink}" stroke-width="3"/>`;
  };
  const road = () => path('M135 225 L165 225 L270 330 L30 330 Z')+'<path d="M150 244V319" stroke="#fdf7e6" stroke-width="4" stroke-dasharray="12 10"/>';
  const buildings = f => Array.from({length:5},(_,i) => {const h=50+(i*29)%83,x=25+51*i;return rect(x,320-h,35,h,f)+rect(x+6,328-h,6,10,cream,cream,0)+rect(x+22,328-h,6,10,cream,cream,0);}).join('');
  const coin = (x,y,f) => circle(x,y,22,f,ink,4)+circle(x,y,14,'none',cream,2)+text(x,y+9,'A',24,ink);
  function motif(n,a,b) {
    switch(n) {
      case 1:return road()+hero()+star(66,158,28,13,a)+rect(188,230,77,44)+path('M209 274L209 286L224 274',cream)+text(226,260,'İLK!',24,ink);
      case 2:case 3:case 4:return (n>2?buildings(a):'')+road()+hero(n===2?.8:.72,n===2?0:n===3?45:40,n===2?16:n===3?15:18)+rect(30,155,56,106,cream,ink,4)+text(58,211,[0,0,'1','5','10'][n],n===4?38:46,ink)+text(58,246,'km',24,ink)+(n===4?star(210,130,28,13,a)+star(75,290,28,13,a):'');
      case 5:case 6:return circle(210,137,35,b,b)+buildings(a)+hero(n===5?.86:.82,0,16)+(n===5?star(67,132,20,9,a):Array.from({length:9},(_,i)=>{const x=34+29*i,y=115+(i*37)%130;return path(`M${x-7} ${y}h14 M${x-4} ${y-6}l8 12 M${x-4} ${y+6}l8-12`,'none',a,3);}).join(''));
      case 7:return path('M66 164H222V234H66','none',a,6)+Array.from({length:6},(_,i)=>rect(38+78*(i%3),140+70*Math.floor(i/3),56,48)+text(66+78*(i%3),173+70*Math.floor(i/3),i+1,26,ink)).join('')+hero(.53,0,65);
      case 8:return text(150,215,'×10',90,cream,'middle',5)+hero(.55,0,68);
      case 9:return Array.from({length:4},(_,i)=>{const x=25+82*i;return path(`M${x} 327Q${x-25} 220 ${x+28} 155`,'none',a,15)+path(`M${x} 327Q${x-25} 220 ${x+28} 155`,'none',b,4);}).join('')+hero(.78,0,20);
      case 10:return Array.from({length:3},(_,i)=>{const x=54+91*i,y=135+30*(i%2);return circle(x,y,22,a)+path(`M${x-8} ${y-17}Q${x-17} ${y} ${x-8} ${y+18} M${x+8} ${y-17}Q${x+17} ${y} ${x+8} ${y+18}`,'none',ink,2)+rect(x-3,y-34,6,12,b);}).join('')+hero(.8);
      case 11:return road()+hero()+circle(215,147,32,cream,ink,4)+path('M195 146L210 163L238 124','none','#247b61',8);
      case 12:return hero(.7,0,-8)+Array.from({length:7},(_,i)=>coin(45+35*i,285-(i%3)*38,a)).join('')+text(150,220,'500',46,cream,'middle',3);
      case 13:return ellipse(150,242,86,60,a,ink,5)+ellipse(229,246,20,18,a)+[98,130,182,211].map(x=>rect(x,281,12,28,a)).join('')+rect(125,180,50,6,ink)+coin(150,142,b)+text(150,260,'10.000',26,ink);
      case 14:return Array.from({length:5},(_,i)=>star(64+43*i,163+(i%2)*26,22,11,a)).join('')+hero(.65,0,43)+text(150,282,'SET 5',30);
      case 15:return Array.from({length:8},(_,i)=>{const x=54+64*(i%4),y=165+63*Math.floor(i/4);return circle(x,y,22,ink,a,4)+path(`M${x-15} ${y-3}l12 5-9 6Z M${x+15} ${y-3}l-12 5 9 6Z`,cream,cream,1);}).join('')+text(150,303,'8 KAHRAMAN',26);
      case 16:return [0,1,2,3].map(i=>{const side=i%2?-1:1,x=150+side*36,end=150+side*123;const d=`M${x} 218Q${150+side*108} ${i<2?160:290} ${end} ${i<2?190:300}`;return path(d,'none',ink,14)+path(d,'none',a,9);}).join('')+hero()+circle(150,234,15,b);
      case 17:return [285,300,315].map(y=>path(`M15 ${y}q25-12 50 0t50 0t50 0t50 0t50 0`,'none',a,4)).join('')+path('M40 246H260L232 280H67Z',a,ink,4)+rect(75,202,145,44,a)+rect(95,177,18,30,b)+rect(173,177,18,30,b)+Array.from({length:5},(_,i)=>rect(86+25*i,215,14,17,ink)).join('');
      case 18:return Array.from({length:7},(_,i)=>circle(52+28*i,240+Math.sin(i*.9)*28,23,i%2?a:'#d62828',ink,4)).join('')+ellipse(232,210,35,27,a)+path('M209 188L212 166L224 188 M243 188L257 164L258 196',a)+[220,235,250].map(x=>path(`M${x} 230l8 0-4-10Z`,cream,cream,1)).join('')+Array.from({length:5},(_,i)=>path(`M${58+i*34} 255l-6 30`,'none',a,4)).join('');
      case 19:return rect(53,132,194,155,cream,ink,5)+rect(53,132,194,43,a)+path('M90 125V151 M210 125V151','none',ink,10)+text(150,229,'BUGÜN',34,ink)+hero(.45,0,92);
      case 20:return ellipse(150,224,112,75,ink,a,8)+Array.from({length:12},(_,i)=>{const x=50+17*i;return path(`M${x} 173h14l-7 24Z M${x} 276h14l-7-24Z`,cream,cream,0);}).join('')+text(150,241,'GULP!',50)+text(150,317,'×10',26,a);
      default:throw new Error('Unknown cover '+n);
    }
  }
  function titleLines(title) {
    if(title.length<=17)return [title];
    const words=title.split(' ');let lines=[''];
    words.forEach(w=>{const i=lines.length-1;if((lines[i]+' '+w).trim().length>19)lines.push(w);else lines[i]=(lines[i]+' '+w).trim();});return lines;
  }
  let artSerial=0;
  function coverArt(n,locked=false) {
    const [title,reward,bg,a,b,,,slogan]=covers[n-1];
    const id='cover-clip-'+n+'-'+(++artSerial);
    const rays=Array.from({length:16},(_,i)=>`<path d="M150 230L120 -10H180Z" transform="rotate(${i*22.5} 150 230)" fill="${a}" opacity=".16"/>`).join('');
    const titleText=titleLines(title).map((v,i)=>text(150,77+i*23,v,24,ink)).join('');
    const baseText=locked?ink:cream;
    const art=locked?`<g class="locked-motif" fill="#333545">${motif(n,'#333545','#333545')}</g>`:motif(n,a,b);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400" role="img" aria-label="${esc('Örümcek Koşusu #'+n+': '+title+' · Aslan')}" data-issue="${n}" data-locked="${locked}"><defs><clipPath id="${id}"><rect x="14" y="111" width="272" height="220"/></clipPath></defs>${rect(3,3,294,394,locked?'#ded8c5':bg,ink,6)}${text(18,27,'ÖRÜMCEK KOŞUSU',24,cream,'start')}${text(18,51,'ASLAN SUNAR',24,baseText,'start')}${rect(14,61,272,46,locked?'#eee9dc':a,ink,3)}${titleText}<g clip-path="url(#${id})">${rect(14,111,272,220,locked?'#bdb8ac':bg,ink,4)}${locked?'':rays}${art}${locked?rect(35,287,230,32,cream)+text(150,311,'HENÜZ BASILMADI',24,ink):''}</g>${slogan.split('|').map((v,i)=>text(150,349+i*22,v,24,baseText)).join('')}<g transform="rotate(-4 225 383)">${rect(143,377,151,20,cream,ink,2)}${text(218,397,'+'+reward+' ALTIN',24,ink)}</g><g transform="rotate(5 264 33)">${rect(240,9,48,48,cream)}${text(264,43,'#'+n,28,ink)}</g></svg>`;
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
      $('#detail-reward').textContent=(locked?'Şart tamamlanınca ':'Kazanıldı: ')+'+'+c[1]+' ALTIN';
      dialog.showModal();$('#detail-close').focus();
    }));
    const close=()=>{dialog.close();opener?.focus();};
    $('#detail-close').addEventListener('click',close);
    dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();}});
    dialog.addEventListener('close',()=>opener?.focus());
  }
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
  function paintCopy(){const d=currentDeath(),i=Number(copySelect?.value||0);$$('.cause').forEach(n=>n.textContent=d.copies[i]);$$('.impact').forEach(n=>n.textContent=d.word);}
  causeSelect?.addEventListener('change',paintCopy);copySelect?.addEventListener('change',paintCopy);paintCopy();
  const scene=$('.closing-stage'),result=$('.closing-result');
  let closeFrame=0,closeStart=0,skipStart=null,closing=false,kitty=false,downAt=-1,lastBeat='';
  const clamp=n=>Math.max(0,Math.min(1,n)),smooth=n=>{n=clamp(n);return n*n*(3-2*n);};
  const attr=(q,name,value)=>$(q)?.setAttribute(name,String(value));
  const opacity=(q,value)=>attr(q,'opacity',clamp(value));
  const beats=[0,180,400,780,1200,1500],reducedBeats=[0,100,220,380,560,800];
  const hooks=['venomLunge','venomGoo','venomWrap','jawSnap@1080','gulp'];
  function closeAt(ms,low=reduce){
    const d=currentDeath(),gulp=d.id==='venom'||d.id==='venomEvent',times=low?reducedBeats:beats;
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
    $$('[data-wrap]').forEach((node,i)=>{
      const points=Array.from({length:16},(_,j)=>{const q=j/15*wrap,angle=i*Math.PI/3+3*Math.PI*q,r=(.55-.10*q)*heroW;return [center+Math.cos(angle)*r,base-.02*heroH-.70*heroH*q+Math.sin(angle)*6];});
      const path='M'+points.map(p=>p.map(n=>n.toFixed(2)).join(' ')).join('L');node.setAttribute('d',path);node.setAttribute('opacity',gulp?(low?wrapAlpha:wrap>0?1:0):0);node.setAttribute('stroke-width',heroW*.13);
      attr('[data-wrap-shine="'+i+'"]','d',path);opacity('[data-wrap-shine="'+i+'"]',gulp?(low?wrapAlpha:wrap):0);
    });
    attr('[data-cocoon]','cx',center);attr('[data-cocoon]','cy',base-(heroH+20)*cocoon/2);attr('[data-cocoon]','rx',heroW/2+12);attr('[data-cocoon]','ry',(heroH+20)*cocoon/2);opacity('[data-cocoon]',gulp?(low?wrapAlpha:cocoon):0);
    opacity('[data-mouth]',gulp?(low?jawAlpha:jaw):0);
    const halfGap=low?80:(1-jaw)*500+42*(1-seal);attr('[data-upper]','transform','translate(0 '+(422-halfGap)+')');attr('[data-lower]','transform','translate(0 '+(422+halfGap)+')');
    $$('[data-tooth]').forEach((n,i)=>{const x=11+(i%12)*32;n.setAttribute('d','M'+x+' 0h14l-7 '+(land?39:84.4)+'Z');});
    attr('[data-tongue]','d',land?'M130 60Q195-112 260 60Q195 110 130 60Z':'M130 60Q195-310 260 60Q195 110 130 60Z');
    attr('[data-tongue]','transform','scale(1 '+(low?1:1-.85*seal)+')');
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
    if(punch){punch.style.opacity=String(wordAlpha);const pop=low?1:ms<1260?.78+.26*smooth((ms-1200)/40)-.04*smooth((ms-1240)/20):1;const sx=!low&&ms>=1200&&ms<1290?Math.sin((ms-1200)/30*2*Math.PI):0;punch.style.transform='translate('+sx*3+'px,'+sx*2+'px) scale('+pop+')';punch.querySelector('strong').textContent=gulp?'GULP!':d.word;}
    const hint=$('.close-hint');if(hint)hint.textContent=d.id.toUpperCase()+' · '+(kitty?'KITTY':'HULK')+' · '+(gulp?'6 DOKUNAÇ · 24 DİŞ · 4 SALYA':'SON KARE');
    if(scene){scene.dataset.beat=beat;scene.dataset.ms=String(Math.round(ms));}
    const clock=document.querySelector('#close-clock');if(clock)clock.textContent=beat+' · '+Math.round(ms)+' / '+total+' ms · '+(gulp?hooks[index<0?4:index]:d.word)+(low?' · AZ HAREKET':'');
    lastBeat=beat;return {beat,total,W,H,wrap,jaw,wordAlpha,shake};
  }
  function finishClose(event){if(!scene)return;closing=false;cancelAnimationFrame(closeFrame);closeFrame=0;scene.hidden=true;result.hidden=false;$$('[data-world]').forEach(n=>n.setAttribute('opacity',0));$$('[data-mouth]').forEach(n=>n.setAttribute('opacity',0));paintCopy();if(document.hidden||event?.type==='pagehide'){counterFrames.forEach(cancelAnimationFrame);counterFrames.clear();$$('[data-number]').forEach(n=>n.textContent=digitFormat(Number(n.dataset.number)));}else paintCounters();}
  function startClose(){if(!scene)return;cancelAnimationFrame(closeFrame);result.hidden=true;scene.hidden=false;$$('[data-world]').forEach(n=>n.setAttribute('opacity',1));closeStart=performance.now();skipStart=null;downAt=-1;closing=true;lastBeat='';closeAt(0);closeFrame=requestAnimationFrame(closeTick);}
  function closeTick(now){if(!closing)return;const elapsed=now-closeStart;if(skipStart!==null){$('.close-black').style.opacity=String(clamp((now-skipStart)/80));if(now-skipStart>=80){finishClose();return;}}else {closeAt(elapsed);if(elapsed>=(reduce?800:1500)){finishClose();return;}}closeFrame=requestAnimationFrame(closeTick);}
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
  const midnight=document.querySelector('[data-midnight]');let nextDay=false;
  midnight?.addEventListener('click',()=>{nextDay=!nextDay;document.querySelector('[data-midnight-label]').textContent=nextDay?'YENİ GÜN, YENİ PARKUR · 16.11.2026':'BU KOŞU: 15.11.2026';midnight.setAttribute('aria-pressed',String(nextDay));});
  document.querySelector('[data-daily-run]')?.addEventListener('click',()=>{if(nextDay)$('#daily-status').textContent='16.11.2026 parkuru seçildi. Önceki koşunun paylaşımı 15.11.2026 olarak kalır.';});
  const albumState=document.querySelector('[data-album-state]');albumState?.addEventListener('change',()=>{const n=document.querySelector('[data-album-status]');n.textContent=albumState.value;});
  console.assert(deaths.length===12&&deaths.every(d=>d.copies.length===3),'12 causes · 3 copy');
  console.assert(beats.at(-1)===1500&&reducedBeats.at(-1)===800,'Closing totals');
  console.assert(168+6*(15*8*2+8)+352+24+192+24+8+8+12+8===2284,'Pooled triangle budget');

  // Static checker can call these without importing anything into the game.
  window.stage114Fixture={covers,coverArt,titleLines,shareText,deaths,closeAt,startClose,finishClose,skipClose,beats,reducedBeats,get closing(){return closing;},get closeFrame(){return closeFrame;}};
})();
