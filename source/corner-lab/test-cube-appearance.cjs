'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync(path.join(__dirname,'cube-visual.js'),'utf8'),KEY='three-style-cube-appearance-v1';
const plain=value=>JSON.parse(JSON.stringify(value));
class Element{
 constructor(tag,doc){this.tagName=tag;this.ownerDocument=doc;this.attrs={};this.children=[];this.style={};this.events={};this.value='';}
 setAttribute(k,v){this.attrs[k]=String(v);}
 append(...nodes){this.children.push(...nodes);}
 replaceChildren(...nodes){this.children=nodes;}
 addEventListener(type,fn){(this.events[type]||=[]).push(fn);}
 removeEventListener(type,fn){this.events[type]=(this.events[type]||[]).filter(x=>x!==fn);}
 fire(type){for(const fn of this.events[type]||[])fn({target:this});}
}
function mount(initial={},backup=null){
 const memory=new Map(Object.entries(initial)),events={},document={};
 document.createElement=tag=>new Element(tag,document);document.createElementNS=(_,tag)=>new Element(tag,document);
 const window={localStorage:{getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,String(v))},addEventListener(type,fn){(events[type]||=[]).push(fn);}};
 const emit=(type,event={})=>{for(const fn of events[type]||[])fn(event);};
 let state={ui:{legacy:backup?{[KEY]:backup}:{}}};
 if(backup)window.CubeStore={get:()=>state,update:fn=>{fn(state);emit('cube:state');}};
 vm.runInNewContext(source,{window,document});return{C:window.CubeLab,document,memory,emit,window,state};
}
const t=mount(),A=t.C.appearance;
assert.equal(A.get(),'classic');assert.equal(t.memory.size,0,'Loading the default must not invent a saved preference');
assert.deepEqual(plain(A.styles.map(s=>s.id)),['classic','stickerless','white','pastel']);
let changes=[];const unsubscribe=A.subscribe(id=>changes.push(id));assert.equal(changes.length,0,'Subscription waits for an actual change');
const first=t.document.createElement('select'),second=t.document.createElement('select');
A.bindSelect(first);A.bindSelect(second);assert.equal(first.children.length,4);assert.equal(first.value,'classic');assert.doesNotThrow(()=>A.bindSelect(null));
first.value='stickerless';first.fire('change');assert.equal(A.get(),'stickerless');assert.equal(second.value,'stickerless');
assert.deepEqual(JSON.parse(t.memory.get(KEY)),{version:1,style:'stickerless'});assert.deepEqual(changes,['stickerless']);
A.set('stickerless');assert.equal(changes.length,1);A.set('unknown');assert.equal(A.get(),'stickerless');
assert.equal(mount(Object.fromEntries(t.memory)).C.appearance.get(),'stickerless','Saved style restores on reload');
t.emit('storage',{key:KEY,newValue:JSON.stringify({version:1,style:'white'})});assert.equal(A.get(),'white');assert.equal(first.value,'white');
t.emit('storage',{key:KEY,newValue:'broken'});assert.equal(A.get(),'white','Malformed external data does not reset a live preference');
unsubscribe();const length=changes.length;A.set('pastel');assert.equal(changes.length,length,'Unsubscription detaches listeners');
const synced=mount({}, {version:1,style:'white'});assert.equal(synced.C.appearance.get(),'white');synced.C.appearance.set('pastel');assert.deepEqual(plain(synced.state.ui.legacy[KEY]),{version:1,style:'pastel'});
synced.state.ui.legacy[KEY]={version:1,style:'stickerless'};synced.emit('cube:synced');assert.equal(synced.C.appearance.get(),'stickerless','Backup import updates live appearance');
assert.equal(mount(Object.fromEntries(synced.memory),synced.state.ui.legacy[KEY]).C.appearance.get(),'stickerless','Backup style remains selected after a standalone lesson reload');
assert.equal(mount({[KEY]:'{"version":1,"style":"unknown"}'}).C.appearance.get(),'classic');
const noStorage={};vm.runInNewContext(source,{window:noStorage,document:t.document});assert.doesNotThrow(()=>noStorage.CubeLab.appearance.set('white'));

const C=t.C,R=C.render3D,home=JSON.stringify(C.home),all=n=>[n,...n.children.flatMap(all)],svg=t.document.createElement('svg'),view=new C.View(svg,null);
const state=C.run(['R','U','F']),anim={...C.info('L'),angle:Math.PI/4},tracked=['UFR','LUB','BDL'];view.set(state,tracked,anim);view.camera(.71,-.42);view.setTrackingMode('labels');
const saved={state:JSON.stringify(view.state),anim:JSON.stringify(view.anim),yaw:view.yaw,pitch:view.pitch};
const colors=new Set(),areas={};
for(const style of A.styles){
 A.set(style.id);assert.equal(svg.attrs['data-cube-style'],style.id);
 assert.equal(JSON.stringify(view.state),saved.state);assert.equal(JSON.stringify(view.anim),saved.anim);assert.equal(view.yaw,saved.yaw);assert.equal(view.pitch,saved.pitch);
 assert.equal(view.trackingMode,'labels');assert.equal(all(svg).filter(n=>n.attrs['data-cube-target']).length,3,'Every material retains all tracking badges');
 const sy=Math.sin(.6),cy=Math.cos(.6),sp=Math.sin(.5),cp=Math.cos(.5),eye=[sy*cp,sp,cy*cp];
 const project=p=>[cy*p[0]-sy*p[2],sp*(sy*p[0]+cy*p[2])-cp*p[1],cp*(sy*p[0]+cy*p[2])+sp*p[1]];
 const surfaces=R.surfaces(C.home,null,project,eye),front=surfaces.find(s=>s.s?.id==='F');
 assert(front);colors.add(R.bodyFill(front.normal,eye,front.kind,front));
 areas[style.id]=Math.abs(front.sticker.reduce((sum,p,i)=>{const q=front.sticker[(i+1)%4];return sum+p[0]*q[1]-q[0]*p[1];},0))/2;
 for(const face of surfaces.filter(s=>s.s))assert.equal(face.materialFace,face.s.face,'Body colors follow physical stickers');
 const nodes=R.stickerNodes((tag,attrs)=>{const el=t.document.createElement(tag);for(const[k,v]of Object.entries(attrs))el.setAttribute(k,v);return el;},front,R.stickerFill('F',front.normal,eye));
 assert.equal(nodes[0].attrs.stroke,['stickerless','pastel'].includes(style.id)?'none':'#0b1220','Molded color has no black sticker outline');
 const signature=surface=>(['stickerless','pastel'].includes(style.id)?surface.materialFace:'plastic')+'|'+surface.kind+'|'+surface.body.map(p=>p.map(v=>Math.round(v*1e7)).join(',')).sort().join(';');
 for(const move of ['R','L','U','D','F','B']){
  const end=R.surfaces(state,C.info(move),project,eye).map(signature).sort(),settled=R.surfaces(C.apply(state,move),null,project,eye).map(signature).sort();
  assert.deepEqual(plain(end),plain(settled),style.id+'/'+move+': colored bevels meet their exact settled geometry without switching colors');
 }
 if(style.id==='pastel')assert.equal(R.labelColor('B',[0,0,1],[0,0,1]),'#000','Pastel blue uses readable dark lettering');
 view.setTrackingMode('transparent');assert.equal(all(svg).filter(n=>n.attrs['data-cube-target']).length,3);view.setTrackingMode('labels');
}
assert.equal(colors.size,4,'The four materials produce visibly different body surfaces');
assert(areas.stickerless>areas.classic&&areas.pastel>areas.classic,'Molded panels fill the cubie face instead of looking like inset stickers');
assert.equal(JSON.stringify(C.home),home,'No material modifies cube mathematics');
console.log('PASS cube appearance: shared selectors, persistence, storage/backup restore, safe fallbacks, four physical materials, exact colored turn endpoints, readable pastel labels, and uninterrupted tracking/state/camera.');
