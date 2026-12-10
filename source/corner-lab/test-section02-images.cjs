/* Verify every selectable/example pair has a distinct, existing pictured suggestion. */
'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict');
const sourceRoot=fs.existsSync(path.join(__dirname,'../m2-edge-guide.html'))?path.resolve(__dirname,'../desktop'):path.resolve(__dirname,'../desktop');
const m2=fs.readFileSync(path.join(sourceRoot,'m2-edge-guide.html'),'utf8');
const bank=id=>JSON.parse(m2.match(new RegExp('<script[^>]+id="'+id+'"[^>]*>([\\s\\S]*?)<\\/script>'))[1]);
const corner=bank('memo-corner-data'),photos=bank('memo-photo-data'),normalize=word=>word.trim().replace(/\s+/g,' ').toLocaleLowerCase();
const cases=JSON.parse(fs.readFileSync(path.join(__dirname,'cases.json'),'utf8'));
const scope={window:{}};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'examples-data.js'),'utf8'),scope);
const words=new Map(),crops=new Map();let optionCount=0;
function photoFor(word){
  const p=photos[normalize(word)];assert(p,'Missing photo for '+word);
  for(const key of ['columns','rows'])assert(Number.isInteger(p[key])&&p[key]>0,word+' '+key);
  assert(Number.isInteger(p.index)&&p.index>=0&&p.index<p.columns*p.rows,'Invalid crop for '+word);
  const local=path.join(sourceRoot,p.src);
  const optimized=path.resolve(sourceRoot,'../../assets',p.src.replace(/^memo-assets\//,'').replace(/\.(png|jpe?g|svg)$/i,'.webp'));
  assert(fs.existsSync(local)||fs.existsSync(optimized),'Missing image asset: '+p.src);
  return p;
}
assert.equal(Object.keys(corner).length,576);
for(const [pair,options]of Object.entries(corner)){
  assert(/^[A-X]{2}$/.test(pair)&&options.length,pair);
  for(const option of options){photoFor(option.word);optionCount++;}
  const first=options[0],word=normalize(first.word),photo=photoFor(first.word),crop=JSON.stringify([photo.src,photo.columns,photo.rows,photo.index]);
  assert(!words.has(word),'Suggested word shared by '+pair+' and '+words.get(word));words.set(word,pair);
  assert(!crops.has(crop),'Suggested image crop shared by '+pair+' and '+crops.get(crop));crops.set(crop,pair);
}
for(const buffer of ['UFR','UBL']){
  const pairs=Object.keys(cases.buffers[buffer].cases);assert.equal(pairs.length,378);
  for(const pair of pairs)assert(corner[pair]?.some(option=>photos[normalize(option.word)]),'Missing '+buffer+' '+pair);
}
const examples=scope.window.CORNER_EXAMPLES;
for(const example of [...examples.tutorial,...examples.families]){
  const pair=example.pair;assert(corner[pair]?.some(option=>photos[normalize(option.word)]),'Missing example '+(example.name||example.id)+' '+pair);
}
const html=fs.readFileSync(path.join(sourceRoot,'3style-corner-guide.html'),'utf8');
const sceneStart=html.indexOf('<div class="scene">'),sceneEnd=html.indexOf('<div id="locations"',sceneStart),scene=html.slice(sceneStart,sceneEnd);
assert.equal((html.match(/id="cm-player-card"/g)||[]).length,1,'Player memo card must have exactly one placement');
assert(scene.includes('id="cm-player-card"'),'Section02 memo image belongs beside the animated cube');
console.log(`PASS Section02 images: 576 unique pictured suggestions, ${optionCount} valid options/assets, both378-case grids, all tutorial/family examples, and photo beside the animated cube.`);
