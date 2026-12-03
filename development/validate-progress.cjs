/* Validate a progress export without touching a browser or repository file. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const ROOT=path.resolve(__dirname,'..');
function validate(file,root=ROOT){
 const raw=fs.readFileSync(file,'utf8');assert(Buffer.byteLength(raw)<=65*1024*1024,'Backup exceeds65MB');
 const value=JSON.parse(raw),allowed=new Set(['format','alphabet','version','vocab','pictures','reviews','ui','updatedAt','stamps','tombstones','exportedAt']);
 assert(Object.keys(value).every(k=>allowed.has(k)),'Unexpected top-level field in snapshot');
 assert.equal(value.format,'speffz-pocket');assert.equal(value.version,3);assert.equal(value.alphabet,'ABCDEFGHIJKLMNOPQRSTUVWX');
 if(value.exportedAt!==undefined)assert(Number.isFinite(Date.parse(value.exportedAt)),'Invalid export date');
 const storage=new Map([['cube-pocket-v3',raw]]),window={localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},CUBE_DATA:{seeds:{edge:{},corner:{}},photos:{}}};
 vm.runInNewContext(fs.readFileSync(path.join(root,'state.js'),'utf8'),{window,console},{filename:'state.js'});
 assert.equal(window.CubeStore.status().saved,true,window.CubeStore.status().message);
 const output=JSON.parse(JSON.stringify(window.CubeStore.exportObject()));
 for(const key of ['vocab','pictures','reviews','ui'])assert.deepEqual(output[key],value[key],key+' did not round-trip');
 return {exportedAt:value.exportedAt||null,cornerChoices:Object.keys(output.vocab.corner).length,edgeChoices:Object.keys(output.vocab.edge).length,customPictures:Object.values(output.pictures).reduce((n,p)=>n+Object.keys(p).length,0),reviews:Object.keys(output.reviews).length,lessonRecords:Object.keys(output.ui.legacy||{}),bytes:Buffer.byteLength(raw)};
}
module.exports={validate};
if(require.main===module)console.log(JSON.stringify(validate(path.resolve(process.argv[2]||path.join(ROOT,'progress/latest.json'))),null,2));
