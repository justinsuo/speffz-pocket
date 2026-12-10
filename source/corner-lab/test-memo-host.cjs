const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const root=require('path').resolve(__dirname,'..'),html=fs.readFileSync(root+'/m2-edge-guide.html','utf8'),script=fs.readFileSync(root+'/corner-lab-assets/memo-host.js','utf8');
const embedded=id=>JSON.parse(html.match(new RegExp('<script(?=[^>]*id="'+id+'")[^>]*>([\\s\\S]*?)<\\/script>'))[1]);
const bank=embedded('memo-pair-data'),corner=embedded('memo-corner-data'),photos=embedded('memo-photo-data');
const requestedChoices=JSON.parse(html.match(/const requestedChoices=(\[[^\n]+\]);/)[1]);
const code=html.slice(html.indexOf('  function validChoices('),html.indexOf('  try{\n    const raw=localStorage.getItem(key)'));
const normal=word=>word.trim().replace(/\s+/g,' ').toLocaleLowerCase();
const owners=Object.fromEntries(Object.entries(corner).flatMap(([pair,opts])=>opts.map(x=>[normal(x.word),pair])));
const decoder=vm.runInNewContext(code+';decode',{bank,MAX_PICTURE_DATA:60000000,pictureBytes:sets=>Object.values(sets.edge).concat(Object.values(sets.corner)).reduce((n,p)=>n+p.data.length,0)});
const conflict=(pair,word,source)=>{const owner=owners[normal(word)];return owner&&owner!==pair?'Reserved for '+owner:Object.entries(source).some(([p,w])=>p!==pair&&normal(w)===normal(word))?'Duplicate image':'';};
const key='m2-guide-memo-v2',legacyKey='m2-guide-memo-v1';
const fresh=()=>({version:2,vocab:{edge:{AB:'edge sound'},corner:{BQ:'my own barbecue',BP:'bagpipe'}},pictures:{edge:{},corner:{}},ui:{appliedRequests:['keep-this-id'],guidePairs:{edge:'AB',corner:'BQ'},lessonKey:'B:0',arbitrary:{keep:true}}});
function harness(saved=fresh(),hash='#memo-bridge',options={}){
 const map=new Map();if(saved)map.set(key,typeof saved==='string'?saved:JSON.stringify(saved));const replies=[],events={},changes=[];let writes=0,fail=options.fail||false;
 const parent={location:{href:'file:///cube/3style-corner-guide.html#build-your-commutator'},postMessage:data=>replies.push(data)};
 const win={parent,location:{hash,protocol:'file:',origin:'null'},localStorage:{getItem:k=>map.get(k)??null,setItem:(k,v)=>{if(fail)throw Error('Quota');writes++;map.set(k,v);}},addEventListener:(k,fn)=>(events[k]??=[]).push(fn)};
 const doc={baseURI:'file:///cube/m2-edge-guide.html#memo-bridge',referrer:'',documentElement:{classList:{add(){}}}};
 vm.runInNewContext(script,{window:win,document:doc,URL,console});
 win.DesktopCornerMemoHost.install({key,legacyKey,bank,decode:decoder,normalize:normal,photos,optionsFor:(pair,type)=>corner[pair],requestedChoices:options.requestedChoices||requestedChoices.map(item=>({...item,applyInBridge:false})),conflict,onChange:(s,external)=>changes.push({s,external})});
 let sequence=0;
 return {map,replies,events,win,parent,changes,writeCount:()=>writes,setFail:v=>fail=v,request:(action,pair,rest={},eventRest={})=>{
   const id=++sequence;for(const handler of events.message||[])handler({source:parent,origin:'null',data:{channel:'desktop-corner-memo-v1',id,action,pair,...rest},...eventRest});
   return replies.find(x=>x.id===id);
 }};
}
let h=harness();assert.equal(h.replies[0].event,'ready');assert.equal(h.writeCount(),0);
let reply=h.request('read','BP');assert.equal(reply.ok,true);assert.equal(reply.data.word,'bagpipe');assert.match(reply.data.photo.src,/^file:\/\/\/cube\/memo-assets\//);assert.equal(reply.data.options.length,6);
assert.equal(h.request('read','AA').data.word,'');assert.equal(h.request('read','AA').data.photo,null);assert.equal(h.writeCount(),0);
assert.equal(h.request('choose','DA',{word:'dinosaur'}).ok,false);assert.equal(h.writeCount(),0);
let before=JSON.parse(h.map.get(key));before.vocab.corner.JK='my card';before.ui.another='newest';h.map.set(key,JSON.stringify(before));
reply=h.request('choose','BP',{word:'baby penguin'});assert.equal(reply.ok,true);let after=JSON.parse(h.map.get(key));assert.equal(after.vocab.corner.JK,'my card');assert.equal(after.vocab.corner.BQ,'my own barbecue');assert.equal(after.vocab.edge.AB,'edge sound');assert.deepEqual(after.ui,before.ui);
const image='data:image/png;base64,YQ==';reply=h.request('choose','BP',{word:'my penguin',image});assert.equal(reply.data.photo.src,image);assert.equal(h.request('choose','BP',{word:'my penguin'}).data.photo.src,image);
reply=h.request('choose','BP',{word:'my new imaginary penguin'});assert.equal(reply.ok,true);assert.equal(reply.data.photo,null);assert.equal(reply.data.word,'my new imaginary penguin');assert.equal(JSON.parse(h.map.get(key)).pictures.corner.BP,undefined);
const snapshot=h.map.get(key);assert.equal(h.request('choose','BP',{word:'invalid image',image:'https://arbitrary.example/image.png'}).ok,false);assert.equal(h.map.get(key),snapshot);
assert.equal(h.request('choose','BP',{word:'my card'}).ok,false);assert.equal(h.request('choose','ZZ',{word:'abc'}).ok,false);
assert.equal(h.request('choose','BP',{word:'a'.repeat(100)}).ok,true);assert.equal(h.request('choose','BP',{word:'a'.repeat(101)}).ok,false);
assert.equal(h.request('read','BP',{}, {source:{postMessage(){throw Error('wrong recipient');}}}),undefined);assert.equal(h.request('read','BP',{}, {origin:'https://evil.example'}),undefined);
h.setFail(true);const stored=h.map.get(key);assert.equal(h.request('choose','BP',{word:'should not save'}).ok,false);assert.equal(h.map.get(key),stored);
h=harness(null);assert.equal(h.request('read','BQ').data.word,'');assert.equal(h.writeCount(),0);h.map.set(legacyKey,JSON.stringify({version:1,choices:{BP:'bagpipe'}}));assert.equal(h.request('read','BP').data.word,'bagpipe');assert.equal(h.writeCount(),0);assert.equal(h.request('choose','BP',{word:'baby penguin'}).ok,true);assert.equal(JSON.parse(h.map.get(key)).vocab.edge.BP,'bagpipe');
h=harness(fresh(),'#memo-picker');assert.equal(h.events.message,undefined);assert.equal(h.replies.length,0);const updated=fresh();updated.vocab.corner.BP='baby penguin';h.map.set(key,JSON.stringify(updated));h.events.focus[0]();assert.equal(h.changes[0].s.vocab.corner.BP,'baby penguin');assert.equal(h.changes[0].external,true);assert.equal(h.writeCount(),0);
h=harness();h.parent.location.href='file:///cube/unrelated.html';assert.equal(h.request('read','BP'),undefined);
h=harness(fresh(),'#memo-picker');
const local=fresh();local.vocab.edge.AB='new edge sound';local.vocab.corner.BP='baby penguin';
const remote=fresh();remote.vocab.corner.JK='new remote jack';remote.vocab.corner.BQ='new remote barbecue';remote.ui.appliedRequests.push('new-remote-id');remote.ui.externalMetadata='keep';h.map.set(key,JSON.stringify(remote));
h.win.DesktopCornerMemoHost.save(local);const merged=JSON.parse(h.map.get(key));
assert.equal(merged.vocab.corner.JK,'new remote jack');assert.equal(merged.vocab.corner.BQ,'new remote barbecue');assert.equal(merged.vocab.corner.BP,'baby penguin');assert.equal(merged.vocab.edge.AB,'new edge sound');assert.equal(merged.ui.externalMetadata,'keep');assert.deepEqual(merged.ui.appliedRequests,['keep-this-id','new-remote-id']);
const deletion=JSON.parse(h.map.get(key));delete deletion.vocab.corner.BP;h.win.DesktopCornerMemoHost.save(deletion);assert.equal(JSON.parse(h.map.get(key)).vocab.corner.BP,undefined);
h=harness(null);assert.equal(h.request('choose','UK',{word:'my rainy kingdom'}).ok,true);
const chosenBeforeNormal=JSON.parse(h.map.get(key));assert.deepEqual(Object.keys(chosenBeforeNormal.vocab.corner),['UK']);
assert.deepEqual(chosenBeforeNormal.ui.appliedRequests,requestedChoices.filter(x=>x.pair==='UK').map(x=>x.id));
for(const item of requestedChoices){if(!chosenBeforeNormal.ui.appliedRequests.includes(item.id)){chosenBeforeNormal.vocab.corner[item.pair]=item.word;chosenBeforeNormal.ui.appliedRequests.push(item.id);}}
assert.equal(chosenBeforeNormal.vocab.corner.UK,'my rainy kingdom');
h=harness(null);assert.equal(h.request('choose','FN',{word:'my football net'}).ok,true);assert.deepEqual(JSON.parse(h.map.get(key)).ui.appliedRequests,requestedChoices.filter(x=>x.pair==='FN').map(x=>x.id));
const dvRequest=requestedChoices.find(item=>item.id==='dv-dva-2026-12-09');
const uaRequest=requestedChoices.find(item=>item.id==='ua-united-airlines-2026-12-09');
assert.equal(dvRequest.applyInBridge,true);assert.equal(uaRequest.applyInBridge,true);
assert.deepEqual(requestedChoices.filter(item=>item.applyInBridge===true).map(item=>item.id),[dvRequest.id,uaRequest.id],'only explicit D.Va and United Airlines requests migrate automatically');
const dvSaved=fresh();dvSaved.vocab.corner.DV='diver';dvSaved.pictures.corner.DV={word:'diver',data:image};dvSaved.pictures.corner.BP={word:'bagpipe',data:image};
h=harness(dvSaved,'#memo-bridge',{requestedChoices});
let dvAfter=JSON.parse(h.map.get(key));assert.equal(h.writeCount(),1);assert.equal(dvAfter.vocab.corner.DV,'D.Va');assert.equal(dvAfter.pictures.corner.DV,undefined);
assert.deepEqual(dvAfter.pictures.corner.BP,dvSaved.pictures.corner.BP);assert.deepEqual(dvAfter.vocab.edge,dvSaved.vocab.edge);assert.equal(dvAfter.vocab.corner.BQ,'my own barbecue');
assert.deepEqual(dvAfter.ui,{...dvSaved.ui,appliedRequests:[...dvSaved.ui.appliedRequests,dvRequest.id,uaRequest.id]});assert.equal(h.request('read','DV').data.word,'D.Va');
assert.match(h.request('read','DV').data.photo.src,/corner-dv-dva\.png$/);
assert.equal(h.request('read','UA').data.word,'United Airlines');
assert(h.request('read','UA').data.options.some(option=>option.word==='United Airlines'&&option.photo),'United Airlines has a pictured UA option');
assert.equal(h.request('read','UA').data.photo.src,new URL(photos['united airlines'].src,'file:///cube/m2-edge-guide.html').href);
// A normal save following installation uses the migrated baseline, retaining a
// newer independent pair edit instead of restoring the pre-migration snapshot.
const dvLocal=JSON.parse(h.map.get(key));dvLocal.vocab.edge.AB='changed sound';const dvRemote=JSON.parse(h.map.get(key));dvRemote.vocab.corner.BP='new remote bagpipe';delete dvRemote.pictures.corner.BP;h.map.set(key,JSON.stringify(dvRemote));
h.win.DesktopCornerMemoHost.save(dvLocal);assert.equal(JSON.parse(h.map.get(key)).vocab.corner.BP,'new remote bagpipe');
assert.equal(h.request('choose','DV',{word:'my diving helmet',image}).ok,true);
assert.equal(h.request('choose','UA',{word:'my universe antenna',image}).ok,true);
const reselected=JSON.parse(h.map.get(key));h=harness(reselected,'#memo-bridge',{requestedChoices});assert.equal(h.writeCount(),0);assert.equal(h.request('read','DV').data.word,'my diving helmet');assert.equal(h.request('read','DV').data.photo.src,image);assert.equal(h.request('read','UA').data.word,'my universe antenna');assert.equal(h.request('read','UA').data.photo.src,image);
const matching=fresh();matching.vocab.corner.DV='D.Va';matching.pictures.corner.DV={word:'D.Va',data:image};h=harness(matching,'#memo-bridge',{requestedChoices});assert.equal(h.request('read','DV').data.photo.src,image);
for(const [saved,options] of [[dvSaved,{fail:true}],['{broken',{}]]){h=harness(saved,'#memo-bridge',{...options,requestedChoices});assert.equal(h.writeCount(),0);assert.equal(h.map.get(key),typeof saved==='string'?saved:JSON.stringify(saved));}
h=harness(dvSaved,'#memo-picker',{requestedChoices});assert.equal(h.writeCount(),0);assert.equal(JSON.parse(h.map.get(key)).vocab.corner.DV,'diver');
console.log('PASS: authoritative desktop reads; stale-record preservation; unchanged UI/edge data; reserved and duplicate words; custom images and pending words; validation and quota failure; v1 read/migration; empty store; permitted parent checks; focus refresh; one-time D.Va / United Airlines bridge migrations and later rechoices.');
