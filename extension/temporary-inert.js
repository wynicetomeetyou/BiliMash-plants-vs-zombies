// Own only our temporary inert state, including copies made by page renderers.
(() => {
 'use strict';
 function acquire(node){
  const token=crypto.randomUUID(),attr='data-bilimash-inert',before=node.getAttribute('inert'),previous=node.getAttribute(attr);
  let released=false;node.setAttribute(attr,token);node.inert=true;
  return Object.freeze({release(){
   if(released)return;released=true;
   for(const target of new Set([node,...document.querySelectorAll('['+attr+'="'+token+'"]')])){
    if(target.getAttribute(attr)!==token)continue;
    if(target.getAttribute('inert')===''){if(before===null)target.removeAttribute('inert');else target.setAttribute('inert',before);}
    if(previous===null)target.removeAttribute(attr);else target.setAttribute(attr,previous);
   }
  }});
 }
 globalThis.BiliMashTemporaryInert=Object.freeze({acquire});
})();
