// A bounded reversible page operation. No HTML cloning, removal or link rewriting.
(() => {
 'use strict';
 const selector='.bili-video-card,.feed-card,.bili-feed-card,.bili-header__banner,.channel-link,.left-entry a';
 const marker='data-bilimash-blast';
 function create(guards){
  const entries=new Map(),adapter=BiliMashBilibili.createAdapter(),token=crypto.randomUUID();
  const style=document.createElement('style');style.textContent=`[${marker}="${token}"],[${marker}="${token}"] *{visibility:hidden!important;pointer-events:none!important}`;document.documentElement.append(style);
  const fingerprint=n=>[n.tagName,n.getAttribute('href'),...n.querySelectorAll('a[href]')].map(x=>typeof x==='object'&&x?x.getAttribute('href'):x).join('|');
  function eligible(n){
   if(!n.isConnected||n.closest('#bilimash-root,[data-bilimash-hidden],[data-bilimash-inert],['+marker+']')||n.querySelector('[data-bilimash-inert],[data-bilimash-hidden]'))return false;
   if(guards.some(g=>n===g.record.node||n.contains(g.record.node)||g.record.node.contains(n)))return false;
   const r=n.getBoundingClientRect(),s=getComputedStyle(n);
   if(r.width<10||r.height<10||r.bottom<0||r.top>innerHeight||s.visibility!=='visible'||s.display==='none'||Number(s.opacity)===0)return false;
   if(n.matches('.bili-video-card,.feed-card,.bili-feed-card')&&!adapter.cardFromTarget(n))return false;
   return true;
  }
  function scan(x,y,radius=150){
   const all=[...document.querySelectorAll(selector)].filter(eligible);
   return all.filter(n=>!all.some(p=>p!==n&&p.contains(n))).filter(n=>{
    const r=n.getBoundingClientRect();return Math.hypot(x-Math.max(r.left,Math.min(x,r.right)),y-Math.max(r.top,Math.min(y,r.bottom)))<radius;
   }).slice(0,16).map(node=>({node,key:fingerprint(node),rect:node.getBoundingClientRect()}));
  }
  function valid(items){return items.length>0&&items.every(i=>eligible(i.node)&&fingerprint(i.node)===i.key&&['left','top','width','height'].every(k=>Math.abs(i.rect[k]-i.node.getBoundingClientRect()[k])<3));}
  function hide(items){
   if(!valid(items))return false;
   for(const item of items){
    const lease=BiliMashTemporaryInert.acquire(item.node);item.node.setAttribute(marker,token);entries.set(item.node,{...item,lease});
   }
   return true;
  }
  function restore(){
   for(const n of document.querySelectorAll(`[${marker}="${token}"]`))n.removeAttribute(marker);
   for(const i of entries.values()){if(i.node.getAttribute(marker)===token)i.node.removeAttribute(marker);i.lease.release();}
   entries.clear();
  }
  const observer=new MutationObserver(()=>{
   // Recycling or cloning a bombed node must never transfer the effect to new UI.
   if([...entries.values()].some(i=>!i.node.isConnected||i.node.getAttribute(marker)!==token||fingerprint(i.node)!==i.key)||[...document.querySelectorAll(`[${marker}="${token}"]`)].some(n=>!entries.has(n)))restore();
  });observer.observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['href',marker]});
  return Object.freeze({scan,valid,hide,restore,count:()=>entries.size,dispose(){observer.disconnect();restore();adapter.dispose();style.remove();}});
 }
 globalThis.BiliMashPageBlastTargets=Object.freeze({create});
})();
