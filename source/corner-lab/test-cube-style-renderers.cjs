/* Appearance changes are visual only, including a turn paused halfway through. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const {parseHTML}=require(process.env.CORNER_QA_DOM||'linkedom');
const ROOT=__dirname;
const lessonFile=fs.existsSync(path.resolve(ROOT,'../cube-pocket/lesson-cube.js'))?path.resolve(ROOT,'../cube-pocket/lesson-cube.js'):path.resolve(ROOT,'../../lesson-cube.js');
const targets=['UFR','LUB','BDL'];
const cases=[['discovery',path.join(ROOT,'discovery-view.js')],['worked examples',path.join(ROOT,'scramble-view.js')],['guided lessons',lessonFile]];
for(const [name,file] of cases){
 const {document}=parseHTML('<!doctype html><html><body><svg id="front"></svg><svg id="back"></svg></body></html>');
 const memory=new Map(),listeners={};
 const localStorage={getItem:key=>memory.get(key)||null,setItem:(key,value)=>memory.set(key,String(value))};
 const window={document,localStorage,addEventListener:(event,listener)=>(listeners[event]||=[]).push(listener),dispatchEvent(event){for(const listener of listeners[event.type]||[])listener(event);},CustomEvent:class{constructor(type,options){this.type=type;this.detail=options?.detail;}}};
 const context=vm.createContext({window,document,localStorage,console});
 vm.runInContext(fs.readFileSync(path.join(ROOT,'cube-visual.js'),'utf8'),context);
 vm.runInContext(fs.readFileSync(file,'utf8'),context);
 const C=window.CubeLab,front=document.getElementById('front'),back=document.getElementById('back');
 assert(C.appearance,'Shared appearance manager is available');
 const worked=name==='worked examples',view=worked?new window.ScrambleView(front,back):new window.DiscoveryView(front);
 const state=C.run(['U',"R'"]),turn=C.info('R'),anim={...turn,angle:turn.angle/2};
 const options=worked?{buffer:'UFR',activeStickerIdentities:targets}:{tracked:targets,buffer:'UFR',shared:'UBR',destination:'LUB',workingLayer:'U',showWorkingLayer:true};
 if(worked){view.orbit(.25,-.15,0);view.pan(17,-9,1);view.set(state,anim,[],options);}
 else{view.cam.yaw+=.25;view.cam.pitch-=.15;view.cam.panX=17;view.cam.panY=-9;view.set(state,options,anim);}
 const cameras=JSON.stringify(worked?view.cameras:view.cam),states=JSON.stringify(state),optionsBefore=JSON.stringify(options),bodyPalettes=new Set();
 for(const tracking of ['labels','transparent']){
  view.setTrackingMode(tracking);
  for(const style of ['classic','stickerless','white','pastel']){
   C.appearance.set(style);
   assert.equal(front.getAttribute('data-cube-style'),style,name+' redraws when style changes');
   if(worked)assert.equal(back.getAttribute('data-cube-style'),style,'Both worked-example views change together');
   assert.equal(view.state,state,name+' retains the exact in-progress state object');
   assert.equal(view.anim,anim,name+' retains the partially animated turn');
   assert.equal(JSON.stringify(state),states,name+' does not mutate sticker positions');
   assert.equal(JSON.stringify(worked?view.cameras:view.cam),cameras,name+' preserves the camera and pan');
   assert.equal(JSON.stringify(view.options),optionsBefore,name+' retains tracking and teaching options');
   assert.equal(view.trackingMode,tracking);
   for(const svg of worked?[front,back]:[front]){
    assert.equal(svg.querySelectorAll('[data-xray-back]').length,3,name+' keeps all three tracking badges');
    for(const badge of svg.querySelectorAll('[data-xray-back="true"]'))assert.equal(badge.tagName.toLowerCase(),'rect','Hidden target remains a square badge');
   }
   const bodies=[...front.querySelectorAll('polygon')].filter(node=>node.getAttribute('fill')?.startsWith('#'));
   assert(bodies.length>25,name+' retains a solid cubie model');
   bodyPalettes.add(bodies.map(node=>node.getAttribute('fill')).join(','));
  }
 }
 assert.equal(bodyPalettes.size,4,name+' has four visibly different body materials');
 console.log('PASS '+name+': four materials preserve partial turns, camera, tracking numbers and teaching options.');
}
