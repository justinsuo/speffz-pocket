/* No browser or external dependency required. Uses the real model, controller,
 * and SVG renderer, with minimal DOM/select behavior and a controlled RAF clock. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const HERE = [__dirname, path.resolve(__dirname, '..'), path.resolve(__dirname, '../..')].find(dir => fs.existsSync(path.join(dir, 'lesson-cube.js')) && fs.existsSync(path.join(dir, 'commutator-examples.html')));
if (!HERE) throw new Error('Cannot find Cube Pocket runtime beside this test or its development folder.');

class EventTarget {
  constructor() { this.events = {}; }
  addEventListener(name, fn) { (this.events[name] ||= []).push(fn); }
  dispatchEvent(event) {
    event.target ||= this;
    event.preventDefault ||= () => { event.defaultPrevented = true; };
    for (const fn of this.events[event.type] || []) fn(event);
  }
}
class Element extends EventTarget {
  constructor(tag) {
    super(); this.tagName = tag.toLowerCase(); this.attrs = {}; this.children = [];
    this.style = {setProperty(name,value){this[name]=String(value);},getPropertyValue(name){return this[name]||'';}};
    this.dataset = {}; this.checked = false;
    this.classList = {
      toggle: (cls,force) => {const list=new Set(this.className.split(/\s+/).filter(Boolean));const on=force===undefined?!list.has(cls):force;if(on)list.add(cls);else list.delete(cls);this.className=[...list].join(' ');return on;},
      add: (...names) => {for(const name of names)this.classList.toggle(name,true);},
      remove: (...names) => {for(const name of names)this.classList.toggle(name,false);},
      contains: name => this.className.split(/\s+/).includes(name)
    };
    this.parentElement = null; this._text = ''; this._value = undefined;
    this.hidden = false; this.disabled = false; this.clientWidth = 600;
  }
  setAttribute(name, value) {
    this.attrs[name] = String(value);
    if (name === 'value') this._value = String(value);
    if (name === 'hidden') this.hidden = true;
    if (name === 'disabled') this.disabled = true;
    if (name === 'checked') this.checked = true;
  }
  getAttribute(name) { return this.attrs[name] ?? null; }
  hasAttribute(name) { return Object.hasOwn(this.attrs, name); }
  get id() { return this.attrs.id || ''; }
  set id(value) { this.setAttribute('id', value); }
  set className(value) { this.setAttribute('class', value); }
  get className() { return this.attrs.class || ''; }
  get options() { return this.children.filter(child => child.tagName === 'option'); }
  get value() {
    if (this.tagName === 'select') {
      if (this._value !== undefined) return this.options.some(o => o.value === this._value) ? this._value : '';
      return (this.options.find(o => o.hasAttribute('selected')) || this.options[0])?.value || '';
    }
    return this._value ?? (this.tagName === 'option' ? this.textContent : '');
  }
  set value(value) { this._value = String(value); }
  append(...children) { for (const child of children) { child.parentElement = this; this.children.push(child); } }
  replaceChildren(...children) { this.children = []; this._text = ''; this._value = this.tagName === 'select' ? undefined : this._value; this.append(...children); }
  set textContent(value) { this._text = String(value); this.children = []; }
  get textContent() { return this._text + this.children.map(c => c.textContent).join(''); }
  matches(selector) {
    if (selector[0] === '#') return this.id === selector.slice(1);
    if (selector[0] === '.') return this.className.split(/\s+/).includes(selector.slice(1));
    const attr = selector.match(/^\[([^=\]]+)(?:="([^"]*)")?\]$/);
    if (attr) return this.hasAttribute(attr[1]) && (attr[2] === undefined || this.getAttribute(attr[1]) === attr[2]);
    return this.tagName === selector.toLowerCase();
  }
  querySelectorAll(selector) {
    let nodes = [this];
    for (const part of selector.trim().split(/\s+/)) {
      const found = [];
      const walk = node => { for (const child of node.children) { if (child.matches(part)) found.push(child); walk(child); } };
      nodes.forEach(walk); nodes = [...new Set(found)];
    }
    return nodes;
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
  getBoundingClientRect() { return { width: this.clientWidth, height: 500, top: 0, bottom: 500, left: 0, right: this.clientWidth }; }
  setPointerCapture() {}
}
function documentFromHTML(html) {
  const body = new Element('body'), stack = [body];
  const voids = new Set(['input', 'br', 'hr', 'img', 'meta', 'link']);
  for (const token of html.replace(/<style[\s\S]*?<\/style>/g, '').match(/<[^>]+>|[^<]+/g) || []) {
    if (token.startsWith('</')) { stack.pop(); continue; }
    if (token.startsWith('<')) {
      const match = token.match(/^<([\w-]+)([\s\S]*?)\/?\s*>$/); if (!match) continue;
      const node = new Element(match[1]);
      for (const attr of match[2].matchAll(/([\w:-]+)(?:="([^"]*)"|='([^']*)'|=([^\s>]+))?/g)) node.setAttribute(attr[1], attr[2] ?? attr[3] ?? attr[4] ?? '');
      stack.at(-1).append(node); if (!voids.has(node.tagName) && !token.endsWith('/>')) stack.push(node);
    } else {
      const node = new Element('#text'); node.textContent = token; stack.at(-1).append(node);
    }
  }
  return { body, createElement: tag => new Element(tag), createElementNS: (_, tag) => new Element(tag),
    createTextNode: text => { const n = new Element('#text'); n.textContent = text; return n; },
    getElementById: id => body.querySelector('#' + id) };
}


function harness(options={}){
 const document=documentFromHTML(fs.readFileSync(path.join(HERE,'commutator-examples.html'),'utf8').replace(/<script[\s\S]*?<\/script>/g,''));
 const window=new EventTarget(),raf=[],timers=[],storage=new Map();let clock=0,writes=0,latest=options.saved||null,reduced=options.reduced!==false;
 const savedStore={ui:{legacy:latest?{'three-style-discovery-lessons-v1':latest}:{}}};
 window.matchMedia=()=>({matches:reduced});window.innerHeight=700;
 window.CubeStore={get:()=>savedStore,update:fn=>{fn(savedStore);latest=JSON.parse(JSON.stringify(savedStore.ui.legacy['three-style-discovery-lessons-v1']));writes++;},status:()=>({saved:true})};
 const context=vm.createContext({window,document,console,Map,Set,Math,Date,Promise,localStorage:{getItem:key=>storage.get(key)||null,setItem:(key,value)=>storage.set(key,value)},requestAnimationFrame:fn=>{raf.push(fn);return raf.length;},setTimeout:fn=>{timers.push(fn);return timers.length;}});
 for(const name of ['guides/corner-lab-assets/cube-visual.js','lesson-cube.js','lesson-data.js','mechanism-model.js','mechanism-coach.js','lessons.js'])vm.runInContext(fs.readFileSync(path.join(HERE,name),'utf8'),context,{filename:name});
 const debug=window.DiscoveryLessonsDebug;assert.ok(debug,'controller initialized');const $=id=>document.getElementById(id);
 async function pump(){const callbacks=raf.splice(0);clock+=400;for(const cb of callbacks)cb(clock);for(const cb of timers.splice(0))cb();await Promise.resolve();await Promise.resolve();}
 async function settle(promise){let done=false,failure;Promise.resolve(promise).then(()=>{done=true;},e=>{done=true;failure=e;});for(let n=0;!done&&n<2000;n++)await pump();assert.ok(done,'animation settled');if(failure)throw failure;}
 function stage(id){debug.selectStage(debug.stages().findIndex(x=>x.id===id));}
 function toggle(id,on){$(id).checked=on;$(id).dispatchEvent({type:'change'});}
 return{window,document,debug,$,pump,settle,stage,toggle,setReduced:v=>reduced=v,get latest(){return latest},get writes(){return writes}};
}
function sameState(actual,expected,message){
 assert.equal(actual.length,54,message+' has every sticker');
 for(const s of expected){const t=actual.find(t=>t.id===s.id);assert(t,message+' retains '+s.id);assert.deepEqual(Array.from(t.p),Array.from(s.p),message+' position of '+s.id);assert.deepEqual(Array.from(t.n),Array.from(s.n),message+' orientation of '+s.id);}
}
function checkLayerModel(h,lesson){
 const {state,visualModel:model}=h.debug.getState(),C=h.debug.C;
 assert.equal(model.roles.outside.address,C.address(...['p','n'].map(key=>state.find(s=>s.id===lesson.outsideIdentity)[key])));
 assert.equal(model.layer.cells.length,9,'a complete layer includes center, edges and corners');
 for(const cell of model.layer.cells){
  for(const marker of cell.tracked){
   const actual=state.find(s=>s.id===marker.identity);
   assert.equal(marker.address,C.address(actual.p,actual.n),'badge address is the physical sticker location');
   const location=C.home.find(s=>s.id===cell.address);
   assert(C.same(actual.p,location.p),'a badge sits at the physical cubie location');
   assert.equal(marker.onFace,C.same(actual.n,C.normals[lesson.workingLayer]),'side-facing badges do not pretend to face U/D');
  }
 }
}
async function visualChecks(){
 const h=harness(),D=h.debug,C=D.C,lessons=h.window.CUBE_LESSONS.lessons;
 assert.equal(D.getState().visual.pauseBlocks,true,'pauses between ideas are the default');
 assert.equal(h.$('pause-blocks').checked,true);
 assert.equal(D.getState().visual.showMoves,false,'notation starts folded away');
 assert.equal(D.getState().visual.xray,false,'hidden tracking is opt-in');
 assert.equal(D.getState().visual.trackingMode,'normal');
 assert.deepEqual(h.$('tracking-mode').options.map(option=>option.value),['normal','labels','transparent']);
 const initialState=D.getState().state;
 h.$('tracking-mode').value='labels';h.$('tracking-mode').dispatchEvent({type:'change'});
 assert.equal(D.getState().visual.xray,true);assert.equal(D.getState().visual.trackingMode,'labels');
 assert.equal(D.view.transparent,false);
 assert.equal(h.$('lesson-cube').querySelector('[data-dv-context]').getAttribute('opacity'),'1');
 assert.equal(h.$('lesson-cube').querySelectorAll('[data-dv-target-label]').length,3);
 h.$('camera-back').dispatchEvent({type:'click'});
 assert.ok(h.$('lesson-cube').querySelector('[data-xray-back-label]'));
 assert(h.$('lesson-cube').querySelectorAll('[data-xray-back="true"]').every(node=>node.tagName==='rect'));
 assert(h.$('lesson-cube').querySelectorAll('[data-xray-back="false"]').every(node=>node.tagName==='circle'));
 assert.match(h.$('cube-caption').textContent,/Square badges marked BACK/);
 h.$('camera-front').dispatchEvent({type:'click'});
 assert.match(h.$('tracked-stickers').textContent,/1 · C sticker/);
 assert.match(h.$('cube-caption').textContent,/cube stays solid/);
 sameState(D.getState().state,initialState,'solid tracking leaves the exact cube state unchanged');
 const solidRestore=harness({saved:h.latest});
 assert.equal(solidRestore.debug.view.trackingMode,'labels','solid-number preference restores from backup');
 assert.equal(solidRestore.$('tracking-mode').value,'labels');
 assert.equal(solidRestore.$('lesson-cube').querySelector('[data-dv-context]').getAttribute('opacity'),'1');
 assert.equal(solidRestore.$('lesson-cube').querySelectorAll('[data-dv-target-label]').length,3);
 h.$('tracking-mode').value='transparent';h.$('tracking-mode').dispatchEvent({type:'change'});
 assert.equal(D.view.transparent,true);assert.equal(h.$('lesson-cube').querySelector('[data-dv-context]').getAttribute('opacity'),'0.15');
 const transparentRestore=harness({saved:h.latest});assert.equal(transparentRestore.debug.view.trackingMode,'transparent');
 const oldBackup=JSON.parse(JSON.stringify(h.latest));delete oldBackup.visual.trackingMode;oldBackup.visual.xray=true;
 const legacyRestore=harness({saved:oldBackup});assert.equal(legacyRestore.debug.view.trackingMode,'transparent','old xray=true backups keep their original transparent meaning');
 h.$('tracking-mode').value='normal';h.$('tracking-mode').dispatchEvent({type:'change'});
 assert.equal(D.view.xray,false);assert.equal(D.view.transparent,false);
 console.log('PASS separate visible / hidden-number / transparent selector, solid opacity, numbered BACK badges, and current plus legacy backup restoration');
 for(const lesson of lessons){
  D.selectLesson(lesson.pair);
  h.$('watch-insertion').dispatchEvent({type:'click'});
  assert.equal(D.getState().stage,'insertion');
  const base=C.run(lesson.S);
  sameState(D.getState().state,base,lesson.pair+' insertion starts after its setup');
  for(let frame=1;frame<=3;frame++){
   assert.equal(h.$('play').textContent,'Play next block');
   await h.settle(D.play());
   const current=D.getState();
   assert.equal(current.step,frame,lesson.pair+' stops after '+['','Open','Load','Close'][frame]);
   assert.equal(current.playing,false);assert.equal(current.busy,false);
   sameState(current.state,C.run(lesson.A.slice(0,frame),base),lesson.pair+' exact insertion checkpoint');
   assert.equal(current.visualModel.currentStoryIndex,frame);
   assert.equal(h.$('mechanism-story').querySelectorAll('.mc-frame-active').length,1);
   assert.match(h.$('mechanism-story').querySelector('.mc-frame-active').textContent,new RegExp(['','Open','Load','Close'][frame]));
   assert.equal(Boolean(h.$('block-pause').textContent),frame<3,'prediction prompt only between blocks');
   checkLayerModel(h,lesson);
  }
  assert.equal(D.getState().visualModel.layer.restoredCount,8,lesson.pair+' closes with all eight other cubies restored');
  assert.equal(D.getState().visualModel.checks.outsideReachesShared,true);
  assert.equal(h.$('play').textContent,'Replay');
  // Use the actual four buttons, including backward jumps, not the debug helper.
  for(const frame of [0,3,1,2,0]){
   const button=h.$('mechanism-story').children.find(button=>button.dataset.frame===String(frame));assert(button);
   button.dispatchEvent({type:'click'});
   const current=D.getState();
   assert.equal(current.stage,'insertion');assert.equal(current.step,frame);
   assert.equal(current.visualModel.currentStoryIndex,frame);
   sameState(current.state,C.run(lesson.A.slice(0,frame),base),lesson.pair+' story button sets the exact 54-sticker frame');
   checkLayerModel(h,lesson);
  }
 }
 console.log('PASS default Open / Load / Close pauses; all five four-frame stories; exact sticker states, layer badges and restored-piece counts');

 for(const lesson of lessons){
  D.selectLesson(lesson.pair);h.stage('full');
  assert.equal(D.getState().visualModel.block.status,'upcoming');
  assert.match(h.$('mechanism-transfer').textContent,/At block end \(preview\)/,'future block-end occupant is clearly a preview');
  const middle=lesson.order==='AB'?[['Insertion A',lesson.A],['Interchange B',lesson.B],['Undo A',C.inverse(lesson.A)],['Undo B',C.inverse(lesson.B)]]:[['Interchange B',lesson.B],['Insertion A',lesson.A],['Undo B',C.inverse(lesson.B)],['Undo A',C.inverse(lesson.A)]];
  const blocks=[...(lesson.S.length?[['Setup',lesson.S]]:[]),...middle,...(lesson.S.length?[['Undo setup',C.inverse(lesson.S)]]:[])];
  let count=0,previous=C.home;
  for(const [name,moves] of blocks){
   await h.settle(D.play());count+=moves.length;
   const current=D.getState(),expected=C.run(lesson.expanded.slice(0,count));
   assert.equal(current.step,count,lesson.pair+' pauses after '+name);
   assert.equal(current.playing,false);assert.equal(current.busy,false);
   sameState(current.state,expected,lesson.pair+' exact block ending');
   assert.equal(current.visualModel.block.name,name);
   assert.equal(current.visualModel.block.status,'complete');
   assert.doesNotMatch(h.$('mechanism-transfer').textContent,/\(preview\)/,'completed block occupant is no longer presented as a prediction');
   sameState(current.visualModel.block.beforeState,previous,lesson.pair+' before '+name);
   sameState(current.visualModel.block.afterState,expected,lesson.pair+' after '+name);
   const occupant=state=>state.find(s=>C.address(s.p,s.n)===lesson.shared).id;
   assert.equal(current.visualModel.block.sharedBefore.identity,occupant(previous));
   assert.equal(current.visualModel.block.sharedAfter.identity,occupant(expected));
   previous=expected;
  }
  assert.equal(D.getState().verdict.ok,true);
 }
 console.log('PASS complete AB / BA block boundaries, including AX setup and undo; shared-slot before/after occupants match the real cube');
 D.selectLesson('BP');h.stage('full');await h.settle(D.move(1));
 assert.equal(D.getState().visualModel.block.status,'partial');
 assert.match(h.$('mechanism-transfer').textContent,/At block end \(preview\)/,'partway through A, the displayed end state is still labeled a preview');

 D.selectLesson('DG');h.stage('load');await h.settle(D.attempt("D'"));
 let current=D.getState();
 assert.equal(current.verdict.ok,false);
 assert.equal(current.visualModel.currentStoryIndex,null,'wrong loading is not highlighted as a canonical reference frame');
 assert.equal(h.$('mechanism-story').querySelectorAll('.mc-frame-active').length,0);
 assert.match(current.visualModel.narrative,/misses the entrance/);
 const dg=lessons.find(l=>l.pair==='DG'),wrongStart=C.run([dg.open.move]);
 sameState(current.state,C.run(["D'"],wrongStart),'wrong DG load remains visible');
 const trail=current.visualModel.trail,end=C.run(trail.moves,trail.state),sticker=end.find(s=>s.id===trail.identity);
 assert.equal(C.address(sticker.p,sticker.n),current.visualModel.focus.to,'trail endpoint follows the actual wrong trial');
 assert.notEqual(C.address(sticker.p,sticker.n),dg.open.sharedTo);
 console.log('PASS wrong DG load shows its actual route without activating a successful story frame');

 const ax=lessons.find(l=>l.pair==='AX');D.selectLesson('AX');
 assert.equal(D.getState().visualModel.layer.active,false,'AX working layer is unavailable before setup');
 assert.equal(D.getState().visualModel.storyAvailable,false);
 assert.equal(h.$('lesson-cube').querySelectorAll('[data-dv-layer]').length,0);
 assert.equal(h.$('mechanism-story').querySelectorAll('.mc-frame').length,0);
 h.$('mechanism-story').querySelector('.mc-revisit').dispatchEvent({type:'click'});
 assert.equal(D.getState().stage,'setup');
 await h.settle(D.move(1));assert.equal(D.getState().visualModel.layer.active,false,'one of two setup moves is insufficient');
 await h.settle(D.move(1));
 current=D.getState();assert.equal(current.visualModel.layer.active,true);assert.equal(current.visualModel.storyAvailable,true);
 sameState(current.state,C.run(ax.S),'AX completed setup');
 assert.equal(h.$('lesson-cube').querySelector('[data-dv-layer]').getAttribute('data-dv-layer'),'D');
 checkLayerModel(h,ax);
 const ph=lessons.find(l=>l.pair==='PH');D.selectLesson('PH');D.jumpInsertion(3);
 const badges=D.getState().visualModel.layer.cells.flatMap(cell=>cell.tracked);
 assert(badges.some(marker=>marker.identity==='UFR'&&marker.address==='RDF'&&marker.onFace===false),'PH C reaches a side sticker of the D layer');
 assert.match(h.$('mechanism-coach').textContent,/side of this layer/);
 console.log('PASS AX map activates only after the full setup; PH badges correctly locate side-facing stickers on the D layer');

 for(const [id,value] of [['show-layer',false],['show-trail',false],['show-moves',true],['pause-blocks',false]])h.toggle(id,value);
 assert.equal(h.$('move-blocks').hidden,false);
 assert.equal(h.$('lesson-cube').querySelectorAll('[data-dv-layer]').length,0);
 assert.equal(h.$('lesson-cube').querySelectorAll('[data-dv-trail]').length,0);
 const restored=harness({saved:h.latest});
 assert.deepEqual(JSON.parse(JSON.stringify(restored.debug.getState().visual)),{showLayer:false,showTrail:false,showMoves:true,pauseBlocks:false,xray:false,trackingMode:'normal'});
 assert.equal(restored.$('show-layer').checked,false);assert.equal(restored.$('show-trail').checked,false);assert.equal(restored.$('show-moves').checked,true);assert.equal(restored.$('pause-blocks').checked,false);
 sameState(restored.debug.getState().state,D.getState().state,'preferences restore without losing the exact chosen story frame');
 console.log('PASS layer / trail / notation / pause preferences and exact story checkpoint restore from the saved backup');

 // Stop while a turn is in progress, then select a story frame while another
 // animation is in progress. Neither stale RAF callback may change the cube.
 h.setReduced(false);D.selectLesson('BP');h.stage('insertion');
 let pending=D.play();await h.pump();assert.equal(D.getState().busy,true);
 await h.settle(D.play());await h.settle(pending);
 assert.equal(D.getState().step,0);assert.equal(D.getState().busy,false);assert.equal(D.getState().playing,false);
 sameState(D.getState().state,C.home,'manual pause cancels the incomplete move');
 pending=D.play();await h.pump();assert.equal(D.getState().busy,true);
 h.$('mechanism-story').children.find(button=>button.dataset.frame==='2').dispatchEvent({type:'click'});
 await h.settle(pending);
 assert.equal(D.getState().step,2);assert.equal(D.getState().busy,false);assert.equal(D.getState().playing,false);
 sameState(D.getState().state,C.run(lessons[0].A.slice(0,2)),'story selection cancels an older animation');
 console.log('PASS manual pause and story selection cancel in-flight turns without stale state changes');
}
async function main(){
 const h=harness(),D=h.debug,C=D.C;
 h.$('pause-blocks').checked=false;h.$('pause-blocks').dispatchEvent({type:'change'});
 for(const lesson of h.window.CUBE_LESSONS.lessons){
  D.selectLesson(lesson.pair);
  assert.equal(D.fullCheck(lesson.order).ok,true,lesson.pair+' full');
  assert.ok(D.insertionCheck().every(x=>x[0]),lesson.pair+' insertion');
  assert.deepEqual(JSON.parse(JSON.stringify(D.expansion())),JSON.parse(JSON.stringify(lesson.expanded)));
  for(const [id,choice] of Object.entries({interchange:lesson.B[0],open:lesson.A[0],load:lesson.A[1],close:lesson.A[2],order:lesson.order})){
   h.stage(id);await h.settle(D.attempt(choice,true));const s=D.getState();assert.equal(s.verdict.ok,true,lesson.pair+' '+id);assert.equal(s.step,s.moves.length);assert.ok(s.verdict.checks.every(x=>x[0]));
   assert.match(h.$('answer-feedback').textContent,/That works/);
   const marker=h.$('lesson-cube').querySelector('[data-dv-fixed-slot="UFR"]');assert.ok(marker,'fixed C buffer visible or callout');assert.match(marker.textContent,/BUFFER/);
  }
  h.stage('full');await h.settle(D.play());assert.equal(D.getState().verdict.ok,true);
  h.stage('scramble');await h.settle(D.play());assert.equal(D.getState().step,lesson.inverseScramble.length);
  h.stage('trace');assert.match(h.$('move-status').textContent,new RegExp('find '+lesson.pair[0]));await h.settle(D.move(1));assert.match(h.$('move-status').textContent,new RegExp('find '+lesson.pair[1]));await h.settle(D.move(1));assert.match(h.$('move-status').textContent,new RegExp('memo '+lesson.pair));
  h.stage('solve');await h.settle(D.play());assert.equal(C.moved(D.getState().state).length,0,lesson.pair+' solve');assert.ok(D.getState().completed.includes(lesson.pair));
  console.log('PASS '+lesson.pair+' prediction animations, exact full cycle, memo, and 54-sticker solve');
 }
 D.selectLesson('BP');h.stage('interchange');await h.settle(D.attempt("U'"));assert.equal(D.getState().verdict.ok,false);assert.match(h.$('answer-feedback').textContent,/Try another prediction/);
 h.stage('load');await h.settle(D.attempt('D'));assert.equal(D.getState().verdict.ok,false);
 h.stage('order');await h.settle(D.attempt('BA'));assert.equal(D.getState().verdict.ok,false);
 console.log('PASS reversed interchange, load and block order show failure');
 h.stage('full');await h.settle(D.move(1));assert.equal(D.getState().step,1);await h.settle(D.move(-1));assert.equal(D.getState().step,0);assert.equal(C.moved(D.getState().state).length,0);
 h.setReduced(false);const p=D.play();await h.pump();D.selectLesson('AX');await h.settle(p);assert.equal(D.getState().pair,'AX');assert.equal(D.getState().step,0);assert.equal(D.getState().busy,false);
 console.log('PASS previous move and cancelled animation preserve current case');
 h.stage('load');await h.settle(D.attempt("U'"));const saved=h.latest,restored=harness({saved});assert.equal(restored.debug.getState().pair,'AX');assert.equal(restored.debug.getState().stage,'load');assert.equal(restored.debug.getState().step,1);assert.equal(restored.$('step-answer').value,"U'");assert.ok(h.writes>0);
 console.log('PASS progress and selected answers restore through CubeStore backup snapshot');
 await visualChecks();
}
main().catch(error=>{console.error(error);process.exitCode=1;});
