'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict');
const ROOT=path.basename(__dirname)==='development'?path.dirname(__dirname):__dirname;
const DESKTOP=path.join(ROOT,'guides/desktop'),html=fs.readFileSync(path.join(DESKTOP,'3style-corner-guide.html'),'utf8');
for(const id of ['algorithm-choice','algorithm-save','algorithm-options','cm-target-card','cw-memo-card','we-memo-images'])assert(html.includes('id="'+id+'"'),id);
for(const file of ['../../state.js','../../guide-bridge.js','desktop-store-bridge.js','corner-lab-assets/alternatives-data.js','corner-lab-assets/corner-memo.js'])assert(html.includes(file),file);
assert(html.indexOf('../../guide-bridge.js')<html.indexOf('corner-lab-assets/corner-memo.js'));
const window={};vm.runInNewContext(fs.readFileSync(path.join(DESKTOP,'corner-lab-assets/alternatives-data.js'),'utf8'),{window});
let routeCount=0;
assert.equal(window.CORNER_ALTERNATIVES.version,2);
for(const buffer of ['UFR','UBL']){
 const cases=window.CORNER_ALTERNATIVES.buffers[buffer].cases;assert.equal(Object.keys(cases).length,378);
 for(const list of Object.values(cases)){
  assert(list.length>6,'Expanded choices for every ordinary pair');
  assert(list[0].recommended,'Recommendation first');
  assert.equal(list.filter(c=>c.recommended).length,1);
  assert(list.some(c=>c.id==='original'),'Original route preserved');
  for(let i=1;i<list.length;i++)assert(list[i-1].metrics.moves<=list[i].metrics.moves,'Shortest moves first');
  routeCount+=list.length;
 }
}
const m2=fs.readFileSync(path.join(DESKTOP,'m2-edge-guide.html'),'utf8');
const photos=JSON.parse(m2.match(/<script type="application\/json" id="memo-photo-data">(.*?)<\/script>/s)[1]);
for(const [word,photo]of Object.entries(photos)){assert(photo.src.startsWith('../../assets/'),word);assert(fs.existsSync(path.resolve(DESKTOP,photo.src)),photo.src);}
assert(fs.readFileSync(path.join(DESKTOP,'corner-lab-assets/corner-memo.js'),'utf8').includes("frame.src='m2-edge-guide.html#memo-bridge'"));
assert(fs.readFileSync(path.join(ROOT,'index.html'),'utf8').includes('guides/desktop/3style-corner-guide.html#build-your-commutator'));
assert(fs.readFileSync(path.join(ROOT,'guides/3style-corner-guide.html'),'utf8').includes('id="corner-twist-helper"'),'Existing full-solve helper must remain');
// Opening the older expanded guide must retain algorithm preferences it does not edit.
const {parseHTML}=require(process.env.CORNER_QA_DOM||'linkedom');
const dom=parseHTML(fs.readFileSync(path.join(ROOT,'guides/3style-corner-guide.html'),'utf8'));
Object.defineProperty(dom.window.HTMLSelectElement.prototype,'value',{configurable:true,get(){const opts=[...this.querySelectorAll('option')];const o=opts.find(x=>x.hasAttribute('selected'))||opts[0];return o?.getAttribute('value')??o?.textContent??'';},set(value){for(const o of this.querySelectorAll('option'))o.toggleAttribute('selected',(o.getAttribute('value')??o.textContent)===String(value));}});
dom.window.HTMLElement.prototype.scrollIntoView=function(){};
const prefs={UFR:{EN:window.CORNER_ALTERNATIVES.buffers.UFR.cases.EN[2].id},UBL:{BP:'original'}};
const storage=new Map([['three-style-corner-learning-v1',JSON.stringify({version:1,buffer:'UFR',pair:'BP',progress:{UFR:{BP:'learning'},UBL:{}},preferred:prefs})]]);
const ctx={window:{matchMedia:()=>({matches:true})},document:dom.document,console,localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},Blob,URL,setTimeout:()=>{},requestAnimationFrame:()=>{}};vm.createContext(ctx);
for(const f of ['cases-data.js','examples-data.js','cube-visual.js','guide.js'])vm.runInContext(fs.readFileSync(path.join(ROOT,'guides/corner-lab-assets',f),'utf8'),ctx);
assert.deepEqual(JSON.parse(storage.get('three-style-corner-learning-v1')).preferred,prefs);
ctx.window.CornerGuideDebug.select('UFR','EN',false);
assert.deepEqual(JSON.parse(storage.get('three-style-corner-learning-v1')).preferred,prefs);
console.log(`PASS desktop publication: ${routeCount} ranked routes, optimized photos, sibling memo bridge, app links, existing twist helper, and cross-guide preference preservation.`);
