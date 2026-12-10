(function(global){
  'use strict';
  if(global.CubeLab?.render3D)return;
  const normals={U:[0,1,0],D:[0,-1,0],F:[0,0,1],B:[0,0,-1],R:[1,0,0],L:[-1,0,0]};
  const defs={R:[0,1,-1],L:[0,-1,1],U:[1,1,-1],D:[1,-1,1],F:[2,1,-1],B:[2,-1,1]};
  const same=(a,b)=>a.every((n,i)=>n===b[i]);
  function address(p,n){const f=Object.keys(normals).find(k=>same(normals[k],n));return f+[p[1]?(p[1]>0?'U':'D'):'',p[2]?(p[2]>0?'F':'B'):'',p[0]?(p[0]>0?'R':'L'):''].filter(x=>x&&x!==f).join('');}
  const home=[];
  Object.entries(normals).forEach(([face,n])=>{const axes=[0,1,2].filter(i=>!n[i]);for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const p=n.slice();p[axes[0]]=a;p[axes[1]]=b;home.push({id:address(p,n),face,p,n:n.slice(),home:p.slice(),normal:n.slice()});}});
  function rotate(v,axis,t){const[x,y,z]=v,c=Math.cos(t),s=Math.sin(t);return axis===0?[x,y*c-z*s,y*s+z*c]:axis===1?[x*c+z*s,y,-x*s+z*c]:[x*c-y*s,x*s+y*c,z];}
  function info(move){const[axis,layer,sign]=defs[move[0]];return{axis,layer,angle:sign*Math.PI/2*(move.endsWith('2')?2:move.endsWith("'")?-1:1)};}
  function apply(state,move){const a=info(move);return state.map(s=>s.p[a.axis]===a.layer?{...s,p:rotate(s.p,a.axis,a.angle).map(Math.round),n:rotate(s.n,a.axis,a.angle).map(Math.round)}:s);}
  const inverseMove=m=>m.endsWith('2')?m:m.endsWith("'")?m.slice(0,-1):m+"'";
  const inverse=moves=>moves.slice().reverse().map(inverseMove);
  const run=(moves,state=home)=>moves.reduce((s,m)=>apply(s,m),state);
  function parse(value){const s=value.trim().replace(/[’′]/g,"'");if(!s)return[];const tokens=s.split(/\s+/);if(tokens.length>80||tokens.some(x=>!/^([UDRLFB])('|2)?$/.test(x)))throw Error('Use spaced face turns only, such as R\u2032 D\u2032 R. Allowed faces: U D R L F B; suffix: \u2032 or 2.');return tokens;}
  function moved(state){return state.filter(s=>!same(s.p,s.home)||!same(s.n,s.normal));}
  function verify(moves,tracked){const final=run(moves),wanted=tracked.map(id=>home.find(s=>s.id===id));const mapping=tracked.map((id,i)=>{const s=final.find(x=>x.id===id),expected=wanted[(i+1)%3];return{from:id,to:address(s.p,s.n),expected:expected.id,correct:same(s.p,expected.p)&&same(s.n,expected.n)};});const extra=moved(final).filter(s=>!wanted.some(t=>same(t.p,s.home)));return{ok:mapping.every(x=>x.correct)&&extra.length===0,mapping,extraPieces:new Set(extra.map(s=>s.home.join(','))).size,movedStickers:moved(final).length};}
  function frames(moves,scramble=false){let state=scramble?run(inverse(moves)):home;const out=[state];for(const m of moves){state=apply(state,m);out.push(state);}return out;}
  const ns='http://www.w3.org/2000/svg';
  function svgEl(tag,attrs={},text){const e=document.createElementNS(ns,tag);Object.entries(attrs).forEach(([k,v])=>e.setAttribute(k,String(v)));if(text!==undefined)e.textContent=text;return e;}
  const hues=['#2679ab','#c1741e','#8c53a0'];
  const faceColors={U:'#f4f0df',D:'#e4c948',F:'#45a783',B:'#568ac8',R:'#d96a5f',L:'#edaa60'};
  // One appearance preference is shared by every cube on this origin. It is
  // independent of moves, cameras and learning progress, so changing it is safe
  // even halfway through a turn or while comparing two synchronized views.
  const appearance=(()=>{
    const key='three-style-cube-appearance-v1',listeners=new Set(),bound=new WeakMap();
    const styles=Object.freeze([
      {id:'classic',label:'Classic · black plastic + stickers'},
      {id:'stickerless',label:'Stickerless · bright molded colors'},
      {id:'white',label:'White plastic + stickers'},
      {id:'pastel',label:'Pastel · stickerless colors'}
    ].map(Object.freeze));
    const valid=id=>styles.some(style=>style.id===id);
    const storage=()=>{try{return global.localStorage||(typeof localStorage!=='undefined'?localStorage:null);}catch(_){return null;}};
    const decode=value=>{try{const data=typeof value==='string'?JSON.parse(value):value;return data?.version===1&&valid(data.style)?data.style:null;}catch(_){return null;}};
    const fromDisk=()=>{try{return decode(storage()?.getItem(key));}catch(_){return null;}};
    const fromBackup=()=>{try{return decode(global.CubeStore?.get()?.ui?.legacy?.[key]);}catch(_){return null;}};
    let current=fromDisk()||fromBackup()||'classic';
    const notify=()=>{for(const fn of listeners)try{fn(current);}catch(_){/* A detached lesson must not block the other views. */}};
    function apply(id,persist){
      if(!valid(id))return current;
      const changed=current!==id;current=id;
      if(persist){
        const snapshot={version:1,style:id};
        try{storage()?.setItem(key,JSON.stringify(snapshot));}catch(_){/* Keep the live selection when storage is unavailable. */}
        try{if(global.CubeStore&&fromBackup()!==id)global.CubeStore.update(state=>{state.ui.legacy={...state.ui.legacy,[key]:snapshot};});}catch(_){/* The origin may use only the legacy bridge. */}
      }
      if(changed)notify();
      return current;
    }
    function subscribe(fn){if(typeof fn!=='function')return()=>{};listeners.add(fn);return()=>listeners.delete(fn);}
    function bindSelect(select){
      if(!select)return()=>{};
      if(bound.has(select))return bound.get(select);
      const doc=select.ownerDocument||(typeof document!=='undefined'?document:null);
      if(!doc?.createElement)return()=>{};
      select.replaceChildren(...styles.map(style=>{const option=doc.createElement('option');option.value=style.id;option.textContent=style.label;return option;}));
      select.value=current;
      const sync=subscribe(id=>{select.value=id;}),change=()=>apply(select.value,true);
      select.addEventListener('change',change);
      const release=()=>{sync();select.removeEventListener?.('change',change);bound.delete(select);};bound.set(select,release);return release;
    }
    function refresh(){
      const id=fromBackup()||fromDisk();
      if(id){
        // Standalone lessons do not all load the legacy bridge. Keep a restored
        // backup preference in the direct key too, so a reload cannot revive the previous choice.
        if(fromDisk()!==id)try{storage()?.setItem(key,JSON.stringify({version:1,style:id}));}catch(_){}
        apply(id,false);
      }
      return current;
    }
    global.addEventListener?.('storage',event=>{if(event.key===key)apply(event.newValue===null?'classic':decode(event.newValue),false);else if(event.key===null)apply('classic',false);});
    global.addEventListener?.('cube:synced',refresh);
    global.addEventListener?.('cube:state',refresh);
    return Object.freeze({key,styles,get:()=>current,set:id=>apply(id,true),subscribe,bindSelect,refresh});
  })();
  // Actual chamfered cubies, shared by every lesson renderer. The cube state
  // stays exact; only these projected meshes move between integer positions.
  const render3D=(()=>{
    const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),unit=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l);};
    const plastic={U:'#f5f5eb',D:'#ffd42a',F:'#16b87a',B:'#337fe5',R:'#eb4b42',L:'#ff922d'};
    const pastel={U:'#faf6ed',D:'#f4db75',F:'#80cbaa',B:'#8eb9ee',R:'#e99b9d',L:'#f1ba81'};
    const material=()=>{const id=appearance.get();return{id,molded:id==='stickerless'||id==='pastel',palette:id==='pastel'?pastel:plastic};};
    const mesh=[],cubies=[],half=.485,flat=.427;
    for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++)if(x||y||z)cubies.push([x,y,z]);
    for(const normal of Object.values(normals)){
      const axes=[0,1,2].filter(i=>!normal[i]);
      const vertices=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>{const p=normal.map(n=>n*half);p[axes[0]]=u*flat;p[axes[1]]=v*flat;return p;});
      mesh.push({normal,vertices,kind:'face',axes});
    }
    for(let a=0;a<3;a++)for(let b=a+1;b<3;b++)for(const sa of [-1,1])for(const sb of [-1,1]){
      const c=3-a-b,n=[0,0,0];n[a]=sa;n[b]=sb;
      const vertices=[[-1,0],[1,0],[1,1],[-1,1]].map(([end,side])=>{const p=[0,0,0];p[a]=sa*(side?flat:half);p[b]=sb*(side?half:flat);p[c]=end*flat;return p;});
      mesh.push({normal:unit(n),vertices,kind:'bevel'});
    }
    for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1]){
      const signs=[x,y,z],vertices=[0,1,2].map(axis=>signs.map((s,i)=>s*(i===axis?half:flat)));
      mesh.push({normal:unit(signs),vertices,kind:'bevel'});
    }
    function surfaces(state,anim,project,eye,{xray=false}={}){
      const style=material(),stickers=new Map(state.map(s=>[s.p.join(',')+'/'+s.n.join(','),s])),out=[];
      const midpoint=(a,b)=>a.map((v,i)=>(v+b[i])/2);
      for(const position of cubies){
        const turning=!!(anim&&position[anim.axis]===anim.layer),transform=v=>turning?rotate(v,anim.axis,anim.angle):v;
        for(const part of mesh){
          const normal=transform(part.normal),visibility=dot(normal,eye),backFacing=visibility<=.018;
          const s=part.kind==='face'?stickers.get(position.join(',')+'/'+part.normal.join(',')):null;
          // X-ray adds physical rear stickers. Back-facing plastic stays culled.
          if(backFacing&&!(xray&&s))continue;
          // On a molded cubie the bevel belongs to its neighboring color panels.
          // Split shared bevels instead of averaging colors into muddy seams.
          const neighbors=part.normal.map((v,axis)=>{
            if(!v)return null;const n=[0,0,0];n[axis]=Math.sign(v);
            return stickers.get(position.join(',')+'/'+n.join(','))||null;
          }).filter(Boolean);
          let patches=[{vertices:part.vertices,face:s?.face||neighbors[0]?.face||null}];
          if(style.molded&&part.kind==='bevel'&&neighbors.length>1){
            if(part.vertices.length===4){
              const q=part.vertices,a=midpoint(q[0],q[3]),b=midpoint(q[1],q[2]);
              const closest=vertex=>neighbors.reduce((best,item)=>dot(vertex,item.n)>dot(vertex,best.n)?item:best).face;
              patches=[{vertices:[q[0],q[1],b,a],face:closest(q[0])},{vertices:[a,b,q[2],q[3]],face:closest(q[2])}];
            }else if(neighbors.length===2){
              const q=part.vertices,nearest=item=>q.reduce((best,vertex)=>dot(vertex,item.n)>dot(best,item.n)?vertex:best),a=nearest(neighbors[0]),b=nearest(neighbors[1]),third=q.find(vertex=>vertex!==a&&vertex!==b),mid=midpoint(a,b);
              patches=[{vertices:[a,mid,third],face:neighbors[0].face},{vertices:[mid,b,third],face:neighbors[1].face}];
            }else{
              const q=part.vertices,center=[0,1,2].map(axis=>q.reduce((sum,p)=>sum+p[axis],0)/3);
              patches=q.map((vertex,i)=>({vertices:[vertex,midpoint(vertex,q[(i+1)%3]),center,midpoint(vertex,q[(i+2)%3])],face:neighbors.reduce((best,item)=>dot(vertex,item.n)>dot(vertex,best.n)?item:best).face}));
            }
          }
          for(const patch of patches){
            const body=patch.vertices.map(v=>project(transform(v.map((x,i)=>x+position[i]))));
            const inset=style.molded?flat:.405;
            const sticker=s?[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>{const p=position.map((x,i)=>x+part.normal[i]*.493);p[part.axes[0]]+=u*inset;p[part.axes[1]]+=v*inset;return project(transform(p));}):null;
            const center=s?project(transform(position.map((x,i)=>x+part.normal[i]*.496))):[0,1,2].map(i=>body.reduce((sum,p)=>sum+p[i],0)/body.length);
            out.push({s:s||null,body,sticker,center,normal,visibility,backFacing,turning,position,kind:part.kind,materialFace:patch.face,materialStyle:style.id});
          }
        }
      }
      return out.sort((a,b)=>a.center[2]-b.center[2]);
    }
    function light(normal,eye){
      const right=unit([eye[2],0,-eye[0]]),up=[eye[1]*right[2],eye[2]*right[0]-eye[0]*right[2],-eye[1]*right[0]];
      const lamp=unit(eye.map((v,i)=>v*.65+up[i]*.85-right[i]*.45));
      return Math.max(0,dot(normal,lamp));
    }
    function tint(hex,factor,shine=0){return '#'+[1,3,5].map(i=>Math.round(Math.max(0,Math.min(255,parseInt(hex.slice(i,i+2),16)*factor+shine))).toString(16).padStart(2,'0')).join('');}
    function bodyFill(normal,eye,kind,surface){
      const l=light(normal,eye),style=material();
      if(style.molded&&surface?.materialFace)return tint(style.palette[surface.materialFace],.64+l*.34,kind==='bevel'?5:3);
      if(style.id==='white')return tint('#f1f1e9',.64+l*.34,kind==='bevel'?5:2);
      return tint('#303947',.48+l*.67,kind==='bevel'?7:0);
    }
    function stickerFill(face,normal,eye){return tint(material().palette[face]||'#9ba9ba',.68+light(normal,eye)*.30,4);}
    function labelColor(face,normal,eye){
      const hex=stickerFill(face,normal,eye),channels=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
      const luminance=channels[0]*.2126+channels[1]*.7152+channels[2]*.0722;
      return (luminance+.05)/.05>=1.05/(luminance+.05)?'#000':'#fff';
    }
    function roundedPath(q,f=.13){
      const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t),fmt=p=>p.slice(0,2).map(v=>Number(v.toFixed(3))).join(' ');
      let d='';for(let i=0;i<q.length;i++){const p=q[i],prev=q[(i+q.length-1)%q.length],next=q[(i+1)%q.length],a=lerp(p,prev,f),b=lerp(p,next,f);d+=(i?' L ':'M ')+fmt(a)+' Q '+fmt(p)+' '+fmt(b);}return d+' Z';
    }
    let shadowId=0;
    function stage(el,w,h,{cx=w/2,cy=h/2,scale=Math.min(w,h)/5}={}){
      const id='cube-contact-'+(++shadowId),defs=el('defs'),gradient=el('radialGradient',{id});
      gradient.append(el('stop',{offset:'0%','stop-color':'#020813','stop-opacity':'.28'}),el('stop',{offset:'60%','stop-color':'#020813','stop-opacity':'.11'}),el('stop',{offset:'100%','stop-color':'#020813','stop-opacity':'0'}));defs.append(gradient);
      return[defs,el('ellipse',{cx,cy:Math.min(h-12,cy+scale*2.12),rx:scale*1.94,ry:scale*.32,fill:'url(#'+id+')','pointer-events':'none','data-cube-shadow':'true'})];
    }
    function stickerNodes(el,surface,fill,{accent=null,working=false}={}){
      const molded=material().molded,q=surface.sticker,d=roundedPath(q,molded?.035:.13),nodes=[el('path',{d,fill,stroke:molded?'none':'#0b1220','stroke-width':molded?0:.7,'stroke-linejoin':'round','data-cube-sticker-surface':'true','data-cube-material':appearance.get(),'data-quad':q.map(p=>p.slice(0,2).join(',')).join(' ')})];
      if(accent||working){nodes.push(el('path',{d,fill:'none',stroke:'#101926','stroke-width':4.4,'pointer-events':'none'}),el('path',{d,fill:'none',stroke:accent||'#f5bb46','stroke-width':2.5,'pointer-events':'none'}));}
      const a=q[0],b=q[1],c=q[3],p=(u,v)=>[a[0]+(b[0]-a[0])*u+(c[0]-a[0])*v,a[1]+(b[1]-a[1])*u+(c[1]-a[1])*v];
      const top=[p(.16,.07),p(.84,.07)],bottom=[p(.16,.94),p(.84,.94)];
      nodes.push(el('path',{d:'M '+top[0].join(' ')+' L '+top[1].join(' '),stroke:'#fff','stroke-opacity':molded?'.20':'.38','stroke-width':1.05,'stroke-linecap':'round','pointer-events':'none'}),el('path',{d:'M '+bottom[0].join(' ')+' L '+bottom[1].join(' '),stroke:'#000','stroke-opacity':molded?'.06':'.16','stroke-width':1,'stroke-linecap':'round','pointer-events':'none'}));return nodes;
    }
    return{surfaces,bodyFill,stickerFill,labelColor,roundedPath,stage,stickerNodes};
  })();
  class View{
    constructor(cube,net){this.cube=cube;this.net=net;this.yaw=.57;this.pitch=.48;this.state=home;this.tracked=[];this.layer=null;this.anim=null;this.xray=false;this.transparent=false;this.trackingMode='normal';this.drag=null;cube.addEventListener('pointerdown',e=>{this.drag={x:e.clientX,y:e.clientY,yaw:this.yaw,pitch:this.pitch};cube.setPointerCapture?.(e.pointerId);});cube.addEventListener('pointermove',e=>{if(!this.drag)return;this.yaw=this.drag.yaw-(e.clientX-this.drag.x)*.012;this.pitch=Math.max(-1.2,Math.min(1.2,this.drag.pitch+(e.clientY-this.drag.y)*.01));this.drawCube();});cube.addEventListener('pointerup',()=>this.drag=null);cube.addEventListener('pointercancel',()=>this.drag=null);this.unsubscribeAppearance=appearance.subscribe(()=>this.drawCube());}
    set(state,tracked,anim=null,layer=null){this.state=state;this.tracked=tracked;this.anim=anim;this.layer=layer;this.drawCube();if(!anim)this.drawNet();}
    camera(yaw,pitch){this.yaw=yaw;this.pitch=pitch;this.drawCube();}
    setTrackingMode(mode){this.trackingMode=['normal','labels','transparent'].includes(mode)?mode:'normal';this.xray=this.trackingMode!=='normal';this.transparent=this.trackingMode==='transparent';this.drawCube();return this;}
    setXray(enabled){return this.setTrackingMode(enabled?'transparent':'normal');}
    otherDisplaced(s){return this.group(s)<0&&(!same(s.p,s.home)||!same(s.n,s.normal));}
    group(s){return this.tracked.findIndex(id=>same(home.find(h=>h.id===id).p,s.home));}
    paint(s){const group=this.group(s),exact=this.tracked.indexOf(s.id);if(exact>=0)return hues[exact];if(group>=0)return 'color-mix(in srgb,'+hues[group]+' 23%,var(--paper))';if(!same(s.p,s.home)||!same(s.n,s.normal))return 'color-mix(in srgb,#c54580 30%,var(--paper))';return 'color-mix(in srgb,'+faceColors[s.face]+' 40%,var(--paper))';}
    drawCube(){
      const svg=this.cube,w=480,h=380,scale=78,description=this.xray?(this.transparent?'Transparent cube. ':'Solid cube with hidden numbers. ')+'See 1, 2, 3 through the cube. Square badges with BACK labels mark stickers hidden on the other side. Drag to rotate.':'Drag to rotate the cube. Numbered stickers remain attached to their pieces.';
      svg.setAttribute('viewBox',`0 0 ${w} ${h}`);svg.setAttribute('data-cube-style',appearance.get());svg.setAttribute('data-cube-xray',String(this.xray));svg.setAttribute('data-cube-tracking-mode',this.trackingMode);svg.setAttribute('aria-label',description);svg.replaceChildren(svgEl('title',{},description));
      const sy=Math.sin(this.yaw),cy=Math.cos(this.yaw),sp=Math.sin(this.pitch),cp=Math.cos(this.pitch),camera=[sy*cp,sp,cy*cp];
      const project=p=>[w/2+scale*(cy*p[0]-sy*p[2]),h/2+scale*(sp*(sy*p[0]+cy*p[2])-cp*p[1]),cp*(sy*p[0]+cy*p[2])+sp*p[1]];
      const context=svgEl('g',{'data-cube-layer':'context'}),focus=svgEl('g',{'data-cube-layer':'focus'}),labels=svgEl('g',{'data-cube-layer':'labels'}),badgePositions=[];
      context.append(...render3D.stage(svgEl,w,h,{cx:w/2,cy:h/2,scale}));
      context.setAttribute('opacity',this.transparent?'.15':'1');
      const surfaces=render3D.surfaces(this.state,this.anim,project,camera,{xray:this.xray});
      const depthAt=(p,q)=>{for(let i=1;i+1<q.length;i++){const[a,b,c]=[q[0],q[i],q[i+1]],d=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);if(Math.abs(d)<1e-8)continue;const u=((b[1]-c[1])*(p[0]-c[0])+(c[0]-b[0])*(p[1]-c[1]))/d,v=((c[1]-a[1])*(p[0]-c[0])+(a[0]-c[0])*(p[1]-c[1]))/d;if(u>=0&&v>=0&&u+v<=1)return u*a[2]+v*b[2]+(1-u-v)*c[2];}return null;};
      for(const surface of surfaces){
        const bodyColor=render3D.bodyFill(surface.normal,camera,surface.kind,surface);
        if(!surface.backFacing)context.append(svgEl('polygon',{points:surface.body.map(p=>p.slice(0,2).join(',')).join(' '),fill:bodyColor,stroke:bodyColor,'stroke-width':.35,'stroke-linejoin':'round','opacity':this.transparent?.28:1}));
        const s=surface.s;if(!s)continue;
        const group=this.group(s),index=this.tracked.indexOf(s.id),lit=this.layer&&surface.position[this.layer.axis]===this.layer.layer;
        const hidden=surface.backFacing||(this.xray&&index>=0&&surfaces.some(other=>other!==surface&&!other.backFacing&&(depthAt(surface.center,other.body)??-Infinity)>surface.center[2]+.02));
        // Rear geometry locates the badges in both tracking modes. Only the
        // transparent mode paints rear sticker surfaces above the cube shell.
        if(this.xray&&surface.backFacing&&index<0)continue;
        const sticker=svgEl('g',{'data-cube-sticker':s.id,'data-cube-rear':String(hidden),'data-cube-tracked':String(index>=0)});
        sticker.append(...render3D.stickerNodes(svgEl,surface,render3D.stickerFill(s.face,surface.normal,camera),{accent:group>=0?hues[group]:null,working:lit}));
        if(this.transparent&&index>=0&&hidden)sticker.append(svgEl('path',{d:render3D.roundedPath(surface.sticker),fill:'none',stroke:'#fff','stroke-width':1.6,'stroke-dasharray':'4 3','pointer-events':'none'}));
        const corners=surface.sticker,center=surface.center,area=Math.abs(corners.reduce((t,p,i)=>{const q=corners[(i+1)%4];return t+p[0]*q[1]-q[0]*p[1]},0))/2;
        if(area>120&&this.otherDisplaced(s))sticker.append(svgEl('circle',{cx:center[0]+Math.sqrt(area)*.22,cy:center[1]+Math.sqrt(area)*.22,r:3,fill:'#d94188',stroke:'#fff','stroke-width':1}));
        if((this.xray&&index>=0)||(area>180&&(index>=0||s.p.filter(Boolean).length===1))){
          const labelParent=this.xray&&index>=0?labels:sticker;
          let at=center;
          if(this.xray&&index>=0){
            at=center.slice();
            // At a straight-on camera two targets can project onto one spot.
            // Keep the badges apart and connect each one to its true location.
            for(let attempt=0;attempt<12&&badgePositions.some(p=>Math.hypot(at[0]-p[0],at[1]-p[1])<31);attempt++)at=[center[0]+(attempt%2?-1:1)*31*(1+Math.floor(attempt/4)),center[1]+(attempt%4<2?-1:1)*22,center[2]];
            badgePositions.push(at);
            if(at!==center&&(at[0]!==center[0]||at[1]!==center[1]))labelParent.append(svgEl('path',{d:`M ${center[0]} ${center[1]} L ${at[0]} ${at[1]}`,stroke:hues[index],'stroke-width':2,fill:'none','pointer-events':'none'}));
          }
          if(index>=0){
            const rear=this.xray&&hidden,badge=rear?{x:at[0]-14,y:at[1]-14,width:28,height:28,rx:2}: {cx:at[0],cy:at[1],r:14};
            labelParent.append(svgEl(rear?'rect':'circle',{...badge,fill:hues[index],stroke:'#fff','stroke-width':2.5,'stroke-dasharray':rear?'4 3':'none','data-cube-target':s.id,'data-cube-badge-shape':rear?'square':'circle'}));
          }
          labelParent.append(svgEl('text',{x:at[0],y:at[1],'text-anchor':'middle','dominant-baseline':'central',fill:index>=0?'#fff':render3D.labelColor(s.face,surface.normal,camera),'font-size':index>=0?18:16,'font-weight':750,'pointer-events':'none','data-cube-label':s.id},index>=0?String(index+1):address(s.p,s.n)[0]));
          if(this.xray&&index>=0&&hidden){labelParent.append(svgEl('rect',{x:at[0]-19,y:at[1]+16,width:38,height:16,rx:4,fill:'#111b2b',stroke:hues[index],'stroke-width':1.5}),svgEl('text',{x:at[0],y:at[1]+24.5,'text-anchor':'middle','dominant-baseline':'central',fill:'#fff','font-size':9,'font-weight':800,'letter-spacing':'.5','data-cube-back-label':s.id},'BACK'));}
        }
        if(this.transparent&&index>=0)focus.append(sticker);
        else if(!surface.backFacing)context.append(sticker);
      }
      svg.append(context,focus,labels);
    }
    drawNet(){if(!this.net)return;const svg=this.net,cell=24,gap=9,face=72,layout={U:[1,0],L:[0,1],F:[1,1],R:[2,1],B:[3,1],D:[1,2]};svg.setAttribute('viewBox','0 0 327 261');svg.replaceChildren(svgEl('title',{},'All six faces unfolded. Numbers mark the same tracked stickers as the three-dimensional cube.'));for(const s of this.state){const f=Object.keys(normals).find(k=>same(normals[k],s.n)),p=s.p;let x,y;if(f==='U'){x=p[0]+1;y=p[2]+1;}else if(f==='D'){x=p[0]+1;y=1-p[2];}else if(f==='F'){x=p[0]+1;y=1-p[1];}else if(f==='B'){x=1-p[0];y=1-p[1];}else if(f==='R'){x=1-p[2];y=1-p[1];}else{x=p[2]+1;y=1-p[1];}const[gx,gy]=layout[f],sx=6+gx*(face+gap)+x*cell,sy=13+gy*(face+gap)+y*cell,ti=this.tracked.indexOf(s.id),center=p.filter(Boolean).length===1;svg.append(svgEl('rect',{x:sx,y:sy,width:cell-2,height:cell-2,rx:2,fill:this.paint(s),stroke:'var(--line)','stroke-width':.7}));if(this.otherDisplaced(s))svg.append(svgEl('circle',{cx:sx+4,cy:sy+4,r:2,fill:'#9c275d'}));if(ti>=0||center)svg.append(svgEl('text',{x:sx+11,y:sy+11,'text-anchor':'middle','dominant-baseline':'central',fill:ti>=0?'#fff':'var(--ink)','font-size':12,'font-weight':700},ti>=0?String(ti+1):f));}}
  }
  // Free play has its own view and state. The teaching controller only pauses;
  // its current frame, algorithm, camera and saved progress are never replaced.
  const freePlayMounts=new WeakMap();
  let freePlayId=0;
  function mountFreePlay(config={}){
    const {anchor}=config;
    if(!anchor)return null;
    if(freePlayMounts.has(anchor))return freePlayMounts.get(anchor);
    const doc=anchor.ownerDocument||document,make=(tag,text,cls)=>{const node=doc.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node;};
    const clone=state=>state.map(s=>({...s,p:s.p.slice(),n:s.n.slice(),home:s.home.slice(),normal:s.normal.slice()}));
    const read=value=>typeof value==='function'?value():value;
    const pretty=list=>list.map(m=>m.replace("'",'′')).join(' ');
    const faceNames={U:'Up',D:'Down',R:'Right',L:'Left',F:'Front',B:'Back',M:'Middle'};
    const moveInfo=move=>move[0]==='M'?{axis:0,layer:0,angle:Math.PI/2*(move.endsWith('2')?2:move.endsWith("'")?-1:1)}:info(move);
    const applyMove=(current,move)=>{if(move[0]!=='M')return apply(current,move);const a=moveInfo(move);return current.map(s=>s.p[a.axis]===a.layer?{...s,p:rotate(s.p,a.axis,a.angle).map(Math.round),n:rotate(s.n,a.axis,a.angle).map(Math.round)}:s);};
    const parseMoves=value=>{if(!config.sliceMoves)return parse(value);const text=value.trim().replace(/[’′]/g,"'"),tokens=text?text.split(/\s+/):[];if(tokens.length>80||tokens.some(m=>!/^([UDRLFBM])('|2)?$/.test(m)))throw Error('Use at most 80 spaced turns: U D R L F B M, with ′ or 2. M turns the middle slice in the same direction as L.');return tokens;};
    const launchBar=make('div',undefined,'cl-free-launch'),launcher=make('button','Play with cube','cl-free-launch-button');
    launcher.type='button';launcher.setAttribute('aria-haspopup','dialog');
    launchBar.append(launcher,make('span','Try your own turns, then return to this exact step.'));
    if(typeof anchor.before==='function')anchor.before(launchBar);else anchor.parentNode?.insertBefore?.(launchBar,anchor);
    let dialog,view,status,moveLog,locations,sequence,error,speedSelect,trackingSelect,styleSelect,contextNote,returnButton,undoButton,redoButton,playButton,turnButtons=[],resetButton,solvedButton;
    let active=false,busy=false,epoch=0,state=null,start=null,tracked=[],history=[],future=[],cancelFrame=null;
    const uid='cl-free-'+(++freePlayId);
    const speedValue=()=>Math.max(.25,Math.min(4,Number(speedSelect?.value)||Number(read(config.speed))||1));
    function installStyles(){
      if(doc.getElementById?.('cl-free-play-style'))return;
      const style=make('style');style.id='cl-free-play-style';style.textContent=`
.cl-free-launch{display:flex;align-items:center;flex-wrap:wrap;gap:10px;margin:10px 0 6px;font:inherit}.cl-free-launch span{font-size:.84rem;color:inherit;opacity:.8}.cl-free-launch-button{min-height:44px;padding:10px 16px;border:1px solid #647d9d;border-radius:12px;background:#294363;color:#f6f9ff;font:inherit;font-weight:700;cursor:pointer}.cl-free-launch-button:hover{background:#38577c}.cl-free-launch-button:focus-visible{outline:3px solid #73d4ee;outline-offset:3px}
.cl-free-dialog{--ink:#eaf2ff;--paper:#142235;--line:#405772;box-sizing:border-box;width:min(1160px,calc(100vw - 28px));max-width:none;max-height:calc(100dvh - 28px);margin:auto;padding:0;border:1px solid #4a627e;border-radius:22px;background:#101d2e;color:#eaf2ff;box-shadow:0 30px 100px #0009;font:16px/1.5 system-ui,-apple-system,sans-serif;overflow:auto;color-scheme:dark}.cl-free-dialog:not([open]){display:none!important}.cl-free-dialog::backdrop{background:#050d1bc7;backdrop-filter:blur(5px)}.cl-free-dialog *{box-sizing:border-box}.cl-free-dialog button,.cl-free-dialog select,.cl-free-dialog input{font:inherit}.cl-free-dialog button{min-height:44px;cursor:pointer;border:1px solid #617a99;border-radius:10px;background:#243c59;color:#f5f8ff;padding:9px 13px;font-weight:650}.cl-free-dialog button:hover:not(:disabled){background:#355678}.cl-free-dialog button:disabled{opacity:.42;cursor:default}.cl-free-dialog :focus-visible{outline:3px solid #7be2ec;outline-offset:3px}.cl-free-dialog button.cl-free-return{background:#a4dce9;border-color:#a4dce9;color:#0b2533;white-space:nowrap}.cl-free-dialog button.cl-free-return:hover{background:#c6f0f6}.cl-free-dialog .cl-free-header{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:18px 22px;border-bottom:1px solid #354d69;position:sticky;top:0;background:#101d2ef5;z-index:2;backdrop-filter:blur(10px)}.cl-free-dialog .cl-free-kicker{margin:0;color:#98dbdb;font-size:12px;letter-spacing:.11em;font-weight:750;text-transform:uppercase}.cl-free-dialog h2{font-size:23px;line-height:1.2;margin:4px 0}.cl-free-dialog .cl-free-subtitle{color:#b6c7dc;margin:6px 0 0;font-size:13px}.cl-free-dialog .cl-free-body{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(290px,.85fr);gap:20px;padding:20px 22px}.cl-free-dialog .cl-free-visual{min-width:0}.cl-free-dialog .cl-free-cube{display:block;width:100%;height:auto;max-height:470px;aspect-ratio:480/380;touch-action:none;cursor:grab;background:radial-gradient(ellipse at 50% 40%,#233953,#142235 75%);border:1px solid #344e6c;border-radius:18px}.cl-free-dialog .cl-free-cube:active{cursor:grabbing}.cl-free-dialog .cl-free-net{display:block;width:min(100%,250px);margin:8px auto}.cl-free-dialog .cl-free-caption{font-size:13px;color:#bccce0;margin:10px 0}.cl-free-dialog .cl-free-locations{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}.cl-free-dialog .cl-free-location{border:1px solid #506a8b;border-left:4px solid var(--track);border-radius:8px;padding:7px 10px;background:#1a3049;font-size:13px;flex:1;white-space:nowrap}.cl-free-dialog .cl-free-controls{min-width:0}.cl-free-dialog h3{font-size:15px;margin:0 0 10px}.cl-free-dialog .cl-free-turns{display:grid;grid-template-columns:repeat(3,1fr);gap:7px}.cl-free-dialog .cl-free-turns button{font-size:19px;min-height:46px;position:relative}.cl-free-dialog .cl-free-turns button small{display:block;font-size:10px;letter-spacing:.04em;font-weight:500;color:#c2d3e8}.cl-free-dialog .cl-free-turns button[data-turn-face='U']{border-left:4px solid #f5f5eb}.cl-free-dialog .cl-free-turns button[data-turn-face='D']{border-left:4px solid #ffd42a}.cl-free-dialog .cl-free-turns button[data-turn-face='R']{border-left:4px solid #eb4b42}.cl-free-dialog .cl-free-turns button[data-turn-face='L']{border-left:4px solid #ff922d}.cl-free-dialog .cl-free-turns button[data-turn-face='F']{border-left:4px solid #16b87a}.cl-free-dialog .cl-free-turns button[data-turn-face='B']{border-left:4px solid #337fe5}.cl-free-dialog .cl-free-toolbar{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}.cl-free-dialog .cl-free-toolbar button{flex:1}.cl-free-dialog .cl-free-settings{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:12px 0}.cl-free-dialog label{display:flex;flex-direction:column;gap:5px;color:#c5d5e7;font-size:12px}.cl-free-dialog select,.cl-free-dialog input{width:100%;min-height:44px;background:#14283f;color:#f4f8ff;border:1px solid #607b9b;border-radius:8px;padding:8px;font-size:13px}.cl-free-dialog .cl-free-settings label:last-child{grid-column:1/-1}.cl-free-dialog .cl-free-sequence{margin-top:16px;padding-top:14px;border-top:1px solid #354d69}.cl-free-dialog .cl-free-sequence-row{display:flex;gap:8px;margin-top:6px}.cl-free-dialog .cl-free-sequence-row input{min-width:0}.cl-free-dialog .cl-free-sequence-row button{white-space:nowrap}.cl-free-dialog .cl-free-error{color:#ffc6b5;font-size:13px;margin:6px 0;min-height:0}.cl-free-dialog .cl-free-status{padding:10px 12px;background:#213b51;border:1px solid #4a6b86;border-radius:10px;font-size:13px;color:#dcf2ff}.cl-free-dialog .cl-free-moves{display:block;white-space:normal;overflow-wrap:anywhere;font:13px/1.7 ui-monospace,monospace;color:#c6ddf1;margin-top:8px;max-height:100px;overflow:auto}.cl-free-dialog .cl-free-history{font-size:12px;color:#afc7df;margin-top:12px}.cl-free-dialog .cl-free-net-fold{border-top:1px solid #354d69;padding-top:8px;margin-top:14px}.cl-free-dialog summary{color:#c5d9ee;font-size:13px;cursor:pointer;min-height:44px;padding:10px 0}
@media(max-width:720px){.cl-free-dialog{width:calc(100vw - 12px);max-height:calc(100dvh - 12px);border-radius:16px}.cl-free-dialog .cl-free-header{padding:12px;gap:8px}.cl-free-dialog h2{font-size:19px}.cl-free-dialog .cl-free-return{font-size:12px;padding:8px}.cl-free-dialog .cl-free-body{grid-template-columns:1fr;padding:12px;gap:16px}.cl-free-dialog .cl-free-cube{max-height:340px}.cl-free-dialog .cl-free-subtitle{font-size:12px}.cl-free-dialog .cl-free-turns{grid-template-columns:repeat(6,1fr)}.cl-free-dialog .cl-free-turns button{padding:6px;font-size:17px}.cl-free-dialog .cl-free-turns button small{font-size:9px}.cl-free-dialog .cl-free-location{padding:6px;font-size:12px}}
@media(prefers-reduced-motion:reduce){.cl-free-dialog{scroll-behavior:auto}}
`;
      (doc.head||doc.body)?.append(style);
    }
    const button=(text,fn,cls)=>{const b=make('button',text,cls);b.type='button';b.addEventListener('click',fn);return b;};
    const option=(value,text)=>{const o=make('option',text);o.value=value;return o;};
    const field=(text,control)=>{const label=make('label',text);label.append(control);return label;};
    function build(){
      if(dialog)return;installStyles();
      dialog=make('dialog',undefined,'cl-free-dialog');dialog.id=uid;dialog.setAttribute('aria-labelledby',uid+'-title');launcher.setAttribute('aria-controls',uid);
      const header=make('header',undefined,'cl-free-header'),heading=make('div'),title=make('h2','Play with the cube');title.id=uid+'-title';
      contextNote=make('p','Your example is paused. Return whenever you’re ready.','cl-free-subtitle');heading.append(make('p','Your cube sandbox','cl-free-kicker'),title,contextNote);
      returnButton=button('Return to example',close,'cl-free-return');header.append(heading,returnButton);
      const body=make('div',undefined,'cl-free-body'),visual=make('div',undefined,'cl-free-visual'),controls=make('div',undefined,'cl-free-controls');
      const cube=doc.createElementNS(ns,'svg');cube.setAttribute('class','cl-free-cube');cube.setAttribute('role','img');
      const net=doc.createElementNS(ns,'svg');net.setAttribute('class','cl-free-net');net.setAttribute('role','img');net.setAttribute('aria-label','All six faces of your free-play cube');
      view=new View(cube,net);
      locations=make('div',undefined,'cl-free-locations');locations.setAttribute('aria-label','Tracked sticker locations in free play');
      const cameras=make('div',undefined,'cl-free-toolbar');cameras.append(button('Front / top',()=>view.camera(.57,.48)),button('Back / bottom',()=>view.camera(Math.PI+.57,-.48)));
      const netFold=make('details',undefined,'cl-free-net-fold');netFold.append(make('summary','See all six faces'),net);
      visual.append(cube,make('p','Drag the cube to look around. Use the face buttons to turn a layer.','cl-free-caption'),cameras,locations,netFold);
      const turns=make('div',undefined,'cl-free-turns');turns.setAttribute('role','group');turns.setAttribute('aria-label','Turn a cube face');
      for(const face of ['U','D','R','L','F','B',...(config.sliceMoves?['M']:[])])for(const suffix of ['',"'",'2']){
        const move=face+suffix,b=button(pretty([move]),()=>play([move]));b.setAttribute('data-turn-face',face);b.setAttribute('data-free-move',move);b.setAttribute('aria-label',faceNames[face]+(face==='M'?' slice, same direction as L: ':' face: ')+(suffix==='2'?'half turn':suffix? 'counterclockwise quarter turn':'clockwise quarter turn')+' ('+pretty([move])+')');b.append(make('small',faceNames[face]));turns.append(b);turnButtons.push(b);
      }
      const toolbar=make('div',undefined,'cl-free-toolbar');undoButton=button('Undo',undo);redoButton=button('Redo',redo);toolbar.append(undoButton,redoButton);
      const resets=make('div',undefined,'cl-free-toolbar');resetButton=button('Reset my moves',reset);solvedButton=button('Start solved',solved);resets.append(resetButton,solvedButton);
      status=make('div',undefined,'cl-free-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
      const settings=make('div',undefined,'cl-free-settings');speedSelect=make('select');speedSelect.setAttribute('aria-label','Free-play speed');speedSelect.append(option('0.25','0.25× · very slow'),option('0.5','0.5× · slow'),option('1','1× · normal'),option('2','2× · fast'),option('4','4× · very fast'));speedSelect.value='1';
      trackingSelect=make('select');trackingSelect.setAttribute('aria-label','Free-play sticker tracking');trackingSelect.append(option('normal','Visible stickers'),option('labels','Show hidden numbers'),option('transparent','Transparent cube'));trackingSelect.value='labels';trackingSelect.addEventListener('change',()=>view.setTrackingMode(trackingSelect.value));
      styleSelect=make('select');styleSelect.setAttribute('aria-label','Free-play cube style');appearance.bindSelect(styleSelect);settings.append(field('Turn speed',speedSelect),field('Sticker tracking',trackingSelect),field('Cube style',styleSelect));
      const seqArea=make('div',undefined,'cl-free-sequence'),seqLabel=make('label','Try a move sequence'),row=make('div',undefined,'cl-free-sequence-row');sequence=make('input');sequence.type='text';sequence.autocomplete='off';sequence.spellcheck=false;sequence.maxLength=320;sequence.placeholder='R U R′ U′';sequence.setAttribute('aria-label','Free-play move sequence');playButton=button('Play moves',()=>play(sequence.value));row.append(sequence,playButton);seqLabel.append(row);error=make('p','','cl-free-error');error.setAttribute('role','alert');seqArea.append(seqLabel,error);
      sequence.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();play(sequence.value);}});
      const logWrap=make('div','Your turns','cl-free-history');moveLog=make('code','','cl-free-moves');logWrap.append(moveLog);
      controls.append(make('h3','Turn any face'),make('p','R = clockwise · R′ = counterclockwise · R2 = half turn. Direction is seen looking straight at that face; face names stay fixed when you rotate the view.'+(config.sliceMoves?' M turns the middle slice like L.':''),'cl-free-caption'),make('p','Keyboard: U D R L F B'+(config.sliceMoves?' M':'')+' · hold Shift for the inverse turn.','cl-free-caption'),turns,toolbar,resets,status,settings,seqArea,logWrap);
      body.append(visual,controls);dialog.append(header,body);doc.body.append(dialog);
      dialog.addEventListener('keydown',e=>{if(!active||e.metaKey||e.ctrlKey||e.altKey||e.target?.closest?.('input,select,textarea,[contenteditable="true"]'))return;const face=String(e.key||'').toUpperCase();if((config.sliceMoves?/^[UDRLFBM]$/:/^[UDRLFB]$/).test(face)){e.preventDefault();play([face+(e.shiftKey?"'":'')]);}});
      dialog.addEventListener('cancel',e=>{e.preventDefault();close();});dialog.addEventListener('close',()=>{if(active)close();});dialog.addEventListener('click',e=>{if(e.target!==dialog)return;const r=dialog.getBoundingClientRect?.();if(r&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))close();});
    }
    function update(message){
      if(!dialog||!state)return;
      for(const b of turnButtons)b.disabled=busy;playButton.disabled=busy;sequence.disabled=busy;undoButton.disabled=busy||!history.length;redoButton.disabled=busy||!future.length;
      // Reset and return stay available during a turn, so experimentation never traps the learner.
      moveLog.textContent=history.length?pretty(history):'No turns yet.';
      status.textContent=message||(busy?'Turning…':history.length?history.length+' turn'+(history.length===1?'':'s')+' tried. Your example is still saved at the same step.':'Ready. Try a face turn, or enter a sequence.');
      locations.replaceChildren();tracked.forEach((id,i)=>{const sticker=state.find(s=>s.id===id);if(!sticker)return;const chip=make('div',(i+1)+' · '+id+' → '+address(sticker.p,sticker.n),'cl-free-location');chip.style.setProperty('--track',hues[i]);locations.append(chip);});
    }
    function draw(){if(view&&state)view.set(state,tracked,null,null);}
    function cancel(){epoch++;busy=false;cancelFrame?.();cancelFrame=null;if(view)view.anim=null;}
    function close(){if(!active)return;cancel();active=false;dialog?.close?.();dialog?.removeAttribute?.('open');launcher.focus?.({preventScroll:true});}
    function open(){
      if(active)return;
      config.pause?.();
      const example=read(config.getState);
      if(!Array.isArray(example)||example.length!==54||example.some(s=>!s?.id||!Array.isArray(s.p)||!Array.isArray(s.n)||!Array.isArray(s.home)||!Array.isArray(s.normal)))return;
      build();cancel();contextNote.textContent=(read(config.title)?read(config.title)+' · ':'')+'Your example is paused at this exact step.';start=clone(example);state=clone(start);tracked=[...new Set(read(config.getTracked)||[])].filter(id=>home.some(s=>s.id===id)).slice(0,3);history=[];future=[];error.textContent='';sequence.value='';
      const speed=Number(read(config.speed))||1;speedSelect.value=String([.25,.5,1,2,4].reduce((a,b)=>Math.abs(b-speed)<Math.abs(a-speed)?b:a));
      view.camera(.57,.48);view.setTrackingMode(tracked.length?'labels':'normal');trackingSelect.value=view.trackingMode;
      active=true;draw();update();
      if(typeof dialog.showModal==='function')dialog.showModal();else{dialog.setAttribute('open','');dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');}
      returnButton.focus?.({preventScroll:true});
    }
    async function animate(move,token){
      const a=moveInfo(move),duration=global.matchMedia?.('(prefers-reduced-motion: reduce)').matches?0:520/speedValue();
      await new Promise(resolve=>{
        let started,settled=false,frame;
        const done=()=>{if(settled)return;settled=true;cancelFrame=null;resolve();};
        const schedule=typeof requestAnimationFrame==='function'?requestAnimationFrame:callback=>setTimeout(()=>callback(Date.now()),16);
        cancelFrame=()=>{if(typeof cancelAnimationFrame==='function'&&frame!==undefined)cancelAnimationFrame(frame);done();};
        const tick=time=>{if(!active||token!==epoch){done();return;}started??=time;const f=duration?Math.min(1,(time-started)/duration):1;view.anim={...a,angle:a.angle*(.5-Math.cos(f*Math.PI)/2)};view.drawCube();if(f<1)frame=schedule(tick);else done();};
        frame=schedule(tick);
      });
      if(!active||token!==epoch)return false;
      state=applyMove(state,move);view.anim=null;draw();return true;
    }
    async function play(value){
      if(!active||busy)return false;
      let list;try{list=parseMoves(Array.isArray(value)?value.join(' '):String(value||''));if(!list.length)throw Error('Enter a move sequence, such as R U R′ U′.');}catch(e){error.textContent=e.message;return false;}
      error.textContent='';const token=++epoch;busy=true;future=[];
      for(const move of list){update('Turning '+pretty([move])+' · '+(history.length+1)+' turns tried');if(!await animate(move,token))return false;history.push(move);}
      if(token!==epoch||!active)return false;busy=false;update();return true;
    }
    async function undo(){if(!active||busy||!history.length)return false;error.textContent='';const token=++epoch,move=history.at(-1);busy=true;update('Undoing '+pretty([move]));if(!await animate(inverseMove(move),token))return false;history.pop();future.push(move);busy=false;update();return true;}
    async function redo(){if(!active||busy||!future.length)return false;error.textContent='';const token=++epoch,move=future.at(-1);busy=true;update('Redoing '+pretty([move]));if(!await animate(move,token))return false;future.pop();history.push(move);busy=false;update();return true;}
    function reset(){if(!active)return;cancel();state=clone(start);history=[];future=[];error.textContent='';draw();update('Back to the exact position where you opened free play.');}
    function solved(){if(!active)return;cancel();state=clone(home);history=[];future=[];error.textContent='';draw();update('Solved practice cube. Reset my moves brings back your example position.');}
    launcher.addEventListener('click',open);
    const api=Object.freeze({open,close,play,undo,redo,reset,solved,launcher,getState:()=>({active,busy,state:state&&clone(state),start:start&&clone(start),tracked:tracked.slice(),history:history.slice(),future:future.slice()})});
    freePlayMounts.set(anchor,api);installStyles();return api;
  }
  global.CubeLab={normals,defs,home,same,address,rotate,info,apply,inverseMove,inverse,run,parse,moved,verify,frames,View,hues,render3D,appearance,mountFreePlay};
})(window);
