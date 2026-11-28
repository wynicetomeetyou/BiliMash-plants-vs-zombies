/* BiliMash integration only: binding and notification, no combat replacement. */
(() => {
  'use strict';
  const session = location.hash.slice(1);
  const query = new URLSearchParams(location.search), levelId = query.get('level');
  const level = Object.hasOwn(globalThis.BiliMashLevels || {}, levelId) ? globalThis.BiliMashLevels[levelId] : null;
  if (!/^[0-9a-f-]{36}$/.test(session) || window.parent === window || query.getAll('level').length !== 1 || !level) return;
  const port = chrome.runtime.connect({ name: 'bilimash-pvz:frame:' + session });
  const bindings = new WeakMap(), defeated = new WeakSet(), breachers = new WeakSet();
  let bound = false, connected = true, loaded = false;
  const breached = new Set();
  const enableStart = () => {
    if (bound && loaded && connected) {
      start.textContent = '开始本局';
      start.disabled = false;
    }
  };
  const send = message => { if (connected) port.postMessage({ ...message, version: 3 }); };
  const heartbeat = setInterval(() => send({ type: 'PING' }), 20000);
  port.onDisconnect.addListener(() => { connected = false; clearInterval(heartbeat); });
  port.onMessage.addListener(message => {
    if(message?.version===3&&['EVENT_VIEW','EVENT_ACTION'].includes(message.type)){
      if(query.get('surface')!=='page'||!bound||!loaded||!connected)return;
      if(message.type==='EVENT_VIEW'){const view=BiliMashSurfaceProtocol.eventView(message);if(view)window._main.pageEvents?.view(view);}
      else{const action=BiliMashSurfaceProtocol.eventAction(message);if(action)send({type:'EVENT_RESULT',id:action.id,...window._main.pageEvents.action(action)});}return;
    }
    if(message?.version===3&&message.type==='AUDIO_CONTROL'){
      if(query.get('surface')==='page'&&bound&&loaded&&connected)window.BiliMashAudioControls?.apply(message);return;
    }
    if(message?.version===3&&message.type==='PAGE_BOMB'){
      if(query.get('surface')==='page'&&bound&&loaded&&connected&&Number.isInteger(message.requestId)&&message.requestId>0)
        send({type:'BOMB_RESULT',requestId:message.requestId,...window._main.webEconomy.bomb()});
      return;
    }
    if(message?.version===3&&message.type==='REQUEST_SUPPLY'){
      if(query.get('surface')==='page'&&bound&&loaded&&connected)window._main.webEconomy.supply();
      return;
    }
    if(message?.version===3 && ['RECYCLE_VIDEO','RESCUE_ROW'].includes(message.type)) {
      if(query.get('surface')!=='page'||!bound||!loaded||!connected)return;
      const api=window._main.webEconomy;
      if(message.type==='RECYCLE_VIDEO' && window.BiliMashWebEconomy.videoId(message.videoId)) {
        send({type:'RECYCLE_RESULT',videoId:message.videoId,...api.recycle(message.videoId)});
      } else if(message.type==='RESCUE_ROW' && window.BiliMashWebEconomy.rowId(message.row)) {
        const result=api.rescue(message.row);
        if(result.ok)breached.delete(message.row);
        send({type:'RESCUE_RESULT',row:message.row,...result});
      }
      return;
    }
    if (message?.version === 3 && ['SELECT_TOOL','REMOVE_PLANT'].includes(message.type)) {
      if (query.get('surface') !== 'page' || !bound || !loaded || !connected || breached.size === 5) return;
      if (message.type === 'SELECT_TOOL') window.BiliMashGardenTools?.select(window._main,message.tool);
      else if (window.BiliMashGardenTools?.remove(window._main,message)) window.BiliMashPresentation?.cue('plant');
      return;
    }
    if (message?.version === 3 && message.type === 'COLLECT_SUN' && query.get('surface') === 'page' && bound && loaded && connected && breached.size < 5) {
      if (window.BiliMashSurfaceProtocol?.sunId(message.id) && window._main?.game?.state === 2) window.BiliMashSurface?.collectSun(message.id);
      return;
    }
    if (message?.version === 3 && message.type === 'PLANT_AT' && query.get('surface') === 'page' && bound && loaded && connected && breached.size < 5) {
      const input = window.BiliMashSurfaceProtocol?.input(message), game = window._main?.game;
      if (!input || breached.has(input.row) || !game || game.state !== game.state_RUNNING || !game.canDrawMousePlant) return;
      const r = game.canvas.getBoundingClientRect(), grid = window._main.mode.grid;
      const x = grid.x + (input.col - .5) * grid.width, y = grid.y + (input.row - .5) * grid.height;
      game.canvas.dispatchEvent(new MouseEvent('click', { clientX: r.left + x * r.width / game.canvas.width, clientY: r.top + y * r.height / game.canvas.height, button: 0 }));
      return;
    }
    if (message?.version !== 3 || message.type !== 'BIND_VIDEOS' || message.levelId !== levelId || bound || !Array.isArray(message.videos)) return;
    if (message.videos.length !== 5 || new Set(message.videos).size !== 5 || message.videos.some(id => typeof id !== 'string' || !/^BV[1-9A-HJ-NP-Za-km-z]{10}$/.test(id))) return;
    // Stable spawn identity survives removal from the live zombies array. A
    // different level or lineup must never silently remap a video's row.
    const order = window._main?.spawnQueue;
    if (window._main?.mode?.levelId !== levelId || !Array.isArray(order) || order.length !== level.spawns.length || new Set(order).size !== order.length || order.some((zombie, index) => !zombie || zombie.row !== level.spawns[index].row || zombie.variant !== level.spawns[index].variant || zombie.wave !== level.spawns[index].wave)) return;
    bound = true;
    window._main.webEconomy = window.BiliMashWebEconomy.create(window._main, message.videos,{now:()=>performance.now(),spawnSun:()=>window.BiliMashSurface?.spawnSupply()});
    if(query.get('surface')==='page')window._main.pageEvents=window.BiliMashPageEvents?.create(window._main,{seed:session+message.videos.join(''),now:()=>performance.now()});
    order.forEach((zombie, index) => {
      const row = level.spawns[index].row;
      const videoId = message.videos[row - 1];
      zombie.videoId = videoId;
      bindings.set(zombie, { zombieId: 'z' + index, row, videoId });
    });
    send({ type: 'BOUND', levelId, count: message.videos.length });
    enableStart();
  });
  window.BiliMashPvZ = Object.freeze({
    audioState(state){if(query.get('surface')==='page'&&bound&&loaded&&connected)send({type:'AUDIO_STATE',state});},
    renderFrame(frame) { if (query.get('surface') === 'page' && bound && loaded && connected) send({ type: 'SURFACE_FRAME', frame }); },
    assetsReady() {
      if (loaded || !window._main?.game) return;
      loaded = true;
      enableStart();
      send({ type: 'FRAME_READY', levelId });
    },
    assetsFailed() { send({ type: 'FRAME_ERROR' }); },
    zombieDefeated(zombie) {
      if (!zombie?.isDel || zombie.retired || breached.has(zombie.row) || defeated.has(zombie)) return;
      const binding = bindings.get(zombie);
      if (!binding || binding.videoId !== zombie.videoId || binding.row !== zombie.row) return;
      defeated.add(zombie);
      send({ type: 'ZOMBIE_DEFEATED', ...binding });
    },
    zombieBreached(zombie) {
      const game = window._main?.game;
      const binding = bindings.get(zombie);
      if (breachers.has(zombie) || breached.has(zombie?.row) || !binding || binding.videoId !== zombie.videoId || binding.row !== zombie.row || defeated.has(zombie)) return;
      if (!game || game.state !== game.state_RUNNING || !window._main.lostRows?.has(zombie.row) || zombie.isDel || !(zombie.life > 0) || zombie.state === zombie.state_IDLE || !(zombie.x < 50)) return;
      breached.add(zombie.row);
      breachers.add(zombie);
      send({ type: 'ZOMBIE_BREACH', ...binding });
    }
  });

  // Asset decoding and retry UI are owned by assets.js/bootstrap.js.
  const start = document.getElementById('js-startGame-btn');
  start.disabled = true;
})();
