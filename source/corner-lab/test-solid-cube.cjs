'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const window={};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'cube-visual.js'),'utf8'),{window});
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
assert.equal(JSON.stringify(C.home),original,'Rendering never mutates the solve state');
console.log(`PASS solid cube: ${frames} animated frames, four viewpoints, six faces, exact turn endpoints, M2 slices, bevels, materials and state preservation.`);
