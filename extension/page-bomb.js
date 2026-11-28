// Free placement is a page action; payment stays inside the original game frame.
(() => {
 'use strict';
 function create({controls,overlayRoot,guards,send,onUnsafeStop,onActivate}){
  const targets=BiliMashPageBlastTargets.create(guards),frames={idle:[],attack:[]};
  let frame=null,ready=false,disposed=false,active=false,point=null,pending=null,effect=null,sequence=0,noticeTimer=0,armedAt=0;
  const toolbar=controls.querySelector('.yard-toolbar'),tool=document.createElement('button');
  tool.type='button';tool.className='yard-bomb-tool';tool.textContent='网页爆破';tool.disabled=true;tool.title='250 能量珠 · 与潮汐雷共用冷却；点页面自由放置，Esc 取消';tool.setAttribute('aria-pressed','false');toolbar.insertBefore(tool,toolbar.querySelector('.yard-menu'));
  BiliMashIcons.decorate(tool,'bomb','网页爆破',tool.title);
  const undo=document.createElement('button');undo.type='button';undo.textContent='撤销网页爆破';undo.disabled=true;controls.querySelector('.native-bar').append(undo);
  const mask=document.createElement('div');mask.className='yard-bomb-aim';mask.hidden=true;
  const range=document.createElement('div');range.className='yard-bomb-range';const ghost=document.createElement('img');ghost.alt='';
  const label=document.createElement('span');range.append(ghost,label);mask.append(range);overlayRoot.append(mask);
  const outline=document.createElement('div');outline.className='yard-bomb-targets';mask.append(outline);
  const sprite=document.createElement('img');sprite.className='yard-page-cherry';sprite.alt='';sprite.hidden=true;overlayRoot.append(sprite);
  const notice=document.createElement('p');notice.className='yard-action-notice';notice.hidden=true;notice.setAttribute('role','status');controls.append(notice);
  function say(text){clearTimeout(noticeTimer);notice.textContent=text;notice.hidden=false;noticeTimer=setTimeout(()=>{notice.hidden=true;},4000);}
  Promise.all(Object.entries({idle:7,attack:5}).flatMap(([kind,count])=>Array.from({length:count},(_,i)=>{
   const img=new Image();img.src=chrome.runtime.getURL(`pvz/assets/plants/cherrybomb/${kind}/${kind}_${String(i).padStart(2,'0')}.png`);frames[kind][i]=img;
   return img.decode();
  }))).then(()=>{if(!disposed){ready=true;ghost.src=frames.idle[0].src;if(frame)update(frame);}}).catch(()=>{if(!disposed)say('潮汐雷素材加载失败，请重新加载扩展。');});
  function shield(){const blocking=active||!!pending||!!effect;mask.hidden=!blocking;controls.style.zIndex=blocking?'20':'';}
  function arm(value){active=value;armedAt=performance.now();point=null;shield();range.hidden=true;outline.replaceChildren();tool.setAttribute('aria-pressed',String(value));
   if(value){onActivate?.();send({type:'SELECT_TOOL',tool:'shovel'});send({type:'SELECT_TOOL',tool:'plant'});say('点网页爆破 · 250 能量珠 · Esc 取消');}
   else{clearTimeout(noticeTimer);notice.hidden=true;}
  }
  tool.onclick=()=>{if(!tool.disabled)arm(!active);};
  undo.onclick=()=>{arm(false);targets.restore();undo.disabled=true;say('网页已恢复 · 能量珠和冷却不回退');};
  const key=e=>{if(active&&e.key==='Escape'){e.preventDefault();e.stopPropagation();arm(false);}};
  const choose=e=>{if(active&&!tool.contains(e.target))arm(false);};document.addEventListener('keydown',key,true);controls.addEventListener('click',choose,true);
  mask.onpointermove=e=>{point={x:e.clientX,y:e.clientY};};
  mask.oncontextmenu=e=>{e.preventDefault();e.stopPropagation();arm(false);};
  for(const name of ['auxclick','dblclick'])mask.addEventListener(name,e=>{e.preventDefault();e.stopPropagation();});
  mask.onclick=e=>{
   e.preventDefault();e.stopPropagation();if(!active||pending||effect||frame?.state!==2)return;
   const x=e.clientX,y=e.clientY,items=targets.scan(x,y);if(!items.length){say('这里没有可爆破的 UI；五张守护视频受保护。');return;}
   arm(false);const requestId=++sequence;
   pending={requestId,items,x,y,timer:setTimeout(()=>onUnsafeStop('爆破确认超时，已停止并恢复网页。'),6000)};shield();
   send({type:'PAGE_BOMB',requestId});if(frame)update(frame);
  };
  function update(next){
   frame=next;const cherry=next.controls.find(c=>c.key==='cherrybomb');
   tool.disabled=!ready||next.state!==2||!!pending||!!effect||next.sun<250||!cherry?.ready;
   tool.title=!ready?'网页爆破：素材加载中':!cherry?.ready?'网页爆破：等待潮汐雷冷却':next.sun<250?'网页爆破：需要 250 能量珠':'网页爆破：250 能量珠，点网页自由放置；Esc 取消';
   if(active&&(next.state!==2||(next.selected&&performance.now()-armedAt>250)))arm(false);
   undo.disabled=targets.count()===0||!!pending||!!effect;
  }
  function message(m){
   if(disposed||m.type!=='BOMB_RESULT'||m.requestId!==pending?.requestId)return;
   clearTimeout(pending.timer);const p=pending;pending=null;
   if(!m.ok){shield();say(m.reason==='funds'?'需要 250 能量珠。':'潮汐雷还在冷却，本次未扣费。');if(frame)update(frame);return;}
   if(!targets.valid(p.items)){onUnsafeStop('爆破目标已变化，已停止并恢复网页。');return;}
   effect={...p,start:performance.now(),animations:[],phase:'fuse'};shield();sprite.hidden=false;
  }
  function paint(img,x,y,size){sprite.src=img.src;Object.assign(sprite.style,{left:x+'px',top:y+'px',width:size+'px',height:size+'px'});}
  function draw(){
   if(disposed)return;
   if(active&&point){
    const items=targets.scan(point.x,point.y);range.hidden=false;range.style.left=point.x+'px';range.style.top=point.y+'px';
    range.dataset.valid=String(items.length>0);label.textContent=items.length?`爆破 ${items.length} 项 · 250 能量珠`:'守护视频受保护 / 无目标';
    outline.replaceChildren(...items.map(i=>{const n=document.createElement('i'),r=i.rect;Object.assign(n.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});return n;}));
   }
   if(!effect)return;const e=effect,age=performance.now()-e.start;
   if(e.phase==='fuse'){
    if(!targets.valid(e.items)){onUnsafeStop('爆破期间页面发生变化，已停止并恢复网页。');return;}
    paint(frames.idle[Math.min(6,Math.floor(age/100))],e.x,e.y,100);
    if(age>=700){
     e.phase='blast';
     for(const i of e.items)e.animations.push(BiliMashBlastFeedback.create(overlayRoot,i.node));
     e.finishAt=700+Math.max(...e.animations.map(a=>a.duration));
    }
   }else{
    paint(frames.attack[Math.min(4,Math.floor((age-700)/110))],e.x,e.y,300);
    if(e.phase==='blast'&&age>=e.finishAt){e.animations.forEach(a=>a.cancel());e.animations=[];
     if(!targets.hide(e.items)){onUnsafeStop('爆破目标已变化，已停止并恢复网页。');return;}
     e.phase='done';
    }
    if(age>=Math.max(1350,e.finishAt+100)){sprite.hidden=true;effect=null;shield();if(frame)update(frame);}
   }
  }
  return Object.freeze({update,draw,message,cancel:()=>arm(false),dispose(){if(disposed)return;disposed=true;clearTimeout(pending?.timer);clearTimeout(noticeTimer);effect?.animations.forEach(a=>a.cancel());document.removeEventListener('keydown',key,true);controls.removeEventListener('click',choose,true);controls.style.zIndex='';targets.dispose();tool.remove();undo.remove();mask.remove();sprite.remove();notice.remove();}});
 }
 globalThis.BiliMashPageBomb=Object.freeze({create});
})();
