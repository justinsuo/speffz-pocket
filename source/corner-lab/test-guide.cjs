// Run with CORNER_QA_DOM pointing to an installed linkedom package.
const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
const {parseHTML}=require(process.env.CORNER_QA_DOM||'linkedom');
const root=path.resolve(__dirname,'../desktop');
const html=fs.readFileSync(path.join(root,'3style-corner-guide.html'),'utf8');
function mount(saved={}){
 const dom=parseHTML(html),document=dom.document,selectProto=dom.window.HTMLSelectElement.prototype;
 Object.defineProperty(selectProto,'value',{configurable:true,get(){const opts=[...this.querySelectorAll('option')],o=opts.find(x=>x.hasAttribute('selected'))||opts[0];return o?.getAttribute('value')??o?.textContent??'';},set(value){for(const o of this.querySelectorAll('option'))o.toggleAttribute('selected',(o.getAttribute('value')??o.textContent)===String(value));}});
 dom.window.HTMLElement.prototype.scrollIntoView=function(){};
 const storage=new Map(Object.entries(saved)),memo=new Map(),memoOptions=new Map(),window={matchMedia:()=>({matches:true}),CornerMemoUI:{show:(container,pair,options)=>{memo.set(container,pair);memoOptions.set(container,options);},clear:container=>{memo.delete(container);memoOptions.delete(container);}}},context={window,document,console,Blob,URL,localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},requestAnimationFrame:fn=>setImmediate(()=>fn(performance.now())),setTimeout:fn=>setImmediate(fn)};
 vm.createContext(context);
 for(const file of ['cases-data.js','examples-data.js','cube-visual.js','front-face-primer.js','notation.js','sticker-travel.js','guide.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,file),'utf8'),context,{filename:file});
 const el=id=>document.getElementById(id),fire=(id,event='click')=>{const n=typeof id==='string'?el(id):id;return n.dispatchEvent(new dom.window.Event(event,{bubbles:true,cancelable:true}));};
 return{document,window,storage,memo,memoOptions,el,fire,async flush(){for(let i=0;i<120;i++)await new Promise(setImmediate);}};
}
(async()=>{
 const t=mount(),{el,fire,window}=t,debug=window.CornerGuideDebug;
 assert.equal(window.FrontFacePrimerDebug.getState().address,'FDR');assert.equal(el('ff-squares').children.length,9);assert(!el('address-explorer').hasAttribute('open'));
 fire('ff-turn');await t.flush();assert.equal(window.FrontFacePrimerDebug.getState().address,'FDL');assert.equal(el('ff-turn').textContent,'Undo F');fire('ff-turn');await t.flush();assert.equal(window.FrontFacePrimerDebug.getState().address,'FDR');
 assert.equal(debug.getState().pair,'BP');assert.equal(t.memo.get('cm-target-card'),'BP');assert.equal(t.memo.get('cm-player-card'),'BP');assert(el('cm-player-card').closest('.net-area'),'The Section02 picture must sit beside the animated cube');assert.equal(t.memoOptions.get('cm-player-card').compact,false);assert.match(t.memoOptions.get('cm-player-card').context,/^Buffer C · UFR/);assert.equal(el('case-grid').querySelectorAll('button').length,378);assert.equal(el('family-cards').children.length,8);assert.equal(el('nt-first').textContent+el('nt-rest').textContent,'FDR');
 el('nt-address-input').value='UDB';fire('nt-address-form','submit');assert.match(el('nt-address-message').textContent,/opposite/);
 el('nt-address-input').value='FRD';fire('nt-address-form','submit');assert.equal(el('nt-letter').textContent,'K');
 fire('hint-insertion');fire('preview-insertion');assert.equal(debug.getState().kind,'partial');assert.equal(debug.getState().moves.join(' '),"R' D' R");assert(el('start-mode').options[1].disabled);assert.match(el('construction').textContent,/one ingredient/);assert.match(el('phase-explanation').textContent,/not a complete commutator/);
 fire('return-case');fire('reveal-construction');fire('candidate-form','submit');assert.equal(debug.getState().kind,'candidate');assert.match(el('builder-feedback').textContent,/Yes/);assert(!el('start-mode').options[1].disabled);fire('finish');assert.match(el('player-status').textContent,/Exact three-cycle complete/);
 fire('return-case');fire('bad-example');assert(el('start-mode').options[1].disabled);assert.equal(el('start-mode').value,'effect');fire('finish');assert.match(el('player-status').textContent,/does not make the requested cycle/);assert.match(el('phase-explanation').textContent,/fails/);
 fire('return-case');el('candidate-a').value='R';el('candidate-b').value='R';fire('candidate-form','submit');fire('finish');assert.match(el('player-status').textContent,/does not make the requested cycle/);fire('return-case');el('start-mode').value='solve';fire('start-mode','change');fire('finish');assert.match(el('player-status').textContent,/All pieces solved/);assert.match(el('locations').textContent,/home sticker/);
 el('pair-input').value='BN';fire('pair-form','submit');assert.match(el('case-error').textContent,/same corner/);assert.equal(debug.getState().pair,'BP');assert.equal(t.memo.get('cm-target-card'),'BP');assert.equal(t.memo.get('cm-player-card'),'BP');
 el('pair-input').value='PB';fire('pair-form','submit');assert.equal(debug.getState().pair,'PB');assert.equal(t.memo.get('cm-target-card'),'PB');assert.equal(t.memo.get('cm-player-card'),'PB');fire('inverse-pair');assert.equal(debug.getState().pair,'BP');assert.equal(t.memo.get('cm-player-card'),'BP');
 fire('mark-learning');assert.equal(el('mark-learning').getAttribute('aria-pressed'),'true');
 const backup=mount(Object.fromEntries(t.storage));assert.equal(backup.el('mark-learning').getAttribute('aria-pressed'),'true');
 el('buffer').value='UBL';fire('buffer','change');assert.equal(el('case-grid').querySelectorAll('button').length,378);assert.equal(debug.getState().buffer,'UBL');
 // Family algorithms use their own UBR reference, not the selected UBL buffer.
 for(const family of window.CORNER_EXAMPLES.families){delete family.pair;if(family.derivedAlternative)delete family.derivedAlternative.pair;}
 const familyButtons=[...el('family-cards').querySelectorAll('button')];for(const b of familyButtons){fire(b);assert(debug.getState().kind.startsWith('family'));assert.equal(t.memo.get('cm-player-card'),debug.getState().tracked.slice(1).map(label=>Object.keys(window.CORNER_CASES.stickers).find(k=>window.CORNER_CASES.stickers[k].label===label)).join(''),'Family photo follows its own ordered targets');assert.match(t.memoOptions.get('cm-player-card').context,/^Example reference B · UBR/);assert.equal(t.memoOptions.get('cm-player-card').compact,false);assert.equal(debug.getState().buffer,'UBL');fire('finish');assert(!el('player-status').classList.contains('bad'));}
 fire(t.document.querySelector('[data-lesson="tutorial-u2"]'));assert.equal(t.memo.get('cm-player-card'),'PC');assert.equal(t.memo.get('cm-target-card'),'PC');
 fire('return-case');fire('reset');fire('play');fire('play');await t.flush();assert.equal(debug.getState().step,0,'Pausing an in-flight move must not advance stale state');fire('play');await t.flush();assert.equal(debug.getState().step,debug.getState().moves.length,'Playback reaches the end');fire('play');await t.flush();assert.equal(debug.getState().step,debug.getState().moves.length,'Replay also reaches the end');
 fire('reset');fire('phase');await t.flush();assert(debug.getState().step>0);assert(debug.getState().step<=debug.getState().moves.length);
 fs.writeFileSync(path.join(require('os').tmpdir(),'qa-cube.svg'),el('cube').outerHTML);fs.writeFileSync(path.join(require('os').tmpdir(),'qa-net.svg'),el('net').outerHTML);fs.writeFileSync(path.join(require('os').tmpdir(),'qa-notation.svg'),el('nt-corner').outerHTML);
 console.log('PASS: notation,378-case grids,bothbuffers,valid/invalid candidates,one-block previews,phase stepping,play/pause/replay,inverse scrambles,16familyroutes,persistence,andphotosbesidethecube.');
})().catch(e=>{console.error(e);process.exitCode=1;});
