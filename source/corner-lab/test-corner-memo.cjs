// CORNER_QA_DOM=/path/to/linkedom node corner-lab-assets/test-corner-memo.cjs
'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const {parseHTML}=require(process.env.CORNER_QA_DOM||'linkedom');
const source=fs.readFileSync(path.join(__dirname,'corner-memo.js'),'utf8');
const channel='desktop-corner-memo-v1',clone=x=>JSON.parse(JSON.stringify(x));
const atlas={src:'file:///memo-assets/atlas.png',columns:5,rows:5,index:6};
const upload='data:image/png;base64,aW1hZ2U=';
const initial={
 BP:{pair:'BP',word:'backpack',photo:atlas,options:[{word:'backpack',photo:atlas},{word:'bagpipe',photo:{src:'file:///memo-assets/bagpipe.png',columns:1,rows:1,index:0}}],count:2,storageOK:true},
 PB:{pair:'PB',word:'paintbrush',photo:{src:upload,columns:1,rows:1,index:0},options:[{word:'paintbrush',photo:atlas}],count:2,storageOK:true},
 QD:{pair:'QD',word:'',photo:null,options:[{word:'queen duck',photo:atlas}],count:2,storageOK:true}
};
function mount({auto=true,manualFiles=false}={}){
 const dom=parseHTML('<!doctype html><html><body><div id="one"></div><div id="two"></div><div id="three"></div></body></html>');
 const document=dom.document,listeners={},timers=new Map(),requests=[],readers=[],state=clone(initial);let timerId=0;
 const window={addEventListener(type,fn){(listeners[type]??=[]).push(fn);}};
 const emit=(type,event={})=>(listeners[type]||[]).forEach(fn=>fn(event));
 let host;
 function respond(message,data=state[message.pair],source=host){emit('message',{source,data:{channel,id:message.id,ok:true,data:clone(data)}});}
 function handle(message){
   if(message.action==='choose'){
     if(message.word==='dinosaur'){emit('message',{source:host,data:{channel,id:message.id,ok:false,error:'This picture belongs only to DI.'}});return;}
     const old=state[message.pair],option=old.options.find(o=>o.word===message.word);
     old.photo=message.image?{src:message.image,columns:1,rows:1,index:0}:option?.photo||(old.word===message.word?old.photo:null);
     old.word=message.word;
   }
   respond(message);
 }
 host={postMessage(message){requests.push(clone(message));if(auto)queueMicrotask(()=>handle(message));}};
 const create=document.createElement.bind(document);
 document.createElement=function(tag){const node=create(tag);if(tag==='iframe')Object.defineProperty(node,'contentWindow',{value:host});if(tag==='dialog'){node.showModal=function(){this.open=true;};node.close=function(){this.open=false;};}return node;};
 class FileReader{readAsDataURL(file){this.result=file.data;readers.push(this);if(!manualFiles)queueMicrotask(()=>this.onload());}}
 const context={window,document,FileReader,console,Map,Set,Promise,setTimeout(fn){timers.set(++timerId,fn);return timerId;},clearTimeout(id){timers.delete(id);}};
 vm.runInNewContext(source,context,{filename:'corner-memo.js'});
 document.dispatchEvent(new dom.window.Event('DOMContentLoaded'));
 emit('message',{source:host,data:{channel,event:'ready'}});
 const el=id=>document.getElementById(id),fire=(n,type='click')=>(typeof n==='string'?el(n):n).dispatchEvent(new dom.window.Event(type,{bubbles:true,cancelable:true}));
 return{document,window,ui:window.CornerMemoUI,requests,readers,state,host,emit,respond,handle,timers,el,fire,async flush(){for(let n=0;n<8;n++)await Promise.resolve();}};
}
async function run(){
 {
  const t=mount();t.ui.show('one','BP');t.ui.show('two','PB');await t.flush();
  assert.match(t.el('one').textContent,/BP · B → P/);assert.match(t.el('two').textContent,/paintbrush/);
  const sprite=t.el('one').querySelector('img');assert.equal(sprite.style.width,'500%');assert.equal(sprite.style.height,'500%');assert.equal(sprite.style.left,'-100%');assert.equal(sprite.style.top,'-100%');assert.equal(sprite.alt,'backpack');
  const uploaded=t.el('two').querySelector('img');assert.equal(uploaded.src,upload);assert(!uploaded.classList.contains('cm-sprite'));
  const requests=t.requests.length;t.ui.show('one','BP');assert.strictEqual(t.el('one').querySelector('img'),sprite);assert.equal(t.requests.length,requests,'Animation renders must not re-fetch or replace the card');
  t.ui.clear('one','Read the second letter first.');assert(!t.el('one').dataset.memoPair);assert.equal(t.el('one').querySelector('img'),null);assert(!/BP|backpack/.test(t.el('one').textContent));
 }
 {
  const t=mount();t.ui.show('one','BP');t.ui.show('two','BP',{compact:true});t.ui.show('three','PB');await t.flush();
  t.fire(t.el('one').querySelector('button'));await t.flush();
  assert(t.el('cm-picker').open);assert.equal(t.el('cm-picker-options').querySelectorAll('img').length,2,'Every option has its picture');
  t.fire(t.el('cm-picker-options').querySelectorAll('button')[1]);await t.flush();
  assert(!t.el('cm-picker').open);assert.equal(t.state.BP.word,'bagpipe');
  for(const id of ['one','two'])assert.equal(t.el(id).querySelector('.cm-word').textContent,'bagpipe');
  assert.equal(t.el('three').querySelector('.cm-word').textContent,'paintbrush','Reverse pair remains independent');
  await t.ui.open('BP');assert.equal(t.el('cm-custom-word').value,'bagpipe','Reopening shows saved selection');
  t.el('cm-custom-word').value='dinosaur';t.fire('cm-custom-form','submit');await t.flush();
  assert.match(t.el('cm-picker-status').textContent,/belongs only to DI/);assert.equal(t.state.BP.word,'bagpipe');assert(t.el('cm-picker').open);
  assert(!t.el('cm-custom-word').disabled,'Validation errors leave controls usable');
 }
 {
  const t=mount();t.ui.show('one','QD');await t.flush();assert.match(t.el('one').textContent,/Choose an image/);
  await t.ui.open('QD');t.el('cm-custom-word').value='quiet dinosaur';t.fire('cm-custom-form','submit');await t.flush();
  assert.equal(t.state.QD.word,'quiet dinosaur');assert.equal(t.state.QD.photo,null);assert.match(t.el('one').textContent,/still needs a picture/);
  const choice=t.requests.find(r=>r.action==='choose');assert(!Object.hasOwn(choice,'image'),'Word-only save must not fabricate an image');
  await t.ui.open('QD');const input=t.el('cm-custom-photo');Object.defineProperty(input,'files',{value:[{type:'image/png',size:15,data:upload}],configurable:true});t.fire(input,'change');await t.flush();
  assert.equal(t.el('cm-upload-preview').querySelector('img').src,upload);t.fire('cm-custom-form','submit');await t.flush();assert.equal(t.state.QD.photo.src,upload);assert.equal(t.el('one').querySelector('img').src,upload);
  await t.ui.open('QD');Object.defineProperty(input,'files',{value:[{type:'text/html',size:15,data:'bad'}],configurable:true});t.fire(input,'change');await t.flush();assert.match(t.el('cm-picker-status').textContent,/PNG, JPEG, or WebP/);
 }
 {
  const t=mount();t.ui.show('one','QD');t.ui.show('two','QD',{compact:true});await t.flush();
  assert.equal(t.el('one').querySelector('img').alt,'queen duck','An unsaved pair displays its pictured suggestion');
  assert.match(t.el('one').textContent,/Suggested image · not saved/);
  assert.equal(t.state.QD.word,'');assert.equal(t.requests.filter(r=>r.action==='choose').length,0,'Showing suggestions never saves a choice');
  const use=[...t.el('one').querySelectorAll('button')].find(b=>b.textContent==='Use queen duck');assert(use,'Suggested image has an explicit save action');
  t.fire(use);await t.flush();assert.equal(t.state.QD.word,'queen duck');assert.equal(t.requests.filter(r=>r.action==='choose').length,1);
  for(const id of ['one','two']){assert.equal(t.el(id).querySelector('img').alt,'queen duck');assert.match(t.el(id).textContent,/Your saved image/);assert(!/not saved/.test(t.el(id).textContent));}
 }
 {
  const t=mount();t.state.QD.word='quiet dinosaur';t.ui.show('one','QD');await t.flush();
  assert.match(t.el('one').textContent,/Suggested alternative · not saved/);assert.match(t.el('one').textContent,/Your saved word: quiet dinosaur · still needs a picture/);
  assert.equal(t.el('one').querySelector('img').alt,'queen duck','Alternative photo must never be labeled as the pending custom word');
  assert.equal(t.state.QD.word,'quiet dinosaur');assert.equal(t.state.QD.photo,null);assert.equal(t.requests.filter(r=>r.action==='choose').length,0);
  await t.ui.open('QD');assert.equal(t.el('cm-custom-word').value,'quiet dinosaur','The saved custom word is preserved in the chooser');
  t.fire(t.el('cm-picker').querySelector('.cm-dialog-top button'));
  const use=[...t.el('one').querySelectorAll('button')].find(b=>b.textContent==='Use queen duck instead');assert(use);t.fire(use);await t.flush();
  assert.equal(t.state.QD.word,'queen duck','Only an explicit replacement action changes the pending custom word');
 }
 {
  const t=mount({auto:false});t.ui.show('one','QD');t.respond(t.requests.at(-1));await t.flush();
  const use=[...t.el('one').querySelectorAll('button')].find(b=>b.textContent==='Use queen duck');t.fire(use);
  const request=t.requests.at(-1);assert.equal(request.action,'choose');assert(use.disabled,'Prevent duplicate saves while a suggestion write is pending');
  t.emit('message',{source:t.host,data:{channel,id:request.id,ok:false,error:'Browser storage is full.'}});await t.flush();
  assert.equal(t.state.QD.word,'');assert.equal(t.state.QD.photo,null);assert.match(t.el('one').textContent,/Browser storage is full/);assert(!use.disabled,'A failed save remains retryable');
 }
 {
  const t=mount({manualFiles:true});t.ui.show('one','QD');await t.flush();await t.ui.open('QD');
  const input=t.el('cm-custom-photo'),submit=t.el('cm-custom-form').querySelector('button[type="submit"]');
  const chooseFile=(data,size=15)=>{Object.defineProperty(input,'files',{value:[{type:'image/png',size,data}],configurable:true});t.fire(input,'change');};
  t.el('cm-custom-word').value='quiet deer';chooseFile('data:image/png;base64,QQ==');
  assert(submit.disabled,'Saving is disabled while the selected file is still loading');
  t.fire('cm-custom-form','submit');await t.flush();assert.equal(t.requests.filter(r=>r.action==='choose').length,0);assert.match(t.el('cm-picker-status').textContent,/finish loading/);
  chooseFile('data:image/png;base64,Qg==');t.readers[1].onload();await t.flush();assert(!submit.disabled);assert.equal(t.el('cm-upload-preview').querySelector('img').src,'data:image/png;base64,Qg==');
  t.readers[0].onload();await t.flush();assert.equal(t.el('cm-upload-preview').querySelector('img').src,'data:image/png;base64,Qg==','A late earlier file must not replace the latest selection');
  t.fire('cm-custom-form','submit');await t.flush();assert.equal(t.state.QD.photo.src,'data:image/png;base64,Qg==');
  await t.ui.open('QD');chooseFile('data:image/png;base64,Qw==');t.fire(t.el('cm-picker').querySelector('.cm-dialog-top button'));await t.ui.open('BP');t.readers[2].onload();await t.flush();
  assert.equal(t.el('cm-upload-preview').hidden,true,'Finishing an upload after closing must not leak into the next pair');assert.equal(t.el('cm-custom-word').value,'backpack');assert(!submit.disabled);
  chooseFile('data:image/png;base64,RA==',500*1024+1);await t.flush();assert.match(t.el('cm-picker-status').textContent,/under 500 KB/);assert.equal(t.readers.length,3,'Oversized files are rejected before reading');
 }
 {
  const t=mount({auto:false});t.ui.show('one','BP');const old=t.requests.at(-1);t.ui.show('one','PB');const current=t.requests.at(-1);
  t.respond(current,t.state.PB,{});await t.flush();assert.match(t.el('one').textContent,/Connecting/,'Responses from a different window must be ignored');
  t.respond(current);await t.flush();assert.match(t.el('one').textContent,/paintbrush/);
  t.respond(old);await t.flush();assert.match(t.el('one').textContent,/paintbrush/,'Late previous-pair reads must not paint the new pair');
  t.ui.show('two','QD');const request=t.requests.at(-1);t.timers.get(Number(request.id))?.();await t.flush();
  assert.match(t.el('two').textContent,/Could not connect/);assert.match(t.el('two').textContent,/Retry/);
 }
 {
  const t=mount();t.ui.show('one','BP');await t.flush();t.state.BP.word='custom updated elsewhere';t.state.BP.photo=null;t.emit('focus');await t.flush();assert.match(t.el('one').textContent,/custom updated elsewhere/,'Returning to the guide refreshes memo choices');
 }
 console.log('PASS: corner memo client crops/photos, ordered pairs, stable rendering, shared card updates, unsaved suggestions and explicit replacement, failed suggestion saves, rechoice, duplicate rejection, word-only/upload workflow, asynchronous file races and size limit, stale and foreign responses, timeout recovery, focus refresh.');
}
run().catch(error=>{console.error(error);process.exitCode=1;});
