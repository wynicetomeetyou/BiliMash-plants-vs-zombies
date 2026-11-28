// Local, licensed tool art. Action names remain available when art cannot load.
(() => {
 'use strict';
 function image(name) {
  const img=document.createElement('img');img.className='yard-icon';img.alt='';
  img.src=chrome.runtime.getURL('pvz/assets/ui/icons/'+name+'.svg');return img;
 }
 function decorate(button,icon,label,tip=label) {
  const img=image(icon),fallback=document.createElement('span');fallback.className='yard-icon-fallback';fallback.textContent=label;
  button.classList.add('yard-icon-button');button.setAttribute('aria-label',label);button.title=tip;
  img.onload=()=>button.classList.add('icon-ready');img.onerror=()=>button.classList.remove('icon-ready');
  button.replaceChildren(img,fallback);
  if(img.complete&&img.naturalWidth)button.classList.add('icon-ready');
  return button;
 }
 globalThis.BiliMashIcons=Object.freeze({image,decorate});
})();
