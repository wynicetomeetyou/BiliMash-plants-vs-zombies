// Outer-page tools display trusted snapshots and never change combat themselves.
(() => {
 'use strict';
 const plants=Object.freeze([
  {name:'潮灯',section:'sunflower',cost:50,cooldown:5,tip:'每 10 秒产生 25 能量珠。点击收集；10 秒未点会自动收集。'},
  {name:'脉冲塔',section:'peashooter',cost:100,cooldown:7,tip:'攻击当前视频战线的潜航器。放在左侧，让晶盾挡在它右边。'},
  {name:'晶盾',section:'wallnut',cost:50,cooldown:12,tip:'用 12 点生命阻挡当前战线的潜航器，为后方水弹争取时间。'},
  {name:'双流塔',section:'repeater',cost:150,cooldown:10,tip:'每次连射两颗水弹，攻击当前视频战线。'},
  {name:'四管炮',section:'gatlingpea',cost:200,cooldown:15,tip:'四连发水弹，集中攻击当前视频战线。'},
  {name:'漩涡阱',section:'chomper',cost:200,cooldown:15,tip:'吞掉同一战线前方近身的一只潜航器，消化 30 秒。'},
  {name:'潮汐雷',section:'cherrybomb',cost:250,cooldown:25,tip:'种下 2 秒后爆炸，清除当前及相邻编号战线、附近三列的潜航器，随后消失。'}
 ]);
 function create({controls,bar,overlayRoot,guards,level,send}) {
  let disposed=false,lastFrame=null,lastWave=0,waveTimer=0,active='',previousFocus=null;
  const toolbar=document.createElement('div');toolbar.className='yard-toolbar';
  const progressBox=document.createElement('div');progressBox.className='yard-progress';
  const label=document.createElement('span');label.textContent='准备守护';
  const stats=document.createElement('div');stats.className='yard-stats';stats.hidden=true;
  function stat(icon,name){const el=document.createElement('span'),value=document.createElement('b'),img=BiliMashIcons.image(icon);el.className='yard-stat';el.dataset.label=name;img.onerror=()=>{img.hidden=true;el.classList.add('icon-missing');};el.append(img,value);stats.append(el);return v=>{value.textContent=v;el.title=name+' '+v;el.setAttribute('aria-label',el.title);};}
  const waveStat=stat('flag','波次'),guardStat=stat('shield','守护推荐'),enemyStat=stat('skull','剩余潜航器');
  const progress=document.createElement('progress');progress.max=level.spawns.length;progress.value=0;progress.setAttribute('aria-label','潜航器出场进度');progressBox.append(label,stats,progress);toolbar.append(progressBox);
  const panel=document.createElement('section');panel.className='yard-panel';panel.hidden=true;panel.setAttribute('role','dialog');panel.setAttribute('aria-label','珊瑚礁工具');
  const heading=document.createElement('strong'),close=document.createElement('button'),body=document.createElement('div');
  heading.className='yard-panel-title';body.className='yard-panel-body';close.type='button';close.textContent='关闭';close.setAttribute('aria-label','关闭面板');close.className='yard-panel-close';
  panel.append(heading,close,body);controls.append(panel);
  function button(name,fn){const b=document.createElement('button');b.type='button';b.textContent=name;b.setAttribute('aria-label',name);b.onclick=fn;toolbar.append(b);return b;}
  const shovel=button('拆卸',()=>{if(lastFrame?.state===2)send({type:'SELECT_TOOL',tool:lastFrame.tool==='shovel'?'plant':'shovel'});});
  shovel.disabled=true;shovel.setAttribute('aria-pressed','false');shovel.title='点击已有装置铲除，不返还能量珠';
  BiliMashIcons.decorate(shovel,'shovel','拆卸','拆卸：点已有装置移除，不返还能量珠');
  const targetsButton=button('守护名单',()=>open('targets')),almanacButton=button('装置图鉴',()=>open('almanac'));
  bar.append(targetsButton,almanacButton);
  const menu=button('菜单',()=>{bar.hidden=!bar.hidden;menu.setAttribute('aria-expanded',String(!bar.hidden));});
  menu.classList.add('yard-menu');menu.setAttribute('aria-expanded','false');BiliMashIcons.decorate(menu,'menu','菜单','菜单：重开、图鉴、操作提示');
  const menuObserver=new MutationObserver(()=>menu.setAttribute('aria-expanded',String(!bar.hidden)));menuObserver.observe(bar,{attributes:true,attributeFilter:['hidden']});
  menu.onkeydown=e=>{if(e.key==='Escape'&&!bar.hidden){e.preventDefault();e.stopPropagation();bar.hidden=true;menu.setAttribute('aria-expanded','false');}};
  const restore=[...bar.children].find(n=>n.textContent==='一键恢复B站');if(restore){BiliMashIcons.decorate(restore,'rotate-ccw','一键恢复B站','恢复全部网页并退出游戏');toolbar.append(restore);}
  const exit=[...bar.children].find(n=>n.textContent==='退出游戏'); if(exit){exit.textContent='退出';exit.setAttribute('aria-label','退出游戏');exit.title='退出游戏，恢复全部网页';toolbar.append(exit);}
  bar.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();bar.hidden=true;menu.setAttribute('aria-expanded','false');menu.focus();}});
  targetsButton.setAttribute('aria-expanded','false');almanacButton.setAttribute('aria-expanded','false');
  controls.insertBefore(toolbar,bar);
  const waveArt=document.createElement('img');waveArt.className='yard-wave-art';waveArt.src=chrome.runtime.getURL('pvz/assets/lastWave.png');waveArt.alt='最后一波';waveArt.hidden=true;waveArt.onerror=()=>{waveArt.hidden=true;};overlayRoot.append(waveArt);
  const targetButtons=[];
  function hide(){panel.hidden=true;active='';targetsButton.setAttribute('aria-expanded','false');almanacButton.setAttribute('aria-expanded','false');(bar.hidden?menu:previousFocus)?.focus();}
  close.onclick=hide;panel.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();hide();}});
  function open(kind){
   bar.hidden=true;menu.setAttribute('aria-expanded','false');
   if(active===kind){hide();return;}previousFocus=kind==='targets'?targetsButton:almanacButton;
   active=kind;panel.dataset.panel=kind;panel.hidden=false;body.replaceChildren();targetButtons.length=0;
   targetsButton.setAttribute('aria-expanded',String(kind==='targets'));almanacButton.setAttribute('aria-expanded',String(kind==='almanac'));
   heading.textContent=kind==='targets'?'守护这 5 条真实推荐':'装置图鉴 · 本局可用';
   if(kind==='targets'){
    const intro=document.createElement('p');intro.textContent='点击定位原视频。潜航器突破时，对应视频暂时隐藏；退出全部恢复。';body.append(intro);
    for(const [i,g] of guards.entries()){
     const b=document.createElement('button');b.type='button';b.className='yard-target';
     const number=document.createElement('b');number.textContent=String(i+1);const title=document.createElement('span');title.textContent=g.record.title;const state=document.createElement('small');
     b.append(number,title,state);b.onclick=()=>{if(!g.record.node.isConnected)return;hide();g.record.node.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});};body.append(b);targetButtons.push({b,state,g});
    }
   }else{
    for(const p of plants){const item=document.createElement('article');item.className='yard-plant';const img=document.createElement('img');img.alt=p.name;img.src=chrome.runtime.getURL('pvz/assets/plants/'+p.section+'/'+(p.section==='wallnut'?'idleH/idleH_00.png':'idle/idle_00.png'));img.onerror=()=>{img.hidden=true;};const text=document.createElement('div'),title=document.createElement('strong'),cost=document.createElement('span'),tip=document.createElement('p');title.textContent=p.name;cost.textContent=p.cost+' 能量珠 · 冷却 '+p.cooldown+' 秒';tip.textContent=p.tip;text.append(title,cost,tip);item.append(img,text);body.append(item);}
    const tip=document.createElement('p');tip.className='yard-tool-help';tip.textContent='拆卸：开始后选中拆卸，再点已有装置。一次铲一株，不退能量珠；不会清除视频。';body.append(tip);
   }
   update(lastFrame);close.focus();
  }
  function update(frame){
   if(disposed||!frame)return;lastFrame=frame;shovel.disabled=frame.state!==2;shovel.setAttribute('aria-pressed',String(frame.state===2&&frame.tool==='shovel'));
   const guarded=5-(frame.lostRows?.length||0),wave=`${Math.max(1,frame.wave)}/${level.phases.length}`;
   stats.hidden=![2,3].includes(frame.state);label.hidden=!stats.hidden;
   label.textContent=frame.state===0?'准备守护':frame.state===4?`守住 ${guarded}/5`:'全部失守';
   waveStat(wave);guardStat(`${guarded}/5`);enemyStat(String(frame.remaining));
   progress.value=frame.spawned;progress.setAttribute('aria-valuetext',`第 ${wave} 波，守护 ${guarded}/5，剩余 ${frame.remaining} 只`);
   if(frame.state===2&&frame.wave>lastWave&&frame.wave===level.phases.length){if(waveArt.complete&&waveArt.naturalWidth){waveArt.hidden=false;clearTimeout(waveTimer);waveTimer=setTimeout(()=>{waveArt.hidden=true;},3200);}}
   lastWave=Math.max(lastWave,frame.wave);if(frame.state!==2)waveArt.hidden=true;
   for(const {b,state,g} of targetButtons){const lost=g.el.dataset.state==='lost';state.textContent=lost?'已失守':frame.state===4?'守住了':frame.danger.includes(Number(g.el.dataset.row))?'潜航器接近':'守护中';b.dataset.danger=state.textContent==='潜航器接近';}
  }
  return Object.freeze({update,dispose(){if(disposed)return;disposed=true;menuObserver.disconnect();clearTimeout(waveTimer);if(exit)bar.append(exit);if(restore)bar.append(restore);toolbar.remove();panel.remove();waveArt.remove();}});
 }
 globalThis.BiliMashGardenUI=Object.freeze({create});
})();
