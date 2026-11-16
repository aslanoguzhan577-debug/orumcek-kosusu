// Dependency-free static + DOM-mock runtime checks. No browser/server/background process.
import assert from 'node:assert/strict';
import {readFile,access} from 'node:fs/promises';
import {Script,createContext} from 'node:vm';
const base=new URL('./',import.meta.url);
const names=['yutma','son-sayfa','album','gunluk'];
const oldJS=await readFile(new URL('11-2-proto.js',base),'utf8');
const js=await readFile(new URL('11-4-proto.js',base),'utf8');
const css=await readFile(new URL('11-4-proto.css',base),'utf8');
new Script(oldJS);new Script(js);
assert.doesNotMatch(js,/\blocalStorage\b|\bsessionStorage\b|\bfetch\s*\(|\bwindow\.game\b|setInterval\s*\(/);
assert.match(css,/prefers-reduced-motion:reduce/);
assert.match(css,/min-height:72px/);assert.match(css,/min-height:56px/);
assert.doesNotMatch(css,/font(?:-size)?:(?:9|10|11)px/);
let depth=0;for(const c of css.replace(/\/\*[\s\S]*?\*\//g,'')){if(c==='{')depth++;if(c==='}')depth--;assert(depth>=0);}assert.equal(depth,0);
const voidTags=new Set(['meta','link','input','br','hr','img','wbr','source']);
function markupCheck(html,label){
  const stack=[];for(const m of html.matchAll(/<(\/?)([a-z][\w:-]*)(?:\s[^<>]*?)?(\/?)>/gi)){
    const tag=m[2].toLowerCase();if(voidTags.has(tag))continue;
    if(m[1])assert.equal(stack.pop(),tag,label+': balanced '+tag);else if(!m[3])stack.push(tag);
  }assert.equal(stack.length,0,label+': closed markup');
  const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);assert.equal(ids.length,new Set(ids).size,label+': unique IDs');
}
// Small DOM mock: executes the shipped scripts together and their event handlers.
// It deliberately does not claim browser layout, font, GPU or iPhone validation.
// shortcut: DOM mock cannot measure layout, use a browser/phone when its preview host is available.
class Element {
  constructor(tag='root',attrs={},parent=null){this.tagName=tag;this.attrs=attrs;this.parent=parent;this.children=[];this.listeners={};this._text='';this.style={setProperty(){}};this.offsetWidth=390;this.dataset={};for(const[k,v]of Object.entries(attrs))if(k.startsWith('data-'))this.dataset[k.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=v;this.hidden='hidden'in attrs;this.open=false;this.animations=[];this.classList={contains:c=>(this.attrs.class||'').split(' ').includes(c),add:(...cs)=>{this.attrs.class=[...new Set([...(this.attrs.class||'').split(' '),...cs])].join(' ');},remove:(...cs)=>{this.attrs.class=(this.attrs.class||'').split(' ').filter(c=>!cs.includes(c)).join(' ');},toggle:(c,on)=>{const yes=on??!this.classList.contains(c);yes?this.classList.add(c):this.classList.remove(c);return yes;}};}
  set innerHTML(v){this.children=parse(v,this).children;this._html=v;}
  get innerHTML(){return this._html||'';}
  set textContent(v){this._text=String(v);}
  get textContent(){return this._text+this.children.map(c=>c.textContent).join('');}
  setAttribute(k,v){this.attrs[k]=String(v);}
  getAttribute(k){return this.attrs[k]??null;}
  removeAttribute(k){delete this.attrs[k];}
  addEventListener(n,fn){(this.listeners[n]??=[]).push(fn);}
  async fire(n){for(const fn of this.listeners[n]||[])await fn({currentTarget:this,target:this,key:'',preventDefault(){}});}
  querySelectorAll(selector){const all=[];const visit=n=>{for(const c of n.children){if(matches(c,selector))all.push(c);visit(c);}};visit(this);return all;}
  querySelector(q){return this.querySelectorAll(q)[0]||null;}
  focus(){this.focused=true;}
  select(){this.selected=true;}
  scrollIntoView(){}
  showModal(){this.open=true;}
  close(){this.open=false;return this.fire('close');}
  getAnimations(){return this.animations;}
  animate(){const a={cancel(){}};this.animations.push(a);return a;}
  getBoundingClientRect(){return{left:20,right:370,top:20,bottom:820};}
}
function matches(el,q){
  if(q.includes('>')||q.includes(':'))return false; // Only absent 11.2 fixture selectors use these.
  const parts=q.trim().split(/\s+/);let node=el;
  function simple(n,s){
    const tag=s.match(/^[a-z][\w-]*/i);if(tag&&n.tagName!==tag[0].toLowerCase())return false;
    const id=s.match(/#([\w-]+)/);if(id&&n.attrs.id!==id[1])return false;
    for(const m of s.matchAll(/\.([\w-]+)/g))if(!n.classList.contains(m[1]))return false;
    for(const m of s.matchAll(/\[([\w-]+)(?:=["']?([^\]"']+)["']?)?\]/g)){if(!(m[1]in n.attrs))return false;if(m[2]!==undefined&&n.attrs[m[1]]!==m[2])return false;}
    return true;
  }
  if(!simple(node,parts.pop()))return false;
  while(parts.length){const p=parts.pop();node=node.parent;while(node&&!simple(node,p))node=node.parent;if(!node)return false;}return true;
}
function parse(html,parent=null){
  const root=new Element('root',{},parent),stack=[root];
  for(const m of html.matchAll(/<(\/?)([a-z][\w:-]*)([^<>]*?)(\/?)>/gi)){
    const tag=m[2].toLowerCase();if(m[1]){if(stack.length>1)stack.pop();continue;}
    const attrs={};for(const a of m[3].matchAll(/([\w:-]+)(?:="([^"]*)"|='([^']*)')?/g))attrs[a[1]]=a[2]??a[3]??'';
    const p=stack[stack.length-1],node=new Element(tag,attrs,p);p.children.push(node);
    if(!voidTags.has(tag)&&!m[4])stack.push(node);
  }return root;
}
let handlerChecks=0;
for(const name of names){
  const html=await readFile(new URL(`11-4-${name}.html`,base),'utf8');markupCheck(html,name);
  assert.match(html,/<html lang="tr">/);assert.match(html,/viewport-fit=cover/);
  assert.match(html,/href="11-2-proto.css"/);assert.match(html,/src="11-2-proto.js"/);
  assert.match(html,/data-landscape/);assert.match(html,/data-motion/);assert.doesNotMatch(html,/<img\b|<iframe\b|src="[^\"]*src\//);
  for(const m of html.matchAll(/\b(?:src|href|data-nav)="([^"]+)"/g)){if(/^https?:/.test(m[1])||m[1].startsWith('#'))continue;await access(new URL(m[1].split('#')[0],base));}
  const document=parse(html),warnings=[],frames=new Map();let frameId=0,now=0;
  const window={matchMedia:()=>({matches:false,addEventListener(){}}),addEventListener(){}};
  const context=createContext({document,window,location:{href:''},navigator:{},console:{assert:(x,m)=>assert(x,m),log(){},warn:m=>warnings.push(m),error:m=>warnings.push(m)},setTimeout(){throw Error('Unexpected timer');},clearTimeout(){},setInterval(){throw Error('Unexpected interval');},requestAnimationFrame:fn=>{frames.set(++frameId,fn);return frameId;},cancelAnimationFrame:id=>frames.delete(id),performance:{now:()=>now}});
  new Script(oldJS).runInContext(context);new Script(js).runInContext(context);
  const api=window.stage114Fixture;
  const step=()=>{
    const batch=[...frames.values()];frames.clear();batch.forEach(fn=>fn(now));
    for(const node of document.querySelectorAll('*'))assert.doesNotMatch([...Object.values(node.attrs),...Object.values(node.style),node._text].join(' '),/\b(?:NaN|Infinity)\b/,name+': finite output at '+now);
  };
  // The closing storyboard precedes S=0; the number-animation budget starts afterwards.
  if(name==='yutma'){
    for(now=0;now<=1500;now+=20){step();assert.equal(api.closing,now<1500,'Full closing ends at 1500 ms');assert.equal(document.querySelector('.closing-stage').dataset.beat,'B'+Math.min(5,api.beats.filter(t=>t<=now).length));}
    assert.equal(api.closeFrame,0,'Full closing leaves no frame');
    // R2 bubble window and R5 glyph spans (mock: style/text only, no layout).
    const bubble=document.querySelector('.close-bubble');
    for(const [t,on] of [[639,'0'],[640,'1'],[700,'1'],[779,'1'],[780,'0']]){api.closeAt(t,false);assert.equal(bubble.style.opacity,on,'R2 bubble at '+t);}
    api.closeAt(1230,false);assert.equal(document.querySelectorAll('.close-punch strong span').map(n=>n.textContent).join(''),'GULP!','R5 five glyphs');
    // G1: a train death shows its cause beat, then the same gulp shifted by 300 ms.
    const cause=document.querySelector('[data-cause]');cause.value='train';
    assert.equal(api.closeLead(false),300);assert.equal(api.closeLead(true),150);
    api.closeAt(150,false);assert.equal(document.querySelector('.closing-stage').dataset.beat,'C','G cause beat');assert.equal(document.querySelectorAll('.close-punch strong span').map(n=>n.textContent).join(''),'TAK!','G cause word');
    api.closeAt(300+700,false);assert.equal(bubble.style.opacity,'1','G gulp bubble at 300+700');api.closeAt(300+1230,false);assert.equal(document.querySelectorAll('.close-punch strong span').map(n=>n.textContent).join(''),'GULP!','G train ends in GULP!');
    cause.value='venom';
  }
  const numberStart=now;
  for(;now<numberStart+1200&&frames.size;now+=100)step();
  assert.equal(frames.size,0,name+': finite number animations');
  assert.equal(api.covers.length,20);assert.equal(api.covers.reduce((s,c)=>s+c[1],0),4300);
  for(let n=1;n<=20;n++){const unlocked=api.coverArt(n),locked=api.coverArt(n,true);markupCheck(unlocked,'art '+n);markupCheck(locked,'locked '+n);assert.match(unlocked,new RegExp('data-issue="'+n+'"'));assert.match(locked,/HENÜZ BASILMADI/);assert.doesNotMatch(unlocked,/NaN|undefined|<img/);}
  assert(api.coverArt(1)!==api.coverArt(1),'Clip identifiers unique across duplicate views');
  const R8={A:[1,5,9,16],B:[2,3,4,6,17,18],C:[8,12,13,20],D:[7,10,11,14,15,19]};
  for(const [k,list] of Object.entries(R8))for(const n of list){assert.match(api.coverArt(n),new RegExp('data-composition="'+k+'"'),'R8 '+n);assert.match(api.coverArt(n,false,'hulk'),/data-hero="hulk"/,'R7 hero on cover '+n);assert.match(api.coverArt(n,true),/data-hero="generic"/,'R7 locked generic '+n);}
  assert.equal(Object.keys(api.HEROES).length,11,'R7 eleven heroes');
  await document.querySelector('[data-landscape]').fire('click');assert(document.querySelector('#ui').classList.contains('landscape'));handlerChecks++;
  await document.querySelector('[data-motion]').fire('click');assert(document.querySelector('#ui').classList.contains('reduced'));handlerChecks++;
  if(name==='yutma'){
    const start=now;
    for(;now<=start+800;now+=20){step();assert.equal(api.closing,now<start+800,'Reduced closing ends at 800 ms');assert.equal(document.querySelector('.closing-stage').dataset.beat,'B'+Math.min(5,api.reducedBeats.filter(t=>t<=now-start).length));}
    assert.equal(api.closeFrame,0,'Reduced closing leaves no frame');assert.equal(frames.size,0,'Reduced numbers need no frames');
  }
  if(name==='album'){
    assert.equal(document.querySelectorAll('[data-open-cover]').length,20);
    for(const b of document.querySelectorAll('[data-open-cover]')){await b.fire('click');assert(document.querySelector('#cover-dialog').open);assert(document.querySelector('#detail-title').textContent.startsWith('#'+b.dataset.openCover+' ·'));await document.querySelector('#detail-close').fire('click');assert(!document.querySelector('#cover-dialog').open);handlerChecks+=2;}
    const ids=document.querySelectorAll('[id]').map(n=>n.attrs.id);assert.equal(new Set(ids).size,ids.length,'Open-dialog generated IDs unique');
  }
  for(const q of ['[data-replay]','[data-demo-again]','[data-daily-open]','[data-daily-run]','[data-copy-demo]'])for(const b of document.querySelectorAll(q)){await b.fire('click');handlerChecks++;}
  if(name==='gunluk'){assert.equal(document.querySelector('#share-text').value,api.shareText);assert(document.querySelector('#share-text').selected);assert.match(document.querySelector('#copy-status').textContent,/BASILI TUT/);}
  assert.equal(warnings.length,0,name+': no console warnings/errors');
  console.log('OK runtime mock + markup: '+name);
}
assert.equal(148+2,150);assert.equal(198036+1344,199380);
assert.equal(768*432*4*2,2654208);assert(45962574+5154208<60000000);
assert.equal(688+80+8+56+12,844);assert.equal(592+72+8+56+12,740);
assert.equal(352+220+112+112+3*8,820);
{ // D8: production src/cover-art.js draws exactly the prototype covers (clip ids, masthead name line and aria label normalised)
  const game=await import(new URL('../../src/cover-art.js',base));const document=parse(await readFile(new URL('11-4-album.html',base),'utf8')),window={matchMedia:()=>({matches:false,addEventListener(){}}),addEventListener(){}};
  const ctx=createContext({document,window,navigator:{},console:{assert:(x,m)=>assert(x,m),log(){},warn(){},error(){}},requestAnimationFrame:()=>0,cancelAnimationFrame(){},performance:{now:()=>0},setTimeout(){},clearTimeout(){}});
  new Script(js).runInContext(ctx);const proto=ctx.window.stage114Fixture||window.stage114Fixture;
  const norm=s=>s.replace(/cover-clip-\d+-\d+/g,'C').replace(/aria-label="[^"]*"/,'').replace(/<text x="18" y="51"[^>]*>[^<]*<\/text>/,'');
  for(let n=1;n<=20;n++)for(const skin of ['spider','kitty','hulk','batman'])assert.equal(norm(game.coverArt(n,{skin,name:'Aslan'})),norm(proto.coverArt(n,false,skin)),'game cover = prototype cover #'+n+' '+skin);
  for(let n=1;n<=20;n++)assert.equal(norm(game.coverArt(n,{locked:true})),norm(proto.coverArt(n,true)),'locked cover #'+n);
}
const tasks=await readFile(new URL('../11-4-gorevler.md',base),'utf8');
assert.equal([...tasks.matchAll(/^## \d+ ·/gm)].length,12);
const catalogue=await readFile(new URL('../11-4-kapaklar.md',base),'utf8');
assert.equal([...catalogue.matchAll(/^\| \d+ `/gm)].length,20,'Single catalogue, exactly 20 covers');
assert.equal([...catalogue.matchAll(/## Kapak tablosu/g)].length,1);
const main=await readFile(new URL('../11-4-bir-kosu-daha.md',base),'utf8');
const causes=main.slice(0,main.indexOf('### Tek bitiş saati'));
const causeRows=[...causes.matchAll(/^\| (train|wagon|car|barrier|overhead|gap|gate|girder|venom|venomEvent|bomb|unknown) \|(.+)$/gm)];
assert.equal(causeRows.length,12,'Every real cause plus fallback');
for(const row of causeRows)assert.equal(row[2].split('|').at(-2).split(' / ').length,3,'Three copies: '+row[1]);
for(const file of ['test-skills','test-ui-hud-qa','test-hero-specials-qa','test-qa-deep-audit','check-quality','check-patterns','test-audio'])assert(tasks.includes(`node tools/${file}.mjs`));
for(const file of ['11-4-bir-kosu-daha','11-4-kapaklar','11-4-gorevler','ilerleme-11-4-tasarim']){const content=await readFile(new URL('../'+file+'.md',base),'utf8');assert(!content.includes('\uFFFD'));}
console.log(`OK — 4 pages, 20 recipes, ${handlerChecks} interactions, shared 11.2 runtime, no storage/network/game imports. Static/DOM mock only; browser and phone NOT measured.`);
