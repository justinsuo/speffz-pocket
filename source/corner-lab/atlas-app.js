(function(){
  'use strict';
  const root=document.getElementById('corner-atlas');if(!root)return;
  const D=window.CORNER_ATLAS,C=window.CubeLab,S=window.CORNER_CASES.stickers,$=id=>root.querySelector('#'+id),ns='http://www.w3.org/2000/svg';
  const colors=['var(--viz-series-1)','var(--viz-series-2)','var(--viz-series-3)'],pretty=ms=>ms.map(m=>m.replace("'",'′')).join(' '),names={U:'Up',D:'Down',R:'Right',L:'Left',F:'Front',B:'Back'};
  const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
  const svg=(tag,attrs,text)=>{const e=document.createElementNS(ns,tag);for(const[k,v]of Object.entries(attrs||{}))e.setAttribute(k,String(v));if(text!==undefined)e.textContent=text;return e;};
  const has=(b,p)=>!!D.buffers[b]&&Object.hasOwn(D.buffers[b].cases,p),roleLabels={setup:'Setup',insertion:'Insert A',interchange:'Interchange B','undo-insertion':'Undo A','undo-interchange':'Undo B','undo-setup':'Undo setup'};
  const modeTitles={targets:'See the intended three-sticker cycle',setup:'Set up a U- or D-layer interchange',insert:'Insertion alone · begins after the setup',interchange:'Interchange alone · begins after the setup',full:'The complete construction · starts solved'};
  let buffer='UFR',pair='BP',family='all',mode='targets',step=0,speed=.5,frames=[],moves=[],phases=[],record,route,tracked=[],origins=[],anim=null,busy=false,playing=false,epoch=0,page=0;
  const source=Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);let revision=0;
  function currentCases(){return Object.values(D.buffers[buffer].cases).filter(c=>family==='all'||c.family===family).sort((a,b)=>a.route.pair.localeCompare(b.route.pair));}
  function familyInfo(id){return D.families[buffer].find(f=>f.id===id);}
  function stop(){epoch++;busy=false;playing=false;anim=null;}
  function save(){const privateContent={buffer,pair,family,mode,step,speed,page,source,revision:++revision};try{localStorage.setItem('three-style-visual-atlas-v1',JSON.stringify(privateContent));}catch(e){}window.openai?.setWidgetState?.({modelContent:{buffer,pair,family:familyInfo(record.family)?.label,view:mode,move:step},privateContent}).catch(()=>{});}
  function options(){
    $('ca-buffer').value=buffer;$('ca-family').replaceChildren();const all=node('option','All 378 ordinary cases');all.value='all';$('ca-family').append(all);
    for(const f of D.families[buffer]){const o=node('option',f.label+' · '+f.count);o.value=f.id;$('ca-family').append(o);}$('ca-family').value=family;
    $('ca-case').replaceChildren();for(const c of currentCases()){const o=node('option',c.route.pair+' · '+c.route.targets.join(' → '));o.value=c.route.pair;$('ca-case').append(o);}$('ca-case').value=pair;
  }
  function build(){
    record=D.buffers[buffer].cases[pair];route=record.route;tracked=[buffer,...route.targets];origins=tracked.map(id=>C.home.find(s=>s.id===id).p);
    const setupState=C.run(route.setup);let start=C.home;
    if(mode==='targets')phases=[];else if(mode==='setup')phases=route.setup.length?[{role:'setup',moves:route.setup}]:[];
    else if(mode==='insert'){start=setupState;phases=[{role:'insertion',moves:route.A}];}
    else if(mode==='interchange'){start=setupState;phases=[{role:'interchange',moves:route.B}];}
    else phases=route.phases;
    moves=phases.flatMap(p=>p.moves);frames=[start];for(const m of moves)frames.push(C.apply(frames.at(-1),m));step=0;
    $('ca-moves').replaceChildren();let offset=0;
    for(const p of phases){const block=node('div',undefined,'ca-block'),tokens=node('div',undefined,'ca-block-tokens');block.append(node('span',roleLabels[p.role]||p.role,'text-small text-muted'),tokens);for(const m of p.moves){const t=node('code',pretty([m]),'ca-token');t.dataset.move=String(offset++);tokens.append(t);}$('ca-moves').append(block);}
  }
  function group(s){return origins.findIndex(p=>C.same(p,s.home));}
  function otherMoved(s){return group(s)<0&&(!C.same(s.p,s.home)||!C.same(s.n,s.normal));}
  function slotVisible(){return mode==='insert'||mode==='interchange'||(mode==='setup'&&step===moves.length);}
  function tint(s){const exact=tracked.indexOf(s.id),g=group(s);if(exact>=0)return 'color-mix(in srgb,'+colors[exact]+' 58%,var(--background))';if(g>=0)return 'color-mix(in srgb,'+colors[g]+' 14%,var(--background))';return otherMoved(s)?'color-mix(in srgb,var(--viz-series-4) 17%,var(--background))':'color-mix(in srgb,var(--foreground) 5%,var(--background))';}
  function drawCube(target,state,back=false,compact=false){
    const w=Math.max(140,target.clientWidth||(compact?170:Math.max(280,(root.clientWidth||736)/2-10))),h=compact?145:Math.min(345,w*.9+30),scale=Math.min((w-24)/5.5,(h-38)/5.5),yaw=back?Math.PI+.62:.62,pitch=back?-.50:.50;
    const sy=Math.sin(yaw),cy=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch),cam=[sy*cp,sp,cy*cp],project=p=>[w/2+scale*(cy*p[0]-sy*p[2]),h/2+8+scale*(sp*(sy*p[0]+cy*p[2])-cp*p[1]),cp*(sy*p[0]+cy*p[2])+sp*p[1]];
    target.setAttribute('viewBox',`0 0 ${w} ${h}`);target.style.height=h+'px';target.replaceChildren(svg('title',{},back?'Same cube: Back, Left, Down':'Cube: Front, Right, Up'));
    const text=(x,y,label,extra={})=>target.append(svg('text',{x,y,'text-anchor':'middle','dominant-baseline':'central',...extra},label));
    text(w/2,12,back?'Back · Left · Down':'Front · Right · Up',{'class':'text-small'});
    const shapes=[];
    for(const s of state){let p=s.p,n=s.n;const a=!compact&&anim&&s.p[anim.axis]===anim.layer?anim:null;if(a){p=C.rotate(p,a.axis,a.angle);n=C.rotate(n,a.axis,a.angle);}if(n.reduce((sum,x,i)=>sum+x*cam[i],0)<.02)continue;
      const axes=[0,1,2].filter(i=>!s.n[i]),base=s.p.map((v,i)=>v+s.n[i]*.503),points=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>{let q=base.slice();q[axes[0]]+=u*.455;q[axes[1]]+=v*.455;if(a)q=C.rotate(q,a.axis,a.angle);return project(q);}),center=project(p.map((v,i)=>v+n[i]*.514)),area=Math.abs(points.reduce((sum,p,i)=>{const q=points[(i+1)%4];return sum+p[0]*q[1]-q[0]*p[1];},0))/2;
      const shared=!compact&&slotVisible()&&!a&&C.address(s.p,s.n)===route.insertionTo;
      shapes.push({s,points,center,area,a,shared});
    }
    shapes.sort((a,b)=>a.center[2]-b.center[2]);
    for(const{s,points,center,area,a,shared}of shapes){const exact=tracked.indexOf(s.id),centerSticker=s.home.filter(Boolean).length===1;
      target.append(svg('polygon',{points:points.map(p=>p.slice(0,2).join(',')).join(' '),fill:tint(s),stroke:shared||a?'var(--foreground)':'var(--border)','stroke-width':shared?2.6:a?1.5:.8}));
      if(!compact&&otherMoved(s)&&area>80)target.append(svg('circle',{cx:center[0],cy:center[1],r:2,fill:'var(--foreground)'}));
      if(exact>=0&&area>(compact?12:65)){const r=compact?7:10;target.append(svg('circle',{cx:center[0],cy:center[1],r,fill:'var(--background)',stroke:colors[exact],'stroke-width':1}));text(center[0],center[1],String(exact+1),compact?{'class':'text-small'}:{});}
      else if(centerSticker&&area>65&&!compact)text(center[0],center[1],s.face);
    }
    if(!compact&&anim){const focus=mode==='insert'?route.insertionFrom:mode==='interchange'?route.interchangeFrom:null,origin=focus&&tracked.find((id,i)=>route.setupTargets[i]===focus),s=origin&&state.find(x=>x.id===origin);if(s&&s.p[anim.axis]===anim.layer){let d='',pen=false;for(let i=0;i<=28;i++){const t=anim.angle*i/28,n=C.rotate(s.n,anim.axis,t),p=C.rotate(s.p.map((v,j)=>v+s.n[j]*.57),anim.axis,t);if(n.reduce((sum,x,j)=>sum+x*cam[j],0)>.04){const[x,y]=project(p);d+=(pen?' L':' M')+x+' '+y;pen=true;}else pen=false;}target.append(svg('path',{d,fill:'none',stroke:colors[tracked.indexOf(origin)],'stroke-width':2.7,'stroke-linecap':'round'}));}}
  }
  function drawConnections(){
    const target=$('ca-connections'),w=Math.max(280,root.clientWidth||736),h=95;target.setAttribute('viewBox',`0 0 ${w} ${h}`);target.style.height=h+'px';target.replaceChildren();
    const text=(x,y,label,cls)=>target.append(svg('text',{x,y,'text-anchor':'middle','dominant-baseline':'central',...(cls?{class:cls}:{})},label));
    if(mode==='targets'){
      const labels=tracked,xs=[w*.15,w*.5,w*.85];labels.forEach((label,i)=>{target.append(svg('circle',{cx:xs[i],cy:34,r:16,fill:'color-mix(in srgb,'+colors[i]+' 35%,var(--background))'}));text(xs[i],34,String(i+1));text(xs[i],64,label);});
      for(let i=0;i<2;i++){target.append(svg('line',{x1:xs[i]+22,y1:34,x2:xs[i+1]-25,y2:34,stroke:'var(--foreground)','stroke-width':1.5}));text(xs[i+1]-23,34,'›');}text(w/2,88,'1 → 2 → 3 → 1 · exact sticker destinations','text-small');return;
    }
    const xs=[w*.16,w*.5,w*.84],labels=[route.insertionFrom,route.insertionTo,route.interchangeFrom],roles=['Outside','Shared slot','Other'];
    labels.forEach((label,i)=>{target.append(svg('circle',{cx:xs[i],cy:51,r:17,fill:'var(--muted)',stroke:i===1?'var(--foreground)':'var(--border)','stroke-width':1.5}));text(xs[i],51,label);text(xs[i],82,roles[i],'text-small');});
    target.append(svg('line',{x1:xs[0]+22,y1:51,x2:xs[1]-23,y2:51,stroke:'var(--foreground)','stroke-width':1.5}),svg('line',{x1:xs[2]-22,y1:51,x2:xs[1]+23,y2:51,stroke:'var(--foreground)','stroke-width':1.5}));text(xs[1]-22,51,'›');text(xs[1]+22,51,'‹');text((xs[0]+xs[1])/2,22,'A · insert','text-small');text((xs[1]+xs[2])/2,22,'B · '+pretty(route.B),'text-small');
  }
  function explanation(){
    if(root.dataset.compact==='true'&&!busy){if(mode==='targets')return 'Goal: '+tracked.join(' → ')+' → '+tracked[0];if(mode==='setup')return route.setup.length?'Setup: '+pretty(route.setup)+' · '+step+'/'+moves.length+' moves':'Already prepared · no setup';if(mode==='insert')return 'A: '+route.insertionFrom+' → '+route.insertionTo+(step===moves.length?' · other layer pieces back to prepared positions':' · isolated preview');if(mode==='interchange')return 'B: '+route.interchangeFrom+' → '+route.insertionTo+' · the whole '+route.interchangeFace+' layer turns';return step===moves.length?'Exact three-cycle complete · all other pieces restored':(route.order==='AB'?'A first: desired '+route.insertionFrom:'B first: desired '+route.interchangeFrom)+' → '+route.insertionTo+' · move '+step+'/'+moves.length;}
    if(busy){const m=anim.move;return pretty([m])+' · '+names[m[0]]+' '+(m.endsWith('2')?'180°':m.endsWith("'")?'counterclockwise':'clockwise')+' viewed straight at that face. Follow the numbered stickers.';}
    if(mode==='targets')return familyInfo(record.family).label+'. The two views show the same cube. Start with “Make the shape.”';
    if(mode==='setup')return !route.setup.length?'This case already has a '+route.interchangeFace+' interchange. No setup is needed.':step===moves.length?'Shape ready: '+route.insertionFrom+' is outside the '+route.interchangeFace+' layer. Both routes will meet at '+route.insertionTo+'.':'Setup '+pretty(route.setup)+'. Track all three stickers; the buffer may move too.';
    if(mode==='insert')return step===moves.length?'Insertion complete: '+route.insertionFrom+' → '+route.insertionTo+'. The other pieces of the '+route.interchangeFace+' layer are back at their prepared positions.':'Preview A alone: '+pretty(route.A)+' brings '+route.insertionFrom+' into '+route.insertionTo+'. This preview restarts from the prepared shape.';
    if(mode==='interchange')return step===moves.length?pretty(route.B)+' brings '+route.interchangeFrom+' into '+route.insertionTo+'. The whole '+route.interchangeFace+' layer moves.':'Preview B alone: '+route.interchangeFrom+' → '+route.insertionTo+'. It starts from the same prepared shape as the insertion preview.';
    if(step===0)return (route.setup.length?'First do the setup. Then ':'')+(route.order==='AB'?'insert first':'interchange first')+': the desired cycle sends '+(route.order==='AB'?route.insertionFrom:route.interchangeFrom)+' → '+route.insertionTo+'.';
    if(step===moves.length)return 'Complete: '+tracked.join(' → ')+' → '+tracked[0]+'. All other corners and every edge are restored.';
    let n=0;const p=phases.find(p=>(n+=p.moves.length)>=step),lines={setup:'The setup is arranging a familiar shape. Every setup move will be undone at the end.',insertion:'The outside sticker enters the shared slot. Disturbance outside the working layer is temporary.',interchange:'The working layer changes which sticker occupies the shared slot.','undo-insertion':'Undo A follows the insertion path backwards, carrying a different occupant.','undo-interchange':route.order==='AB'?'Undo B completes the core cycle. '+(route.setup.length?'The setup still needs to be undone.':'The other pieces are restored.'):'Undo B restores its layer; Undo A is still needed.','undo-setup':'Undo the setup to bring the cycle back to the original three target addresses.'};return lines[p.role];
  }
  function render(){
    const state=frames[step];drawCube($('ca-front'),state);drawCube($('ca-back'),state,true);drawConnections();
    $('ca-case-title').textContent=pair+' · '+familyInfo(record.family).label;$('ca-mode-title').textContent=modeTitles[mode];$('ca-diagram-label').textContent=mode==='targets'?'Intended sticker cycle':'Plan after setup · two isolated routes into one shared slot';$('ca-count').textContent=currentCases().length+' cases in this view';$('ca-speed').value=String(speed);
    for(const b of root.querySelectorAll('[data-ca-mode]'))b.setAttribute('aria-pressed',String(b.dataset.caMode===mode));
    $('ca-addresses').replaceChildren();tracked.forEach((id,i)=>{const s=state.find(s=>s.id===id),line=node('span',undefined,'ca-address'),number=node('span',String(i+1),'ca-marker');number.style.setProperty('--ca-color',colors[i]);const moving=busy&&s.p[anim.axis]===anim.layer;line.append(number,node('span',moving?'turning…':C.address(s.p,s.n)));$('ca-addresses').append(line);});
    $('ca-caption').textContent=explanation();$('ca-play').textContent=playing?'Pause':step===moves.length&&moves.length?'Replay':'Play';$('ca-play').disabled=!moves.length||(busy&&!playing);$('ca-previous').disabled=busy||playing||step===0;$('ca-next').disabled=busy||playing||step===moves.length;$('ca-phase').disabled=busy||playing||step===moves.length;
    for(const t of root.querySelectorAll('.ca-token')){const i=Number(t.dataset.move);t.classList.toggle('ca-done',i<step);t.classList.toggle('ca-current',busy?i===anim.index:i===step-1);}
    const list=currentCases(),at=list.findIndex(c=>c.route.pair===pair);$('ca-prev-case').disabled=at<=0;$('ca-next-case').disabled=at<0||at===list.length-1;
    $('ca-front').setAttribute('aria-label','Front/Right/Up view. '+tracked.map((id,i)=>{const s=state.find(s=>s.id===id);return 'Sticker '+(i+1)+' at '+C.address(s.p,s.n);}).join('. '));
  }
  function choose(b,p,f=family,scroll=false){if(!has(b,p))return false;stop();buffer=b;pair=p;family=f==='all'||D.families[b].some(x=>x.id===f)?f:'all';if(family!=='all'&&D.buffers[b].cases[p].family!==family)family='all';mode='targets';page=Math.floor(Math.max(0,currentCases().findIndex(c=>c.route.pair===p))/12);build();options();render();renderGallery();save();if(scroll)root.scrollIntoView({behavior:'smooth',block:'start'});return true;}
  function setMode(m){if(!Object.hasOwn(modeTitles,m))return;stop();mode=m;build();render();save();}
  async function advance(delta,token=epoch){if(busy||step+delta<0||step+delta>moves.length)return;const m=delta>0?moves[step]:C.inverseMove(moves[step-1]),a=C.info(m),duration=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?0:720/speed;busy=true;anim={...a,move:m,index:delta>0?step:step-1,angle:0};render();await new Promise(resolve=>{let start;function tick(now){if(token!==epoch){resolve();return;}if(start===undefined)start=now;const f=duration?Math.min(1,(now-start)/duration):1;anim.angle=a.angle*(.5-Math.cos(f*Math.PI)/2);drawCube($('ca-front'),frames[step]);drawCube($('ca-back'),frames[step],true);if(f<1)requestAnimationFrame(tick);else resolve();}requestAnimationFrame(tick);});if(token!==epoch)return;step+=delta;busy=false;anim=null;render();save();}
  async function play(end=moves.length){if(playing){stop();render();save();return;}if(busy||!moves.length)return;if(step===moves.length)step=0;const token=++epoch;playing=true;render();while(playing&&token===epoch&&step<end){await advance(1,token);if(token!==epoch||!playing)break;if(step<end)await new Promise(resolve=>setTimeout(resolve,window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?0:360/speed));}if(token===epoch){playing=false;render();save();}}
  function familySelect(f){if(f!=='all'&&!D.families[buffer].some(x=>x.id===f))return;family=f;const list=currentCases(),p=list.some(c=>c.route.pair===pair)?pair:list[0].route.pair;choose(buffer,p,f);}
  function renderGallery(){
    const gallery=document.getElementById('ca-gallery');if(!gallery)return;const list=currentCases();page=Math.max(0,Math.min(Math.ceil(list.length/12)-1,page));gallery.replaceChildren();
    const oldTracked=tracked,oldOrigins=origins;
    for(const r of list.slice(page*12,page*12+12)){tracked=[buffer,...r.route.targets];origins=tracked.map(id=>C.home.find(s=>s.id===id).p);const card=node('article',undefined,'ca-case-card'),head=node('h3',r.route.pair+' · '+r.route.targets.join(' → ')),views=node('div',undefined,'ca-thumb-pair'),front=svg('svg',{'role':'img','aria-label':r.route.pair+' front view'}),back=svg('svg',{'role':'img','aria-label':r.route.pair+' back view'});views.append(front,back);card.append(head,views,node('p',familyInfo(r.family).label,'small'));const button=node('button','Explore '+r.route.pair,'button');button.type='button';button.addEventListener('click',()=>choose(buffer,r.route.pair,family,true));card.append(button);gallery.append(card);drawCube(front,C.home,false,true);drawCube(back,C.home,true,true);}
    tracked=oldTracked;origins=oldOrigins;document.getElementById('ca-gallery-count').textContent=(page*12+1)+'–'+Math.min((page+1)*12,list.length)+' of '+list.length+' cases';document.getElementById('ca-page-back').disabled=page===0;document.getElementById('ca-page-next').disabled=(page+1)*12>=list.length;
  }
  $('ca-buffer').addEventListener('change',e=>{const b=e.target.value,p=has(b,pair)?pair:Object.keys(D.buffers[b].cases)[0];choose(b,p,'all');});$('ca-family').addEventListener('change',e=>familySelect(e.target.value));$('ca-case').addEventListener('change',e=>choose(buffer,e.target.value));
  for(const[id,delta]of[['ca-prev-case',-1],['ca-next-case',1]])$(id).addEventListener('click',()=>{const list=currentCases(),i=list.findIndex(c=>c.route.pair===pair)+delta;if(list[i])choose(buffer,list[i].route.pair);});
  for(const b of root.querySelectorAll('[data-ca-mode]'))b.addEventListener('click',()=>setMode(b.dataset.caMode));$('ca-speed').addEventListener('change',e=>{const n=Number(e.target.value);if([.25,.5,1,2].includes(n)){speed=n;save();}});$('ca-play').addEventListener('click',()=>play());$('ca-previous').addEventListener('click',()=>advance(-1));$('ca-next').addEventListener('click',()=>advance(1));$('ca-phase').addEventListener('click',()=>{let end=0;for(const p of phases){end+=p.moves.length;if(end>step)break;}play(end);});
  for(const b of document.querySelectorAll('[data-atlas-family]'))b.addEventListener('click',()=>{if(buffer!=='UFR')choose('UFR','BP','all');familySelect(b.dataset.atlasFamily);root.scrollIntoView({behavior:'smooth'});});
  for(const[id,delta]of[['ca-page-back',-1],['ca-page-next',1]])document.getElementById(id)?.addEventListener('click',()=>{page+=delta;renderGallery();save();document.getElementById('case-gallery').scrollIntoView({behavior:'smooth'});});
  document.getElementById('ca-jump-form')?.addEventListener('submit',e=>{e.preventDefault();const p=document.getElementById('ca-jump').value.trim().toUpperCase();document.getElementById('ca-jump-error').textContent=choose(buffer,p,'all',true)?'':'Choose two stickers on different nonbuffer corners. Repeated/same-corner targets are not ordinary three-cycles.';});
  function restore(snapshot){const s=snapshot?.privateContent||snapshot||{};stop();buffer=['UFR','UBL'].includes(s.buffer)?s.buffer:'UFR';pair=has(buffer,s.pair)?s.pair:has(buffer,'BP')?'BP':Object.keys(D.buffers[buffer].cases)[0];family=s.family==='all'||D.families[buffer].some(f=>f.id===s.family)?s.family:'all';if(family!=='all'&&D.buffers[buffer].cases[pair].family!==family)family='all';mode=Object.hasOwn(modeTitles,s.mode)?s.mode:'targets';speed=[.25,.5,1,2].includes(s.speed)?s.speed:.5;page=Number.isInteger(s.page)?s.page:0;build();step=Number.isInteger(s.step)?Math.max(0,Math.min(moves.length,s.step)):0;options();render();renderGallery();}
  let saved;try{saved=JSON.parse(localStorage.getItem('three-style-visual-atlas-v1'));}catch(e){}restore(window.openai?.widgetState||saved);window.addEventListener?.('openai:set_globals',e=>{if(e.detail?.globals&&Object.hasOwn(e.detail.globals,'widgetState')){const s=e.detail.globals.widgetState;if(s?.privateContent?.source!==source)restore(s);}});new ResizeObserver(()=>{drawCube($('ca-front'),frames[step]);drawCube($('ca-back'),frames[step],true);drawConnections();}).observe(root);
  window.CornerAtlasDebug={choose,setMode,advance,play,restore,familySelect,getState:()=>({buffer,pair,family,mode,step,busy,playing,moves:moves.slice(),tracked:tracked.slice(),frames,route,page}),renderGallery};
})();
