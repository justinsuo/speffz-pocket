'use strict';
const fs=require('fs'),vm=require('vm'),assert=require('assert/strict'),path=require('path');
const ROOT=require('node:path').resolve(__dirname,'..');
const window={};for(const f of ['cube-visual.js','cases-data.js','finish-rules.js'])vm.runInNewContext(fs.readFileSync(path.join(ROOT,'guides/corner-lab-assets',f),'utf8'),{window});const C=window.CubeLab,D=window.CORNER_CASES,B=D.buffers.UFR,labels=Object.fromEntries(Object.entries(D.stickers).map(([l,x])=>[x.label,l]));
const ordinary=p=>B.cases[p].simplified,Y=C.parse("F R U' R' U' R U R' F' R U R' U' R' F R F'");
const F=window.CornerFinishes;
function parity(t){return F.recipe('parity',t).flatMap(x=>x.moves);}
function pair(p){if(p[0]===p[1])return[];if(D.stickers[p[0]].piece!==D.stickers[p[1]].piece)return ordinary(p);return F.recipe('twist',p).flatMap(x=>x.moves);}
const html=fs.readFileSync(path.join(ROOT,'guides/m2-edge-guide.html'),'utf8'),start=html.indexOf("const root=document.getElementById('m2-setup-lab')"),src=html.slice(start),m2=JSON.parse(src.match(/const cases=(.*);\n/)[1]),edgeLabels=JSON.parse(src.match(/const speffz=(.*);\n/)[1]);C.defs.M=[0,0,1];
const allEffects={};for(const t of Object.keys(D.stickers).filter(t=>!B.excluded.includes(t))){const s=C.run(parity(t));allEffects[t]=Object.fromEntries(s.filter(x=>x.home.filter(Boolean).length===3).map(x=>[x.id,C.address(x.p,x.n)]));}
function effect(state,map){return state.map(s=>{const to=map[C.address(s.p,s.n)];if(!to)return s;const h=C.home.find(x=>x.id===to);return {...s,p:h.p,n:h.n};});}
function trace(state,type){const buf=type==='edge'?'DF':'UFR',n=type==='edge'?2:3,homeBuf=C.home.find(x=>x.id===buf);let out=[];const solved=s=>C.same(s.p,s.home)&&C.same(s.n,s.normal),subset=()=>state.filter(x=>x.home.filter(Boolean).length===n),outside=()=>subset().filter(s=>!C.same(s.home,homeBuf.home));for(let i=0;i<60&&!outside().every(solved);i++){
const atBuffer=subset().find(x=>C.address(x.p,x.n)===buf);let target;if(!C.same(atBuffer.home,homeBuf.home))target=atBuffer.id;else target=outside().find(x=>!solved(x)).id;
const l=type==='edge'?edgeLabels[target]:labels[target];out.push(l);
if(type==='corner')state=effect(state,allEffects[l]);else {const partner=id=>C.home.find(x=>x.id!==id&&C.same(x.home,C.home.find(y=>y.id===id).home)).id;const bp=partner(buf),tp=partner(target);state=effect(state,{[buf]:target,[target]:buf,[bp]:tp,[tp]:bp});}
}
assert(subset().every(solved),type+' trace failed '+out);return out;}
let rng=17;const rnd=n=>{rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;return (rng>>>0)%n;};let odds=0,twists=0;
assert.equal(F.choices('parity').length,21);assert.equal(F.choices('twist').length,42);
for(const kind of ['parity','twist'])for(const choice of F.choices(kind)){const moves=F.recipe(kind,choice).flatMap(x=>x.moves),end=C.run(moves),target=D.stickers[choice[0]].label;const at=id=>{const x=end.find(s=>s.id===id);return C.address(x.p,x.n);};const corners=[C.home.find(s=>s.id==='UFR').home,C.home.find(s=>s.id===target).home];assert(end.filter(s=>s.home.filter(Boolean).length===3&&!corners.some(p=>C.same(p,s.home))).every(s=>C.same(s.p,s.home)&&C.same(s.n,s.normal)));if(kind==='parity'){assert.equal(at('UFR'),target);assert.equal(at(target),'UFR');assert.equal(at('UB'),'UL');assert.equal(at('UL'),'UB');assert(end.filter(s=>s.home.filter(Boolean).length===2&&!['UB','BU','UL','LU'].includes(s.id)).every(s=>C.same(s.p,s.home)&&C.same(s.n,s.normal)));}else{assert.equal(at(target),D.stickers[choice[1]].label);assert(end.filter(s=>s.home.filter(Boolean).length===2).every(s=>C.same(s.p,s.home)&&C.same(s.n,s.normal)));assert(end.filter(s=>s.home.filter(Boolean).length===3).every(s=>C.same(s.p,s.home)));const twoSwaps=C.run([...parity(choice[0]),...parity(choice[1])]);assert(end.every((s,i)=>C.same(s.p,twoSwaps[i].p)&&C.same(s.n,twoSwaps[i].n)));}assert.equal(C.moved(C.run(moves,C.run(C.inverse(moves)))).length,0);}
console.log('PASS all21finalletter finishes and42samecorner pairs: exactorientation, collateralpieces, inverse solves.');

for(let k=0;k<300;k++){
const scr=Array.from({length:24},()=>['U','D','F','B','R','L'][rnd(6)]+['',"'",'2'][rnd(3)]);const state=C.run(scr),em=trace(state,'edge'),cm=trace(state,'corner');assert.equal(em.length%2,cm.length%2);let moves=[];em.forEach((l,i)=>{const lookup=i%2?({C:'W',W:'C',I:'S',S:'I'}[l]||l):l;moves.push(...m2[lookup].phases.flatMap(p=>p[1]));});if(em.length%2){odds++;moves.push(..."D' L2 D M2 D' L2 D".split(' '));}for(let i=0;i+1<cm.length;i+=2){if(D.stickers[cm[i]].piece===D.stickers[cm[i+1]].piece)twists++;moves.push(...pair(cm[i]+cm[i+1]));}if(cm.length%2)moves.push(...parity(cm.at(-1)));const result=C.run(moves,state);assert.equal(C.moved(result).length,0,JSON.stringify({scr,em,cm,left:C.moved(result).map(s=>s.id+'>'+C.address(s.p,s.n))}));}
console.log('PASS 300 deterministic full M2+UFR corner solves,',odds,'odd,',twists,'same-corner pairs');
