// Extra sky drops use the trusted economy; the banner needs no custom UI.
(() => {
 'use strict';
 const interval=30000;
 function create(_root,send){
  let frame=null,disposed=false,nextAt=Infinity;
  function update(value){
   if(value.state===2&&frame?.state!==2)nextAt=performance.now()+interval;
   frame=value;
  }
  function draw(){
   if(disposed||frame?.state!==2||document.hidden||performance.now()<nextAt)return;
   if(frame.web.supplyRemaining>0||frame.events?.items.some(e=>e.kind==='banner'&&e.status==='occupied'))return;
   const banner=document.querySelector('.bili-header__banner'),r=banner?.getBoundingClientRect();
   if(!r||r.width<280||r.height<90||getComputedStyle(banner).visibility!=='visible')return;
   // One request per interval, including while the reply is in flight. The
   // iframe still validates cooldown/occupation and creates the actual drop.
   nextAt=performance.now()+interval;
   send({type:'REQUEST_SUPPLY'});
  }
  return Object.freeze({update,draw,dispose(){disposed=true;frame=null;}});
 }
 globalThis.BiliMashBannerSupply=Object.freeze({create});
})();
