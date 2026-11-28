// Reversible DOM actions. Only the trusted game frame can award/spend sun.
(() => {
 'use strict';
 const R=BiliMashWebEconomy.rules;
 function create({controls,overlayRoot,guards,send,onRescued,onUnsafeStop,onActivate}) {
  const adapter=BiliMashBilibili.createAdapter(),protectedIds=new Set(guards.map(g=>g.record.id));
  const candidates=new Map(),recycled=new Map(),pending=new Map(),rescues=new Map(),used=new Set();
  let frame=null,active=false,disposed=false,lastScan=0,noticeTimer=0;
  const toolbar=controls.querySelector('.yard-toolbar');
  const tool=document.createElement('button');tool.type='button';tool.className='yard-recycle-tool';tool.textContent='回收推荐';tool.disabled=true;tool.setAttribute('aria-pressed','false');
  tool.title='手动回收其他推荐，每条 +50 能量珠，每局最多 5 条；退出全部恢复';toolbar.insertBefore(tool,toolbar.querySelector('.yard-menu'));
  BiliMashIcons.decorate(tool,'recycle','回收推荐',tool.title);const count=document.createElement('small');count.className='yard-tool-count';count.setAttribute('aria-hidden','true');tool.append(count);
  const hint=document.createElement('p');hint.className='yard-action-notice';hint.hidden=true;hint.setAttribute('role','status');controls.append(hint);
  const help=document.createElement('button');help.type='button';help.textContent='网页玩法';
  help.onclick=()=>{controls.querySelector('.native-bar').hidden=true;notify('回收：点工具后选择未守护的推荐，+50 能量珠，每局 5 条。抢救：失守卡片上花 100 能量珠恢复防线，每局 2 次、每张 1 次。退出全部恢复。',12000);};controls.querySelector('.native-bar').append(help);
  function notify(text,time=4200){clearTimeout(noticeTimer);hint.textContent=text;hint.hidden=false;if(time)noticeTimer=setTimeout(()=>{hint.hidden=true;},time);}
  function release(item){item.el.remove();item.lease.release();}
  function clearCandidates(){for(const item of candidates.values())release(item);candidates.clear();}
  function toggle(value){active=value;tool.setAttribute('aria-pressed',String(value));clearCandidates();lastScan=0;if(value){onActivate?.();notify('点推荐 +50 能量珠 · Esc 取消',0);}else hint.hidden=true;}
  tool.onclick=()=>{if(!tool.disabled)toggle(!active);};
  const escape=e=>{if(active&&e.key==='Escape'){e.preventDefault();e.stopPropagation();toggle(false);}};document.addEventListener('keydown',escape,true);
  function timer(){return setTimeout(()=>{if(!disposed)onUnsafeStop('网页操作确认超时，本局已停止，所有视频已恢复。');},6000);}
  function eligible(card){return !protectedIds.has(card.id)&&!recycled.has(card.id)&&!pending.has(card.id);}
  function place(el,r){Object.assign(el.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});}
  function recycle(item,e){
   e.preventDefault();e.stopPropagation();if(!active||frame?.state!==2||recycled.size+pending.size>=R.recycleLimit)return;
   const card=adapter.cardFromTarget(item.node),r=item.node.getBoundingClientRect(),painted=item.el.getBoundingClientRect();
   if(!card||card.id!==item.id||!eligible(card)||['left','top','width','height'].some(k=>Math.abs(r[k]-painted[k])>2)){toggle(false);notify('推荐已变化，请重新选择。');return;}
   if(adapter.scan().filter(c=>c.id===card.id).length!==1){toggle(false);notify('这条推荐出现多次，已跳过。');return;}
   release(item);candidates.delete(item.id);
   if(!adapter.select(item.node).ok||!adapter.hide(item.id).ok){adapter.deselect(item.id);notify('无法确认这条视频，未回收。');return;}
   pending.set(item.id,{node:item.node,title:card.title,timer:timer()});send({type:'RECYCLE_VIDEO',videoId:item.id});
  }
  const rescueButtons=guards.map((g,i)=>{
   const b=document.createElement('button');b.type='button';b.className='yard-rescue';b.hidden=true;g.el.append(b);
   b.onclick=e=>{e.preventDefault();e.stopPropagation();if(b.disabled||frame?.state!==2||g.el.dataset.state!=='lost')return;
    const row=i+1;if(rescues.has(row)||used.has(row))return;rescues.set(row,timer());b.disabled=true;b.textContent='正在抢救…';send({type:'RESCUE_ROW',row});};return b;
  });
  function update(next){
   if(disposed)return;frame=next;tool.disabled=next.state!==2||recycled.size+pending.size>=R.recycleLimit;count.textContent=`${recycled.size}/${R.recycleLimit}`;tool.title=`回收推荐 ${count.textContent}：每条 +50 能量珠，退出恢复`;
   if(tool.disabled&&active)toggle(false);
   for(const [i,b] of rescueButtons.entries()){
    const row=i+1,lost=guards[i].el.dataset.state==='lost',spent=used.has(row),limit=used.size+rescues.size>=R.rescueLimit;
    b.hidden=!lost||[4,5].includes(next.state);b.disabled=next.state!==2||spent||limit||rescues.has(row)||next.sun<R.rescueCost;
    b.textContent=rescues.has(row)?'正在抢救…':spent?'已用过本条抢救':limit?'本局抢救已用完':next.sun<R.rescueCost?'抢救需 100 能量珠':'抢救视频 · 100 能量珠';
    b.setAttribute('aria-label',`抢救第${row}条视频，100能量珠`);
   }
  }
  function message(m){
   if(disposed)return;
   if(m.type==='RECYCLE_RESULT'){
    const item=pending.get(m.videoId);if(!item)return;clearTimeout(item.timer);pending.delete(m.videoId);
    if(m.ok){const el=document.createElement('div');el.className='yard-recycled-card';const label=document.createElement('span');label.textContent='已回收 +50 · 退出恢复';el.append(label);el.setAttribute('aria-label',item.title+'，已回收');overlayRoot.append(el);recycled.set(m.videoId,{...item,el});notify(`+50 能量珠 · 已回收「${item.title}」`);}
    else{adapter.deselect(m.videoId);notify('本次未回收，视频已恢复。');}
   }else if(m.type==='RESCUE_RESULT'){
    if(!rescues.has(m.row))return;clearTimeout(rescues.get(m.row));rescues.delete(m.row);
    if(m.ok){if(m.videoId!==guards[m.row-1]?.record.id||!onRescued(m.row)){onUnsafeStop('抢救时推荐发生变化，已停止并恢复全部视频。');return;}used.add(m.row);notify(`第 ${m.row} 条视频已抢救！可重新部署；应急艇不重置。`);}
    else notify(m.reason==='funds'?'能量珠不足，需要 100 能量珠。':'当前无法抢救，未扣除能量珠。');
   }
   if(frame)update(frame);
  }
  function draw(){
   if(disposed)return;
   for(const [id,item] of [...pending,...recycled]){
    const current=adapter.list().find(r=>r.id===id);
    if(!item.node.isConnected||current?.node!==item.node||!current.hidden){onUnsafeStop('已回收的推荐发生变化，本局已停止并恢复视频。');return;}
    if(item.el)place(item.el,item.node.getBoundingClientRect());
   }
   if(!active)return;
   if(performance.now()-lastScan>250){
    lastScan=performance.now();const cards=adapter.scan().filter(eligible),counts=new Map();for(const c of cards)counts.set(c.id,(counts.get(c.id)||0)+1);
    const visible=cards.filter(c=>{const r=c.node.getBoundingClientRect();return counts.get(c.id)===1&&r.bottom>0&&r.top<innerHeight&&r.width>80&&r.height>50;}).slice(0,24),keep=new Set();
    for(const card of visible){
     keep.add(card.id);let item=candidates.get(card.id);if(item&&item.node!==card.node){release(item);candidates.delete(card.id);item=null;}if(item)continue;
     const el=document.createElement('button');el.type='button';el.className='yard-recycle-card';el.dataset.videoId=card.id;el.setAttribute('aria-label','回收推荐：'+card.title);
     const label=document.createElement('strong'),title=document.createElement('span');label.textContent='回收这条推荐 +50';title.textContent=card.title;el.append(label,title);
     item={node:card.node,id:card.id,el,lease:BiliMashTemporaryInert.acquire(card.node)};
     el.onclick=e=>recycle(item,e);for(const name of ['auxclick','dblclick','contextmenu'])el.addEventListener(name,e=>{e.preventDefault();e.stopPropagation();});overlayRoot.append(el);candidates.set(card.id,item);
    }
    for(const [id,item] of candidates)if(!keep.has(id)){release(item);candidates.delete(id);}
    if(!visible.length)notify('当前没有可回收的推荐。向下滚动查找其他卡片；守护中的 5 条不会被回收。',0);
   }
   for(const item of candidates.values())place(item.el,item.node.getBoundingClientRect());
  }
  return Object.freeze({draw,update,message,cancel:()=>toggle(false),dispose(){if(disposed)return;disposed=true;document.removeEventListener('keydown',escape,true);clearTimeout(noticeTimer);clearCandidates();for(const p of pending.values())clearTimeout(p.timer);for(const t of rescues.values())clearTimeout(t);for(const r of recycled.values())r.el.remove();adapter.dispose();rescueButtons.forEach(b=>b.remove());tool.remove();help.remove();hint.remove();}});
 }
 globalThis.BiliMashHomepageActions=Object.freeze({create});
})();
