(function(){
  'use strict';
  if(document.getElementById('phone-progress-transfer'))return;
  const area=document.createElement('div');area.id='phone-progress-transfer';area.style.cssText='margin:20px 0;padding:18px;border:1px solid currentColor;border-radius:12px;display:flex;flex-wrap:wrap;gap:12px;align-items:center';
  const button=document.createElement('button');button.type='button';button.textContent='Save my progress for phone';button.style.cssText='padding:12px;font:inherit;min-height:44px';
  const link=document.createElement('a');link.href='https://justinsuo.github.io/speffz-pocket/';link.target='_blank';link.rel='noopener';link.textContent='Open the phone app';
  const status=document.createElement('span');status.setAttribute('role','status');status.style.flexBasis='100%';status.textContent='Save a backup here, open the phone app on this Mac, then use Save → Restore or merge a backup. Import the same backup on your phone to continue there.';
  button.addEventListener('click',()=>{
    try{
      const raw=localStorage.getItem('m2-guide-memo-v2')||localStorage.getItem('m2-guide-memo-v1');
      if(!raw)throw Error('Open your M2 memo guide and use its “Save my progress for phone” button to include the choices saved there.');
      const memo=JSON.parse(raw);let vocab,pictures;
      if(memo.version===2){vocab=memo.vocab;pictures=memo.pictures||{edge:{},corner:{}};}
      else if(memo.version===1){vocab={edge:memo.choices,corner:memo.choices};pictures={edge:{},corner:{}};}
      else throw Error('The existing memo format was not recognized.');
      const legacy={};for(const key of ['three-style-corner-learning-v1','speffz-commutator-workshop-v1','three-style-visual-atlas-v1','three-style-worked-examples-v1','three-style-fingertricks-v1','three-style-discovery-lessons-v1']){const value=localStorage.getItem(key);if(value)legacy[key]=JSON.parse(value);}
      const backup={format:'cube-memo-choices',version:2,alphabet:'ABCDEFGHIJKLMNOPQRSTUVWX',vocab,pictures,ui:{legacy}};
      const url=URL.createObjectURL(new Blob([JSON.stringify(backup,null,2)],{type:'application/json'}));
      const a=document.createElement('a');a.href=url;a.download='speffz-phone-progress.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
      status.textContent='Backup downloaded. Open the phone app on this Mac, choose Save → Restore or merge a backup, and select speffz-phone-progress.json. You can import this backup on your phone too.';
    }catch(e){status.textContent=e.message;}
  });area.append(button,link,status);(document.querySelector('header')||document.querySelector('main')||document.body).append(area);
})();
