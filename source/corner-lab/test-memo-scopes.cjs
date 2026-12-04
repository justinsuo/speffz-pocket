// Run with CORNER_QA_DOM pointing to linkedom if it is installed elsewhere.
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const {parseHTML}=require(process.env.CORNER_QA_DOM||'linkedom');
const html=fs.readFileSync(path.resolve(__dirname,'../desktop','m2-edge-guide.html'),'utf8');
const projectRoot=path.resolve(process.env.CORNER_QA_ASSETS_ROOT||path.resolve(__dirname,'../..'));
const packagedPhotos=JSON.parse(fs.readFileSync(path.resolve(__dirname,'../memo/vocabulary.json'),'utf8')).photos;
const storageKey='m2-guide-memo-v2';
const requests=JSON.parse(html.match(/const requestedChoices=(\[[^\n]+\]);/)[1]);
const newRequests=[
 {id:'uk-united-kingdom-2026-11-16',pair:'UK',word:'United Kingdom'},
 {id:'sj-san-jose-2026-11-16',pair:'SJ',word:'San Jose'},
 {id:'wl-wool-2026-11-16',pair:'WL',word:'wool'},
 {id:'wg-g-wagon-2026-11-16',pair:'WG',word:'wagon'}
];
const imageData='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aS/0AAAAASUVORK5CYII=';

function mount(saved){
 const dom=parseHTML(html),document=dom.document;
 Object.defineProperty(dom.window.HTMLSelectElement.prototype,'value',{configurable:true,get(){const options=[...this.querySelectorAll('option')],selected=options.find(x=>x.hasAttribute('selected'))||options[0];return selected?.getAttribute('value')??selected?.textContent??'';},set(v){for(const option of this.querySelectorAll('option'))option.toggleAttribute('selected',(option.getAttribute('value')??option.textContent)===String(v));}});
 dom.window.HTMLElement.prototype.scrollIntoView=function(){};
 const store=new Map(saved?[[storageKey,JSON.stringify(saved)]]:[]),window={},context={window,document,console,Blob,URL,setTimeout,clearTimeout,localStorage:{getItem:key=>store.get(key)||null,setItem:(key,value)=>store.set(key,value)}};
 vm.createContext(context);
 let source=[...document.querySelectorAll('script')].map(s=>s.textContent).find(s=>s.includes("const root=document.getElementById('memo')"));
 assert(source,'Memo script is present');
 source=source.replace(/\}\)\(\);\s*$/,`window.MemoScopeTest={eligible,learningPairs,pictureQuizPool,persist,getState:()=>({vocab,pictures,activeType,guidePairs,lessonKey,appliedRequests})};})();`);
 vm.runInContext(source,context,{filename:'memo-scope-inline.js'});
 const el=id=>document.getElementById(id),fire=(target,event='click')=>(typeof target==='string'?el(target):target).dispatchEvent(new dom.window.Event(event,{bubbles:true,cancelable:true}));
 const change=(id,value)=>{el(id).value=value;fire(id,'change');};
 const cell=(type,pair)=>el('mg-'+type+'-table').querySelector('[data-pair="'+pair+'"]');
 return{document,el,fire,change,cell,store,debug:window.MemoScopeTest};
}
function count(t,type,expected){assert.equal(t.el('mg-'+type+'-table').querySelectorAll('button[data-pair]').length,expected,type+' editable cell count');assert.equal(t.debug.eligible(type).length,expected,type+' guided eligibility count');}
function backup(t){return JSON.parse(t.store.get(storageKey));}
function fixture(extraUi={}){return{version:2,vocab:{edge:{AB:'my auditory AB'},corner:{AB:'my corner AB',AC:'my corner AC',BQ:'my personal barbecue'}},pictures:{edge:{},corner:{AB:{word:'my corner AB',data:imageData},AC:{word:'my corner AC',data:imageData}}},ui:{activeType:'corner',guidePairs:{edge:'AB',corner:'BC'},lessonKey:'B:0',cornerBuffer:'ubl',appliedRequests:requests.map(r=>r.id),skipped:{edge:['UK'],corner:['AX']},...extraUi}};}

const fresh=mount();
assert.equal(fresh.el('mg-edge-buffer').value,'all');assert.equal(fresh.el('mg-corner-buffer').value,'all');assert.equal(fresh.el('mb-scope').value,'all');
count(fresh,'edge',576);count(fresh,'corner',576);
assert.equal(fresh.el('gp-pair').textContent,'AB');assert.equal(fresh.debug.getState().lessonKey,'A:0');
for(const type of ['edge','corner'])for(const pair of ['AA','AB','BA','AX','UK','ER','CJ','XX'])assert(fresh.cell(type,pair),type+' contains '+pair);
fresh.fire(fresh.cell('corner','AA'));assert.equal(fresh.el('gp-pair').textContent,'AA');assert.equal(fresh.el('mb-scope').value,'all');
fresh.fire(fresh.cell('edge','UK'));assert.equal(fresh.el('gp-pair').textContent,'UK');assert.equal(fresh.debug.getState().activeType,'edge');assert.equal(fresh.el('mb-scope').value,'all');

const old=fixture(),migrated=mount(old);
assert.equal(migrated.el('mg-corner-buffer').value,'all','Old implicit OP filter migrates to universal scope');
assert.equal(migrated.el('mg-edge-buffer').value,'all');count(migrated,'edge',576);count(migrated,'corner',576);
assert.equal(migrated.debug.getState().guidePairs.corner,'BC','Retain current guided pair');
assert.equal(migrated.debug.getState().vocab.corner.BQ,'my personal barbecue','Applied requests do not overwrite a subsequent personal choice');
assert.equal(migrated.debug.getState().vocab.corner.AB,'my corner AB');assert.equal(migrated.debug.getState().vocab.edge.AB,'my auditory AB');
assert.equal(migrated.debug.getState().pictures.corner.AB.data,imageData);
migrated.fire(migrated.cell('corner','AB'));assert.equal(migrated.el('gp-pair').textContent,'AB');assert.equal(migrated.el('gp-custom').value,'my corner AB');assert(migrated.el('gp-current-art').querySelector('img'));
assert(migrated.debug.pictureQuizPool().includes('AB'));assert(migrated.debug.pictureQuizPool().includes('AC'));
migrated.fire('mq-start');assert(['AB','AC'].includes(migrated.el('mq-pair').textContent));assert.equal(migrated.el('mq-options').children.length,2);

const edit=mount(fixture());edit.fire(edit.cell('corner','AB'));edit.el('gp-custom').value='my replacement AB image';edit.fire('gp-save-later');
assert.equal(edit.debug.getState().vocab.corner.AB,'my replacement AB image');assert.equal(edit.debug.getState().vocab.edge.AB,'my auditory AB');assert(!edit.debug.getState().pictures.corner.AB,'Changing the word removes only its obsolete picture');assert.equal(edit.debug.getState().pictures.corner.AC.data,imageData);
edit.fire('gp-undo');assert.equal(edit.debug.getState().vocab.corner.AB,'my corner AB');assert.equal(edit.debug.getState().pictures.corner.AB.data,imageData,'Undo restores the old matching picture');
edit.fire(edit.cell('corner','AB'));const picturedOption=[...edit.el('gp-options').querySelectorAll('button')].find(b=>b.textContent==='Use airbag');assert(picturedOption);edit.fire(picturedOption);
const reselected=mount(backup(edit));assert.equal(reselected.debug.getState().vocab.corner.AB,'airbag');assert.equal(reselected.debug.getState().vocab.edge.AB,'my auditory AB');assert.equal(reselected.debug.getState().pictures.corner.AC.data,imageData);

migrated.change('mg-corner-buffer','ubl');count(migrated,'corner',420);assert(!migrated.cell('corner','AB'));assert.equal(migrated.el('mb-scope').value,'op');
migrated.change('mg-corner-buffer','ufr');count(migrated,'corner',420);assert(migrated.cell('corner','AB'));assert(!migrated.cell('corner','CJ'));assert.equal(migrated.el('mb-scope').value,'ufr');
migrated.change('mg-corner-buffer','all');count(migrated,'corner',576);assert.equal(migrated.el('mb-scope').value,'all');
migrated.change('gp-type','edge');assert.equal(migrated.el('mb-scope').value,'all');migrated.change('mg-edge-buffer','df');count(migrated,'edge',462);assert.equal(migrated.el('mb-scope').value,'m2');assert(!migrated.cell('edge','UK'));
migrated.change('gp-type','corner');assert.equal(migrated.el('mb-scope').value,'all','Each vocabulary retains its scope');
migrated.change('gp-type','edge');assert.equal(migrated.el('mb-scope').value,'m2');
migrated.change('mb-scope','all');assert.equal(migrated.el('mg-edge-buffer').value,'all');count(migrated,'edge',576);
migrated.change('mb-scope','op');assert.equal(migrated.debug.getState().activeType,'corner');assert.equal(migrated.el('mg-corner-buffer').value,'ubl');count(migrated,'corner',420);
migrated.change('mb-scope','all');assert.equal(migrated.el('mg-corner-buffer').value,'all');count(migrated,'corner',576);
migrated.change('mb-scope','m2');assert.equal(migrated.debug.getState().activeType,'edge');assert.equal(migrated.el('mg-edge-buffer').value,'df');

migrated.el('mb-memo-input').value='AU KA';migrated.change('mb-memo-mode','edge');assert.equal(migrated.el('mb-memo-error').textContent,'');assert.equal(migrated.el('mb-memo-images').children.length,2);
migrated.change('mb-memo-mode','corner');assert.equal(migrated.el('mb-memo-error').textContent,'');assert.equal(migrated.el('mb-memo-images').children.length,2);
migrated.change('mb-memo-mode','m2');assert.match(migrated.el('mb-memo-error').textContent,/U and K/);

migrated.change('mg-corner-buffer','ufr');migrated.debug.persist();const persisted=backup(migrated);
assert.equal(persisted.ui.pairScopeVersion,1);assert.equal(persisted.ui.edgeBuffer,'df');assert.equal(persisted.ui.cornerBuffer,'ufr');
assert.equal(persisted.vocab.corner.AB,old.vocab.corner.AB);assert.equal(persisted.vocab.edge.AB,old.vocab.edge.AB);assert.equal(persisted.pictures.corner.AB.data,imageData);
const restored=mount(persisted);count(restored,'edge',462);count(restored,'corner',420);assert.equal(restored.el('mg-edge-buffer').value,'df');assert.equal(restored.el('mg-corner-buffer').value,'ufr');
assert.equal(restored.debug.getState().vocab.corner.BQ,'my personal barbecue');assert.equal(restored.debug.getState().pictures.corner.AB.data,imageData);
restored.change('mg-edge-buffer','all');restored.change('mg-corner-buffer','all');restored.debug.persist();const universal=mount(backup(restored));count(universal,'edge',576);count(universal,'corner',576);

// Newly requested personal choices migrate once. A later user edit is authoritative.
for(const request of newRequests)assert(requests.some(x=>x.id===request.id&&x.pair===request.pair&&x.word===request.word),'New request is registered: '+request.pair);
const previous=fixture({appliedRequests:requests.filter(x=>!newRequests.some(r=>r.id===x.id)).map(x=>x.id)});
for(const {pair} of newRequests){previous.vocab.corner[pair]='previous '+pair+' picture';previous.pictures.corner[pair]={word:previous.vocab.corner[pair],data:imageData};previous.vocab.edge[pair]='unchanged '+pair+' sound';}
const personal=mount(previous),personalState=personal.debug.getState();
for(const {id,pair,word} of newRequests){
 assert.equal(personalState.vocab.corner[pair],word,'Requested personal choice installed: '+pair);
 assert(!personalState.pictures.corner[pair],'An obsolete custom picture does not override the requested replacement');
 assert.equal(personalState.vocab.edge[pair],'unchanged '+pair+' sound','Edge sound is separate: '+pair);
 assert.equal(personalState.appliedRequests.filter(x=>x===id).length,1,'Request is marked applied once: '+pair);
}
assert.equal(personalState.vocab.corner.AB,'my corner AB');assert.equal(personalState.vocab.corner.BQ,'my personal barbecue');assert.equal(personalState.pictures.corner.AB.data,imageData);assert.equal(personalState.pictures.corner.AC.data,imageData);
personal.fire(personal.cell('corner','UK'));personal.el('gp-custom').value='my later UK image';personal.fire('gp-save-later');
personal.fire(personal.cell('corner','WG'));const wineGlass=[...personal.el('gp-options').querySelectorAll('button')].find(b=>b.textContent==='Use wine glass');assert(wineGlass);personal.fire(wineGlass);
const personalReload=mount(backup(personal)),afterReload=personalReload.debug.getState();
assert.equal(afterReload.vocab.corner.UK,'my later UK image','Later UK choice survives the request migration on reload');assert.equal(afterReload.vocab.corner.WG,'wine glass','Later WG choice survives reload');
assert.equal(afterReload.vocab.corner.SJ,'San Jose');assert.equal(afterReload.vocab.corner.WL,'wool');assert.equal(afterReload.vocab.edge.UK,'unchanged UK sound');assert.equal(afterReload.pictures.corner.AB.data,imageData);
for(const {id} of newRequests)assert.equal(afterReload.appliedRequests.filter(x=>x===id).length,1);

// Every U option must have real local art; bounds ensure atlas crops identify a valid cell.
const cornerBank=JSON.parse(fresh.el('memo-corner-data').textContent),photoBank=JSON.parse(fresh.el('memo-photo-data').textContent);
const normalize=word=>word.trim().replace(/\s+/g,' ').toLocaleLowerCase();
function checkLocalArt(word){
 const photo=photoBank[normalize(word)];assert(photo,'Picture metadata exists: '+word);
 assert(typeof photo.src==='string'&&!/^([a-z]+:|\/)/i.test(photo.src),'Picture is a local project asset: '+word);
 const packaged=packagedPhotos[normalize(word)];assert(packaged,'Packaged photo exists: '+word);for(const key of ['columns','rows','index'])assert.equal(packaged[key],photo[key],'Packaged crop matches source: '+word);const fullPath=path.resolve(projectRoot,packaged.src);assert(fullPath.startsWith(projectRoot+path.sep),'Picture stays inside the project');assert(fs.statSync(fullPath).size>0,'Picture exists and is not empty: '+word);
 assert(Number.isInteger(photo.columns)&&photo.columns>0&&Number.isInteger(photo.rows)&&photo.rows>0,'Positive atlas dimensions: '+word);
 assert(Number.isInteger(photo.index)&&photo.index>=0&&photo.index<photo.columns*photo.rows,'Valid atlas cell: '+word);
 return photo;
}
for(const [index,{pair,word}] of newRequests.entries()){
 assert(cornerBank[pair].some(option=>option.word===word),'Personal word remains a selectable option: '+pair);
 const photo=checkLocalArt(word);assert.equal(photo.src,'memo-assets/u-row-expansion/personal-choices.png');assert.equal(photo.columns,2);assert.equal(photo.rows,2);assert.equal(photo.index,index,'Correct personal-choice quadrant: '+pair);
}
assert.match(cornerBank.WG.find(option=>option.word==='wagon').cue,/G-Wagon/);
const uOptions=Object.entries(cornerBank).filter(([pair])=>pair.startsWith('U')).flatMap(([,options])=>options);
for(const option of uOptions)checkLocalArt(option.word);
if(process.argv.includes('--complete')){
 assert.equal(uOptions.length,239,'Completed U expansion contains all239 illustrated choices');
 for(const [pair,options] of Object.entries(cornerBank).filter(([pair])=>pair.startsWith('U')))assert(options.length>=(pair==='UU'?6:10),'Completed U row has enough alternatives: '+pair);
 assert.equal(cornerBank.UH.length,13);assert.equal(cornerBank.UK.length,10);
}
console.log('PASS: all576 edge/corner pairs; A and doubles selectable; legacy scope migration; independent vocabulary/picture preservation; optional filter sync; A-picture quiz; generic versus M2 builder; scoped and universal reload; four personal-choice migrations once; later UK/WG choices retained; four atlas quadrants; '+uOptions.length+' U options with local art.');
