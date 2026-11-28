// Animate the real original card; the only extra artwork is its turf backing.
(() => {
 'use strict';
 function create(root,node,onComplete){
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,duration=reduced?120:900;
  let done=false,raf=0;const start=performance.now();
  const edge=document.createElement('div');edge.className='native-card-roll';edge.setAttribute('aria-hidden','true');if(!reduced)root.append(edge);
  const animation=node.animate(reduced?[{opacity:1},{opacity:0}]:[{clipPath:'inset(0 0 0% 0)'},{clipPath:'inset(0 0 100% 0)'}],{duration,easing:'linear',fill:'both'});
  function cancel(){if(done)return;done=true;cancelAnimationFrame(raf);animation.onfinish=null;animation.cancel();edge.remove();}
  function finish(){if(done)return;cancel();onComplete();}
  animation.onfinish=finish;
  function draw(){
   if(done)return;if(!node.isConnected){cancel();return;}
   const t=Math.min(1,(performance.now()-start)/duration),r=node.getBoundingClientRect();
   const height=22+Math.sin(t*Math.PI)*16;
   Object.assign(edge.style,{left:(r.left-3)+'px',top:(r.bottom-t*r.height-height/2)+'px',width:(r.width+6)+'px',height:height+'px',opacity:String(Math.min(1,(1-t)*6))});
   if(t>=1){finish();return;}raf=requestAnimationFrame(draw);
  }
  raf=requestAnimationFrame(draw);
  return Object.freeze({cancel});
 }
 globalThis.BiliMashCardRoll=Object.freeze({create});
})();
