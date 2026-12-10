const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const {parseHTML}=require(process.env.CORNER_QA_DOM||'linkedom');
const HERE=__dirname,ROOT=path.resolve(HERE,'../desktop');
function mount(width=736,{standalone=false,reduced=true,echo=false,saved=null}={}){
 const file=standalone?path.join(ROOT,'3style-visual-atlas.html'):path.join(HERE,'../../archive/labs/every-corner-case.html');
 const content=fs.readFileSync(file,'utf8'),dom=parseHTML(content),document=dom.document;
 const proto=dom.window.HTMLSelectElement.prototype;
 Object.defineProperty(proto,'value',{configurable:true,get(){const o=[...this.options].find(o=>o.hasAttribute('selected'))||this.options[0];return o?.getAttribute('value')||'';},set(v){for(const o of this.options)o.toggleAttribute('selected',o.getAttribute('value')===String(v));}});
 dom.window.HTMLElement.prototype.scrollIntoView=function(){};
 for(const id of ['corner-atlas','ca-front','ca-back'])Object.defineProperty(document.getElementById(id),'clientWidth',{value:id==='corner-atlas'||width<=600?width:(width-10)/2});
 const events={},store=new Map(),snapshots=[];let time=0;
 const window={matchMedia:()=>({matches:reduced}),addEventListener:(key,fn)=>events[key]=fn,openai:{widgetState:saved,setWidgetState:s=>{snapshots.push(s);if(echo)setImmediate(()=>events['openai:set_globals']?.({detail:{globals:{widgetState:s}}}));return Promise.resolve();}}};
 const ctx={window,document,console,localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)},requestAnimationFrame:fn=>setImmediate(()=>{time+=150;fn(time);}),setTimeout:fn=>setImmediate(fn),ResizeObserver:class{constructor(fn){this.fn=fn;}observe(){this.fn();}}};
 vm.createContext(ctx);for(const script of document.querySelectorAll('script')){const src=script.getAttribute('src');vm.runInContext(src?fs.readFileSync((src.startsWith('corner-lab-assets/')?path.join(HERE,src.slice('corner-lab-assets/'.length)):path.join(ROOT,src)),'utf8'):script.textContent,ctx,{filename:src||'inline'});}
 const el=id=>document.getElementById(id),fire=(id,type='click')=>{const e=typeof id==='string'?el(id):id;e.dispatchEvent(new dom.window.Event(type,{bubbles:true,cancelable:true}));};
 return{window,document,ctx,el,fire,events,snapshots,debug:window.CornerAtlasDebug,flush:async()=>{for(let i=0;i<160;i++)await new Promise(setImmediate);}};
}
(async()=>{
 const t=mount(),D=t.window.CORNER_ATLAS,C=t.window.CubeLab;
 let count=0;
 for(const[b,data]of Object.entries(D.buffers))for(const[p,c]of Object.entries(data.cases)){
   assert(C.verify(c.route.expanded,[b,...c.route.targets]).ok,b+p+' exact cycle');
   const scrambled=C.run(C.inverse(c.route.expanded));assert(C.moved(scrambled).length>0,b+p+' inverse scramble is unsolved');assert.equal(C.moved(C.run(c.route.expanded,scrambled)).length,0,b+p+' full algorithm solves exact inverse scramble');
   assert(['U','D'].includes(c.route.interchangeFace));assert(c.route.setup.length<=3);
   const setup=C.run(c.route.setup),A=C.run(c.route.A,setup),B=C.run(c.route.B,setup);
   const idx=c.route.setupTargets.indexOf(c.route.insertionFrom),id=[b,...c.route.targets][idx];
   const a=A.find(s=>s.id===id);assert.equal(C.address(a.p,a.n),c.route.insertionTo);
   const idxB=c.route.setupTargets.indexOf(c.route.interchangeFrom),idB=[b,...c.route.targets][idxB],q=B.find(s=>s.id===idB);assert.equal(C.address(q.p,q.n),c.route.insertionTo);count++;
 }
 assert.equal(count,756);assert.equal(t.snapshots.length,0,'No state save on initial restore');
 const initial=t.debug.getState();assert.equal(initial.startMode,'solve');assert.equal(initial.mode,'full');assert(C.moved(initial.frames[0]).length>0,'Initial example is already scrambled');
 initial.tracked.forEach((id,i)=>{const sticker=initial.frames[0].find(s=>s.id===id);assert.equal(C.address(sticker.p,sticker.n),[initial.buffer,...initial.route.targets][i],'Numbers follow actual initial slot occupants');});
 const initialCube=JSON.stringify(initial.frames[initial.step]);
 t.el('ca-tracking-mode').value='labels';t.fire('ca-tracking-mode','change');assert.equal(t.debug.getState().trackingMode,'labels');
 for(const id of ['ca-front','ca-back']){const cube=t.el(id);assert.equal(cube.querySelector('[data-ca-context]').getAttribute('opacity'),'1','Hidden-number mode keeps shell opaque');assert.equal(cube.querySelectorAll('[data-ca-target-label]').length,3,'All three numbers visible on solid cube');assert.equal(cube.querySelectorAll('[data-ca-focus] [data-ca-sticker]').length,0,'No foreground sticker tiles on solid cube');assert.equal(cube.querySelectorAll('[data-ca-rear="true"]').length,0,'Back sticker tiles are not painted through solid shell');}
 assert(t.document.querySelectorAll('[data-xray-back-label]').length>0,'Hidden numbers explicitly say BACK');assert.equal(JSON.stringify(t.debug.getState().frames[t.debug.getState().step]),initialCube,'Tracking changes only the view');
 assert.equal(t.snapshots.at(-1).privateContent.trackingMode,'labels');const labelRestore=mount(736,{saved:t.snapshots.at(-1)});assert.equal(labelRestore.debug.getState().trackingMode,'labels','Solid-label preference restores');
 t.el('ca-tracking-mode').value='transparent';t.fire('ca-tracking-mode','change');assert.equal(t.debug.getState().trackingMode,'transparent');for(const id of ['ca-front','ca-back']){assert.equal(t.el(id).querySelectorAll('[data-ca-target-label]').length,3,'All numbered stickers visible through either view');assert.equal(t.el(id).querySelector('[data-ca-context]').getAttribute('opacity'),'0.15','Transparent option remains available');}
 t.debug.setXray(true);assert.equal(t.debug.getState().trackingMode,'transparent','Legacy setXray retains transparency');
 await t.debug.play();assert.equal(C.moved(t.debug.getState().frames.at(-1)).length,0,'Playback solves all stickers');assert.match(t.el('ca-caption').textContent,/Solved/);
 t.debug.choose('UFR','PS','all');t.debug.setMode('insert');const trial=t.debug.getState(),prepared=C.run(trial.route.setup,C.run(C.inverse(trial.route.expanded)));assert.equal(JSON.stringify(trial.frames[0]),JSON.stringify(prepared),'Insertion trial begins at prepared scramble');
 t.debug.setStartMode('effect');assert.equal(C.moved(t.debug.getState().frames[0]).length,0,'Explicit demonstration mode starts solved');

 for(const width of [320,736]){
  const ui=mount(width,{echo:true}),d=ui.debug;d.setStartMode('effect');
  for(const b of ['UFR','UBL']){
   d.choose(b,Object.keys(D.buffers[b].cases)[0],'all');assert.equal(ui.el('ca-case').options.length,378);
   assert.equal(ui.el('ca-family').options.length,D.families[b].length+1);
   for(const f of D.families[b]){
    d.familySelect(f.id);assert.equal(ui.el('ca-case').options.length,f.count);
    const candidates=Object.values(D.buffers[b].cases).filter(c=>c.family===f.id),chosen=candidates.find(c=>c.route.setup.length&&c.route.order==='BA')||candidates[0];d.choose(b,chosen.route.pair,f.id);
    for(const mode of ['targets','setup','insert','interchange','full']){
     d.setMode(mode);const at0=d.getState();if(mode==='insert'||mode==='interchange')assert.equal(C.address(at0.frames[0].find(s=>s.id===b).p,at0.frames[0].find(s=>s.id===b).n),chosen.route.setupTargets[0]);
     await d.play();assert.equal(d.getState().step,d.getState().moves.length,'Playback completes despite host state echoes');
     for(const id of ['ca-front','ca-back']){const svg=ui.el(id),vb=svg.getAttribute('viewBox').split(' ').map(Number);for(const polygon of svg.querySelectorAll('polygon'))for(const point of polygon.getAttribute('points').split(' ')){const[x,y]=point.split(',').map(Number);assert(x>=0&&x<=vb[2]&&y>=0&&y<=vb[3],b+chosen.route.pair+mode+' geometry');}}
    }
   }
  }
  d.choose('UFR','BP','all');d.setMode('full');await d.advance(1);await d.advance(-1);assert.equal(d.getState().step,0);
  const saved=ui.snapshots.length;ui.events['openai:set_globals']({detail:{globals:{widgetState:{privateContent:{buffer:'UFR',pair:'PB',mode:'interchange',step:1,speed:1,family:'all'}}}}});assert.equal(ui.snapshots.length,saved);assert.equal(d.getState().pair,'PB');assert.equal(d.getState().step,1);
  d.choose('UFR','PS','all');d.setMode('setup');await d.play();for(const id of ['ca-front','ca-back','ca-connections'])fs.writeFileSync(path.join(require('os').tmpdir(),'atlas-')+id+'-'+width+'.svg',ui.el(id).outerHTML);
 }
 const moving=mount(320,{reduced:false});moving.debug.setMode('full');const run=moving.debug.play();moving.debug.choose('UFR','PB','all');await run;assert.equal(moving.debug.getState().pair,'PB');assert.equal(moving.debug.getState().step,0);moving.debug.setMode('full');const run2=moving.debug.play();moving.debug.play();await run2;assert.equal(moving.debug.getState().step,0);
 const page=mount(736,{standalone:true});assert.equal(page.el('ca-gallery').children.length,12);page.fire('ca-page-next');assert.equal(page.debug.getState().page,1);page.fire(page.el('ca-gallery').querySelector('button'));assert.equal(page.debug.getState().mode,'full');assert.equal(page.debug.getState().startMode,'solve');
 page.el('ca-jump').value='BN';page.fire('ca-jump-form','submit');assert.match(page.el('ca-jump-error').textContent,/different nonbuffer/);page.el('ca-jump').value='WL';page.fire('ca-jump-form','submit');assert.equal(page.debug.getState().pair,'WL');
 const seen=new Set();page.debug.choose('UFR','AB','all');for(let n=0;n<32;n++){for(const e of page.el('ca-gallery').querySelectorAll('button'))seen.add(e.textContent.replace('Explore ',''));if(!page.el('ca-page-next').disabled)page.fire('ca-page-next');}assert.equal(seen.size,378,'Every case appears in gallery');
 console.log('PASS: 756 exact cycles + isolated routes; all families/buffers; 320/736 geometry; preview isolation; playback/echo/undo/cancel/restore; all378 gallery cases; jump validation.');
})().catch(e=>{console.error(e);process.exitCode=1});
