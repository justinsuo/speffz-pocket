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
      const svg=this.cube,w=480,h=380,scale=78,description=this.xray?(this.transparent?'Transparent cube. ':'Solid cube with hidden numbers. ')+'See 1, 2, 3 through the cube. Square badges with BACK labels mark stickers hidden on the other side. Drag to rotate.':'Drag to rotate the cube. Numbered stickers remain attached to their corner pieces.';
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
          labelParent.append(svgEl('text',{x:at[0],y:at[1],'text-anchor':'middle','dominant-baseline':'central',fill:index>=0?'#fff':render3D.labelColor(s.face,surface.normal,camera),'font-size':index>=0?18:16,'font-weight':750,'pointer-events':'none','data-cube-label':s.id},index>=0?String(index+1):s.face));
          if(this.xray&&index>=0&&hidden){labelParent.append(svgEl('rect',{x:at[0]-19,y:at[1]+16,width:38,height:16,rx:4,fill:'#111b2b',stroke:hues[index],'stroke-width':1.5}),svgEl('text',{x:at[0],y:at[1]+24.5,'text-anchor':'middle','dominant-baseline':'central',fill:'#fff','font-size':9,'font-weight':800,'letter-spacing':'.5','data-cube-back-label':s.id},'BACK'));}
        }
        if(this.transparent&&index>=0)focus.append(sticker);
        else if(!surface.backFacing)context.append(sticker);
      }
      svg.append(context,focus,labels);
    }
    drawNet(){if(!this.net)return;const svg=this.net,cell=24,gap=9,face=72,layout={U:[1,0],L:[0,1],F:[1,1],R:[2,1],B:[3,1],D:[1,2]};svg.setAttribute('viewBox','0 0 327 261');svg.replaceChildren(svgEl('title',{},'All six faces unfolded. Numbers mark the same tracked stickers as the three-dimensional cube.'));for(const s of this.state){const f=Object.keys(normals).find(k=>same(normals[k],s.n)),p=s.p;let x,y;if(f==='U'){x=p[0]+1;y=p[2]+1;}else if(f==='D'){x=p[0]+1;y=1-p[2];}else if(f==='F'){x=p[0]+1;y=1-p[1];}else if(f==='B'){x=1-p[0];y=1-p[1];}else if(f==='R'){x=1-p[2];y=1-p[1];}else{x=p[2]+1;y=1-p[1];}const[gx,gy]=layout[f],sx=6+gx*(face+gap)+x*cell,sy=13+gy*(face+gap)+y*cell,ti=this.tracked.indexOf(s.id),center=p.filter(Boolean).length===1;svg.append(svgEl('rect',{x:sx,y:sy,width:cell-2,height:cell-2,rx:2,fill:this.paint(s),stroke:'var(--line)','stroke-width':.7}));if(this.otherDisplaced(s))svg.append(svgEl('circle',{cx:sx+4,cy:sy+4,r:2,fill:'#9c275d'}));if(ti>=0||center)svg.append(svgEl('text',{x:sx+11,y:sy+11,'text-anchor':'middle','dominant-baseline':'central',fill:ti>=0?'#fff':'var(--ink)','font-size':12,'font-weight':700},ti>=0?String(ti+1):f));}}
  }
  global.CubeLab={normals,defs,home,same,address,rotate,info,apply,inverseMove,inverse,run,parse,moved,verify,frames,View,hues,render3D,appearance};
})(window);
