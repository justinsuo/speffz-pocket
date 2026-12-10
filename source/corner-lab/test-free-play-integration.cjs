'use strict';
// Real lesson controllers and renderers; capture only the dialog boundary.
// Run with CORNER_QA_DOM pointing to linkedom if it is installed elsewhere.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const {parseHTML}=require(process.env.CORNER_QA_DOM||'linkedom');
const HERE=__dirname,ROOT=path.resolve(HERE,'..');
const POCKET=[path.join(ROOT,'cube-pocket'),path.resolve(HERE,'../..')].find(p=>fs.existsSync(path.join(p,'lessons.js')));
const M2=[path.join(ROOT,'m2-edge-guide.html'),path.join(ROOT,'desktop','m2-edge-guide.html')].find(p=>fs.existsSync(p));
const read=name=>fs.readFileSync(path.join(HERE,name),'utf8'),plain=value=>JSON.parse(JSON.stringify(value));
const recipes={
 guide:{html:()=>read('guide-shell.html'),scripts:['cases-data.js','examples-data.js','alternatives-data.js','guide.js'],debug:'CornerGuideDebug',anchor:'cube'},
 workshop:{html:()=>read('commutator-workshop-shell.html'),scripts:['discovery-view.js','commutator-workshop.js'],debug:'CommutatorWorkshopDebug',anchor:'cw-cube'},
 atlas:{html:()=>read('atlas-player.html'),scripts:['cases-data.js','atlas-data.js','atlas-app.js'],debug:'CornerAtlasDebug',anchor:'ca-front'},
 worked:{html:()=>read('worked-examples.html'),scripts:['scramble-example-data.js','scramble-view.js','worked-examples.js'],debug:'CornerWorkedExamplesDebug',anchor:'we-front'},
 lessons:{html:()=>fs.readFileSync(path.join(POCKET,'commutator-examples.html'),'utf8'),scripts:['lesson-cube.js','lesson-data.js','mechanism-model.js','mechanism-coach.js','lessons.js'],debug:'DiscoveryLessonsDebug',anchor:'lesson-cube',base:POCKET}
};
for(const [prefix,rootId] of [['m2','m2-setup-lab'],['cx','cx-exceptions-lab'],['pa','m2-parity-lab']])recipes[prefix]={html:()=>fs.readFileSync(M2,'utf8'),scripts:[],anchor:prefix+'-cube',rootId};
function mount(name){
 const recipe=recipes[name],dom=parseHTML(recipe.html()),document=dom.document;
 Object.defineProperty(dom.window.HTMLSelectElement.prototype,'value',{configurable:true,get(){const opts=[...this.querySelectorAll('option')],o=opts.find(x=>x.hasAttribute('selected'))||opts[0];return o?.getAttribute('value')??o?.textContent??'';},set(value){for(const o of this.querySelectorAll('option'))o.toggleAttribute('selected',(o.getAttribute('value')??o.textContent)===String(value));}});
 dom.window.HTMLElement.prototype.scrollIntoView=function(){};
 const raf=[],timers=[],memory=new Map(),events={},hooks=[],stored={ui:{legacy:{}}},hostSaves=[];let now=0;
 const window={innerHeight:800,matchMedia:()=>({matches:false}),addEventListener:(type,fn)=>(events[type]||=[]).push(fn),dispatchEvent:event=>(events[event.type]||[]).forEach(fn=>fn(event)),CornerMemoUI:{show(){},clear(){}},CubeStore:{get:()=>stored,update:fn=>fn(stored),status:()=>({saved:true})}};
 if(recipe.rootId)window.openai={setWidgetState:value=>{hostSaves.push(plain(value));return Promise.resolve();}};
 if(name==='workshop'){
  const examples=JSON.parse(read('scramble-example-data.json')).examples;
  window.COMMUTATOR_WORKSHOP_CASES=Object.fromEntries(['DG','AH','PH'].map(pair=>[pair,examples.flatMap(e=>e.solutions).find(s=>s.pair===pair)]));
 }
 const context=vm.createContext({window,document,console,Blob,URL,Map,Set,Math,Date,Promise,CustomEvent:dom.window.CustomEvent,getComputedStyle:()=>({fontSize:'14px'}),localStorage:{getItem:key=>memory.get(key)||null,setItem:(key,value)=>memory.set(key,value)},requestAnimationFrame:fn=>{raf.push(fn);return raf.length;},setTimeout:fn=>{timers.push(fn);return timers.length;},ResizeObserver:class{constructor(fn){this.fn=fn;}observe(){this.fn();}}});
 vm.runInContext(read('cube-visual.js'),context,{filename:'cube-visual.js'});
 window.CubeLab.mountFreePlay=config=>{hooks.push(config);return {config};};
 for(const file of recipe.scripts)vm.runInContext(fs.readFileSync(path.join(recipe.base||HERE,file),'utf8'),context,{filename:file});
 if(recipe.rootId){
  const scripts=[...document.querySelectorAll('script')].filter(s=>s.textContent.includes("const root=document.getElementById('"+recipe.rootId+"')"));
  assert.equal(scripts.length,1,name+' has one maintained inline controller');vm.runInContext(scripts[0].textContent,context,{filename:name+'-inline'});
 }
 const debug=window[recipe.debug];if(!recipe.rootId)assert(debug,name+' initialized');assert.equal(hooks.length,1,name+' has one free-play launcher');
 assert.equal(hooks[0].anchor.id,recipe.anchor,name+' launcher belongs to the actual cube');
 const el=id=>document.getElementById(id),fire=(id,type='click')=>el(id).dispatchEvent(new dom.window.Event(type,{bubbles:true,cancelable:true}));
 async function pump(){now+=120;for(const f of raf.splice(0))f(now);for(const f of timers.splice(0))f();await Promise.resolve();await Promise.resolve();}
 async function settle(promise){let done=false,error;Promise.resolve(promise).then(()=>done=true,e=>{error=e;done=true;});for(let i=0;i<100&&!done;i++)await pump();assert(done,name+' animation settled');if(error)throw error;}
 return {name,window,debug,hook:hooks[0],el,fire,pump,settle,raf,storage:()=>JSON.stringify([Array.from(memory),stored,hostSaves])};
}
const fields=['buffer','pair','algorithmId','preferredId','recommendedId','kind','step','startMode','example','mode','stage','trial','draft','moves','completed','traceIndex'];
function lessonIdentity(state){return JSON.stringify(Object.fromEntries(fields.filter(k=>k in state).map(k=>[k,state[k]])));}
function cubeState(debug){const s=debug.getState();return s.state||s.frames[s.step];}
function assertHookSnapshot(h,before,identity,storage){
 const C=h.window.CubeLab,state=h.hook.getState(),tracked=h.hook.getTracked();
 assert.equal(JSON.stringify(state),before,h.name+' captures the current completed frame');
 assert.equal(state.length,54,h.name+' captures all stickers');
 assert(tracked.length>=1&&tracked.length<=3,h.name+' tracks at most three physical stickers');
 assert.equal(new Set(tracked).size,tracked.length,h.name+' identities are unique');
 for(const id of tracked)assert(state.some(s=>s.id===id)&&C.home.some(s=>s.id===id),h.name+' retains valid identity '+id);
 assert(Number(h.hook.speed())>0,h.name+' supplies the current speed');
 assert.equal(lessonIdentity(h.debug.getState()),identity,h.name+' preserves selected case, algorithm, phase and move');
 assert.equal(h.storage(),storage,h.name+' does not overwrite lesson progress on entry');
 // A detached free-play state can be turned without changing the source frames.
 const trial=C.apply(plain(state),'R');
 assert.notEqual(JSON.stringify(trial),before,h.name+' permits a genuine face turn');
 assert.equal(JSON.stringify(cubeState(h.debug)),before,h.name+' example remains unchanged while practising');
}
(async()=>{
 for(const name of Object.keys(recipes).filter(name=>!recipes[name].rootId)){
  const h=mount(name),d=h.debug;
  if(name==='guide'){
   d.select('UFR','EN',false);const routes=h.window.CORNER_ALTERNATIVES.buffers.UFR.cases.EN;
   d.selectAlgorithm(routes[1].id);d.seek(2);h.fire('mark-learning');
  }else if(name==='workshop'){
   d.chooseCase('AH');h.fire('cw-reveal');d.tryKind('full',false);await h.settle(d.move(1));
  }else if(name==='atlas'){
   d.choose('UBL','PS','all');d.setMode('full');await h.settle(d.advance(1));
  }else if(name==='worked'){
   d.loadExample('first-two-pairs');d.goStage(2);await h.settle(d.advance(1));
  }else{
   d.selectLesson('BP');d.selectStage(d.stages().findIndex(s=>s.id==='full'));await h.settle(d.move(1));
  }
  const before=JSON.stringify(cubeState(d)),identity=lessonIdentity(d.getState()),storage=h.storage();
  const originalCamera=d.view?JSON.stringify(d.view.cam||d.view.cameras):null;
  const pending=name==='guide'?(h.fire('play'),null):d.play();
  assert(h.raf.length>0,name+' has a live pending turn before entering free play');
  await h.pump(); // Let the move start; its first frame has angle zero.
  await h.pump(); // Enter during a visible, incomplete turn.
  h.hook.pause();
  assertHookSnapshot(h,before,identity,storage);
  for(let i=0;i<20;i++)await h.pump();
  if(pending)await h.settle(pending);
  assert.equal(JSON.stringify(cubeState(d)),before,name+' stale animation cannot advance the paused example');
  assert.equal(lessonIdentity(d.getState()),identity,name+' paused lesson can be returned to exactly');
  if(originalCamera!==null)assert.equal(JSON.stringify(d.view.cam||d.view.cameras),originalCamera,name+' original camera remains unchanged');
  // Taking another snapshot must reflect the newly selected frame, not the first entry.
  if(name==='guide')d.seek(3);else await h.settle(name==='workshop'||name==='lessons'?d.move(1):d.advance(1));
  h.hook.pause();assert.notEqual(JSON.stringify(h.hook.getState()),before,name+' reopening captures the latest example position');
 }
 for(const name of ['m2','cx','pa']){
  const h=mount(name),C=h.window.CubeLab;
  assert.equal(h.hook.sliceMoves,true,name+' exposes M-slice practice');
  h.fire(name+'-back');h.fire(name+'-next');
  for(let i=0;i<12;i++)await h.pump();
  assert.match(h.el(name+'-status').textContent,/ · 1\/\d+ moves/,name+' first example move completed');
  const before=JSON.stringify(h.hook.getState()),status=h.el(name+'-status').textContent,storage=h.storage(),tracked=JSON.stringify(h.hook.getTracked());
  assert.equal(h.hook.getState().length,54,name+' captures all stickers');
  h.fire(name+'-play');assert(h.raf.length>0,name+' starts example playback');await h.pump();await h.pump();h.hook.pause();
  assert.equal(JSON.stringify(h.hook.getState()),before,name+' snapshots the last completed move, not a half-turn frame');
  for(let i=0;i<20;i++)await h.pump();
  assert.equal(JSON.stringify(h.hook.getState()),before,name+' old playback cannot advance after entering free play');
  assert.equal(h.el(name+'-status').textContent,status,name+' retains exact phase and move');
  assert.equal(JSON.stringify(h.hook.getTracked()),tracked,name+' retains exact tracked edge identities');
  assert.equal(h.el(name+'-back').getAttribute('aria-pressed'),'true',name+' retains back camera');
  assert.equal(h.storage(),storage,name+' pause does not save incorrect progress');
  assert(!h.el(name+'-next').disabled,name+' is ready to resume after returning');
  for(const id of h.hook.getTracked())assert(C.home.some(s=>s.id===id),name+' edge identity belongs to shared 54-sticker model');
  const trial=C.apply(plain(h.hook.getState()),'R');assert.notEqual(JSON.stringify(trial),before,name+' state supports genuine manual turns');assert.equal(JSON.stringify(h.hook.getState()),before,name+' original remains isolated');
  // The exceptions and parity viewers also have a multi-move chunk runner.
  if(name!=='m2'){
   h.fire(name+'-chunk');await h.pump();await h.pump();h.hook.pause();for(let i=0;i<20;i++)await h.pump();
   assert.equal(JSON.stringify(h.hook.getState()),before,name+' entering free play cancels a running chunk');assert(!h.el(name+'-chunk').disabled,name+' chunk controls recover after cancellation');
  }
  h.fire(name+'-next');for(let i=0;i<12;i++)await h.pump();h.hook.pause();assert.notEqual(JSON.stringify(h.hook.getState()),before,name+' next entry follows the new example position');
 }
 console.log('PASS free-play integration: five corner controllers + three M2 players; exact current-frame snapshots; preserved case/algorithm/stage/phase, progress and cameras; mid-turn and M2 chunk cancellation; reopening uses the latest frame.');
})().catch(error=>{console.error(error);process.exitCode=1;});
