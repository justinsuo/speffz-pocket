const fs=require('fs'),vm=require('vm'),path=require('path'),assert=require('assert');
const {parseHTML}=require(process.env.CORNER_QA_DOM||'linkedom');
function mount(saved={},reduced=true){const dom=parseHTML(fs.readFileSync(path.join(__dirname,'..','desktop','3style-corner-guide.html'),'utf8')),document=dom.document;Object.defineProperty(dom.window.HTMLSelectElement.prototype,'value',{configurable:true,get(){const o=[...this.options].find(x=>x.hasAttribute('selected'))||this.options[0];return o?.getAttribute('value')||'';},set(v){for(const o of this.options)o.toggleAttribute('selected',o.getAttribute('value')===String(v));}});if(!document.getElementById('we-memo-images')){const cards=document.createElement('div');cards.id='we-memo-images';document.getElementById('worked-examples').append(cards);}const store=new Map(Object.entries(saved));let now=0;const memo=new Map(),window={matchMedia:()=>({matches:reduced}),CornerMemoUI:{show:(container,pair)=>memo.set(container,pair),clear:(container,message)=>{memo.delete(container);container.replaceChildren();if(message)container.textContent=message;}}},ctx={window,document,console,localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)},requestAnimationFrame:f=>setImmediate(()=>{now+=100;f(now);}),setTimeout:f=>setImmediate(f),ResizeObserver:class{constructor(f){this.f=f}observe(){this.f()}}};vm.createContext(ctx);for(const f of ['cube-visual.js','scramble-example-data.js','scramble-view.js','worked-examples.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,f),'utf8'),ctx,{filename:f});return{window,document,store,memo,debug:window.CornerWorkedExamplesDebug,el:id=>document.getElementById(id),fire:(id,type='click')=>document.getElementById(id).dispatchEvent(new dom.window.Event(type)),flush:async()=>{for(let i=0;i<80;i++)await new Promise(setImmediate);}};}
(async()=>{const t=mount(),C=t.window.CubeLab,d=t.debug;for(const e of t.window.CORNER_SCRAMBLE_EXAMPLES.examples){d.loadExample(e.id);assert.equal(t.memo.size,0,'Scramble does not reveal memo images');assert.equal(t.el('we-stages').children.length,e.solutions.length+3);assert.equal(C.moved(d.getState().state).length,0);await d.play();assert.equal(d.getState().step,e.scramble.length);let s=d.getState().state;assert.deepEqual(JSON.stringify(s),JSON.stringify(C.run(e.scramble)));assert(s.filter(x=>x.home.filter(Boolean).length===2).every(x=>C.same(x.p,x.home)&&C.same(x.n,x.normal)));
t.fire('we-next-step');assert.equal(d.getState().stage,1);for(let i=0;i<e.trace.length;i++){const trace=e.trace[i],occupant=d.getState().state.find(x=>C.address(x.p,x.n)===trace.slot);assert.equal(occupant.id,trace.sticker);const marked=t.document.querySelectorAll('[data-highlighted="true"]');assert(marked.length>0);assert([...marked].every(x=>x.getAttribute('data-slot')===trace.slot));assert.equal(t.el('we-memo').textContent.replace(/·/g,''),e.memoLetters.slice(0,Math.min(i+1,e.memoLetters.length)));assert.deepEqual(Array.from(t.memo.values()),e.memo.slice(0,Math.floor(Math.min(i+1,e.memoLetters.length)/2)),'Only completely traced pairs may reveal images');if(i<e.trace.length-1)await d.advance(1);}
t.fire('we-next-step');assert.equal(d.getState().stage,2);for(let i=0;i<e.solutions.length;i++){await d.play();s=d.getState().state;for(const id of e.solutions[i].targets){const h=C.home.find(x=>x.id===id),stickers=s.filter(x=>C.same(x.home,h.home));assert(stickers.every(x=>C.same(x.p,x.home)&&C.same(x.n,x.normal)),e.id+' target solved');}assert(s.filter(x=>x.home.filter(Boolean).length===2).every(x=>C.same(x.p,x.home)&&C.same(x.n,x.normal)));t.fire('we-next-step');}assert.equal(d.getState().stage,e.solutions.length+2);assert.equal(C.moved(d.getState().state).length,0);assert.match(t.el('we-caption').textContent,/Solved/);t.fire('we-back-step');assert.equal(d.getState().stage,3);await d.advance(-1);await d.advance(1);assert.equal(C.moved(d.getState().state).length,0);}
d.loadExample('first-two-pairs');d.goStage(1);await d.advance(2);const again=mount(Object.fromEntries(t.store));assert.equal(again.debug.getState().stage,1);assert.equal(again.debug.getState().step,2);
const a=mount({},false);const pending=a.debug.play();a.debug.goStage(1);await pending;assert.equal(a.debug.getState().stage,1);assert.equal(a.debug.getState().step,0);a.debug.goStage(0);const pausing=a.debug.play();a.debug.play();await pausing;assert.equal(a.debug.getState().step,0);
d.loadExample('first-two-pairs');d.goStage(1);fs.writeFileSync(path.join(require('os').tmpdir(),'worked-example-front.svg'),t.el('we-front').outerHTML);fs.writeFileSync(path.join(require('os').tmpdir(),'worked-example-back.svg'),t.el('we-back').outerHTML);

d.loadExample('first-two-pairs');d.goStage(1);assert.equal(t.memo.size,0);await d.advance(1);assert.equal(t.memo.size,1);await d.advance(-1);assert.equal(t.memo.size,0,'Stepping back before the second letter hides its image again');
assert.equal(t.window.CORNER_SCRAMBLE_EXAMPLES.examples.length,4);
const sameState=(a,b)=>assert.equal(JSON.stringify(a),JSON.stringify(b));
for(const e of t.window.CORNER_SCRAMBLE_EXAMPLES.examples){
 d.loadExample(e.id);let before=C.run(e.scramble);
 for(let i=0;i<e.solutions.length;i++){
  const solution=e.solutions[i];d.goStage(i+2);assert.deepEqual(Array.from(t.memo.values()),[solution.pair],'Solve photo matches current ordered pair');const memoCard=t.el('we-memo-images').firstElementChild;d.render();assert.equal(t.el('we-memo-images').firstElementChild,memoCard,'Rendering retains the card and any open picker');
  assert.match(t.el('we-type').textContent,/Type:/);
  assert(t.el('we-type').textContent.includes(solution.insertionTo));
  assert(t.el('we-type').textContent.includes(solution.order==='AB'?'Insertion first':'Interchange first'));
  assert.equal(t.el('we-pieces').children.length,3);
  for(const [j,id] of solution.activeStickerIdentities.entries()){
   const item=t.el('we-pieces').children[j];assert.equal(item.dataset.piece,id);
   const sticker=before.find(x=>x.id===id);assert(item.textContent.includes(C.address(sticker.p,sticker.n)));
  }
  assert.equal(t.el('we-rules').children.length,5);
  assert.equal(t.document.querySelectorAll('.we-insertion-path>div').length,3);
  const core=C.run(solution.setup,before);
  for(const kind of ['interchange','insertion']){
   d.explore(kind);assert.deepEqual(Array.from(t.memo.values()),[solution.pair],'Ingredient trial retains its solve pair photo');sameState(d.getState().state,core);assert.equal(d.getState().trial,kind);
   await d.play();const expected=C.run(kind==='insertion'?solution.A:solution.B,core);sameState(d.getState().state,expected);
   if(kind==='insertion'){
    const axis=C.info(solution.B[0]).axis,layer=C.info(solution.B[0]).layer,shared=C.home.find(x=>x.id===solution.insertionTo);
    for(const sticker of core.filter(x=>x.p[axis]===layer&&!C.same(x.p,shared.p))){const after=expected.find(x=>x.id===sticker.id);assert(C.same(after.p,sticker.p)&&C.same(after.n,sticker.n),'Insertion restores every other working-layer piece');}
   }
   assert([...t.document.querySelectorAll('[data-buffer-slot]')].every(x=>x.dataset.bufferSlot==='UFR'));
   const saved=mount(Object.fromEntries(t.store));assert.equal(saved.debug.getState().trial,kind);sameState(saved.debug.getState().state,expected);
   t.fire('we-next-step');assert.equal(d.getState().trial,null);sameState(d.getState().state,before);
  }
  before=C.run(solution.expanded,before);
 }
}
d.loadExample('first-two-pairs');d.goStage(2);
const cubeBefore=JSON.stringify(d.getState().state),camera=d.view.cameras[0].yaw,secondCamera=d.view.cameras[1].yaw;
t.fire('we-camera-left');assert.notEqual(d.view.cameras[0].yaw,camera);assert.equal(d.view.cameras[1].yaw,secondCamera);
t.el('we-navigation').value='pan';t.fire('we-camera-right');assert.equal(d.view.cameras[0].panX,16);assert.equal(JSON.stringify(d.getState().state),cubeBefore);
t.fire('we-camera-reset');assert.equal(d.view.cameras[0].panX,0);assert.equal(d.view.cameras[0].yaw,camera);
// Read rendered sticker geometry, so the checks catch reversed input mappings
// rather than just comparing camera-variable signs.
const point=(svg,face)=>{const sticker=svg.querySelector(`[data-sticker="${face}"] [data-cube-sticker-surface]`);assert(sticker,face+' center is visible');const corners=sticker.getAttribute('data-quad').split(' ').map(p=>p.split(',').map(Number));return [0,1].map(axis=>corners.reduce((sum,p)=>sum+p[axis],0)/corners.length);};
const send=(svg,type,values={})=>{const event=new t.document.defaultView.Event(type);Object.assign(event,values);svg.dispatchEvent(event);};
const drag=(svg,dx,dy,shiftKey=false)=>{send(svg,'pointerdown',{pointerId:1,button:0,clientX:100,clientY:100});send(svg,'pointermove',{pointerId:1,clientX:100+dx,clientY:100+dy,shiftKey});send(svg,'pointerup',{pointerId:1});};
for(const [index,id,face] of [[0,'we-front','F'],[1,'we-back','B']]){
 const svg=t.el(id),reset=()=>d.view.resetView();
 t.el('we-navigation').value='orbit';d.view.setNavigation('orbit');
 reset();let before=point(svg,face);drag(svg,10,0);assert(point(svg,face)[0]>before[0],id+' surface follows a rightward drag');
 reset();before=point(svg,face);drag(svg,0,10);assert(point(svg,face)[1]>before[1],id+' surface follows a downward drag');
 reset();before=point(svg,face);drag(svg,10,8,true);let after=point(svg,face);assert(after[0]>before[0]&&after[1]>before[1],id+' Shift-pan follows both pointer axes');
 reset();before=point(svg,face);send(svg,'keydown',{key:'ArrowRight'});assert(point(svg,face)[0]>before[0],id+' right key moves surface right');
 reset();before=point(svg,face);send(svg,'keydown',{key:'ArrowUp'});assert(point(svg,face)[1]<before[1],id+' up key moves surface up');
 t.el('we-camera-target').value=String(index);
 reset();before=point(svg,face);const other=JSON.stringify(d.view.cameras[1-index]);t.fire('we-camera-right');assert(point(svg,face)[0]>before[0],id+' right button moves surface right');assert.equal(JSON.stringify(d.view.cameras[1-index]),other,'Only the chosen view moves');
 reset();before=point(svg,face);t.fire('we-camera-up');assert(point(svg,face)[1]<before[1],id+' up button moves surface up');
 assert.equal(JSON.stringify(d.getState().state),cubeBefore,'Dragging, keys and buttons preserve all sticker positions');
}
d.view.resetView();
const beforeXray=JSON.stringify(d.getState().state);
for(const mode of ['labels','transparent']){
 t.el('we-tracking-mode').value=mode;t.fire('we-tracking-mode','change');assert.equal(d.view.trackingMode,mode);assert.equal(d.view.xray,true);
 for(const id of ['we-front','we-back']){const cube=t.el(id),labels=[...cube.querySelectorAll('[data-we-labels] text')].filter(n=>/^[123]$/.test(n.textContent));assert.equal(labels.length,3,'Every tracked piece stays numbered');assert.equal(cube.querySelector('[data-we-context]').getAttribute('opacity'),mode==='labels'?'1':'0.15');if(mode==='labels'){assert.equal(cube.querySelectorAll('[data-we-focus] [data-sticker]').length,0,'Solid cube has no foreground tracked sticker tiles');assert.equal(cube.querySelectorAll('[data-we-rear="true"]').length,0,'Rear stickers do not show through solid shell');}}
 const rearBadges=[...t.document.querySelectorAll('[data-we-labels] [data-xray-back="true"]')],frontBadges=[...t.document.querySelectorAll('[data-we-labels] [data-xray-back="false"]')];
 assert(rearBadges.length>0&&frontBadges.length>0,'Both front and hidden pieces are exercised');
 for(const badge of rearBadges){assert.equal(badge.tagName.toLowerCase(),'rect','Hidden number is a square');assert.equal(badge.getAttribute('width'),badge.getAttribute('height'),'Hidden badge has equal sides');assert(Number(badge.getAttribute('rx'))<=3,'Corners stay unmistakably square');assert(badge.getAttribute('stroke-dasharray'),'Hidden square retains dashed stroke');}
 for(const badge of frontBadges)assert.equal(badge.tagName.toLowerCase(),'circle','Visible number stays circular');
 assert(t.document.querySelectorAll('[data-xray-back-label]').length>0,'Rear/occluded pieces have literal BACK tags');assert.equal(JSON.stringify(d.getState().state),beforeXray,'Tracking changes only drawing');assert.equal(JSON.parse(t.store.get('three-style-worked-examples-v1')).trackingMode,mode,'Tracking preference saved');const restoredMode=mount(Object.fromEntries(t.store));assert.equal(restoredMode.debug.view.trackingMode,mode,'Tracking preference restored');
}
d.view.setXray(true);assert.equal(d.view.trackingMode,'transparent','Legacy setter remains transparent');
t.el('we-tracking-mode').value='normal';t.fire('we-tracking-mode','change');assert.equal(d.view.xray,false);
fs.writeFileSync(path.join(require('os').tmpdir(),'worked-example-labeled-front.svg'),t.el('we-front').outerHTML);fs.writeFileSync(path.join(require('os').tmpdir(),'worked-example-labeled-back.svg'),t.el('we-back').outerHTML);

console.log('PASS: four actual scrambles; insertion/interchange trials and restoration rules; physical-piece labels; fixed buffer; type and discovery labels; camera controls preserve cube state; trial save/restore; exact memo trace; current-slot highlights; pair targets solved; edges restored; final whole cube solved; backward/replay controls; cancellation; saved stage.');})().catch(e=>{console.error(e);process.exitCode=1});
