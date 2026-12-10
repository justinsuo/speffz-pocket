'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
class Element {
 constructor(tag){this.tagName=tag;this.attrs={};this.children=[];this.style={};this.textContent='';}
 setAttribute(name,value){this.attrs[name]=String(value);}
 append(...nodes){this.children.push(...nodes);}
 replaceChildren(...nodes){this.children=nodes;}
 addEventListener(){}
}
const document={createElementNS:(_,tag)=>new Element(tag)},window={};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'cube-visual.js'),'utf8'),{window,document});
const C=window.CubeLab,R=C.render3D,original=JSON.stringify(C.home);
const cameras=[[.6,.5],[3.7,-.5],[0,1.2],[0,-1.2]];
let frames=0;
for(const [yaw,pitch] of cameras){
 const sy=Math.sin(yaw),cy=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch),eye=[sy*cp,sp,cy*cp];
 const project=p=>[cy*p[0]-sy*p[2],sp*(sy*p[0]+cy*p[2])-cp*p[1],cp*(sy*p[0]+cy*p[2])+sp*p[1]];
 for(const move of ['R','L','U','D','F','B']){
  const turn=C.info(move);
  for(const progress of [0,.25,.5,.75,1]){
   const surfaces=R.surfaces(C.home,{...turn,angle:turn.angle*progress},project,eye);frames++;
   assert(surfaces.some(s=>s.kind==='bevel'&&s.body.length===3),'Solid corner chamfers exist');
   assert(surfaces.some(s=>s.kind==='bevel'&&s.body.length===4),'Solid edge chamfers exist');
   assert(surfaces.every((s,i)=>!i||s.center[2]>=surfaces[i-1].center[2]),'Faces sorted for occlusion');
   const visible=new Set();
   for(const s of surfaces){
    assert(s.body.flat().every(Number.isFinite));assert(s.normal.every(Number.isFinite));
    assert.match(R.bodyFill(s.normal,eye,s.kind),/^#[0-9a-f]{6}$/);
    if(s.s){assert(!visible.has(s.s.id),'A sticker appears once');visible.add(s.s.id);assert.equal(s.sticker.length,4);assert.match(R.roundedPath(s.sticker),/^M .* Q .* Z$/);assert.match(R.stickerFill(s.s.face,s.normal,eye),/^#[0-9a-f]{6}$/);}
   }
   if(progress===1){
    const settled=new Map(R.surfaces(C.apply(C.home,move),null,project,eye).filter(s=>s.s).map(s=>[s.s.id,s]));
    for(const s of surfaces.filter(s=>s.s)){const target=settled.get(s.s.id);assert(target,'Turn endpoint shows the same physical sticker');for(let i=0;i<4;i++)for(let a=0;a<3;a++)assert(Math.abs(s.sticker[i][a]-target.sticker[i][a])<1e-8||target.sticker.some(p=>p.every((v,j)=>Math.abs(v-s.sticker[i][j])<1e-8)),'Animated tile meets exact settled tile');}
   }
  }
 }
 // Middle slices used by the M2 edge lessons must also have solid geometry.
 const slice=R.surfaces(C.home,{axis:0,layer:0,angle:Math.PI/4},project,eye);
 assert(slice.some(s=>s.turning));assert(slice.some(s=>!s.turning));
 assert(slice.every(s=>s.body.flat().every(Number.isFinite)));
}
// Hidden stickers must be actual projected rear faces, including during turns.
for(const [yaw,pitch] of cameras){
 const sy=Math.sin(yaw),cy=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch),eye=[sy*cp,sp,cy*cp];
 const project=p=>[cy*p[0]-sy*p[2],sp*(sy*p[0]+cy*p[2])-cp*p[1],cp*(sy*p[0]+cy*p[2])+sp*p[1]];
 const solid=R.surfaces(C.home,null,project,eye),xray=R.surfaces(C.home,null,project,eye,{xray:true});
 const solidIds=new Set(solid.filter(s=>s.s).map(s=>s.s.id));
 assert.equal(xray.filter(s=>s.s).length,54,'X-ray exposes every physical sticker');
 assert(xray.some(s=>s.s&&s.backFacing&&!solidIds.has(s.s.id)),'A previously hidden target is revealed');
 for(const move of ['R','L','U','D','F','B']){
  const turn=C.info(move);
  for(const progress of [.25,.5,.75,1]){
   const animated=R.surfaces(C.home,{...turn,angle:turn.angle*progress},project,eye,{xray:true});
   assert.equal(new Set(animated.filter(s=>s.s).map(s=>s.s.id)).size,54,'No rear target disappears during animation');
   for(const surface of animated.filter(s=>s.s)){
    const h=surface.s,turning=h.p[turn.axis]===turn.layer;
    const point=h.p.map((v,i)=>v+h.n[i]*.496),expected=project(turning?C.rotate(point,turn.axis,turn.angle*progress):point);
    assert(surface.center.every((v,i)=>Math.abs(v-expected[i])<1e-8),'Rear target follows its physical sticker, not a mirrored proxy');
    assert(surface.sticker.flat().every(Number.isFinite),'Rear geometry remains finite even edge-on');
   }
  }
 }
}
const all=node=>[node,...node.children.flatMap(all)],svg=new Element('svg'),view=new C.View(svg,null),targets=['UFR','LUB','BDL'];
view.set(C.home,targets);assert(!all(svg).some(n=>n.attrs['data-cube-sticker']==='LUB'),'Solid mode culls the rear-facing LUB sticker');
view.setXray(true);
const context=svg.children.find(n=>n.attrs['data-cube-layer']==='context'),focus=svg.children.find(n=>n.attrs['data-cube-layer']==='focus'),labels=svg.children.find(n=>n.attrs['data-cube-layer']==='labels');
assert(Number(context.attrs.opacity)<.25,'Background geometry is faint');
assert.equal(focus.attrs.opacity,undefined,'Tracked stickers have no fading ancestor');
assert.equal(labels.attrs.opacity,undefined,'Target labels remain opaque');
assert(svg.children.indexOf(focus)>svg.children.indexOf(context),'Tracked stickers are drawn through the shell');
assert(svg.children.indexOf(labels)>svg.children.indexOf(focus),'Labels are drawn above all tracked surfaces');
assert.deepEqual(focus.children.map(n=>n.attrs['data-cube-sticker']).sort(),targets.slice().sort());
assert(all(focus).some(n=>n.attrs['data-cube-sticker']==='LUB'&&n.attrs['data-cube-rear']==='true'));
assert.equal(all(labels).filter(n=>n.attrs['data-cube-label']).length,3,'Both hidden targets retain readable labels');
assert(all(labels).some(n=>n.attrs['data-cube-back-label']==='LUB'&&n.textContent==='BACK'),'Rear targets explicitly say BACK, not just a color change');
assert(all(labels).some(n=>n.tagName==='rect'&&n.attrs['data-cube-target']==='LUB'&&n.attrs['stroke-dasharray']==='4 3'),'Rear number badges are dashed squares');
assert(all(labels).some(n=>n.tagName==='circle'&&n.attrs['data-cube-target']==='UFR'),'Visible number badges remain circles');
const stateBefore=JSON.stringify(view.state),angle=C.info('R');view.set(C.home,targets,{...angle,angle:Math.PI/4});
assert.equal(view.xray,true,'Playback retains the viewing preference');
assert.equal(all(svg.children.find(n=>n.attrs['data-cube-layer']==='labels')).filter(n=>n.attrs['data-cube-label']).length,3,'In-flight targets stay labeled');
view.camera(0,0);assert.equal(all(svg.children.find(n=>n.attrs['data-cube-layer']==='labels')).filter(n=>n.attrs['data-cube-label']).length,3,'Edge-on targets remain readable');
// Solid hidden-number mode must expose labels without painting rear faces on top.
view.setTrackingMode('labels');
for(const [yaw,pitch] of [...cameras,[0,0]]){
 view.camera(yaw,pitch);
 for(const move of ['R','U','F']){
  const turn=C.info(move);
  for(const progress of [0,.5,1]){
   view.set(C.home,targets,{...turn,angle:turn.angle*progress});
   const context=svg.children.find(n=>n.attrs['data-cube-layer']==='context'),focus=svg.children.find(n=>n.attrs['data-cube-layer']==='focus'),labels=svg.children.find(n=>n.attrs['data-cube-layer']==='labels');
   assert.equal(context.attrs.opacity,'1','Solid mode keeps the complete shell opaque');
   assert.equal(focus.children.length,0,'Solid mode does not overlay any tracked sticker faces');
   assert(all(context).filter(n=>n.tagName==='polygon').every(n=>n.attrs.opacity==='1'),'Body surfaces stay opaque');
   assert.equal(all(labels).filter(n=>n.attrs['data-cube-target']).length,3,'All three badges remain visible during turns and edge-on views');
   assert.equal(view.trackingMode,'labels','Playback retains solid hidden-number mode');
  }
 }
}
view.camera(.57,.48);view.set(C.home,targets);
assert(!all(svg).some(n=>n.attrs['data-cube-sticker']==='LUB'),'Rear sticker is not painted onto the front of a solid cube');
assert(all(svg).some(n=>n.attrs['data-cube-back-label']==='LUB'&&n.textContent==='BACK'),'Hidden badge still explicitly names the back side');
assert(all(svg).some(n=>n.tagName==='rect'&&n.attrs['data-cube-target']==='LUB'&&n.attrs.width===n.attrs.height),'Solid hidden number uses a square');
view.setTrackingMode('transparent');assert.equal(svg.children.find(n=>n.attrs['data-cube-layer']==='context').attrs.opacity,'.15','Transparent option is still separately available');
view.setXray(false);assert.equal(JSON.stringify(view.state),stateBefore,'Tracking modes never change the solve state');
assert.equal(JSON.stringify(C.home),original,'Rendering never mutates the solve state');
console.log(`PASS solid cube: ${frames} animated frames, four viewpoints, six faces, exact turn endpoints, M2 slices, bevels, materials, rear-target X-ray, in-flight labels and state preservation.`);
