/* GitHub Pages edition: device-local persistence and portable backups. */
(function(){
  'use strict';
  const panel=document.getElementById('sync-panel');
  if(!panel||!window.CubeStore)return;
  function render(){
    panel.replaceChildren();
    const title=document.createElement('h3');title.textContent='Continue on your phone';
    const note=document.createElement('p');note.textContent='Your choices, pictures, reviews and lesson progress stay in this browser. Download a backup below and import it on another device to continue there.';
    const status=document.createElement('p');status.className='subtle';status.textContent='This GitHub Pages version works without an account. It does not automatically sync between devices.';
    panel.append(title,note,status);
  }
  render();
})();
