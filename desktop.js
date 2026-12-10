/* Cube Studio: a focused desktop workspace around the shared learning library. */
(function(global){
  'use strict';
  const $=id=>document.getElementById(id), S=global.CubeStore, P=global.DesktopProgress;
  const GUIDE='guides/desktop/3style-corner-guide.html', M2='guides/desktop/m2-edge-guide.html', FULL='guides/3style-corner-guide.html';
  const routes=[
    {id:'home',title:'Welcome back',nav:'Overview',group:'Your workspace',icon:'home',keywords:'dashboard resume progress'},
    {id:'course',title:'The complete learning path',nav:'Complete course',group:'Learn',icon:'book',file:'learn.html',kind:'course',description:'Twelve chapters, from sticker names to full solves.'},
    {id:'notation',title:'Read the cube',nav:'Sticker names & notation',group:'Learn',icon:'cube',file:GUIDE,kind:'guide',anchor:'front-face-primer',sections:['front-face-primer','sticker-animation-lessons','address-explorer'],description:'First letter = sticker face. The other two locate its corner.',keywords:'speffz FDR UFR address F R turns beginner'},
    {id:'walkthrough',title:'Guided discoveries',nav:'Visual examples',group:'3-Style corners',icon:'play',file:'commutator-examples.html',kind:'discovery',description:'Predict first, then watch. Build the rule one step at a time.',keywords:'BP DG AH PH AX insertion interchange examples'},
    {id:'concepts',title:'Insertion & interchange',nav:'How commutators work',group:'3-Style corners',icon:'cycle',file:GUIDE,kind:'guide',anchor:'mechanism',sections:['mechanism'],description:'Watch A, B, undo A, undo B. Follow who occupies the shared slot.',keywords:'undo inverse blocks basic commutator'},
    {id:'workshop',title:'Build your own commutator',nav:'Build a commutator',group:'3-Style corners',icon:'tools',file:GUIDE,kind:'guide',anchor:'build-your-commutator',sections:['build-your-commutator','mechanism','casebook'],description:'Find the shared slot, test an interchange, then build your insertion.',keywords:'discover develop own create test moves rules'},
    {id:'examples',title:'Scramble, trace, solve',nav:'Scramble walkthroughs',group:'3-Style corners',icon:'steps',file:GUIDE,kind:'guide',anchor:'worked-examples',sections:['worked-examples','mechanism'],description:'Use a real cube. Trace the memo, see your images, and solve each pair.',keywords:'worked examples buffer two cubes solve'},
    {id:'cases',title:'Choose a pair. See every move.',nav:'Case & algorithm library',group:'3-Style corners',icon:'grid',file:GUIDE,kind:'guide',anchor:'casebook',sections:['mechanism','discovery','casebook','practice'],description:'378 ordinary pairs per buffer · ranked commutator choices · your memo pictures.',keywords:'grid letter pair target algorithms alternative preferred recommended EN'},
    {id:'families',title:'Recognize the pattern',nav:'Commutator families',group:'3-Style corners',icon:'layers',file:GUIDE,kind:'guide',anchor:'families',sections:['mechanism','families'],description:'Compare direct insertions, setups, cancellations, and historical pattern families.',keywords:'direct insert drop catch toss A9 columns cyclic shift per special'},
    {id:'fingertricks',title:'Make the moves feel natural',nav:'Fingertricks',group:'3-Style corners',icon:'play',file:GUIDE,kind:'guide',anchor:'fingertricks',sections:['fingertricks'],description:'See the grip, follow the active finger, and connect the BP insertion into a smooth commutator.',keywords:'hands grip index ring middle wrist push pull flick U D M2 execution drills technique'},
    {id:'atlas',title:'The visual case atlas',nav:'Visual atlas',group:'3-Style corners',icon:'atlas',file:'guides/desktop/3style-visual-atlas.html',kind:'atlas',description:'Browse the three stickers and the layer for every ordinary case.'},
    {id:'twists',title:'Corner twists',nav:'Corner twists & finishes',group:'3-Style corners',icon:'twist',file:FULL,kind:'guide',anchor:'corner-twist-helper',sections:['corner-twist-helper','orientation-cases','solve-playbook'],description:'Identify the twisted corners, check their directions, and watch the correction.',keywords:'orientation clockwise counterclockwise final odd parity full solve'},
    {id:'m2',title:'M2 edges',nav:'Setups & the buffer',group:'M2 edges',icon:'cube',file:M2,kind:'guide',anchor:'mechanism',sections:['mechanism','setups'],description:'Follow the DF buffer and the target through setup, M2, and undo setup.'},
    {id:'exceptions',title:'C/W, I/S, and Q',nav:'Exceptions & Q',group:'M2 edges',icon:'swap',file:M2,kind:'guide',anchor:'exceptions',sections:['exceptions','q-target'],description:'Track odd and even shots. See when the M-slice targets change.',keywords:'cw is special c w i s q'},
    {id:'parity',title:'M2 parity & finishing',nav:'Parity & finishing',group:'M2 edges',icon:'twist',file:M2,kind:'guide',anchor:'finish',sections:['finish','practice'],description:'Watch the odd-target correction and check the finishing rules.',keywords:'odd edge shots old pochmann'},
    {id:'corner-memo',title:'Your corner image library',nav:'Corner images',group:'Memory & practice',icon:'image',file:'index.html',anchor:'choose',kind:'memo',deck:'corner',description:'Pick a pair. Choose a picture or add your own. Rechoose whenever you like.',keywords:'letter pairs grid pictures photo vocabulary'},
    {id:'edge-memo',title:'Your edge sound library',nav:'Edge sounds',group:'Memory & practice',icon:'sound',file:'index.html',anchor:'choose',kind:'memo',deck:'edge',description:'Choose a short, vivid sound for each pair. Say it aloud to build auditory recall.',keywords:'auditory audio words letter pairs'},
    {id:'flashcards',title:'Make your memo automatic',nav:'Flashcard review',group:'Memory & practice',icon:'cards',file:'index.html',anchor:'study',kind:'flashcards',description:'Recall, reveal, then rate. Your own images and sounds come first.',keywords:'study spaced repetition review remember'},
    {id:'challenges',title:'Practice your intuition',nav:'Visual challenges',group:'Memory & practice',icon:'spark',file:'challenge.html?mode=daily',kind:'challenge',description:'Five small challenges: sticker locations, turns, insertions, and cycle direction.',keywords:'quest game gamify xp'},
    {id:'backups',title:'Progress & backups',nav:'Progress & backups',group:'Your workspace',icon:'save',keywords:'save import export sync github offline phone restore'}
  ];
  const byID=Object.fromEntries(routes.map(r=>[r.id,r])), aliases={learn:'notation',practice:'flashcards',memo:'corner-memo'};
  const shapes={home:'M3 10 12 3l9 7M5 9v12h5v-7h4v7h5V9',book:'M3 4h7l2 2 2-2h7v16h-7l-2 1-2-1H3zM12 6v15',cube:'m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10',play:'m8 4 12 8-12 8z',cycle:'M20 8a8 8 0 0 0-14-3L3 8m0-5v5h5M4 16a8 8 0 0 0 14 3l3-3m0 5v-5h-5',tools:'M5 3v8m-3-5h6M16 3v18m-3-7h6M5 15v6',steps:'M4 5h3m3 0h10M4 12h3m3 0h10M4 19h3m3 0h10',grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',layers:'m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5',atlas:'m3 4 6-2 6 2 6-2v18l-6 2-6-2-6 2zM9 2v18m6-16v18',twist:'M18 7a7 7 0 1 0 1 10M17 3l2 5-6 1M7 11l5 2 5-2M12 13v6',swap:'M3 7h17m-4-4 4 4-4 4M21 17H4m4-4-4 4 4 4',image:'M3 3h18v18H3zM3 17l6-7 5 6 3-3 4 5M16 7h.01',sound:'m3 9 5 0 5-5v16l-5-5H3zM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14',cards:'M5 7h15v14H5zM2 3h15',spark:'m12 2 3 7 7 3-7 3-3 7-3-7-7-3 7-3z',save:'M5 3h13l3 3v15H3V3zM7 3v6h10V3M7 21v-7h10v7'};
  const icon=name=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+(shapes[name]||shapes.book)+'"/></svg>';
  const element=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el;};
  let active=null,frameFile='',frameReady=false,frameTimer=null,pendingImport=null,resumeRoute='walkthrough',focusView=false,toastTimer;
  const frame=$('lesson-frame'),native=!!global.__CUBE_DESKTOP__;
  for(const group of ['Your workspace','Learn','3-Style corners','M2 edges','Memory & practice']){
    const wrapper=element('div','nav-group'),h=element('h2','',group);wrapper.append(h);
    for(const r of routes.filter(r=>r.group===group&&r.id!=='backups')){const a=element('a','nav-item');a.href='#'+r.id;a.dataset.route=r.id;const mark=element('span','nav-icon');mark.innerHTML=icon(r.icon);a.append(mark,element('span','',r.nav));wrapper.append(a);}
    $('studio-navigation').append(wrapper);
  }
  function toast(message){$('studio-toast').textContent=message;$('studio-toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('studio-toast').hidden=true,4500);}
  function backupStatus(message,error=false){$('backup-status').textContent=message;$('backup-status').classList.toggle('error',error);}
  function updateStats(){
    if(!P)return;
    const s=P.stats();$('corner-count').textContent=s.cornerChoices;$('edge-count').textContent=s.edgeChoices;$('due-count').textContent=s.dueReviews;
    $('home-xp').textContent=(s.courseCompleted+s.challengeSolved)*10+' learning XP';$('home-checkpoints').textContent=s.courseCompleted+' / 12 checkpoints';
    $('header-save').textContent=s.saved?(native?'Saved on this Mac':'Saved in this browser'):'Export a backup';$('header-save').title=s.message;
    $('backup-stats').replaceChildren(...[[s.cornerChoices,'corner images'],[s.edgeChoices,'edge sounds'],[s.preferredRoutes,'preferred routes'],[s.lessonRecords,'lesson records']].map(([n,label])=>{const d=element('div','backup-stat');d.append(element('strong','',String(n)),document.createTextNode(label));return d;}));
    const state=S.get(),selected=Object.entries(state.vocab.corner).filter(([pair,word])=>S.image(word,pair,'corner')).slice(0,7);
    $('memo-preview').replaceChildren(...selected.map(([pair,word])=>{
      const button=element('button','memo-mini');button.type='button';button.title=pair+' · '+word;button.setAttribute('aria-label','Rechoose '+pair+': '+word);
      const image=S.image(word,pair,'corner'),box=element('div','memo-picture'),img=element('img');img.alt=word;img.loading='lazy';
      if(image.data){img.src=image.data;img.style.cssText='width:100%;height:100%;object-fit:contain';}
      else{const cols=image.columns||1,rows=image.rows||1,index=image.index||0;img.src=image.src;img.style.cssText=`width:${cols*100}%;height:${rows*100}%;left:${-(index%cols)*100}%;top:${-Math.floor(index/cols)*100}%;object-fit:${cols===1&&rows===1?'contain':'fill'}`;}
      box.append(img);button.append(box,element('small','',pair));button.addEventListener('click',()=>{navigate('corner-memo',{pair});});return button;
    }));
    const last=state.ui.desktopLastRoute;if(byID[last]?.file){resumeRoute=last;$('resume-title').textContent=byID[last].title;$('resume-copy').textContent=byID[last].description;$('resume-button').textContent='Continue where you left off';}
    const exported=state.ui.desktopLastExport;if(exported)$('last-backup').textContent='Last export: '+new Date(exported).toLocaleString();
  }
  function routeFromURL(url){
    const u=new URL(url,location.href),localBase=new URL('./',location.href);if(u.origin!==location.origin)return null;
    const path=u.pathname.slice(localBase.pathname.length),anchor=decodeURIComponent(u.hash.slice(1));
    if(path==='desktop.html')return byID[anchor]||byID.home;
    if(path==='index.html'||!path){if(anchor==='save')return byID.backups;if(anchor==='guide')return byID.course;if(anchor==='choose')return byID['corner-memo'];return byID.flashcards;}
    const same=routes.filter(r=>r.file?.split('?')[0]===path);
    const target=same.find(r=>r.anchor===anchor)||same.find(r=>r.sections?.includes(anchor));if(target)return target;
    if(/3style-corner-guide\.html$/.test(path)){
      const match=routes.find(r=>r.anchor===anchor||r.sections?.includes(anchor));if(match)return match;
      if(['player','algorithm-panel','cm-player-card'].includes(anchor))return byID.concepts;
      if(['notation','sticker-travel'].includes(anchor))return {...byID.notation,anchor};
      if(anchor==='practice')return {...byID.cases,anchor:'practice'};
      return byID.concepts;
    }
    if(/m2-edge-guide\.html$/.test(path)){
      if(/memo/.test(anchor))return byID[anchor.startsWith('edge')?'edge-memo':'corner-memo'];
      return routes.find(r=>r.file===M2&&r.sections.includes(anchor))||byID.m2;
    }
    if(path.endsWith('3style-visual-atlas.html'))return byID.atlas;
    return same[0]||null;
  }
  function handleNavigation(event){
    if(event.command){if(event.command==='search')openSearch();else navigate(event.command);return;}
    if(!event.url)return;const mapped=routeFromURL(event.url);
    if(mapped){navigate(mapped.id,{anchor:mapped.anchor});return;}
    const url=new URL(event.url);if(['http:','https:'].includes(url.protocol))global.open(url.href,'_blank','noopener');
  }
  let pendingPair=null;
  function mountLesson(){
    if(!active?.file)return;
    try{
      if(!frame.contentDocument?.body||frame.contentWindow.location.href==='about:blank')return;
      if(frame.contentWindow.location.origin!==location.origin)throw Error('This lesson left the local library.');
      const loaded=new URL(frame.contentWindow.location.href),expected=new URL(active.file,location.href);
      if(loaded.pathname!==expected.pathname||loaded.search!==expected.search)return;
      DesktopFocus.mount(frame,active,handleNavigation);frameReady=true;
      if(pendingPair){frame.contentWindow.CubePocketDebug?.setPair(pendingPair);pendingPair=null;}
      $('frame-loading').hidden=true;$('frame-error').hidden=true;clearTimeout(frameTimer);
    }catch(error){showFrameError(error.message);}
  }
  function showFrameError(message){$('frame-loading').hidden=true;$('frame-error').hidden=false;$('frame-error-message').textContent=message;clearTimeout(frameTimer);}
  frame.addEventListener('load',mountLesson);
  function loadLesson(route,{reload=false,pair=null}={}){
    pendingPair=pair;P?.hydrate();
    if(frameFile===route.file&&frameReady&&!reload){DesktopFocus.focus(frame,route);if(pair)frame.contentWindow.CubePocketDebug?.setPair(pair);pendingPair=null;return;}
    frameReady=false;frameFile=route.file;$('frame-error').hidden=true;$('frame-loading').hidden=false;
    DesktopFocus.cleanup(frame);frame.src=route.file+(route.anchor?'#'+route.anchor:'');
    clearTimeout(frameTimer);frameTimer=setTimeout(()=>{if(!frameReady)showFrameError('The local lesson did not finish loading. Your saved progress is still here.');},20000);
  }
  function navigate(id,options={}){
    id=aliases[id]||id;const original=byID[id];if(!original)return;
    P?.capture();active={...original,...(options.anchor?{anchor:options.anchor}:{})};
    if(location.hash!=='#'+id)history.replaceState(null,'','#'+id);
    document.title=active.title+' · Cube Studio';$('route-title').textContent=active.title;$('route-group').textContent=active.group;
    $('footer-location').textContent=active.file?'Cube Studio / '+active.nav:'Cube Studio';
    for(const item of document.querySelectorAll('.nav-item')){if(item.dataset.route===id)item.setAttribute('aria-current','page');else item.removeAttribute('aria-current');}
    $('home-screen').hidden=id!=='home';$('backups-screen').hidden=id!=='backups';$('lesson-screen').hidden=!active.file;$('focus-toggle').hidden=!active.file;
    $('workspace').scrollTop=0;document.body.classList.remove('sidebar-open');
    if(active.file){
      $('lesson-context').textContent=active.description;$('lesson-shortcuts').replaceChildren();
      const shortcuts=id==='cases'?[['casebook','Targets'],['player','Player'],['discovery','Build'],['practice','Progress']]:id==='examples'?[['worked-examples','Walkthrough'],['player','Pair player']]:id==='workshop'?[['build-your-commutator','Workshop'],['player','Player']]:id==='twists'?[['corner-twist-helper','Twist helper'],['solve-playbook','Full solve']]:[];
      for(const [anchor,label]of shortcuts){const b=element('button','',label);b.type='button';b.addEventListener('click',()=>{active.anchor=anchor;DesktopFocus.focus(frame,active);});$('lesson-shortcuts').append(b);}
      S.update(state=>{state.ui.desktopLastRoute=id;});loadLesson(active,options);
    }else{
      // Unload inactive lessons so their animation timers and draft state cannot run in the background.
      if(frameFile){DesktopFocus.cleanup(frame);frame.src='about:blank';frameFile='';frameReady=false;clearTimeout(frameTimer);}
      updateStats();
    }
  }
  function searchResults(){
    const q=$('command-input').value.toLocaleLowerCase().trim(),found=routes.filter(r=>(r.title+' '+r.nav+' '+r.group+' '+(r.keywords||'')).toLocaleLowerCase().includes(q));
    $('command-results').replaceChildren(...found.map(r=>{const b=element('button');b.type='button';const mark=element('span','nav-icon');mark.innerHTML=icon(r.icon);b.append(mark,element('span','',r.nav),element('small','',r.group));b.addEventListener('click',()=>{$('command-dialog').close();navigate(r.id);});return b;}));
    if(!found.length)$('command-results').append(element('p','small','No matching lesson. Try “twist”, “BP”, “M2”, or “memo”.'));
  }
  function openSearch(){searchResults();if(!$('command-dialog').open)$('command-dialog').showModal();$('command-input').focus();}
  function stageImport(text){
    try{const preview=P.previewBackup(text);pendingImport=text;navigate('backups');$('import-summary').textContent=`${preview.cornerChoices} corner images · ${preview.edgeChoices} edge sounds · ${preview.lessonRecords} lesson records · ${preview.preferredRoutes} preferred routes. ${preview.strategy||'Newer local changes are kept.'}`;$('import-preview').hidden=false;backupStatus('File checked. Review the counts, then merge when ready.');$('import-preview').scrollIntoView({block:'center'});}
    catch(error){pendingImport=null;$('import-preview').hidden=true;navigate('backups');backupStatus('Could not import: '+error.message,true);}
  }
  function download(name,text){const url=URL.createObjectURL(new Blob([text],{type:'application/json'})),a=element('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);}
  function exportProgress(){
    try{const text=P.exportBackup(),name='cube-studio-progress-'+new Date().toISOString().slice(0,10)+'.json';
      if(native&&global.webkit?.messageHandlers?.desktop)global.webkit.messageHandlers.desktop.postMessage({action:'export',name,data:text});
      else{download(name,text);S.update(s=>{s.ui.desktopLastExport=Date.now();});backupStatus('Backup downloaded. Keep the file somewhere you can find on your other devices.');}
    }catch(error){backupStatus('Could not export: '+error.message,true);}
  }
  global.DesktopNative={onImport:stageImport,onStatus(message){backupStatus(message);if(/saved|exported/i.test(message)&&!/not |could not|cancel|fail/i.test(message))S.update(s=>{s.ui.desktopLastExport=Date.now();});toast(message);}};
  $('export-studio').addEventListener('click',exportProgress);
  $('import-studio').addEventListener('click',()=>{if(native&&global.webkit?.messageHandlers?.desktop)global.webkit.messageHandlers.desktop.postMessage({action:'import'});else $('backup-file').click();});
  $('backup-file').addEventListener('change',async event=>{const file=event.target.files[0];if(!file)return;try{if(file.size>65*1024*1024)throw Error('Choose a backup under 65 MB.');stageImport(await file.text());}catch(error){backupStatus(error.message,true);}finally{event.target.value='';}});
  $('confirm-import').addEventListener('click',()=>{if(!pendingImport)return;try{const result=P.importBackup(pendingImport);pendingImport=null;$('import-preview').hidden=true;updateStats();backupStatus('Merged successfully. '+result.stats.cornerChoices+' corner images and '+result.stats.edgeChoices+' edge sounds are saved here.');toast('Progress merged and saved.');}catch(error){backupStatus('Could not merge: '+error.message,true);}});
  $('cancel-import').addEventListener('click',()=>{pendingImport=null;$('import-preview').hidden=true;backupStatus('Import cancelled. Your progress is unchanged.');});
  $('load-snapshot').addEventListener('click',async()=>{try{const response=await fetch('saved-progress.json');if(!response.ok)throw Error('The saved snapshot is unavailable. Import your exported backup instead.');stageImport(await response.text());}catch(error){backupStatus(error.message,true);}});
  $('open-search').addEventListener('click',openSearch);$('close-search').addEventListener('click',()=>$('command-dialog').close());$('command-input').addEventListener('input',searchResults);$('command-input').addEventListener('keydown',e=>{if(e.key==='Enter')document.querySelector('#command-results button')?.click();});
  document.addEventListener('click',event=>{const target=event.target.closest('[data-route]');if(!target)return;event.preventDefault();navigate(target.dataset.route);});
  for(const id of ['header-save','sidebar-backup'])$(id).addEventListener('click',()=>navigate('backups'));
  $('resume-button').addEventListener('click',()=>navigate(resumeRoute));
  $('toggle-sidebar').addEventListener('click',()=>{if(document.body.classList.contains('focus-layout')){focusView=false;document.body.classList.remove('focus-layout');$('focus-toggle').textContent='Focus view';$('focus-toggle').setAttribute('aria-pressed','false');}else document.body.classList.toggle('sidebar-open');$('toggle-sidebar').setAttribute('aria-expanded',String(document.body.classList.contains('sidebar-open')));});
  $('focus-toggle').addEventListener('click',()=>{focusView=!focusView;document.body.classList.toggle('focus-layout',focusView);$('focus-toggle').textContent=focusView?'Show sidebar':'Focus view';$('focus-toggle').setAttribute('aria-pressed',String(focusView));});
  $('frame-retry').addEventListener('click',()=>loadLesson(active,{reload:true}));
  document.addEventListener('keydown',event=>{if(!(event.metaKey||event.ctrlKey)||event.altKey||event.shiftKey)return;const command={k:'search','1':'home','2':'learn','3':'practice','4':'memo','5':'backups'}[event.key.toLowerCase()];if(command){event.preventDefault();handleNavigation({command});}});
  global.addEventListener('hashchange',()=>{const id=location.hash.slice(1);if(byID[id]&&id!==active?.id)navigate(id);});
  global.addEventListener('beforeunload',()=>P?.capture());
  $('runtime-label').textContent=native?'Library ready offline':'Desktop workspace';
  if(!native)$('offline-explanation').textContent='This is the browser edition of Cube Studio. For browser offline use, download the full pack from the original Save page. The Mac app includes the pack automatically.';
  P?.onChange(updateStats);updateStats();
  if(global.CubeLab){const view=new CubeLab.View($('home-cube'));view.set(CubeLab.home,[]);}
  global.DesktopApp=Object.freeze({navigate,openSearch,search:openSearch,exportProgress,exportBackup:exportProgress,routes:routes.map(r=>({...r})),routeFromURL,current:()=>active?.id});
  navigate(byID[location.hash.slice(1)]?location.hash.slice(1):'home');
})(window);
