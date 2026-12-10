(function(){
  'use strict';
  const root=document.getElementById('finish-lab');if(!root)return;
  const C=window.CubeLab,D=window.CORNER_CASES,V=window.DiscoveryView,S=window.CubeStore,F=window.CornerFinishes;
  if(!C||!D||!V||!F){root.textContent='Reload this guide after downloading the offline pack.';return;}
  const $=id=>document.getElementById('fl-'+id),view=new V($('cube')),KEY='three-style-finish-lab-v1';
  const stickers=D.stickers,recipe=F.recipe;
  const pretty=ms=>ms.map(x=>x.replace("'",'′')).join(' '),el=(t,text)=>{const e=document.createElement(t);if(text!==undefined)e.textContent=text;return e;};
  let kind='twist',choice='AE',mode='solve',speed=.5,step=0,moves=[],frames=[],blocks=[],playing=false,busy=false,animation=null,epoch=0,pan=false;
  function choices(){return F.choices(kind);}
  function ids(){return kind==='parity'?['UFR',stickers[choice].label,'UB']:['UFR',stickers[choice[0]].label,stickers[choice[1]].label];}
  function name(id){return V.letters[id]||id;}
  function position(state,id){const s=state.find(x=>x.id===id);return C.address(s.p,s.n);}
  function stop(){epoch++;playing=false;busy=false;animation=null;}
  function save(){if(!S)return;S.update(s=>{s.ui.legacy={...s.ui.legacy,[KEY]:{kind,choice,mode,speed,step}};});}
  function fillChoices(){const opts=choices();if(!opts.includes(choice))choice=opts[0];$('case').replaceChildren();for(const p of opts){const o=el('option',kind==='parity'?p+' · '+stickers[p].label:p+' · '+stickers[p[0]].label+' / '+stickers[p[1]].label);o.value=p;$('case').append(o);}}
  function prepare(){stop();blocks=recipe(kind,choice);moves=blocks.flatMap(x=>x.moves);let state=mode==='solve'?C.run(C.inverse(moves)):C.home;frames=[state];for(const m of moves){state=C.apply(state,m);frames.push(state);}step=0;render();save();}
  function render(){
    $('kind').value=kind;$('case').value=choice;$('mode').value=mode;$('speed').value=String(speed);
    view.set(frames[step],{tracked:ids(),labels:ids().map(name),buffer:'UFR'},animation);
    const full=step===moves.length&&!busy,current=busy?animation.index:Math.max(0,step-1),state=frames[step];
    $('status').textContent=busy?'Turning '+pretty([animation.move])+' · '+(animation.index+1)+' / '+moves.length:full?(mode==='solve'?(C.moved(state).length===0?'Solved: all 54 stickers restored.':'Review this case: pieces remain displaced.'):(kind==='parity'?'Effect shown: C and '+choice+' exchange, together with UB and UL.':'Effect shown: only the buffer and '+choice+' corner twist.')):'Move '+step+' / '+moves.length;
    $('explanation').textContent=kind==='twist'?'Both letters lie on one corner. Use a different corner as a temporary helper. The two ordinary commutators restore that helper and every edge. Reversing this pair reverses both twists.':'This is the final state after the specific M2 odd correction and all complete UFR corner pairs. The extra UB/UL edge exchange is part of the state this recipe solves.';
    $('start-note').textContent=mode==='solve'?'Practice starts from the inverse of the entire displayed recipe; play it to solve.':'Starts solved to show exactly what the recipe changes. This ending is intentionally unsolved.';
    $('edge-state').textContent=state.filter(s=>s.home.filter(Boolean).length===2).every(s=>C.same(s.p,s.home)&&C.same(s.n,s.normal))?'All 12 edges are home.':kind==='parity'&&mode==='solve'&&step===0?'UB and UL are exchanged in this parity practice start.':kind==='parity'&&mode==='effect'&&full?'UB and UL are exchanged: this is the expected solved-start effect.':'Edges are temporarily displaced during this block; follow the complete recipe.';
    $('corner-state').textContent=state.filter(s=>s.home.filter(Boolean).length===3).every(s=>C.same(s.p,s.home)&&C.same(s.n,s.normal))?'All 8 corners are home.':'Follow the colored stickers and the recipe blocks below.';
    $('focus').replaceChildren();for(const id of ids()){const b=el('button',name(id)+' at '+name(position(state,id)));b.type='button';b.className='button';b.addEventListener('click',()=>{view.focus(id);render();});$('focus').append(b);}
    $('blocks').replaceChildren();let total=0;for(const block of blocks){const item=el('div');item.className='finish-block'+(current>=total&&current<total+block.moves.length?' active':'');item.append(el('strong',block.name));const line=el('code');block.moves.forEach((m,i)=>{const token=el('span',pretty([m])+' ');if(total+i<step)token.className='played';line.append(token);});item.append(line);$('blocks').append(item);total+=block.moves.length;}
    $('play').textContent=playing?'Pause':full?'Replay':'Play';$('back').disabled=playing||busy||step===0;$('next').disabled=playing||busy||step===moves.length;$('play').disabled=busy&&!playing;
  }
  function showCube(){const r=$('cube').getBoundingClientRect();if(r.top<8||r.bottom>(window.innerHeight||800)-16)$('cube').scrollIntoView?.({block:'start',behavior:'instant'});}
  async function move(delta,token=epoch){if(busy||step+delta<0||step+delta>moves.length)return;if(!playing)showCube();const index=delta>0?step:step-1,m=delta>0?moves[index]:C.inverseMove(moves[index]),a=C.info(m),duration=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?0:500/speed;busy=true;animation={...a,move:m,index,angle:0};render();await new Promise(resolve=>{let start;function tick(t){if(token!==epoch){resolve();return;}start??=t;const f=duration?Math.min(1,(t-start)/duration):1;animation.angle=a.angle*(.5-Math.cos(Math.PI*f)/2);view.set(frames[step],{tracked:ids(),labels:ids().map(name),buffer:'UFR'},animation);if(f<1)requestAnimationFrame(tick);else resolve();}requestAnimationFrame(tick);});if(token!==epoch)return;step+=delta;busy=false;animation=null;render();save();}
  async function play(){if(playing){stop();render();return;}if(busy)return;if(step===moves.length)step=0;showCube();playing=true;const token=++epoch;render();while(playing&&token===epoch&&step<moves.length)await move(1,token);if(token===epoch){playing=false;render();save();}}
  C.appearance?.bindSelect($('cube-style'));
  $('kind').addEventListener('change',e=>{kind=e.target.value;fillChoices();prepare();});$('case').addEventListener('change',e=>{choice=e.target.value;prepare();});$('mode').addEventListener('change',e=>{mode=e.target.value;prepare();});$('speed').addEventListener('change',e=>{speed=Number(e.target.value);save();});$('play').addEventListener('click',play);$('back').addEventListener('click',()=>move(-1));$('next').addEventListener('click',()=>move(1));$('reset').addEventListener('click',prepare);$('front').addEventListener('click',()=>view.camera('front'));$('back-camera').addEventListener('click',()=>view.camera('back'));$('pan').addEventListener('click',()=>{pan=!pan;view.setDragMode(pan?'pan':'rotate');$('pan').textContent=pan?'Drag: pan':'Drag: rotate';$('pan').setAttribute('aria-pressed',String(pan));});
  const saved=S?.get().ui.legacy?.[KEY];if(saved){kind=['twist','parity'].includes(saved.kind)?saved.kind:kind;choice=typeof saved.choice==='string'?saved.choice:choice;mode=['solve','effect'].includes(saved.mode)?saved.mode:mode;speed=[.25,.5,1,2].includes(saved.speed)?saved.speed:speed;}fillChoices();prepare();if(saved&&Number.isInteger(saved.step)){step=Math.max(0,Math.min(moves.length,saved.step));render();save();}
  const freePlay=C.mountFreePlay?.({anchor:$('cube'),getState:()=>frames[step],getTracked:ids,pause:()=>{stop();render();},speed:()=>speed,title:'Play with this finish'});
  window.FinishLabDebug={freePlay,recipe,choices,getState:()=>({kind,choice,mode,step,moves,frames,playing,busy}),move,play};
})();
