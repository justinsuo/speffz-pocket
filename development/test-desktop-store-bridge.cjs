'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const ROOT=fs.existsSync(path.join(__dirname,'state.js'))?__dirname:path.resolve(__dirname,'..');
const read=name=>fs.readFileSync(path.join(ROOT,name==='desktop-store-bridge.js'&&!fs.existsSync(path.join(ROOT,name))?'guides/desktop/'+name:name),'utf8');
const KEY='m2-guide-memo-v2',V3='cube-pocket-v3',CHANNEL='desktop-corner-memo-v1';
const plain=x=>JSON.parse(JSON.stringify(x));
function realm(memory,options={}){
  const handlers={},writes=[],warnings=[];
  class Storage{
    getItem(key){return memory.get(key)||null;}
    setItem(key,value){memory.set(key,String(value));writes.push([key,String(value)]);}
    removeItem(key){memory.delete(key);}
  }
  const localStorage=new Storage(),location=new URL(options.url||'https://justinsuo.github.io/speffz-pocket/guides/desktop/m2-edge-guide.html#memo-bridge');
  const parent=options.top?null:{location:new URL(options.parentURL||'https://justinsuo.github.io/speffz-pocket/guides/desktop/3style-corner-guide.html')};
  const window={localStorage,location,CUBE_DATA:{seeds:{edge:{},corner:{}},photos:{}},CUBE_REQUEST_IDS:['seed-id'],
    console:{warn:(...x)=>warnings.push(x.join(' ')),error:(...x)=>warnings.push(x.join(' '))},
    addEventListener(type,fn){(handlers[type]??=[]).push(fn);},
    dispatchEvent(event){for(const fn of handlers[event.type]||[])fn(event);},
    CustomEvent:class{constructor(type,args){this.type=type;this.detail=args?.detail;}}
  };
  window.parent=parent||window;
  const document={getElementById:()=>null,createElement:()=>({style:{},addEventListener(){}}),body:{prepend(){}}};
  const context=vm.createContext({window,localStorage,Storage,document,console:window.console,URL,Date,location});
  if(options.modelFirst)vm.runInContext(fs.readFileSync(process.env.CUBE_MODEL_SOURCE||path.join(ROOT,'guides/corner-lab-assets/cube-visual.js'),'utf8'),context,{filename:'cube-visual.js'});
  const initialAppearance=window.CubeLab?.appearance.get();
  vm.runInContext(read('state.js'),context,{filename:'state.js'});
  if(options.bridge!==false){
    vm.runInContext(read('guide-bridge.js'),context,{filename:'guide-bridge.js'});
    vm.runInContext(read('desktop-store-bridge.js'),context,{filename:'desktop-store-bridge.js'});
  }
  const fire=(type,extra={})=>window.dispatchEvent({type,...extra});
  const request=(extra={})=>fire('message',{origin:location.origin,source:window.parent,data:{channel:CHANNEL,id:'1',action:'read',pair:'BP'},...extra});
  return {window,store:window.CubeStore,localStorage,writes,warnings,fire,request,initialAppearance,readMemo:()=>JSON.parse(memory.get(KEY))};
}
let count=0;function test(name,fn){fn();count++;console.log('PASS',name);}
test('Initial public choices and custom pictures are mirrored without replacing memo UI',()=>{
  const memory=new Map(),app=realm(memory,{bridge:false,top:true});
  app.store.choose('corner','BP','bagpipe',{word:'bagpipe',data:'data:image/png;base64,YQ=='});
  app.store.choose('edge','AB','ab sound');
  memory.set(KEY,JSON.stringify({version:2,vocab:{edge:{},corner:{}},pictures:{edge:{},corner:{}},ui:{cornerBuffer:'ubl',edgeBuffer:'df',appliedRequests:['custom-id'],custom:'retain'}}));
  const desktop=realm(memory),memo=desktop.readMemo();
  assert.equal(memo.vocab.corner.BP,'bagpipe');assert.equal(memo.vocab.edge.AB,'ab sound');
  assert.equal(memo.pictures.corner.BP.data,'data:image/png;base64,YQ==');
  assert.equal(memo.ui.cornerBuffer,'ubl');assert.equal(memo.ui.edgeBuffer,'df');assert.equal(memo.ui.custom,'retain');
  // The existing compatibility bridge preserves extra applied request IDs.
  assert.deepEqual(memo.ui.appliedRequests,['custom-id','seed-id']);
});
test('Read and choose requests refresh another app tab before any host work, even without storage events',()=>{
  const memory=new Map(),desktop=realm(memory),app=realm(memory,{bridge:false,top:true});
  app.store.choose('corner','BP','ballpoint pen');
  assert.equal(desktop.readMemo().vocab.corner.BP,undefined);
  let observed;desktop.window.addEventListener('message',()=>{observed=desktop.readMemo().vocab.corner.BP;});
  desktop.request();assert.equal(observed,'ballpoint pen');
  app.store.choose('corner','EN','engine');
  desktop.request({data:{channel:CHANNEL,id:'2',action:'choose',pair:'BP',word:'bagpipe'}});
  const next=desktop.readMemo();assert.equal(next.vocab.corner.EN,'engine');next.vocab.corner.BP='bagpipe';
  desktop.localStorage.setItem(KEY,JSON.stringify(next));
  assert.equal(desktop.store.getWord('corner','BP'),'bagpipe');assert.equal(desktop.store.getWord('corner','EN'),'engine');
});
test('Focus, storage and local store changes refresh photos without timestamp churn or UI loss',()=>{
  const memory=new Map(),desktop=realm(memory),app=realm(memory,{bridge:false,top:true});
  const memo=desktop.readMemo();memo.ui={...memo.ui,activeType:'corner',guidePairs:{corner:'EN',edge:'BP'},appliedRequests:['seed-id','own-id']};desktop.localStorage.setItem(KEY,JSON.stringify(memo));
  app.store.choose('corner','EN','enchilada');desktop.fire('focus');assert.equal(desktop.readMemo().vocab.corner.EN,'enchilada');
  app.store.choose('corner','BP','baby penguin');desktop.fire('storage',{key:V3,newValue:memory.get(V3)});assert.equal(desktop.readMemo().vocab.corner.BP,'baby penguin');
  desktop.store.choose('corner','DI','dinosaur');assert.equal(desktop.readMemo().vocab.corner.DI,'dinosaur');
  const before=memory.get(V3),writeCount=desktop.writes.length;
  desktop.fire('focus');desktop.request();desktop.fire('storage',{key:V3,newValue:memory.get(V3)});
  assert.equal(memory.get(V3),before);assert.equal(desktop.writes.length,writeCount);
  assert.deepEqual(desktop.readMemo().ui.appliedRequests,['seed-id','own-id']);assert.equal(desktop.readMemo().ui.guidePairs.corner,'EN');
});
test('Explicit legacy memo writes and algorithm preferences are captured by the existing bridge',()=>{
  const memory=new Map(),desktop=realm(memory),memo=desktop.readMemo();memo.vocab.corner.BP='bagpipe';
  desktop.localStorage.setItem(KEY,JSON.stringify(memo));assert.equal(desktop.store.getWord('corner','BP'),'bagpipe');
  const progress={version:1,buffer:'UFR',pair:'EN',progress:{UFR:{EN:'learning'},UBL:{}},preferred:{UFR:{EN:'route-example'},UBL:{}}};
  desktop.localStorage.setItem('three-style-corner-learning-v1',JSON.stringify(progress));
  assert.deepEqual(plain(desktop.store.get().ui.legacy['three-style-corner-learning-v1']),progress);
  const restored=realm(memory);assert.deepEqual(JSON.parse(restored.localStorage.getItem('three-style-corner-learning-v1')),progress);
});
test('Foreign messages cannot trigger the pre-host refresh',()=>{
  const memory=new Map(),desktop=realm(memory),app=realm(memory,{bridge:false,top:true});app.store.choose('corner','EN','envelope');
  for(const extra of [{source:{}},{origin:'https://example.org'},{data:{channel:CHANNEL,id:'1',action:'erase',pair:'EN'}},{data:{channel:CHANNEL,id:'1',action:'read',pair:'ZZ'}}])desktop.request(extra);
  assert.equal(desktop.readMemo().vocab.corner.EN,undefined);
  desktop.window.parent.location=new URL('https://justinsuo.github.io/speffz-pocket/other.html');desktop.request();assert.equal(desktop.readMemo().vocab.corner.EN,undefined);
});
test('Malformed public snapshots preserve the existing memo; file guides do not install the adapter',()=>{
  const memory=new Map(),desktop=realm(memory);desktop.store.choose('corner','BP','bagpipe');const before=memory.get(KEY);memory.set(V3,'{broken');desktop.fire('focus');
  assert.equal(memory.get(KEY),before);assert(desktop.warnings.some(x=>x.includes('Desktop memo refresh')));
  const fileMemory=new Map(),file=realm(fileMemory,{url:'file:///desktop/m2-edge-guide.html#memo-bridge',parentURL:'file:///desktop/3style-corner-guide.html'}),app=realm(fileMemory,{bridge:false,top:true});
  app.store.choose('corner','EN','engine');file.fire('focus');file.request();assert.equal(file.readMemo().vocab.corner.EN,undefined);
});
test('100-character custom words round-trip through public and memo stores;101 rejects',()=>{
  const memory=new Map(),desktop=realm(memory);desktop.store.choose('corner','EN','a'.repeat(100));assert.equal(desktop.readMemo().vocab.corner.EN.length,100);
  assert.throws(()=>desktop.store.choose('corner','EN','a'.repeat(101)),/100/);
});
test('An early-loaded cube model adopts hydrated appearance and same-page backup changes',()=>{
  const appearance='three-style-cube-appearance-v1',memory=new Map(),app=realm(memory,{bridge:false,top:true});
  app.store.update(state=>{state.ui.legacy={ [appearance]:{version:1,style:'pastel'} };});
  memory.set(appearance,JSON.stringify({version:1,style:'classic'}));
  const before=memory.get(V3),guide=realm(memory,{modelFirst:true});
  assert.equal(guide.initialAppearance,'classic','Reproduce model-before-store script order');
  assert.equal(JSON.parse(memory.get(appearance)).style,'pastel','Bridge hydrates the current store');
  assert.equal(guide.window.CubeLab.appearance.get(),'pastel','Already-loaded model must refresh too');
  assert.equal(memory.get(V3),before,'Hydration must not restamp saved data');
  guide.store.importObject({version:2,vocab:{corner:{},edge:{}},ui:{legacy:{[appearance]:{version:1,style:'white'}}}});
  assert.equal(guide.window.CubeLab.appearance.get(),'white','cube:state applies same-page imported preferences');
  guide.window.CubeLab.appearance.set('stickerless');
  assert.equal(guide.store.get().ui.legacy[appearance].style,'stickerless');
  assert.equal(JSON.parse(memory.get(appearance)).style,'stickerless');
});
console.log('PASS:',count,'hosted desktop store bridge groups.');
