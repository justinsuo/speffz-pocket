/* Validate the archive boundary and the public progress GET without publishing. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {repositoryFiles,checkProgressRead}=require('./test-pages-package.cjs');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'cube-repository-audit-'));
const put=(name,text)=>{const dest=path.join(root,name);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,text);};
const manifest=names=>put('repository-files.json',JSON.stringify([...names,'repository-files.json'].sort()));
try{
 put('README.md','Public learning project.');put('progress/example.json','{"format":"example"}');
 manifest(['README.md','progress/example.json']);assert.equal(repositoryFiles(root).names.length,3);
 console.log('PASS public documentation and explicitly listed progress snapshots');
 for(const invalid of ['../outside.txt','source/../../outside.txt','source//file.txt','source/./file.txt','source\\file.txt','secrets.txt','source/.env','source/node_modules/config.json']){
  manifest([invalid]);assert.throws(()=>repositoryFiles(root),/Unsafe|Unexpected|Private/);
 }
 put('repository-files.json',JSON.stringify(['repository-files.json','README.md']));assert.throws(()=>repositoryFiles(root),/sorted/);
 put('repository-files.json',JSON.stringify(['README.md','README.md','repository-files.json']));assert.throws(()=>repositoryFiles(root),/sorted/);
 console.log('PASS unsafe, unlisted, non-normalized, duplicate and unsorted archive paths rejected');
 manifest(['README.md']);fs.rmSync(path.join(root,'README.md'));put('source/real.md','Source');fs.symlinkSync(path.join(root,'source/real.md'),path.join(root,'README.md'));assert.throws(()=>repositoryFiles(root),/symlink/);fs.rmSync(path.join(root,'README.md'));put('README.md','Restored');
 put('source/secret.md','gh'+'p_'+'a'.repeat(36));manifest(['source/secret.md']);assert.throws(()=>repositoryFiles(root),/Credential/);
 put('source/secret.md',String.fromCharCode(47)+'Users'+String.fromCharCode(47)+'example'+String.fromCharCode(47)+'private.txt');assert.throws(()=>repositoryFiles(root),/Private absolute/);
 put('source/secret.md','Guard example: /\\b(?:ghp_|github_pat_)[A-Za-z0-9_]{12,}/');assert.equal(repositoryFiles(root).names.length,2);
 console.log('PASS symlinks, actual credentials and personal absolute paths rejected; test guard code permitted');
 put('source/large.bin','');const handle=fs.openSync(path.join(root,'source/large.bin'),'r+');fs.ftruncateSync(handle,100*1024*1024);fs.closeSync(handle);manifest(['source/large.bin']);assert.throws(()=>repositoryFiles(root),/file limit/);
 console.log('PASS GitHub per-file size limit checked before reading content');
 const endpoint='https://raw.githubusercontent.com/justinsuo/speffz-pocket/main/progress/latest.json';
 const valid="const SNAPSHOT_URL='"+endpoint+"'; fetch(SNAPSHOT_URL + '?updated=' + Date.now(), {method:'GET',credentials:'omit',cache:'no-store',signal:controller.signal});";
 checkProgressRead(valid);checkProgressRead(valid.replace(" + '?updated=' + Date.now()",''));
 for(const invalid of [valid.replace(endpoint,endpoint.replace('justinsuo','someone-else')),valid.replace("method:'GET'","method:'POST'"),valid.replace("credentials:'omit'","credentials:'include'"),valid.replace("cache:'no-store'","body:'data'"),valid+"fetch('/another');",valid.replace('fetch(SNAPSHOT_URL',"fetch('https://example.com'" )])assert.throws(()=>checkProgressRead(invalid));
 console.log('PASS only the fixed unauthenticated GitHub snapshot GET is allowed');
}finally{fs.rmSync(root,{recursive:true,force:true});}
