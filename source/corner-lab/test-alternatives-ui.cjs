// Run with CORNER_QA_DOM pointing to an installed LinkeDOM package.
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const {parseHTML}=require(process.env.CORNER_QA_DOM||'linkedom');
const root=path.resolve(__dirname,'../desktop'),key='three-style-corner-learning-v1';
function mount(saved={}){
  const dom=parseHTML(fs.readFileSync(path.join(root,'3style-corner-guide.html'),'utf8')),document=dom.document;
  Object.defineProperty(dom.window.HTMLSelectElement.prototype,'value',{configurable:true,get(){const options=[...this.querySelectorAll('option')],selected=options.find(n=>n.hasAttribute('selected'))||options[0];return selected?.getAttribute('value')??selected?.textContent??'';},set(value){for(const option of this.querySelectorAll('option'))option.toggleAttribute('selected',(option.getAttribute('value')??option.textContent)===String(value));}});
  dom.window.HTMLElement.prototype.scrollIntoView=function(){};
  const storage=new Map(Object.entries(saved)),exports=[],window={matchMedia:()=>({matches:true})};
  const context={window,document,console,Blob,URL:{createObjectURL(blob){exports.push(blob);return 'blob:qa-export';},revokeObjectURL(){}},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},requestAnimationFrame:fn=>setImmediate(()=>fn(performance.now())),setTimeout:fn=>setImmediate(fn)};
  vm.createContext(context);
  for(const file of ['cases-data.js','alternatives-data.js','examples-data.js','cube-visual.js','front-face-primer.js','notation.js','sticker-travel.js','guide.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,file),'utf8'),context,{filename:file});
  const el=id=>document.getElementById(id),fire=(id,event='click')=>(typeof id==='string'?el(id):id).dispatchEvent(new dom.window.Event(event,{bubbles:true,cancelable:true}));
  return {window,document,storage,exports,el,fire,debug:window.CornerGuideDebug,async flush(){for(let i=0;i<120;i++)await new Promise(setImmediate);}};
}
const plain=value=>JSON.parse(JSON.stringify(value));
const selectRoute=(t,id)=>{t.el('algorithm-choice').value=id;t.fire('algorithm-choice','change');};
async function importBackup(t,data){
  const input=t.el('import-progress');Object.defineProperty(input,'files',{configurable:true,value:[{size:JSON.stringify(data).length,text:async()=>JSON.stringify(data)}]});
  // LinkeDOM clears target after dispatch; browsers retain it for async handlers.
  const event=new t.document.defaultView.Event('change',{bubbles:true,cancelable:true});input.dispatchEvent(event);Object.defineProperty(event,'target',{configurable:true,value:input});await t.flush();
}
(async()=>{
  const t=mount(),{window,debug,el,fire}=t,D=window.CORNER_ALTERNATIVES;
  for(const buffer of ['UFR','UBL']){
    const cases=D.buffers[buffer].cases;assert.equal(Object.keys(cases).length,378);
    for(const[pair,routes]of Object.entries(cases)){
      assert(routes.length>=2,`${buffer}/${pair} needs a genuine choice`);
      assert(routes.some(r=>r.id==='original'),'Original teaching route must remain available by stable ID');
      assert.equal(routes[0].recommended,true);assert.equal(routes.filter(r=>r.recommended).length,1);
      assert.deepEqual(plain(routes.map(r=>r.rank)),routes.map((_,i)=>i+1));
      assert.equal(new Set(routes.map(r=>r.id)).size,routes.length);
      assert.equal(new Set(routes.map(r=>r.simplified.join(' '))).size,routes.length,`${buffer}/${pair} repeats an algorithm`);
    }
  }
  assert.equal(D.version,2);
  assert(!D.buffers.UBL.cases.EN,'EN includes the UBL buffer corner and is not an ordinary UBL case');
  assert(debug.select('UFR','EN',false));const en=D.buffers.UFR.cases.EN,alternate=en.find(r=>r.id==='route-263f1955f668');
  assert(alternate,'Previously saved EN route must retain its stable ID');
  assert.deepEqual(plain(alternate.expanded),['B2','L','B2','L',"F'","L'",'B2','L','F',"L'","L'",'B2'],'Legacy EN route must retain its exact teaching sequence');
  assert.equal(debug.getState().algorithmId,en[0].id);assert.equal(debug.getState().preferredId,null);
  assert(!el('algorithm-save').disabled,'A recommendation is not already a saved choice');
  assert.match(el('algorithm-status').textContent,/not saved a choice/);
  assert.equal(el('algorithm-options').querySelectorAll('.algorithm-preferred').length,0);
  assert.equal(el('algorithm-options').querySelectorAll('.algorithm-recommended').length,1);
  const gridCell=pair=>el('case-grid').querySelector(`[data-pair="${pair}"]`);
  const visibleCards=()=>[...el('algorithm-options').children].filter(n=>n.classList.contains('algorithm-card'));
  assert.equal(visibleCards().length,6,'Long shortlists must not push the case grid out of reach');
  assert(!el('algorithm-options').querySelector('.algorithm-more').open);
  assert.equal(gridCell('EN').dataset.routeId,en[0].id);
  assert.match(el('algorithm-choice').options[0].textContent,/#1.*turns.*setup.*Recommended/);
  assert.match(el('algorithm-order').textContent,/Faces used:/);
  assert.equal(el('algorithm-choice').options.length,en.length);
  assert.equal(el('algorithm-options').querySelectorAll('[data-algorithm-id]').length,en.length);
  assert.match(el('algorithm-count').textContent,/EN/);
  fire('mark-learning');const beforeLearning=plain(JSON.parse(t.storage.get(key)).progress);
  selectRoute(t,alternate.id);
  assert.equal(debug.getState().algorithmId,alternate.id);assert.deepEqual(plain(debug.getState().moves),plain(alternate.expanded));
  assert.notEqual(debug.getState().preferredId,alternate.id,'Trying a route must not silently save a preference');
  assert.equal(gridCell('EN').dataset.routeId,en[0].id,'Previewing cannot change the grid starting route');
  assert.deepEqual(plain(JSON.parse(t.storage.get(key)).progress),beforeLearning,'Route selection must preserve learning progress');
  fire('hint-insertion');fire('hint-interchange');
  const pretty=moves=>moves.map(m=>m.replace("'",'′')).join(' ');
  assert.equal(el('candidate-a').value,pretty(alternate.A));assert.equal(el('candidate-b').value,pretty(alternate.B));assert.equal(el('candidate-setup').value,pretty(alternate.setup));
  fire('algorithm-insertion');assert.equal(debug.getState().kind,'partial');assert.deepEqual(plain(debug.getState().moves),plain([...alternate.setup,...alternate.A]));
  fire('return-case');fire('algorithm-interchange');assert.equal(debug.getState().kind,'partial');assert.deepEqual(plain(debug.getState().moves),plain([...alternate.setup,...alternate.B]));fire('return-case');
  fire('algorithm-full');assert.equal(debug.getState().kind,'case');assert.deepEqual(plain(debug.getState().moves),plain(alternate.expanded));
  el('start-mode').value='effect';fire('start-mode','change');fire('finish');assert.match(el('player-status').textContent,/Exact three-cycle complete/);
  el('start-mode').value='solve';fire('start-mode','change');fire('finish');assert.match(el('player-status').textContent,/All pieces solved/);
  fire('algorithm-save');assert.equal(debug.getState().preferredId,alternate.id);assert.equal(JSON.parse(t.storage.get(key)).preferred.UFR.EN,alternate.id);
  assert.equal(gridCell('EN').dataset.routeId,alternate.id);assert.match(gridCell('EN').getAttribute('aria-label'),/your saved choice/);
  assert(el('algorithm-save').disabled);assert.equal(el('algorithm-options').querySelectorAll('.algorithm-preferred').length,1);
  debug.select('UFR','BP',false);debug.select('UFR','EN',false);assert.equal(debug.getState().algorithmId,alternate.id,'Returning to a pair restores the saved preference');assert.deepEqual(plain(debug.getState().moves),plain(alternate.expanded),'The player must execute the same preferred route shown by the selector');
  const reloaded=mount(Object.fromEntries(t.storage));assert.equal(reloaded.debug.getState().algorithmId,alternate.id);assert.deepEqual(plain(reloaded.debug.getState().moves),plain(alternate.expanded));assert.equal(reloaded.el('mark-learning').getAttribute('aria-pressed'),'true');
  fire('inverse-pair');assert.equal(debug.getState().pair,'NE');assert.equal(debug.getState().algorithmId,alternate.id);assert.equal(debug.getState().preferredId,null,'Trying the inverse must not silently save a reverse pair preference');assert.deepEqual(plain(debug.getState().moves),plain(window.CubeLab.inverse(alternate.expanded)),'Reverse target order must reverse the exact route being compared');debug.select('UFR','EN',false);
  fire('reset');fire('play');selectRoute(t,en[2]?.id||'original');await t.flush();assert.equal(debug.getState().step,0,'Switching routes cancels an in-flight animation');
  const original=el('algorithm-options').querySelector('[data-algorithm-id="original"]');fire(original);assert.equal(debug.getState().algorithmId,'original');
  const ufrBP=D.buffers.UFR.cases.BP[1],ublBP=D.buffers.UBL.cases.BP[1];
  debug.select('UFR','BP',false);selectRoute(t,ufrBP.id);fire('algorithm-save');
  debug.select('UBL','BP',false);selectRoute(t,ublBP.id);fire('algorithm-save');
  assert.equal(JSON.parse(t.storage.get(key)).preferred.UFR.BP,ufrBP.id);assert.equal(JSON.parse(t.storage.get(key)).preferred.UBL.BP,ublBP.id);
  debug.select('UFR','BP',false);assert.equal(debug.getState().algorithmId,ufrBP.id);
  fire('first-full');assert.equal(debug.getState().kind,'lesson');assert.deepEqual(plain(debug.getState().moves),plain(window.CORNER_EXAMPLES.tutorial.find(r=>r.id==='first').expanded));
  assert.equal(JSON.parse(t.storage.get(key)).preferred.UFR.BP,ufrBP.id,'Fixed lessons must not overwrite a saved route');
  assert(el('algorithm-panel').hidden,'A fixed lesson must not display a selector claiming to play a different preferred route');assert.match(el('player-kind').textContent,/lesson|fixed|example/i);
  fire('return-case');assert.equal(debug.getState().kind,'case');assert.deepEqual(plain(debug.getState().moves),plain(ufrBP.expanded));
  fire('export-progress');const exported=JSON.parse(await t.exports.at(-1).text());assert.equal(exported.preferred.UFR.EN,alternate.id);assert.equal(exported.preferred.UBL.BP,ublBP.id);
  const restored=mount();await importBackup(restored,exported);restored.debug.select('UFR','EN',false);assert.equal(restored.debug.getState().algorithmId,alternate.id);assert.deepEqual(plain(restored.debug.getState().moves),plain(alternate.expanded));restored.debug.select('UBL','BP',false);assert.equal(restored.debug.getState().algorithmId,ublBP.id);assert.deepEqual(plain(restored.debug.getState().moves),plain(ublBP.expanded));
  const oldBackup={format:'three-style-corner-learning',version:1,buffer:'UFR',pair:'EN',progress:{UFR:{EN:'fluent'},UBL:{}}};await importBackup(restored,oldBackup);assert.equal(JSON.parse(restored.storage.get(key)).preferred.UBL.BP,ublBP.id,'Old backups must not erase existing route choices');
  const unknown={version:1,buffer:'UFR',pair:'EN',progress:{UFR:{EN:'learning'},UBL:{}},preferred:{UFR:{EN:'removed-algorithm',ZZ:'original'},UBL:{BP:'invalid'}}};const invalid=mount({[key]:JSON.stringify(unknown)});assert.equal(invalid.debug.getState().algorithmId,D.buffers.UFR.cases.EN[0].id);assert.equal(invalid.debug.getState().preferredId,null);assert.equal(invalid.el('mark-learning').getAttribute('aria-pressed'),'true');
  // Recommendations can change order; an explicitly saved original remains authoritative.
  const reordered=Object.entries(D.buffers.UFR.cases).find(([,routes])=>routes[0].id!=='original');assert(reordered,'Exercise a case whose recommendation differs from the original');
  const [reorderedPair,reorderedRoutes]=reordered;
  await importBackup(restored,{format:'three-style-corner-learning',version:1,buffer:'UFR',pair:reorderedPair,progress:{UFR:{},UBL:{}},preferred:{UFR:{[reorderedPair]:'original'},UBL:{}}});
  restored.debug.select('UFR',reorderedPair,false);assert.equal(restored.debug.getState().algorithmId,'original');assert.equal(restored.debug.getState().preferredId,'original');
  assert.deepEqual(plain(restored.debug.getState().moves),plain(reorderedRoutes.find(r=>r.id==='original').expanded));
  assert.equal(restored.el('case-grid').querySelector(`[data-pair="${reorderedPair}"]`).dataset.routeId,'original');
  // A saved or previewed route outside the first six stays above the collapsed drawer.
  const [extendedPair,extendedRoutes]=Object.entries(D.buffers.UFR.cases).find(([,routes])=>routes.some(r=>r.quality==='extended'));
  const extended=extendedRoutes.find(r=>r.quality==='extended');debug.select('UFR',extendedPair,false);
  const card=id=>el('algorithm-options').querySelector(`[data-route-id="${id}"]`);
  assert(card(extended.id).closest('.algorithm-more'),'Unselected longer routes start in the drawer');
  el('algorithm-options').querySelector('.algorithm-more').open=true;
  selectRoute(t,extended.id);assert(!card(extended.id).closest('.algorithm-more'),'Preview stays visible');
  assert.equal(visibleCards().length,7);assert(el('algorithm-options').querySelector('.algorithm-more').open,'Keep comparison drawer open while trying routes');
  fire('algorithm-save');selectRoute(t,extendedRoutes[0].id);assert(!card(extended.id).closest('.algorithm-more'),'Saved longer choice stays visible');
  assert(card(extended.id).querySelector('.algorithm-preferred'));assert.match(card(extended.id).textContent,/Longer option/);
  assert.equal(gridCell(extendedPair).dataset.routeId,extended.id,'Grid follows saved route while recommendation is previewed');
  assert.equal(el('algorithm-options').querySelectorAll('[data-algorithm-id]').length,extendedRoutes.length,'Every route remains accessible');
  // Inverting is an exact preview even when the reverse case has its own saved choice.
  const reversePair=extendedPair.split('').reverse().join(''),reverseRoutes=D.buffers.UFR.cases[reversePair],reverseChoice=reverseRoutes.find(r=>r.id!==extended.id);
  debug.select('UFR',reversePair,false);selectRoute(t,reverseChoice.id);fire('algorithm-save');
  debug.select('UFR',extendedPair,false);fire('inverse-pair');assert.equal(debug.getState().algorithmId,extended.id);assert.equal(debug.getState().preferredId,reverseChoice.id);
  assert.deepEqual(plain(debug.getState().moves),plain(window.CubeLab.inverse(extended.expanded)));debug.select('UFR',reversePair,false);assert.equal(debug.getState().algorithmId,reverseChoice.id);
  const template=fs.readFileSync(path.join(__dirname,'guide-shell.html'),'utf8');assert.match(template,/Fewer moves isn’t always faster/);assert.match(template,/https:\/\/blddb.github.io\/docs\/en\//);
  console.log('PASS: ranked recommendations distinct from saved choices; first-six comparison with retained longer routes; stable original and legacy IDs; all valid pairs have distinct choices; EN route comparison and ingredient previews; exact cycle and inverse solve; explicit per-pair/per-buffer preferences; reload/export/import compatibility; stale-animation cancellation; fixed-lesson labels.');
})().catch(error=>{console.error(error);process.exitCode=1;});
