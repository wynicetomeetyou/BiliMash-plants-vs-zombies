// Page-only presentation/input. The iframe owns drops, deadlines and all credit.
(() => {
  'use strict';
  const size = 56, half = size/2;
  const clamp = (n,a,b) => Math.max(a,Math.min(Math.max(a,b),n));
  const overlaps = (p,r) => r && p.x+half > r.left && p.x-half < r.right && p.y+half > r.top && p.y-half < r.bottom;
  function skyPoint(width,height,blocked,random = Math.random) {
    for (let i=0;i<24;i++) {
      const p={ x:half+8+random()*Math.max(0,width-size-16), y:half+12+random()*Math.max(0,height-size-24) };
      if (!overlaps(p,blocked)) return p;
    }
    return { x:half+8,y:half+12 };
  }
  function create(root,send) {
    const nodes=new Map(), finished=new Set();let frame=null,at=0,disposed=false;
    const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
    function clear() { nodes.forEach(s=>s.node.remove());nodes.clear(); }
    function update(value) { frame=value;at=performance.now();if(value.state!==2)clear(); }
    function dispose() { disposed=true;clear();finished.clear(); }
    function draw(guards,iframe,controls) {
      if(disposed)return;
      const active=new Set(),toolbar=iframe.getBoundingClientRect(),blocked=controls.getBoundingClientRect();
      const extra=performance.now()-at;
      for(const sun of frame?.suns || []) {
        if (finished.has(sun.id) || frame.state !== 2) continue;
        const g=guards[sun.row-1];
        if(sun.kind==='plant'&&(!g?.rect||g.el.dataset.state==='lost'))continue;
        active.add(sun.id);let item=nodes.get(sun.id);
        if(!item) {
          const node=document.createElement('button');node.type='button';node.className='native-sun';node.dataset.kind=sun.kind;node.dataset.id=sun.id;
          if(sun.source)node.dataset.source=sun.source;
          node.setAttribute('aria-label',`收集${sun.kind==='sky'?'天空':'潮灯'}能量珠，增加25能量珠`);
          const img=document.createElement('img');img.src=chrome.runtime.getURL('pvz/assets/sun.gif');img.alt='';
          const label=document.createElement('span');node.append(img,label);
          item={node,img,label,point:null,pickup:null,position:null,fallDuration:null,collectedAt:null};
          if(sun.kind==='sky'){const p=skyPoint(innerWidth,innerHeight,blocked);item.point={x:p.x/innerWidth,y:p.y/innerHeight};}
          const stop=e=>{e.preventDefault();e.stopPropagation();};
          for(const type of ['pointerdown','auxclick','dblclick','contextmenu'])node.addEventListener(type,e=>{if(type==='pointerdown')e.stopPropagation();else stop(e);});
          node.onclick=e=>{stop(e);if(node.disabled||frame?.state!==2)return;node.disabled=true;node.dataset.pending='true';item.pickup=item.position;send(sun.id);};
          root.append(node);nodes.set(sun.id,item);
        }
        let x,y;
        if(sun.kind==='sky') {
          x=clamp(item.point.x*innerWidth,half+8,innerWidth-half-8);
          y=clamp(item.point.y*innerHeight,half+12,innerHeight-half-12);
          if(overlaps({x,y},blocked)) {
            if(blocked.left>size+20)x=blocked.left-half-10;
            else y=Math.max(half+12,blocked.top-half-10);
          }
          // Use the real drop age, never a CSS animation restarted by frames.
          // The sprite enters from above and rests at one random landing point.
          if(item.fallDuration===null)item.fallDuration=clamp((y+half)/.22,1200,3500);
          const t=reducedMotion.matches?1:clamp((sun.age+extra)/item.fallDuration,0,1);
          y=-half+(y+half)*t;
        } else {
          x=g.rect.left+(160+(sun.col-.5)*80)*g.rect.width/900;
          y=g.rect.bottom-72;
        }
        const collected=sun.collectedAge!==null;
        item.node.dataset.collected=String(collected);
        if(collected) {
          item.node.disabled=true;item.node.dataset.pending='false';
          if(!item.pickup)item.pickup={x,y};
          // A stale/repeated frame cannot reset the local flight deadline.
          if(item.collectedAt===null)item.collectedAt=performance.now()-sun.collectedAge-extra;
          const t=Math.min(1,(performance.now()-item.collectedAt)/600),ease=1-(1-t)**2;
          if(t>=1){item.node.remove();nodes.delete(sun.id);finished.add(sun.id);continue;}
          const anchor=frame.controls.find(c=>c.key==='sun'),scale=toolbar.width/900;
          const endX=toolbar.left+(anchor?anchor.x+anchor.w/2:53)*scale,endY=toolbar.top+(anchor?anchor.y+anchor.h/2:58)*scale;
          // Keep the disabled hit box at the pickup point until removal, so a
          // second click cannot reach a video link while the artwork flies.
          x=item.pickup.x;y=item.pickup.y;
          const travel=`translate(${(endX-x)*ease}px,${(endY-y)*ease}px)`;
          item.img.style.transform=travel;item.label.style.transform=travel;
          item.node.style.opacity=String(1-t);item.label.textContent='+25';
        } else {
          if(item.node.dataset.pending==='true'&&item.pickup){x=item.pickup.x;y=item.pickup.y;}
          item.label.textContent='';
          item.node.title='点击收集能量珠 +25';
        }
        item.position={x,y};
        item.node.style.left=(x-half)+'px';item.node.style.top=(y-half)+'px';
      }
      for(const [id,item]of nodes)if(!active.has(id)){item.node.remove();nodes.delete(id);}
    }
    return Object.freeze({ update,draw,dispose });
  }
  globalThis.BiliMashSunlightLayer=Object.freeze({create,skyPoint});
})();
