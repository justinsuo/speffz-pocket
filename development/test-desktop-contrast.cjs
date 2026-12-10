/* Static CSS-cascade checks against actual desktop/lesson markup. No UI automation.
 * Checks button states at both OS color-scheme settings; browser visual review is separate. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const domPath=process.env.CORNER_QA_DOM||'linkedom';
const {parseHTML}=require(domPath),selectorParser=require(require.resolve('css-what',{paths:[domPath]}));
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
function specificity(tokens){return tokens.reduce((n,t)=>n+(t.type==='tag'||t.type==='pseudo-element'?1:t.type==='attribute'?(t.name==='id'&&t.action==='equals'?10000:100):t.type==='pseudo'?t.name==='where'?0:['is','not','has'].includes(t.name)?Math.max(0,...t.data.map(specificity)):100:0),0);}
function splitSelectors(value){const parts=[];let start=0,depth=0;for(let i=0;i<value.length;i++){if('(['.includes(value[i]))depth++;if(')]'.includes(value[i]))depth--;if(value[i]===','&&!depth){parts.push(value.slice(start,i));start=i+1;}}parts.push(value.slice(start));return parts;}
function rulesFor(doc,dark){const rules=[];function add(list){for(const rule of list){if(rule.cssRules&&!rule.selectorText){if(rule.conditionText?.replace(/\s/g,'').includes('prefers-color-scheme:dark')&&!dark)continue;add(rule.cssRules);}else if(rule.selectorText){for(const selector of splitSelectors(rule.selectorText)){try{rules.push({selector:selector.trim().replace(/:hover/g,'[data-test-hover]').replace(/:focus-visible|:focus/g,'[data-test-focus]'),specificity:Math.max(...selectorParser.parse(selector).map(specificity)),style:rule.style});}catch(_){}}}}}for(const style of doc.querySelectorAll('style'))add(style.sheet.cssRules);return rules;}
function cascade(el,property,rules){let winner=null,weight=-1;for(let i=0;i<rules.length;i++){const r=rules[i];let match=false;try{match=el.matches(r.selector);}catch(_){}if(!match)continue;const props=property==='background'?['background','background-color']:[property];for(const p of props){const value=r.style.getPropertyValue(p);if(!value)continue;const rank=(r.style.getPropertyPriority(p)==='important'?1e9:0)+r.specificity*10000+i;if(rank>=weight){winner=value;weight=rank;}}}if(winner===null||winner==='inherit')return el.parentElement&&property!=='background'?cascade(el.parentElement,property,rules):null;return winner.replace(/var\((--[\w-]+)(?:,[^)]+)?\)/g,(_,name)=>cascade(el,name,rules)||'');}
function rgb(value){if(!value)return null;const hex=value.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);if(hex){const s=hex[1].length===3?[...hex[1]].map(v=>v+v).join(''):hex[1];return s.match(/../g).map(v=>parseInt(v,16));}return({white:[255,255,255],black:[0,0,0]})[value]||null;}
function contrast(a,b){const l=v=>{const c=v.map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;});return c[0]*.2126+c[1]*.7152+c[2]*.0722;};const ls=[l(a),l(b)].sort((a,b)=>b-a);return(ls[0]+.05)/(ls[1]+.05);}
const pages=['desktop.html','guides/desktop/3style-corner-guide.html','guides/desktop/m2-edge-guide.html','guides/desktop/3style-visual-atlas.html','index.html','learn.html','commutator-examples.html','challenge.html'];let checked=0;const failures=[];
for(const file of pages){
 const {window,document}=parseHTML(read(file)),base=new URL(file,'http://127.0.0.1:49731/');
 // Replace links in-place so the original CSS source order is retained.
 for(const link of document.querySelectorAll('link[rel=stylesheet]')){const url=new URL(link.getAttribute('href'),base);const style=document.createElement('style');style.textContent=read(url.pathname.slice(1));link.replaceWith(style);}
 if(file!=='desktop.html'){
  const parent={location:{origin:base.origin}};vm.runInNewContext(read('desktop-focus.js'),{window:parent,URL});
  window.location=base;window.scrollTo=()=>{};parent.DesktopFocus.mount({contentDocument:document,contentWindow:window},{kind:'guide'},()=>{});
 }
 // Controllers generate these controls after load, using these exact classes/states.
 if(file.endsWith('3style-corner-guide.html')){const fixtures=document.createElement('div');fixtures.innerHTML='<button class="phase-label">Setup</button><button class="move-button">R</button><button class="move-button done">U</button><button class="move-button current">R′</button><button class="button quiet" aria-pressed="true">Viewing route</button>';document.querySelector('#player').append(fixtures);}
 for(const dark of [false,true]){
  const rules=rulesFor(document,dark);
  for(const button of document.querySelectorAll('button'))for(const state of ['normal','hover','disabled']){
   const wasDisabled=button.hasAttribute('disabled');button.toggleAttribute('disabled',state==='disabled');button.toggleAttribute('data-test-hover',state==='hover');
   const foreground=rgb(cascade(button,'color',rules));let ancestor=button,background;
   while(ancestor&&!background){background=rgb(cascade(ancestor,'background',rules));ancestor=ancestor.parentElement;}
   const opacity=Number(cascade(button,'opacity',rules)||1);
   if(foreground&&background){const actual=foreground.map((v,i)=>v*opacity+background[i]*(1-opacity)),ratio=contrast(actual,background);checked++;if(ratio<4.5)failures.push(`${file}: ${button.id||button.className||button.textContent.trim().slice(0,24)} ${state} ${dark?'dark':'light'} OS: ${ratio.toFixed(2)}:1`);}
   button.toggleAttribute('disabled',wasDisabled);button.removeAttribute('data-test-hover');
  }
 }
}
assert.equal(failures.length,0,failures.slice(0,30).join('\n'));
assert(checked>500,'Exercise actual controls throughout the library');
console.log(`PASS: ${checked} button-state CSS contrast checks across ${pages.length} desktop/lesson pages and both OS color schemes.`);
