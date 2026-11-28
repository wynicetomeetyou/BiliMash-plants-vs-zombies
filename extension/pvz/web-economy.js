// Bounded, per-round economy. Only the trusted game may apply these mutations.
(() => {
  'use strict';
  const rules = Object.freeze({ recycleReward:50, recycleLimit:5, rescueCost:100, rescueLimit:2 });
  const videoId = id => typeof id === 'string' && /^BV[1-9A-HJ-NP-Za-km-z]{10}$/.test(id);
  const rowId = row => Number.isInteger(row) && row >= 1 && row <= 5;
  function create(main, protectedIds, {now=()=>Date.now(),spawnSun=()=>null}={}) {
    const protectedVideos=new Set(protectedIds), recycled=new Set(), rescued=new Set();
    let supplyAt=0;
    const running=()=>!!main.game && main.game.state===main.game.state_RUNNING;
    const no=reason=>({ok:false,reason});
    function recycle(id) {
      if(!running())return no('inactive');
      if(!videoId(id)||protectedVideos.has(id))return no('invalid');
      if(recycled.has(id))return no('used');
      if(recycled.size>=rules.recycleLimit)return no('limit');
      recycled.add(id);main.sunnum.changeSunNum(rules.recycleReward);
      return {ok:true,amount:rules.recycleReward};
    }
    function rescue(row) {
      if(!running())return no('inactive');
      if(!rowId(row)||!main.lostRows.has(row))return no('invalid');
      if(rescued.has(row))return no('used');
      if(rescued.size>=rules.rescueLimit)return no('limit');
      if(main.allSunVal<rules.rescueCost)return no('funds');
      main.sunnum.changeSunNum(-rules.rescueCost);rescued.add(row);main.lostRows.delete(row);
      // Reuse only the original queue's still-unspawned objects and bindings.
      // No dead/past enemy, plant or spent mower is recreated.
      for(let i=main.zombies_idx;i<main.spawnQueue.length;i++) {
        const z=main.spawnQueue[i];
        if(z.row!==row||!z.retired||z.life<=0||z.state!==z.state_IDLE)continue;
        z.retired=false;z.isDel=false;
        if(!main.zombies.includes(z))main.zombies.push(z);
      }
      return {ok:true,cost:rules.rescueCost};
    }
    function supply(){
      if(!running())return no('inactive');
      if(main.pageEvents?.supplyBlocked())return no('occupied');
      if(now()<supplyAt)return no('cooldown');
      const id=spawnSun();if(!Number.isInteger(id)||id<1||id>1000000)return no('unavailable');
      supplyAt=now()+30000;return {ok:true};
    }
    function bomb(){
      if(!running())return no('inactive');
      const card=main.cards?.find(c=>c.name==='cherrybomb');
      if(!card||!card.canClick)return no('cooldown');
      if(main.allSunVal<card.sun_val)return no('funds');
      main.sunnum.changeSunNum(-card.sun_val);card.canClick=false;
      card.changeState();card.drawCountDown();main.game.cancelSelection();
      return {ok:true,cost:250};
    }
    return Object.freeze({recycle,rescue,supply,bomb,snapshot:()=>({recycled:recycled.size,rescuedRows:[...rescued],supplyRemaining:Math.min(30000,Math.max(0,Math.ceil(supplyAt-now())))})});
  }
  globalThis.BiliMashWebEconomy=Object.freeze({rules,videoId,rowId,create});
})();
