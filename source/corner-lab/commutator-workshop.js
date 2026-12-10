(function(){
'use strict';
const root=document.getElementById('commutator-workshop');if(!root)return;
const $=id=>root.querySelector('#cw-'+id),C=window.CubeLab,V=window.DiscoveryView,view=new V($('cube')),cases=window.COMMUTATOR_WORKSHOP_CASES;
const letters=V.letters,addresses=V.addresses,pretty=ms=>ms.map(m=>m.replace("'",'′')).join(' '),label=id=>letters[id]||id;
const html=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const color=i=>'var(--viz-series-'+(i+1)+')',key='speffz-commutator-workshop-v1',source=Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
const turnList=Object.keys(C.defs).flatMap(face=>[face,face+"'",face+'2']);
const targets=Object.keys(addresses).filter(l=>!C.same(C.home.find(s=>s.id===addresses[l]).home,C.home.find(s=>s.id==='UFR').home)).sort();
const blank=()=>({b:'',open:'',load:'',order:'AB',aText:'',bText:'',setup:''});
let example='DG',mode='guided',stage=0,first='D',second='G',draft=blank(),speed=.5,trial='geometry',frames=[C.home],moves=[],phases=[],step=0,busy=false,playing=false,anim=null,epoch=0,result=null,feedback='',hint='';
const memory=new Map();
const comparisonPanel=html('div',undefined,'cw-algorithm-comparison'),comparisonButton=html('button','Compare other algorithms','btn btn-ghost');
comparisonPanel.id='cw-algorithm-comparison';comparisonButton.id='cw-compare-algorithms';comparisonButton.type='button';
comparisonPanel.append(comparisonButton,html('p','Opens the case explorer to compare algorithms. Your workshop draft stays here.','text-small'));
const comparisonAnchor=$('memo-card')||$('goal').parentElement;if(comparisonAnchor?.after)comparisonAnchor.after(comparisonPanel);else root.append(comparisonPanel);
comparisonButton.addEventListener('click',()=>{stop();render();save();window.dispatchEvent(new CustomEvent('corner:compare-algorithms',{detail:{buffer:'UFR',pair:currentPair()}}));});
function currentPair(){return example==='custom'?first+second:example;}
function tracked(){return ['UFR',...currentPair().split('').map(l=>addresses[l])];}
function reference(){return cases[example]||null;}
function state(){return frames[step];}
function stop(){epoch++;busy=false;playing=false;anim=null;}
function position(state,id){const s=state.find(s=>s.id===id);return C.address(s.p,s.n);}
function fillTurns(id){const select=$(id);select.replaceChildren();const placeholder=html('option','Choose a turn');placeholder.value='';select.append(placeholder);for(const move of turnList){const o=html('option',pretty([move]));o.value=move;select.append(o);}}
for(const id of ['b','open','load'])fillTurns(id);
function fillTargets(){
 for(const [id,value] of [['first',first],['second',second]]){
  const select=$(id);select.replaceChildren();for(const l of targets){if(id==='second'&&C.same(C.home.find(s=>s.id===addresses[l]).home,C.home.find(s=>s.id===addresses[first]).home))continue;const o=html('option',l+' · '+addresses[l]);o.value=l;select.append(o);}
  if([...select.options].some(o=>o.value===value))select.value=value;else{select.value=select.options[0].value;if(id==='second')second=select.value;}
 }
}
function blocks(){
 if(mode==='guided'){
  if(!draft.open||!draft.load||!draft.b)throw Error('Choose your opening turn, loading turn, and interchange first.');
  return{A:[draft.open,draft.load,C.inverseMove(draft.open)],B:[draft.b],S:[]};
 }
 const A=C.parse(draft.aText),B=C.parse(draft.bText),S=C.parse(draft.setup);
 if(!A.length||!B.length)throw Error('Enter both A and B. Use spaced face turns such as R′ D R.');
 return{A,B,S};
}
function fullPhases(){const {A,B,S}=blocks();return[...(S.length?[{name:'Setup S',moves:S}]:[]),...(draft.order==='AB'?[{name:'A',moves:A},{name:'B',moves:B},{name:'Undo A',moves:C.inverse(A)},{name:'Undo B',moves:C.inverse(B)}]:[{name:'B',moves:B},{name:'A',moves:A},{name:'Undo B',moves:C.inverse(B)},{name:'Undo A',moves:C.inverse(A)}]),...(S.length?[{name:'Undo setup',moves:C.inverse(S)}]:[])];}
function fullMoves(){return fullPhases().flatMap(p=>p.moves);}
function checkFull(){return C.verify(fullMoves(),tracked());}
function practice(){
 const r=reference();let alg;
 if(r)alg=r.expanded;
 else{const v=checkFull();if(!v.ok)throw Error('For your custom pair, first build a commutator that passes the cycle check.');alg=fullMoves();}
 const scramble=C.inverse(alg),initial=C.run(scramble);return{scramble,initial};
}
function makeTrial(kind){
 const r=reference();let base=C.home,ps=[],verdict=null;
 if(kind==='geometry')return{base,ps,verdict};
 if(kind==='interchange'){
  if(!draft.b)throw Error('Choose a turn to try as your interchange.');
  ps=[{name:'Interchange B',moves:[draft.b]}];const end=C.run([draft.b]),hit=position(end,r.interchangeFrom)===r.insertionTo;
  const outside=C.home.find(s=>s.id===r.insertionFrom),clear=end.filter(s=>C.same(s.home,outside.home)).every(s=>C.same(s.p,s.home)&&C.same(s.n,s.normal));
  verdict={ok:hit&&clear,text:label(r.interchangeFrom)+' → '+label(position(end,r.interchangeFrom))+'; wanted '+label(r.insertionTo)+'.',checks:[[hit,'Interchange reaches the shared slot'],[clear,'Outside corner stays untouched']]};
 }else if(['open','load','insertion'].includes(kind)){
  if(!draft.open)throw Error('Choose an opening turn first.');if(kind!=='open'&&!draft.load)throw Error('Choose a loading turn. Closing will undo your opening turn.');
  const A=[draft.open,...(kind==='open'?[]:[draft.load]),...(kind==='insertion'?[C.inverseMove(draft.open)]:[])];ps=A.map((m,i)=>({name:['Open','Load','Close'][i],moves:[m]}));
  const open=C.run([draft.open]),entry=position(open,r.insertionTo),outsideAfterOpen=position(open,r.insertionFrom),end=C.run(A);
  if(kind==='open')verdict={ok:null,text:'Open: shared '+label(r.insertionTo)+' → '+label(entry)+'; outside '+label(r.insertionFrom)+' → '+label(outsideAfterOpen)+'.',checks:[]};
  if(kind==='load'){const hit=position(end,r.insertionFrom)===entry;verdict={ok:hit,text:'Load: '+label(outsideAfterOpen)+' → '+label(position(end,r.insertionFrom))+'; needed entrance '+label(entry)+'.',checks:[[hit,'Outside sticker reaches the entrance']]};}
  if(kind==='insertion'){
   const hit=position(end,r.insertionFrom)===r.insertionTo,working=C.info(r.B[0]),shared=C.home.find(s=>s.id===r.insertionTo);
   const others=C.home.filter(s=>s.p[working.axis]===working.layer&&!C.same(s.home,shared.home));
   const restored=others.every(h=>{const s=end.find(s=>s.id===h.id);return C.same(s.p,h.p)&&C.same(s.n,h.n);});
   verdict={ok:hit&&restored,text:label(r.insertionFrom)+' → '+label(position(end,r.insertionFrom))+'; wanted '+label(r.insertionTo)+'.',checks:[[hit,'Outside sticker reaches the shared slot'],[restored,'Every other '+r.interchangeFace+'-layer piece is restored']]};
  }
 }else if(kind==='previewA'||kind==='previewB'){
  const ms=C.parse(kind==='previewA'?draft.aText:draft.bText),S=C.parse(draft.setup);if(!ms.length)throw Error('Enter the block you want to preview.');base=C.run(S);ps=[{name:kind==='previewA'?'Block A':'Block B',moves:ms}];verdict={ok:null,text:'Block preview only; test the full commutator to check the cycle.',checks:[]};
 }else if(kind==='full'){
  ps=fullPhases();const v=C.verify(ps.flatMap(p=>p.moves),tracked());
  verdict={ok:v.ok,text:v.ok?'Correct '+currentPair()+' cycle. This is a valid commutator.':'Different effect from the requested '+currentPair()+' cycle.',checks:[...v.mapping.map(x=>[x.correct,label(x.from)+' → '+label(x.to)+'; wanted '+label(x.expected)]),[v.extraPieces===0,v.extraPieces+' other pieces changed']]};
 }else if(kind==='scramble'){
  const p=practice();ps=[{name:'Practice scramble',moves:p.scramble}];verdict={ok:null,text:'Case ready. Trace from buffer position C; memo '+currentPair()+'.',checks:[]};
 }else if(kind==='solve'){
  const p=practice();base=p.initial;ps=fullPhases();const end=C.run(ps.flatMap(p=>p.moves),base),solved=C.moved(end).length===0;
  verdict={ok:solved,text:solved?'Solved: every corner and edge is home.':'Not solved yet. Go back to the cycle test and revise your blocks.',checks:[[solved,'All 54 stickers are restored']]};
 }
 return{base,ps,verdict};
}
function prepare(kind){const t=makeTrial(kind);trial=kind;phases=t.ps;moves=phases.flatMap(p=>p.moves);frames=[t.base];for(const m of moves)frames.push(C.apply(frames.at(-1),m));step=0;result=t.verdict;feedback='';hint='';}
function resetTrial(){stop();trial='geometry';frames=[C.home];phases=[];moves=[];step=0;result=null;feedback='';hint='';}
function viewOptions(){const r=mode==='guided'?reference():null;return{tracked:tracked(),labels:tracked().map(label),buffer:'UFR',shared:r?.insertionTo||null,destination:stage===1?r?.insertionTo:stage===2&&draft.open?position(C.run([draft.open]),r.insertionTo):null,workingLayer:r?.interchangeFace||null,showWorkingLayer:!!r};}
function render(){
 $('tracking-mode').value=view.trackingMode;
 comparisonButton.textContent='Compare other algorithms for '+currentPair();
 window.CornerMemoUI?.show('cw-memo-card',currentPair(),{context:'Buffer C · UFR · target 1 → target 2',compact:true});
 $('case').value=example;$('mode').value=mode;$('stage').value=String(stage);$('speed').value=String(speed);$('b').value=draft.b;$('open').value=draft.open;$('load').value=draft.load;$('order').value=draft.order;
 $('free-a').value=draft.aText;$('free-b').value=draft.bText;$('setup').value=draft.setup;
 $('custom').hidden=example!=='custom';$('mode').disabled=example==='custom';for(const o of $('stage').options)o.disabled=mode==='free'&&['1','2'].includes(o.value);
 $('interchange').hidden=mode!=='guided'||stage!==1;$('insertion').hidden=mode!=='guided'||stage!==2;$('free').hidden=mode!=='free'||stage===4;
 $('full-controls').hidden=stage!==3;$('practice').hidden=stage!==4;$('reveal').disabled=!reference();
 $('close').textContent=draft.open?'Close = '+pretty([C.inverseMove(draft.open)])+' (undo Open)':'Close = undo Open';
 const r=reference(),ids=tracked();$('goal').textContent=ids.concat(ids[0]).map(label).join(' → ');
 $('geometry').textContent=mode==='guided'?'Working layer '+r.interchangeFace+' · shared slot '+label(r.insertionTo)+' ('+r.insertionTo+') · outside '+label(r.insertionFrom)+' ('+r.insertionFrom+')':'Ordinary three-corner cycle · choose any A and B · optional setup S';
 if(stage===4){try{const p=practice(),seq=[];let at='UFR';for(let n=0;n<3;n++){const occupant=p.initial.find(s=>C.address(s.p,s.n)===at);seq.push('slot '+label(at)+' holds '+label(occupant.id));at=occupant.id;}$('trace').textContent=seq.join(' → ')+' · memo '+currentPair()+' (closing C is not memo)';}catch(e){$('trace').textContent=e.message;}}
 view.set(state(),viewOptions(),busy?anim:null);
 $('positions').replaceChildren();ids.forEach((id,i)=>{const s=state().find(s=>s.id===id),moving=busy&&s.p[anim.axis]===anim.layer,b=html('button',undefined,'btn btn-ghost'),dot=html('span',undefined,'cw-dot');dot.style.background=color(i);b.type='button';b.append(dot,document.createTextNode((view.xray?(i+1)+' · ':'')+label(id)+' sticker · '+(moving?'turning':label(position(state(),id))+' / '+position(state(),id))+(view.visible(id)?'':' · hidden')));b.setAttribute('aria-label','Find the '+label(id)+' sticker');b.addEventListener('click',()=>{view.focus(id);renderPositions();save();});$('positions').append(b);});
 const startText=trial==='solve'?'Starts from the complete practice scramble':trial==='previewA'||trial==='previewB'?'Separate trial · starts after your setup':'Separate trial · starts solved';
 $('frame').textContent=startText+(view.xray?' · numbers follow the stickers listed below; circle = visible; dashed square + BACK = behind the shell':' · letters follow physical stickers')+' · outlines mark fixed positions';
 $('prev-move').disabled=busy||playing||step===0;$('next-move').disabled=busy||playing||step===moves.length;$('play').disabled=!moves.length||(busy&&!playing);$('play').textContent=playing?'Pause':step===moves.length?'Replay':'Play';
 $('prev').disabled=stage===0||(mode==='free'&&stage===3);$('next').disabled=stage===4;$('hint-text').textContent=hint;
 $('feedback').textContent=feedback||(busy?'Turning '+pretty([anim.move])+' · '+(step+1)+' / '+moves.length:step<moves.length?'Move '+step+' / '+moves.length:result?.text||'Choose a step, then try your own moves.');
 $('checks').replaceChildren();if(step===moves.length&&!busy&&result)for(const [ok,text] of result.checks)$('checks').append(html('span',(ok?'✓ ':'✗ ')+text));
 $('sequence').replaceChildren();let k=0;for(const p of phases){const box=html('div',undefined,'cw-block'),row=html('div',undefined,'cw-tokens');box.append(html('span',p.name,'text-small'),row);for(const m of p.moves){const index=k++;row.append(html('code',pretty([m]),'cw-token'+(index<step?' cw-done':'')+(busy?index===anim.index?' cw-current':'':index===step-1?' cw-current':'')));}$('sequence').append(box);}
}
function renderPositions(){render();}
function save(){const snapshot={example,mode,stage,first,second,draft:{...draft},speed,trial,step,trackingMode:view.trackingMode,source};try{localStorage.setItem(key,JSON.stringify(snapshot));}catch(e){}const p=window.openai?.setWidgetState?.({modelContent:{lesson:'Develop a Speffz corner commutator',pair:currentPair(),stage,mode,draft:{...draft},trial,result:step===moves.length?result:null},privateContent:snapshot});p?.catch(()=>{});}
async function move(delta,token=epoch){if(busy||step+delta<0||step+delta>moves.length)return;const m=delta>0?moves[step]:C.inverseMove(moves[step-1]),a=C.info(m),duration=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?0:700/speed;busy=true;anim={...a,move:m,index:delta>0?step:step-1,angle:0};render();await new Promise(resolve=>{let start;function tick(t){if(token!==epoch){resolve();return;}if(start===undefined)start=t;const f=duration?Math.min(1,(t-start)/duration):1;anim.angle=a.angle*(.5-Math.cos(f*Math.PI)/2);view.set(state(),viewOptions(),anim);if(f<1)requestAnimationFrame(tick);else resolve();}requestAnimationFrame(tick);});if(token!==epoch)return;step+=delta;busy=false;anim=null;render();save();}
async function play(){if(playing){stop();render();save();return;}if(busy||!moves.length)return;if(step===moves.length)step=0;const token=++epoch;playing=true;render();while(playing&&token===epoch&&step<moves.length){await move(1,token);if(token!==epoch||!playing)break;if(step<moves.length)await new Promise(resolve=>setTimeout(resolve,window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?0:180/speed));}if(token===epoch){playing=false;render();save();}}
function tryKind(kind,autoplay=true){stop();try{prepare(kind);}catch(e){feedback=e.message;result=null;render();save();return;}render();save();if(autoplay)return play();}
function chooseStage(n){stop();stage=n;if(mode==='free'&&(stage===1||stage===2))stage=3;resetTrial();render();save();}
function chooseCase(value){memory.set(currentPair(),{...draft});example=value;if(example==='custom')mode='free';draft=memory.get(currentPair())||blank();stage=mode==='free'?3:0;resetTrial();fillTargets();render();save();}
function updateDraft(){draft={b:$('b').value,open:$('open').value,load:$('load').value,order:$('order').value,aText:$('free-a').value,bText:$('free-b').value,setup:$('setup').value};resetTrial();render();save();}
$('case').addEventListener('change',e=>chooseCase(e.target.value));$('mode').addEventListener('change',e=>{const old=mode;mode=e.target.value;if(old==='guided'&&mode==='free'){draft.aText=draft.open&&draft.load?pretty([draft.open,draft.load,C.inverseMove(draft.open)]):'';draft.bText=draft.b?pretty([draft.b]):'';}stage=mode==='free'?3:0;resetTrial();render();save();});
for(const id of ['first','second'])$(id).addEventListener('change',()=>{first=$('first').value;second=$('second').value;fillTargets();draft=blank();resetTrial();render();save();});
$('stage').addEventListener('change',e=>chooseStage(Number(e.target.value)));$('prev').addEventListener('click',()=>chooseStage(Math.max(0,stage-1)));$('next').addEventListener('click',()=>chooseStage(Math.min(4,stage+1)));
for(const id of ['b','open','load','order'])$(id).addEventListener('change',updateDraft);for(const id of ['free-a','free-b','setup'])$(id).addEventListener('input',updateDraft);
for(const [id,kind] of [['try-b','interchange'],['try-open','open'],['try-load','load'],['try-a','insertion'],['preview-a','previewA'],['preview-b','previewB'],['test','full'],['scramble','scramble'],['solve','solve']])$(id).addEventListener('click',()=>tryKind(kind));
$('prev-move').addEventListener('click',()=>move(-1));$('next-move').addEventListener('click',()=>move(1));$('play').addEventListener('click',play);$('speed').addEventListener('change',e=>{speed=Number(e.target.value);save();});
C.appearance?.bindSelect($('cube-style'));
$('tracking-mode').addEventListener('change',event=>{view.setTrackingMode(event.target.value);render();save();});
$('front').addEventListener('click',()=>{view.camera('front');render();});$('back').addEventListener('click',()=>{view.camera('back');render();});
$('cube').addEventListener('pointerup',renderPositions);
$('hint').addEventListener('click',()=>{const r=reference();hint=!r?'Match exact stickers, then check that all other pieces return.':stage===0?'Look for two target slots connected by one face turn; the third stays outside.':stage===1?'Find a '+r.interchangeFace+' turn that takes '+label(r.interchangeFrom)+' into '+label(r.insertionTo)+'.':stage===2?'Open moves the shared slot out; Load puts the outside sticker there; Close undoes Open.':stage===3?'Swapping A-first and B-first reverses the cycle. Both can restore all other pieces.':'Read destinations from buffer C, then execute the same pair you tested.';render();});
$('reveal').addEventListener('click',()=>{const r=reference();if(!r)return;draft={...draft,b:r.B[0],open:r.A[0],load:r.A[1],order:r.order,aText:pretty(r.A),bText:pretty(r.B),setup:pretty(r.setup)};resetTrial();hint='One working construction filled in. Other correct constructions are also accepted.';render();save();});
function restore(snapshot){if(!snapshot||typeof snapshot!=='object')return;stop();view.setTrackingMode(snapshot.trackingMode);example=Object.hasOwn(cases,snapshot.example)||snapshot.example==='custom'?snapshot.example:'DG';first=targets.includes(snapshot.first)?snapshot.first:'D';second=targets.includes(snapshot.second)?snapshot.second:'G';fillTargets();mode=example==='custom'?'free':['guided','free'].includes(snapshot.mode)?snapshot.mode:'guided';stage=Number.isInteger(snapshot.stage)?Math.max(0,Math.min(4,snapshot.stage)):0;if(mode==='free'&&stage<3)stage=3;draft={...blank()};for(const f of ['b','open','load'])if(turnList.includes(snapshot.draft?.[f]))draft[f]=snapshot.draft[f];for(const f of ['aText','bText','setup'])if(typeof snapshot.draft?.[f]==='string')draft[f]=snapshot.draft[f].slice(0,200);draft.order=snapshot.draft?.order==='BA'?'BA':'AB';speed=[.25,.5,1,2].includes(snapshot.speed)?snapshot.speed:.5;try{prepare(['geometry','interchange','open','load','insertion','previewA','previewB','full','scramble','solve'].includes(snapshot.trial)?snapshot.trial:'geometry');step=Number.isInteger(snapshot.step)?Math.max(0,Math.min(moves.length,snapshot.step)):0;}catch(e){resetTrial();}render();}
fillTargets();let saved=window.openai?.widgetState?.privateContent;if(!saved){try{saved=JSON.parse(localStorage.getItem(key));}catch(e){}}if(saved)restore(saved);else render();window.addEventListener('openai:set_globals',e=>{const s=e.detail?.globals?.widgetState?.privateContent;if(s&&s.source!==source)restore(s);});
const freePlay=C.mountFreePlay?.({anchor:$('cube'),getState:state,getTracked:tracked,pause:()=>{stop();render();},speed:()=>speed,title:'Play with your construction'});
window.CommutatorWorkshopDebug={freePlay,chooseCase,chooseStage,tryKind,play,move,restore,blocks,fullMoves,checkFull,makeTrial,view,getState:()=>({example,mode,stage,pair:currentPair(),draft:{...draft},trial,step,state:state(),moves:moves.slice(),busy,playing,result}),C};
})();
