// Object-specific feedback on the original nodes; callers own the final hide.
(() => {
 'use strict';
 function create(root,node){
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(!reduced&&node.matches('.bili-video-card,.feed-card,.bili-feed-card'))return {...BiliMashCardRoll.create(root,node,()=>{}),duration:900};
  const banner=node.matches('.bili-header__banner');
  const frames=reduced?[{opacity:1},{opacity:0}]:banner?
   [{transform:'perspective(800px) rotateX(0deg)',clipPath:'inset(0 0 0 0)',opacity:1},{transform:'perspective(800px) rotateX(65deg)',clipPath:'inset(0 0 70% 0)',opacity:.6},{transform:'perspective(800px) rotateX(85deg)',clipPath:'inset(0 0 100% 0)',opacity:0}]:
   [{transform:'perspective(400px) rotateY(0deg)',opacity:1},{transform:'perspective(400px) rotateY(75deg) translateY(12px)',opacity:.8},{transform:'perspective(400px) rotateY(100deg) translateY(45px)',opacity:0}];
  const duration=reduced?120:banner?700:480;
  const animation=node.animate(frames,{duration,easing:'ease-in',fill:'forwards'});
  return {duration,cancel:()=>animation.cancel()};
 }
 globalThis.BiliMashBlastFeedback=Object.freeze({create});
})();
