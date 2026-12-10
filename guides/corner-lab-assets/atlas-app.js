(function(){
  'use strict';
  const root=document.getElementById('corner-atlas');if(!root)return;
  const D=window.CORNER_ATLAS,C=window.CubeLab,S=window.CORNER_CASES.stickers,$=id=>root.querySelector('#'+id),ns='http://www.w3.org/2000/svg';
  const colors=['var(--viz-series-1)','var(--viz-series-2)','var(--viz-series-3)'],pretty=ms=>ms.map(m=>m.replace("'",'′')).join(' '),names={U:'Up',D:'Down',R:'Right',L:'Left',F:'Front',B:'Back'};
  const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
  const svg=(tag,attrs,text)=>{const e=document.createElementNS(ns,tag);for(const[k,v]of Object.entries(attrs||{}))e.setAttribute(k,String(v));if(text!==undefined)e.textContent=text;return e;};
  const has=(b,p)=>!!D.buffers[b]&&Object.hasOwn(D.buffers[b].cases,p),roleLabels={setup:'Setup',insertion:'Insert A',interchange:'Interchange B','undo-insertion':'Undo A','undo-interchange':'Undo B','undo-setup':'Undo setup'};
  const modeTitles={targets:'See the intended three-sticker cycle',setup:'Set up a U- or D-layer interchange',insert:'Insertion alone · begins after the setup',interchange:'Interchange alone · begins after the setup',full:'Solve the example scramble'};
  let buffer='UFR',pair='BP',family='all',mode='full',startMode='solve',trackingMode='normal',xray=false,transparent=false,step=0,speed=.5,frames=[],moves=[],phases=[],record,route,tracked=[],origins=[],anim=null,busy=false,playing=false,epoch=0,page=0;
  const source=Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);let revision=0;
  function currentCases(){return Object.values(D.buffers[buffer].cases).filter(c=>family==='all'||c.family===family).sort((a,b)=>a.route.pair.localeCompare(b.route.pair));}
  function familyInfo(id){return D.families[buffer].find(f=>f.id===id);}
  function stop(){epoch++;busy=false;playing=false;anim=null;}
  function save(){const privateContent={buffer,pair,family,mode,startMode,trackingMode,xray,step,speed,page,source,revision:++revision};try{localStorage.setItem('three-style-visual-atlas-v1',JSON.stringify(privateContent));}catch(e){}window.openai?.setWidgetState?.({modelContent:{buffer,pair,family:familyInfo(record.family)?.label,view:mode,move:step},privateContent}).catch(()=>{});}
  function options(){
    $('ca-buffer').value=buffer;$('ca-family').replaceChildren();const all=node('option','All 378 ordinary cases');all.value='all';$('ca-family').append(all);
    for(const f of D.families[buffer]){const o=node('option',f.label+' · '+f.count);o.value=f.id;$('ca-family').append(o);}$('ca-family').value=family;
    $('ca-case').replaceChildren();for(const c of currentCases()){const o=node('option',c.route.pair+' · '+c.route.targets.join(' → '));o.value=c.route.pair;$('ca-case').append(o);}$('ca-case').value=pair;
  }
  function build(){
    record=D.buffers[buffer].cases[pair];route=record.route;
    const initial=startMode==='solve'?C.run(C.inverse(route.expanded)):C.home;
    tracked=[buffer,...route.targets].map(slot=>initial.find(s=>C.address(s.p,s.n)===slot).id);origins=tracked.map(id=>C.home.find(s=>s.id===id).p);
    const setupState=C.run(route.setup,initial);let start=initial;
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
  function hiddenAt(point,surfaces){return surfaces.some(surface=>{const q=surface.body;for(let i=1;i+1<q.length;i++){const[a,b,c]=[q[0],q[i],q[i+1]],d=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);if(Math.abs(d)<1e-8)continue;const u=((b[1]-c[1])*(point[0]-c[0])+(c[0]-b[0])*(point[1]-c[1]))/d,v=((c[1]-a[1])*(point[0]-c[0])+(a[0]-c[0])*(point[1]-c[1]))/d;if(u>=0&&v>=0&&u+v<=1&&u*a[2]+v*b[2]+(1-u-v)*c[2]>point[2]+.016)return true;}return false;});}
  function drawCube(target,state,back=false,compact=false){
    const w=Math.max(140,target.clientWidth||(compact?170:Math.max(280,(root.clientWidth||736)/2-10))),h=compact?145:Math.min(345,w*.9+30),scale=Math.min((w-24)/5.5,(h-38)/5.5),yaw=back?Math.PI+.62:.62,pitch=back?-.50:.50;
    const sy=Math.sin(yaw),cy=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch),cam=[sy*cp,sp,cy*cp],project=p=>[w/2+scale*(cy*p[0]-sy*p[2]),h/2+8+scale*(sp*(sy*p[0]+cy*p[2])-cp*p[1]),cp*(sy*p[0]+cy*p[2])+sp*p[1]];
    target.setAttribute('viewBox',`0 0 ${w} ${h}`);target.setAttribute('data-cube-style',C.appearance?.get()||'classic');target.style.height=h+'px';target.replaceChildren(svg('title',{},back?'Same cube: Back, Left, Down':'Cube: Front, Right, Up'),...C.render3D.stage(svg,w,h,{cx:w/2,cy:h/2+8,scale}));
    const text=(x,y,label,extra={})=>target.append(svg('text',{x,y,'text-anchor':'middle','dominant-baseline':'central',...extra},label));
    text(w/2,12,back?'Back · Left · Down':'Front · Right · Up',{'class':'text-small'});
    const xr=xray&&!compact,tr=transparent&&!compact,context=svg('g',{'data-ca-context':'true',opacity:tr?.15:1}),focus=svg('g',{'data-ca-focus':'true'}),labels=svg('g',{'data-ca-labels':'true'}),badgePositions=[];
    const shapes=C.render3D.surfaces(state,compact?null:anim,project,cam,{xray:xr});
    for(const surface of shapes){
      if(!surface.backFacing)context.append(svg('polygon',{points:surface.body.map(p=>p.slice(0,2).join(',')).join(' '),fill:C.render3D.bodyFill(surface.normal,cam,surface.kind,surface),stroke:C.render3D.bodyFill(surface.normal,cam,surface.kind,surface),'stroke-width':.35,'stroke-linejoin':'round',opacity:tr?.28:1}));
      const s=surface.s;if(!s)continue;
      const {sticker:quad,center}=surface,exact=tracked.indexOf(s.id),physical=group(s),centerSticker=s.home.filter(Boolean).length===1;
      if(xr&&surface.backFacing&&exact<0)continue;
      const area=Math.abs(quad.reduce((sum,p,i)=>{const q=quad[(i+1)%4];return sum+p[0]*q[1]-q[0]*p[1];},0))/2;
      const shared=!compact&&slotVisible()&&!surface.turning&&C.address(s.p,s.n)===route.insertionTo;
      const tile=svg('g',{'data-ca-sticker':s.id,'data-ca-tracked':exact,'data-ca-rear':String(surface.backFacing)});
      tile.append(...C.render3D.stickerNodes(svg,surface,C.render3D.stickerFill(s.face,surface.normal,cam),{accent:exact>=0?colors[exact]:physical>=0?colors[physical]:undefined,working:shared||(!compact&&surface.turning)}));
      if(shared)tile.append(svg('path',{d:C.render3D.roundedPath(quad),fill:'none',stroke:'var(--foreground)','stroke-width':2.6,'stroke-dasharray':'3 2'}));
      if(tr&&exact>=0&&surface.backFacing)tile.append(svg('path',{d:C.render3D.roundedPath(quad),fill:'none',stroke:'#ffffff','stroke-width':1.6,'stroke-dasharray':'4 3'}));
      if(!compact&&otherMoved(s)&&area>80)tile.append(svg('circle',{cx:center[0]+Math.sqrt(area)*.2,cy:center[1]+Math.sqrt(area)*.2,r:2.4,fill:'#e65491',stroke:'#ffffff','stroke-width':.8}));
      const destination=tr&&exact>=0?focus:context;if(!surface.backFacing||tr)destination.append(tile);
      if(exact>=0&&(xr||area>(compact?12:65))){
        const r=compact?7:10,at=center.slice();
        for(let i=0;i<9&&badgePositions.some(p=>Math.hypot(at[0]-p[0],at[1]-p[1])<24);i++){at[0]=center[0]+(i%2?1:-1)*25;at[1]=center[1]+(Math.floor(i/2)+1)*13;}
        badgePositions.push(at);
        const labelTarget=xr?labels:tile,hidden=xr&&(surface.backFacing||hiddenAt(center,shapes));
        if(at[0]!==center[0]||at[1]!==center[1])labelTarget.append(svg('path',{d:`M ${center[0]} ${center[1]} L ${at[0]} ${at[1]}`,fill:'none',stroke:colors[exact],'stroke-width':1.5}));
        labelTarget.append(svg('circle',{cx:at[0],cy:at[1],r,fill:'#101d2b',stroke:colors[exact],'stroke-width':2,'stroke-dasharray':hidden?'3 2':'','data-xray-back':String(hidden)}),svg('text',{x:at[0],y:at[1],'text-anchor':'middle','dominant-baseline':'central',fill:'#ffffff','font-size':compact?10:13,'font-weight':750,'data-ca-target-label':s.id},String(exact+1)));
        if(hidden)labelTarget.append(svg('rect',{x:at[0]-17,y:at[1]+12,width:34,height:13,rx:3,fill:'#172333'}),svg('text',{x:at[0],y:at[1]+19,'text-anchor':'middle','dominant-baseline':'central',fill:'#ffe0a3','font-size':8,'font-weight':750,'data-xray-back-label':s.id},'BACK'));
      }else if(centerSticker&&area>65&&!compact)tile.append(svg('text',{x:center[0],y:center[1],'text-anchor':'middle','dominant-baseline':'central',fill:C.render3D.labelColor(s.face,surface.normal,cam),'font-weight':700},s.face));
    }
    target.append(context,focus);
    if(!compact){
      const home=C.home.find(s=>s.id===buffer),axes=[0,1,2].filter(i=>!home.n[i]),q=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>{const p=home.p.map((x,i)=>x+home.n[i]*.515);p[axes[0]]+=u*.442;p[axes[1]]+=v*.442;return project(p);}),facing=home.n.reduce((sum,n,i)=>sum+n*cam[i],0)>.12;
      const mark=svg('g',{'data-ca-buffer-slot':buffer});
      if(facing||tr){const d=C.render3D.roundedPath(q);mark.append(svg('path',{d,fill:'none',stroke:'#ffffff','stroke-width':4.5,'stroke-dasharray':'4 3'}),svg('path',{d,fill:'none',stroke:'#152333','stroke-width':1.8,'stroke-dasharray':'4 3'}));}
      const letter=Object.keys(S).find(k=>S[k].label===buffer),label='BUFFER '+letter+' · '+buffer+(facing?'':tr?' · through cube':' · far side');
      mark.append(svg('text',{x:w/2,y:h-10,'text-anchor':'middle','font-size':11,'font-weight':650,fill:'var(--foreground)'},label));target.append(mark);
    }
    if(!compact&&anim){const focus=mode==='insert'?route.insertionFrom:mode==='interchange'?route.interchangeFrom:null,origin=focus&&tracked.find((id,i)=>route.setupTargets[i]===focus),s=origin&&state.find(x=>x.id===origin);if(s&&s.p[anim.axis]===anim.layer){let d='',pen=false;for(let i=0;i<=28;i++){const t=anim.angle*i/28,n=C.rotate(s.n,anim.axis,t),p=C.rotate(s.p.map((v,j)=>v+s.n[j]*.57),anim.axis,t);if(tr||n.reduce((sum,x,j)=>sum+x*cam[j],0)>.04){const[x,y]=project(p);d+=(pen?' L':' M')+x+' '+y;pen=true;}else pen=false;}target.append(svg('path',{d,fill:'none',stroke:colors[tracked.indexOf(origin)],'stroke-width':2.7,'stroke-linecap':'round'}));}}
    target.append(labels);
  }
  function drawConnections(){
    const target=$('ca-connections'),w=Math.max(280,root.clientWidth||736),h=95;target.setAttribute('viewBox',`0 0 ${w} ${h}`);target.style.height=h+'px';target.replaceChildren();
    const text=(x,y,label,cls)=>target.append(svg('text',{x,y,'text-anchor':'middle','dominant-baseline':'central',...(cls?{class:cls}:{})},label));
    if(mode==='targets'){
      const labels=[buffer,...route.targets],xs=[w*.15,w*.5,w*.85];labels.forEach((label,i)=>{target.append(svg('circle',{cx:xs[i],cy:34,r:16,fill:'color-mix(in srgb,'+colors[i]+' 35%,var(--background))'}));text(xs[i],34,String(i+1));text(xs[i],64,label);});
      for(let i=0;i<2;i++){target.append(svg('line',{x1:xs[i]+22,y1:34,x2:xs[i+1]-25,y2:34,stroke:'var(--foreground)','stroke-width':1.5}));text(xs[i+1]-23,34,'›');}text(w/2,88,'1 → 2 → 3 → 1 · exact sticker destinations','text-small');return;
    }
    const xs=[w*.16,w*.5,w*.84],labels=[route.insertionFrom,route.insertionTo,route.interchangeFrom],roles=['Outside','Shared slot','Other'];
    labels.forEach((label,i)=>{target.append(svg('circle',{cx:xs[i],cy:51,r:17,fill:'var(--muted)',stroke:i===1?'var(--foreground)':'var(--border)','stroke-width':1.5}));text(xs[i],51,label);text(xs[i],82,roles[i],'text-small');});
    target.append(svg('line',{x1:xs[0]+22,y1:51,x2:xs[1]-23,y2:51,stroke:'var(--foreground)','stroke-width':1.5}),svg('line',{x1:xs[2]-22,y1:51,x2:xs[1]+23,y2:51,stroke:'var(--foreground)','stroke-width':1.5}));text(xs[1]-22,51,'›');text(xs[1]+22,51,'‹');text((xs[0]+xs[1])/2,22,'A · insert','text-small');text((xs[1]+xs[2])/2,22,'B · '+pretty(route.B),'text-small');
  }
  function explanation(){
    if(startMode==='solve'&&mode==='full'&&!busy){if(step===0)return 'The inverse scramble is already applied. Follow the numbered pieces through the full commutator; each returns to its home. The buffer outline marks a fixed slot.';if(step===moves.length)return C.moved(frames[step]).length===0?'Solved: every corner and edge is home. Replay or choose another pair.':'The sequence is complete; inspect the remaining pieces.';}
    if(root.dataset.compact==='true'&&!busy){if(mode==='targets')return 'Goal: '+tracked.join(' → ')+' → '+tracked[0];if(mode==='setup')return route.setup.length?'Setup: '+pretty(route.setup)+' · '+step+'/'+moves.length+' moves':'Already prepared · no setup';if(mode==='insert')return 'A: '+route.insertionFrom+' → '+route.insertionTo+(step===moves.length?' · other layer pieces back to prepared positions':' · isolated preview');if(mode==='interchange')return 'B: '+route.interchangeFrom+' → '+route.insertionTo+' · the whole '+route.interchangeFace+' layer turns';return step===moves.length?'Exact three-cycle complete · all other pieces restored':(route.order==='AB'?'A first: desired '+route.insertionFrom:'B first: desired '+route.interchangeFrom)+' → '+route.insertionTo+' · move '+step+'/'+moves.length;}
    if(busy){const m=anim.move;return pretty([m])+' · '+names[m[0]]+' '+(m.endsWith('2')?'180°':m.endsWith("'")?'counterclockwise':'clockwise')+' viewed straight at that face. Follow the numbered stickers.';}
    if(mode==='targets')return familyInfo(record.family).label+'. '+(startMode==='solve'?'The cube shows this pair’s scramble. Numbers follow the pieces initially in the buffer and target slots.':'The cube starts solved. Numbers identify the three home stickers.')+' Both views show the same cube.';
    if(mode==='setup')return !route.setup.length?'This case already has a '+route.interchangeFace+' interchange. No setup is needed.':step===moves.length?'Shape ready: '+route.insertionFrom+' is outside the '+route.interchangeFace+' layer. Both routes will meet at '+route.insertionTo+'.':'Setup '+pretty(route.setup)+'. Track all three stickers; the buffer may move too.';
    if(mode==='insert'&&startMode==='solve')return 'Independent insertion trial from the prepared scramble. '+pretty(route.A)+' carries the contents of '+route.insertionFrom+' to '+route.insertionTo+'. This alone does not solve the case.';
    if(mode==='interchange'&&startMode==='solve')return 'Independent interchange trial from the prepared scramble. '+pretty(route.B)+' carries the contents of '+route.interchangeFrom+' to '+route.insertionTo+'. This alone does not solve the case.';
    if(mode==='insert')return step===moves.length?'Insertion complete: '+route.insertionFrom+' → '+route.insertionTo+'. The other pieces of the '+route.interchangeFace+' layer are back at their prepared positions.':'Preview A alone: '+pretty(route.A)+' brings '+route.insertionFrom+' into '+route.insertionTo+'. This preview restarts from the prepared shape.';
    if(mode==='interchange')return step===moves.length?pretty(route.B)+' brings '+route.interchangeFrom+' into '+route.insertionTo+'. The whole '+route.interchangeFace+' layer moves.':'Preview B alone: '+route.interchangeFrom+' → '+route.insertionTo+'. It starts from the same prepared shape as the insertion preview.';
    if(step===0)return (route.setup.length?'First do the setup. Then ':'')+(route.order==='AB'?'insert first':'interchange first')+': the desired cycle sends '+(route.order==='AB'?route.insertionFrom:route.interchangeFrom)+' → '+route.insertionTo+'.';
    if(step===moves.length)return 'Complete: '+tracked.join(' → ')+' → '+tracked[0]+'. All other corners and every edge are restored.';
    let n=0;const p=phases.find(p=>(n+=p.moves.length)>=step),lines={setup:'The setup is arranging a familiar shape. Every setup move will be undone at the end.',insertion:'The outside sticker enters the shared slot. Disturbance outside the working layer is temporary.',interchange:'The working layer changes which sticker occupies the shared slot.','undo-insertion':'Undo A follows the insertion path backwards, carrying a different occupant.','undo-interchange':route.order==='AB'?'Undo B completes the core cycle. '+(route.setup.length?'The setup still needs to be undone.':'The other pieces are restored.'):'Undo B restores its layer; Undo A is still needed.','undo-setup':'Undo the setup to bring the cycle back to the original three target addresses.'};return lines[p.role];
  }
  function render(){
    const state=frames[step];drawCube($('ca-front'),state);drawCube($('ca-back'),state,true);drawConnections();
    $('ca-case-title').textContent=pair+' · '+familyInfo(record.family).label;$('ca-mode-title').textContent=mode==='full'?(startMode==='solve'?'Solve the example scramble':'Demonstrate the cycle from solved'):modeTitles[mode];$('ca-start-mode').value=startMode;$('ca-tracking-mode').value=trackingMode;$('ca-scramble').textContent=pretty(C.inverse(route.expanded));$('ca-start-note').textContent=startMode==='solve'?(mode==='insert'||mode==='interchange'?'Independent ingredient trial: the scramble and setup are already applied. Choose Solve the case to restart the full solve.':'The example scramble is already applied. Play the full algorithm to solve it.'):'Solved-cube demonstration: the algorithm shows its cycle, leaving these three corners displaced.';$('ca-diagram-label').textContent=mode==='targets'?'Intended sticker cycle':'Plan after setup · two isolated routes into one shared slot';$('ca-count').textContent=currentCases().length+' cases in this view';$('ca-speed').value=String(speed);
    for(const b of root.querySelectorAll('[data-ca-mode]'))b.setAttribute('aria-pressed',String(b.dataset.caMode===mode));
    $('ca-addresses').replaceChildren();tracked.forEach((id,i)=>{const s=state.find(s=>s.id===id),line=node('span',undefined,'ca-address'),number=node('span',String(i+1),'ca-marker');number.style.setProperty('--ca-color',colors[i]);const moving=busy&&s.p[anim.axis]===anim.layer;line.append(number,node('span',moving?'turning…':C.address(s.p,s.n)+' · home '+id));$('ca-addresses').append(line);});
    $('ca-legend').textContent=(startMode==='solve'?'1 = piece initially in the buffer · 2 = piece initially at target 1 · 3 = piece initially at target 2. ':'1 = home buffer sticker · 2 and 3 = home target stickers. ')+(xray?'Dashed badges marked BACK are behind the visible shell. ':'Numbers stay on the same pieces as they move. ');$('ca-caption').textContent=explanation();$('ca-play').textContent=playing?'Pause':step===moves.length&&moves.length?'Replay':'Play';$('ca-play').disabled=!moves.length||(busy&&!playing);$('ca-previous').disabled=busy||playing||step===0;$('ca-next').disabled=busy||playing||step===moves.length;$('ca-phase').disabled=busy||playing||step===moves.length;
    for(const t of root.querySelectorAll('.ca-token')){const i=Number(t.dataset.move);t.classList.toggle('ca-done',i<step);t.classList.toggle('ca-current',busy?i===anim.index:i===step-1);}
    const list=currentCases(),at=list.findIndex(c=>c.route.pair===pair);$('ca-prev-case').disabled=at<=0;$('ca-next-case').disabled=at<0||at===list.length-1;
    $('ca-front').setAttribute('aria-label','Front/Right/Up view. '+tracked.map((id,i)=>{const s=state.find(s=>s.id===id);return 'Sticker '+(i+1)+' at '+C.address(s.p,s.n);}).join('. '));
  }
  function choose(b,p,f=family,scroll=false){if(!has(b,p))return false;stop();buffer=b;pair=p;family=f==='all'||D.families[b].some(x=>x.id===f)?f:'all';if(family!=='all'&&D.buffers[b].cases[p].family!==family)family='all';mode='full';page=Math.floor(Math.max(0,currentCases().findIndex(c=>c.route.pair===p))/12);build();options();render();renderGallery();save();if(scroll)root.scrollIntoView({behavior:'smooth',block:'start'});return true;}
  function setStartMode(value){if(!['solve','effect'].includes(value))return;stop();startMode=value;mode='full';build();render();renderGallery();save();}
  function setTrackingMode(value){trackingMode=['normal','labels','transparent'].includes(value)?value:'normal';xray=trackingMode!=='normal';transparent=trackingMode==='transparent';render();save();}
  function setXray(value){setTrackingMode(value?'transparent':'normal');}
  function setMode(m){if(!Object.hasOwn(modeTitles,m))return;stop();mode=m;build();render();save();}
  async function advance(delta,token=epoch){if(busy||step+delta<0||step+delta>moves.length)return;const m=delta>0?moves[step]:C.inverseMove(moves[step-1]),a=C.info(m),duration=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?0:720/speed;busy=true;anim={...a,move:m,index:delta>0?step:step-1,angle:0};render();await new Promise(resolve=>{let start;function tick(now){if(token!==epoch){resolve();return;}if(start===undefined)start=now;const f=duration?Math.min(1,(now-start)/duration):1;anim.angle=a.angle*(.5-Math.cos(f*Math.PI)/2);drawCube($('ca-front'),frames[step]);drawCube($('ca-back'),frames[step],true);if(f<1)requestAnimationFrame(tick);else resolve();}requestAnimationFrame(tick);});if(token!==epoch)return;step+=delta;busy=false;anim=null;render();save();}
  async function play(end=moves.length){if(playing){stop();render();save();return;}if(busy||!moves.length)return;if(step===moves.length)step=0;const token=++epoch;playing=true;render();while(playing&&token===epoch&&step<end){await advance(1,token);if(token!==epoch||!playing)break;if(step<end)await new Promise(resolve=>setTimeout(resolve,window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?0:360/speed));}if(token===epoch){playing=false;render();save();}}
  function familySelect(f){if(f!=='all'&&!D.families[buffer].some(x=>x.id===f))return;family=f;const list=currentCases(),p=list.some(c=>c.route.pair===pair)?pair:list[0].route.pair;choose(buffer,p,f);}
  function renderGallery(){
    const gallery=document.getElementById('ca-gallery');if(!gallery)return;const list=currentCases();page=Math.max(0,Math.min(Math.ceil(list.length/12)-1,page));gallery.replaceChildren();
    const oldTracked=tracked,oldOrigins=origins;
    for(const r of list.slice(page*12,page*12+12)){const initial=startMode==='solve'?C.run(C.inverse(r.route.expanded)):C.home;tracked=[buffer,...r.route.targets].map(slot=>initial.find(s=>C.address(s.p,s.n)===slot).id);origins=tracked.map(id=>C.home.find(s=>s.id===id).p);const card=node('article',undefined,'ca-case-card'),head=node('h3',r.route.pair+' · '+r.route.targets.join(' → ')),views=node('div',undefined,'ca-thumb-pair'),front=svg('svg',{'role':'img','aria-label':r.route.pair+' front view'}),back=svg('svg',{'role':'img','aria-label':r.route.pair+' back view'});views.append(front,back);card.append(head,views,node('p',familyInfo(r.family).label,'small'));const button=node('button','Explore '+r.route.pair,'button');button.type='button';button.addEventListener('click',()=>choose(buffer,r.route.pair,family,true));card.append(button);gallery.append(card);drawCube(front,initial,false,true);drawCube(back,initial,true,true);}
    tracked=oldTracked;origins=oldOrigins;document.getElementById('ca-gallery-count').textContent=(page*12+1)+'–'+Math.min((page+1)*12,list.length)+' of '+list.length+' cases';document.getElementById('ca-page-back').disabled=page===0;document.getElementById('ca-page-next').disabled=(page+1)*12>=list.length;
  }
  C.appearance?.bindSelect($('ca-cube-style'));
  $('ca-start-mode').addEventListener('change',e=>setStartMode(e.target.value));$('ca-tracking-mode').addEventListener('change',e=>setTrackingMode(e.target.value));
  $('ca-buffer').addEventListener('change',e=>{const b=e.target.value,p=has(b,pair)?pair:Object.keys(D.buffers[b].cases)[0];choose(b,p,'all');});$('ca-family').addEventListener('change',e=>familySelect(e.target.value));$('ca-case').addEventListener('change',e=>choose(buffer,e.target.value));
  for(const[id,delta]of[['ca-prev-case',-1],['ca-next-case',1]])$(id).addEventListener('click',()=>{const list=currentCases(),i=list.findIndex(c=>c.route.pair===pair)+delta;if(list[i])choose(buffer,list[i].route.pair);});
  for(const b of root.querySelectorAll('[data-ca-mode]'))b.addEventListener('click',()=>setMode(b.dataset.caMode));$('ca-speed').addEventListener('change',e=>{const n=Number(e.target.value);if([.25,.5,1,2].includes(n)){speed=n;save();}});$('ca-play').addEventListener('click',()=>play());$('ca-previous').addEventListener('click',()=>advance(-1));$('ca-next').addEventListener('click',()=>advance(1));$('ca-phase').addEventListener('click',()=>{let end=0;for(const p of phases){end+=p.moves.length;if(end>step)break;}play(end);});
  for(const b of document.querySelectorAll('[data-atlas-family]'))b.addEventListener('click',()=>{if(buffer!=='UFR')choose('UFR','BP','all');familySelect(b.dataset.atlasFamily);root.scrollIntoView({behavior:'smooth'});});
  for(const[id,delta]of[['ca-page-back',-1],['ca-page-next',1]])document.getElementById(id)?.addEventListener('click',()=>{page+=delta;renderGallery();save();document.getElementById('case-gallery').scrollIntoView({behavior:'smooth'});});
  document.getElementById('ca-jump-form')?.addEventListener('submit',e=>{e.preventDefault();const p=document.getElementById('ca-jump').value.trim().toUpperCase();document.getElementById('ca-jump-error').textContent=choose(buffer,p,'all',true)?'':'Choose two stickers on different nonbuffer corners. Repeated/same-corner targets are not ordinary three-cycles.';});
  function restore(snapshot){const s=snapshot?.privateContent||snapshot||{};stop();buffer=['UFR','UBL'].includes(s.buffer)?s.buffer:'UFR';pair=has(buffer,s.pair)?s.pair:has(buffer,'BP')?'BP':Object.keys(D.buffers[buffer].cases)[0];family=s.family==='all'||D.families[buffer].some(f=>f.id===s.family)?s.family:'all';if(family!=='all'&&D.buffers[buffer].cases[pair].family!==family)family='all';mode=Object.hasOwn(modeTitles,s.mode)?s.mode:'full';startMode=s.startMode==='effect'?'effect':'solve';trackingMode=['normal','labels','transparent'].includes(s.trackingMode)?s.trackingMode:s.xray===true?'transparent':'normal';xray=trackingMode!=='normal';transparent=trackingMode==='transparent';speed=[.25,.5,1,2].includes(s.speed)?s.speed:.5;page=Number.isInteger(s.page)?s.page:0;build();step=Number.isInteger(s.step)?Math.max(0,Math.min(moves.length,s.step)):0;options();render();renderGallery();}
  let saved;try{saved=JSON.parse(localStorage.getItem('three-style-visual-atlas-v1'));}catch(e){}restore(window.openai?.widgetState||saved);window.addEventListener?.('openai:set_globals',e=>{if(e.detail?.globals&&Object.hasOwn(e.detail.globals,'widgetState')){const s=e.detail.globals.widgetState;if(s?.privateContent?.source!==source)restore(s);}});new ResizeObserver(()=>{drawCube($('ca-front'),frames[step]);drawCube($('ca-back'),frames[step],true);drawConnections();}).observe(root);
  C.appearance?.subscribe(()=>{render();renderGallery();});
  const freePlay=C.mountFreePlay?.({anchor:$('ca-front'),getState:()=>frames[step],getTracked:()=>tracked,pause:()=>{stop();render();},speed:()=>speed,title:'Play with this case'});
  window.CornerAtlasDebug={freePlay,choose,setMode,setStartMode,setXray,setTrackingMode,advance,play,restore,familySelect,getState:()=>({buffer,pair,family,mode,startMode,trackingMode,xray,step,busy,playing,moves:moves.slice(),tracked:tracked.slice(),frames,route,page}),renderGallery};
})();
