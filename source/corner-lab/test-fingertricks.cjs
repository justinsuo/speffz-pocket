'use strict';
// Run with CORNER_QA_DOM pointing to linkedom when it is installed elsewhere.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const {parseHTML}=require(process.env.CORNER_QA_DOM||'linkedom');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8');
const plain=value=>JSON.parse(JSON.stringify(value));
const BP=["R'","D'",'R','U',"R'",'D','R',"U'"];
function mount(existing={}){
 const dom=parseHTML('<html><head></head><body><main>'+read('fingertricks-section.html')+'</main></body></html>'),document=dom.document;
 Object.defineProperty(dom.window.HTMLSelectElement.prototype,'value',{configurable:true,get(){const opts=[...this.querySelectorAll('option')],o=opts.find(x=>x.hasAttribute('selected'))||opts[0];return o?.getAttribute('value')??o?.textContent??'';},set(value){for(const o of this.querySelectorAll('option'))o.toggleAttribute('selected',(o.getAttribute('value')??o.textContent)===String(value));}});
 dom.window.HTMLElement.prototype.scrollIntoView=function(){};
 const memory=new Map(Object.entries(existing)),events={},raf=new Map(),timers=new Map();let now=0,next=0,reduced=false;
 const localStorage={getItem:key=>memory.get(key)||null,setItem:(key,value)=>memory.set(key,String(value))};
 const window={matchMedia:()=>({matches:reduced}),localStorage,addEventListener:(type,fn)=>(events[type]||=[]).push(fn),dispatchEvent:event=>(events[event.type]||[]).forEach(fn=>fn(event))};
 const context={window,document,console,localStorage,Date,CustomEvent:dom.window.CustomEvent,performance:{now:()=>now},requestAnimationFrame:fn=>{raf.set(++next,fn);return next;},cancelAnimationFrame:id=>raf.delete(id),setTimeout:fn=>{timers.set(++next,fn);return next;},clearTimeout:id=>timers.delete(id)};
 vm.createContext(context);for(const name of ['cube-visual.js','fingertricks.js'])vm.runInContext(read(name),context,{filename:name});
 async function pump(){now+=120;const rs=[...raf.values()],ts=[...timers.values()];raf.clear();timers.clear();rs.forEach(fn=>fn(now));ts.forEach(fn=>fn());await Promise.resolve();await Promise.resolve();}
 async function settle(promise){let done=false,error;Promise.resolve(promise).then(()=>done=true,e=>{error=e;done=true;});for(let i=0;i<400&&!done;i++)await pump();assert(done,'Fingertrick animation settles');if(error)throw error;}
 async function drain(){for(let i=0;i<300&&(raf.size||timers.size);i++)await pump();assert.equal(raf.size+timers.size,0,'Stopped playback has no pending animation');}
 const el=id=>document.getElementById(id),fire=(id,type='click')=>{assert(el(id),id+' exists');el(id).dispatchEvent(new dom.window.Event(type,{bubbles:true,cancelable:true}));};
 return{C:window.CubeLab,d:window.FingertricksDebug,window,document,el,fire,pump,settle,drain,memory,queueSize:()=>raf.size+timers.size,setReduced:value=>{reduced=value;}};
}

(async()=>{
 const h=mount(),{C,d}=h;assert(d,'Fingertricks lesson initializes');const home=plain(C.home);
 const snapshot=()=>plain(d.snapshot());
 const same=(actual,expected,label)=>assert.deepEqual(plain(actual),plain(expected),label);
 d.loadLesson('bp');let s=snapshot();
 assert.deepEqual(s.moves,BP,'BP uses the actual taught commutator');
 assert.deepEqual(s.tracked,['UFR','UBR','RDF'],'BP labels the buffer and exact target stickers');
 same(s.state,C.run(C.inverse(BP)),'BP begins at its inverse scramble');
 assert.equal(new Set(C.moved(s.state).map(x=>x.home.join(','))).size,3,'Only the three case corners start displaced');
 assert(s.state.filter(x=>x.home.filter(Boolean).length===2).every(x=>C.same(x.p,x.home)&&C.same(x.n,x.normal)),'All edges start solved');
 assert(h.el('ft-scramble').textContent.length>0,'Real-cube practice scramble is visible');
 const phases=new Set();
 for(let i=0;i<BP.length;i++){
  assert(h.el('ft-active-finger').textContent.trim(),'Every move identifies the active finger or wrist');
  assert(h.el('ft-phase').textContent.trim(),'Every move names its commutator phase');
  phases.add(h.el('ft-phase').textContent);
  await h.settle(d.advance(1));s=snapshot();assert.equal(s.step,i+1);
  same(s.state,C.run(BP.slice(0,i+1),C.run(C.inverse(BP))),'Completed turn '+(i+1)+' matches physical cube math');
  for(const id of ['ft-cube','ft-hands','ft-face'])assert(!/NaN|Infinity/.test(h.el(id).outerHTML),id+' renders finite geometry');
 }
 assert.equal(C.moved(s.state).length,0,'The complete BP fingertrick lesson solves every sticker');
 assert(phases.size>=4,'Insertion/interchange and both undo blocks have distinct labels');
 await h.settle(d.advance(-1));same(snapshot().state,C.run(BP.slice(0,7),C.run(C.inverse(BP))),'Previous returns the exact prior state');
 d.reset();same(snapshot().state,C.run(C.inverse(BP)),'Reset restores the original practice scramble');assert.equal(snapshot().step,0);
 await h.settle(d.play());assert.equal(snapshot().step,8);assert.equal(C.moved(snapshot().state).length,0,'Autoplay reaches solved BP');

 // These controls are independently compared with cube turns, not lesson data.
 const moves={u:['U'],'u-prime':["U'"],u2:['U2'],d:['D'],'d-prime':["D'"],d2:['D2'],r:['R'],'r-prime':["R'"],l:['L'],'l-prime':["L'"],f:['F'],'f-prime':["F'"],insertion:["R'","D'",'R']};
 for(const[id,sequence]of Object.entries(moves)){
  d.loadLesson(id);const before=snapshot().state;await h.settle(d.play());
  same(snapshot().state,C.run(sequence,before),id+' finishes the advertised face-turn sequence');
  d.reset();same(snapshot().state,before,id+' replays from the same grip exercise');
 }
 d.loadLesson('m2');const middleStart=snapshot().state;await h.settle(d.play());
 const middleExpected=middleStart.map(sticker=>sticker.p[0]===0?{...sticker,p:C.rotate(sticker.p,0,Math.PI).map(Math.round),n:C.rotate(sticker.n,0,Math.PI).map(Math.round)}:sticker);
 same(snapshot().state,middleExpected,'Two M flicks perform exactly M2, including centers');
 same(C.home,home,'Fingertrick playback never mutates the shared solved cube');
 assert.deepEqual(snapshot().completed,[],'Watching demonstrations never claims real-cube fluency');
 h.el('ft-complete').checked=true;h.fire('ft-complete','change');assert.deepEqual(snapshot().completed,['m2']);
 const restored=mount(Object.fromEntries(h.memory));assert.deepEqual(plain(restored.d.snapshot().completed),['m2'],'Explicitly checked practice survives reload');
 h.el('ft-complete').checked=false;h.fire('ft-complete','change');assert.deepEqual(snapshot().completed,[],'A drill can be marked for more practice later');

 d.loadLesson('insertion');await h.settle(d.advance(1));const beforeGrip=snapshot().state,preparing=d.advance(1);await h.pump();
 assert.equal(snapshot().prepActive,true,'R′→D′ includes a separate beginner grip reset');assert.equal(h.el('ft-phase').textContent,'Grip reset');same(snapshot().state,beforeGrip,'The grip adjustment itself never turns the cube');
 d.pause();await h.settle(preparing);await h.drain();same(snapshot().state,beforeGrip,'Stopping a grip cue preserves the last turn');

 // Interrupt a live turn: no delayed frame may commit after pause/reset/change.
 d.loadLesson('bp');const start=snapshot().state;const playing=d.play();await h.pump();assert(h.queueSize()>0,'An actual animated turn is pending');d.pause();await h.settle(playing);await h.drain();
 assert.equal(snapshot().step,0,'Pausing midturn retains the last completed move');same(snapshot().state,start,'Pausing rolls a partial visual turn back');assert.equal(snapshot().busy,false);
 const resetting=d.play();await h.pump();d.reset();await h.settle(resetting);await h.drain();same(snapshot().state,start,'Reset cancels pending playback');assert.equal(snapshot().step,0);
 const changing=d.play();await h.pump();d.loadLesson('u');const newStart=snapshot().state;await h.settle(changing);await h.drain();assert.equal(snapshot().lesson,'u');same(snapshot().state,newStart,'Changing lessons cancels the old turn');
 d.loadLesson('bp');await h.settle(d.advance(1));const completed=snapshot().state;d.setSpeed(2);assert.equal(snapshot().speed,2);same(snapshot().state,completed,'Speed changes preserve the current completed move');await h.settle(d.play());assert.equal(C.moved(snapshot().state).length,0);
 d.reset();const respeeding=d.play();await h.pump();d.setSpeed(.25);await h.settle(respeeding);await h.drain();assert.equal(snapshot().step,0,'A speed change cancels pending frame commits');assert.equal(snapshot().speed,.25);
 d.reset();const unchanged=snapshot().state;C.appearance.set('stickerless');same(snapshot().state,unchanged,'Cube appearance does not turn pieces');
 for(const mode of ['labels','transparent','normal']){h.el('ft-tracking').value=mode;h.fire('ft-tracking','change');same(snapshot().state,unchanged,'Tracking mode preserves the example');assert.equal(d.view.trackingMode,mode);}
 d.loadLesson('bp');d.setSpeed(1);await h.settle(d.advance(1));const sandboxStart=snapshot(),free=d.freePlay;
 assert(free,'The fingertrick player retains a free-play option');free.open();await h.settle(free.play('F U'));
 same(snapshot().state,sandboxStart.state,'Trying turns in free play leaves the fingertrick example untouched');
 same(free.getState().state,C.run(['F','U'],sandboxStart.state),'Free play begins at the selected fingertrick frame');
 free.close();same(snapshot().state,sandboxStart.state,'Return to example restores the exact fingertrick frame');assert.equal(snapshot().step,sandboxStart.step);
 same(C.home,home,'All controls retain immutable CubeLab.home');
 console.log('PASS fingertricks: exact BP inverse-scramble solve, four phase cues, per-move finger labels, every advertised face turn and M2, finite hand/cube diagrams, replay/back/reset, midturn/grip/speed cancellation, explicit practice persistence, and style/tracking independence.');
})().catch(error=>{console.error(error);process.exitCode=1;});
