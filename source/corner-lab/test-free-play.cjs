'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const {parseHTML}=require(process.env.CORNER_QA_DOM||'linkedom');
const source=fs.readFileSync(path.join(__dirname,'cube-visual.js'),'utf8');
const plain=value=>JSON.parse(JSON.stringify(value));
function mount(){
 const dom=parseHTML('<html><head></head><body><div><svg id="example"></svg></div><svg id="edge"></svg></body></html>'),document=dom.document,events=[],storage=new Map();
 Object.defineProperty(dom.window.HTMLSelectElement.prototype,'value',{configurable:true,get(){const opts=[...this.querySelectorAll('option')],o=opts.find(x=>x.hasAttribute('selected'))||opts[0];return o?.getAttribute('value')??o?.textContent??'';},set(value){for(const o of this.querySelectorAll('option'))o.toggleAttribute('selected',(o.getAttribute('value')??o.textContent)===String(value));}});
 let focused=null;dom.window.HTMLElement.prototype.focus=function(){focused=this;};
 const window={matchMedia:()=>({matches:true}),localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)}};
 const queue=new Map();let next=0,time=0;
 const context={window,document,console,setTimeout,Date,requestAnimationFrame:fn=>{queue.set(++next,fn);return next;},cancelAnimationFrame:id=>queue.delete(id)};
 vm.runInNewContext(source,context);
 async function frame(){time+=180;const callbacks=[...queue.values()];queue.clear();callbacks.forEach(fn=>fn(time));await Promise.resolve();await Promise.resolve();}
 async function flush(){for(let i=0;i<100;i++){await frame();if(!queue.size){await new Promise(setImmediate);if(!queue.size)return;}}throw Error('Animation did not settle');}
 const fire=(node,type='click',props={})=>{const e=new dom.window.Event(type,{bubbles:true,cancelable:true});Object.assign(e,props);node.dispatchEvent(e);};
 return{C:window.CubeLab,window,document,storage,frame,flush,fire,getFocused:()=>focused};
}
(async()=>{
 const t=mount(),{C,document}=t;
 const lesson={state:C.run(["R'","D'",'R','U']),tracked:['UFR','UBR','RDF'],step:4,camera:{yaw:1.1,pitch:-.2},algorithm:'BP',progress:{fluent:false}};
 let paused=0;const before=plain(lesson),anchor=document.getElementById('example');
 const config={anchor,getState:()=>lesson.state,getTracked:()=>lesson.tracked,pause:()=>paused++,speed:()=>.5,title:()=>lesson.algorithm};
 const free=C.mountFreePlay(config);
 assert.equal(C.mountFreePlay(config),free,'One launch control per cube');
 assert.equal(document.querySelectorAll('.cl-free-launch-button').length,1);assert.equal(document.querySelectorAll('dialog').length,0,'Dialog/view are lazy');
 free.open();assert.equal(paused,1);assert.equal(free.getState().active,true);assert.equal(document.querySelectorAll('[data-free-move]').length,18);
 assert.equal(document.querySelector('[aria-label="Free-play speed"]').value,'0.5','The current lesson speed appears selected');
 assert.match(document.querySelector('.cl-free-subtitle').textContent,/BP/);assert.equal(document.querySelectorAll('.cl-free-cube [data-cube-target]').length,3);
 const operation=free.play('R U R′ U′');await t.flush();assert.equal(await operation,true);
 assert.deepEqual(plain(free.getState().state),plain(C.run(['R','U',"R'","U'"],lesson.state)),'Manual turns act on the displayed frame');
 assert.deepEqual(plain(lesson),before,'Sandbox turns do not mutate the lesson, camera or progress');
 const completed=plain(free.getState().state),undo=free.undo();await t.flush();assert.equal(await undo,true);assert.equal(free.getState().history.length,3);
 const redo=free.redo();await t.flush();assert.equal(await redo,true);assert.deepEqual(plain(free.getState().state),completed);
 const beforeInvalid=plain(free.getState().state);assert.equal(await free.play('R BAD U'),false);assert.deepEqual(plain(free.getState().state),beforeInvalid,'Invalid input cannot partially execute');
 assert.equal(await free.play(Array(81).fill('R')),false);assert.match(document.querySelector('.cl-free-error').textContent,/Use spaced/);
 free.reset();assert.deepEqual(plain(free.getState().state),before.state);assert.equal(free.getState().history.length,0);
 free.solved();assert.equal(C.moved(free.getState().state).length,0);free.reset();assert.deepEqual(plain(free.getState().state),before.state);
 C.appearance.set('pastel');assert.equal(document.querySelector('.cl-free-cube').getAttribute('data-cube-style'),'pastel');assert.deepEqual(plain(lesson),before);
 const tracking=document.querySelector('[aria-label="Free-play sticker tracking"]');tracking.value='transparent';t.fire(tracking,'change');assert.equal(document.querySelector('.cl-free-cube').getAttribute('data-cube-tracking-mode'),'transparent');assert.equal(document.querySelectorAll('.cl-free-cube [data-cube-target]').length,3);
 // Returning during a scheduled turn must cancel all future sequence commits.
 t.window.matchMedia=()=>({matches:false});const interrupted=free.play('R U F');await t.frame();free.close();await t.flush();assert.equal(await interrupted,false);assert.equal(free.getState().active,false);assert.deepEqual(plain(free.getState().state),before.state);assert.equal(t.getFocused(),free.launcher);
 assert.deepEqual(plain(lesson),before);free.open();assert.equal(free.getState().history.length,0);assert.deepEqual(plain(free.getState().state),before.state);
 const duringReset=free.play('R U');await t.frame();free.reset();await t.flush();assert.equal(await duringReset,false);assert.deepEqual(plain(free.getState().state),before.state);assert.equal(free.getState().busy,false);
 const keyTarget=document.querySelector('dialog');t.window.matchMedia=()=>({matches:true});t.fire(keyTarget,'keydown',{key:'r',shiftKey:true});await t.flush();assert.deepEqual(plain(free.getState().history),["R'"]);
 t.fire(keyTarget,'keydown',{key:'r',metaKey:true});await t.flush();assert.equal(free.getState().history.length,1,'Native keyboard shortcuts are not intercepted');
 t.fire(document.querySelector('.cl-free-sequence input'),'keydown',{key:'u'});await t.flush();assert.equal(free.getState().history.length,1,'Typing in the algorithm field cannot turn the cube');
 t.fire(keyTarget,'cancel');assert.equal(free.getState().active,false);assert.deepEqual(plain(lesson),before);
 // M2 guides use the same physical sticker state, including center movement.
 const edge=C.mountFreePlay({anchor:document.getElementById('edge'),getState:()=>C.home,getTracked:()=>['DF','UF','UB'],sliceMoves:true,title:'M2'});edge.open();
 assert.equal(document.querySelectorAll('[data-free-move="M2"]').length,1);
 const middle=edge.play('M');await t.flush();assert.equal(await middle,true);
 for(const center of edge.getState().state.filter(s=>s.home.filter(Boolean).length===1)){const text=document.querySelectorAll('.cl-free-cube')[1].querySelector('[data-cube-label="'+center.id+'"]');if(text)assert.equal(text.textContent,C.address(center.p,center.n)[0],'Face labels stay attached to spatial layers when centers move');}
 edge.reset();
 const mt=edge.play('M U M′ U′');await t.flush();assert.equal(await mt,true);assert(C.moved(edge.getState().state).length>0);
 const mi=edge.play('U M U′ M′');await t.flush();assert.equal(await mi,true);assert.equal(C.moved(edge.getState().state).length,0,'M-slice sequence and inverse restore every sticker');
 assert.throws(()=>C.parse('M'),'The core corner-only parser remains unchanged');
 edge.close();assert.equal(t.storage.size,1,'Only the explicit cube style preference is saved; sandbox turns never enter progress');
 console.log('PASS free play: exact-frame snapshots, immutable lesson/camera/progress, 18 face controls, M2 slice turns, undo/redo, input validation, reset/solved, cancel midturn, Escape, focus return, keyboard isolation, speed, tracking and styles.');
})().catch(error=>{console.error(error);process.exitCode=1;});
