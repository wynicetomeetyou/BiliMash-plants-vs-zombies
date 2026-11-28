// Only extension-internal ports can reach this relay; no external/message API.
'use strict';
importScripts('pvz/levels.js');
importScripts('pvz/surface-protocol.js');
importScripts('pvz/web-economy.js');
const sessions = new Map();
const isHome = value => { try { const u = new URL(value); return u.origin === 'https://www.bilibili.com' && u.pathname === '/'; } catch { return false; } };
const validVideo = id => typeof id === 'string' && /^BV[1-9A-HJ-NP-Za-km-z]{10}$/.test(id);
const levelFor = id => typeof id === 'string' && Object.hasOwn(BiliMashLevels, id) ? BiliMashLevels[id] : null;
const spawnFor = (levelId, id) => typeof id === 'string' && /^z(?:0|[1-9]\d*)$/.test(id) ? levelFor(levelId)?.spawns[Number(id.slice(1))] : null;

chrome.runtime.onConnect.addListener(port => {
  const match = /^bilimash-pvz:(parent|frame):([0-9a-f-]{36})$/.exec(port.name);
  const sender = port.sender;
  if (!match || sender?.id !== chrome.runtime.id || !Number.isInteger(sender.tab?.id)) { port.disconnect(); return; }
  const [, role, session] = match;
  const frameURL = new URL(chrome.runtime.getURL('pvz/index.html'));
  let valid = role === 'parent' ? sender.frameId === 0 && isHome(sender.url) : false;
  let levelId = null;
  if (role === 'frame') {
    try {
      const u = new URL(sender.url);
      levelId = u.searchParams.get('level');
      valid = sender.frameId > 0 && u.protocol === frameURL.protocol && u.host === frameURL.host && u.pathname === frameURL.pathname && u.hash === '#' + session && u.searchParams.getAll('level').length === 1 && !!levelFor(levelId);
    } catch {}
  }
  if (!valid) { port.disconnect(); return; }
  const key = sender.tab.id + ':' + session;
  let state = sessions.get(key);
  // The owner must connect first. Never replace an existing authenticated peer.
  if (!state && role !== 'parent') { port.disconnect(); return; }
  if (!state) { state = { videos: null, seen: new Set(), breached: new Set(), breachSeen:new Set(), recycled:new Set(), rescued:new Set(), pendingRecycle:new Set(), pendingRescue:new Set(), gameState:0, closed: false }; sessions.set(key, state); }
  if (state[role]) { port.disconnect(); return; }
  state[role] = port;
  if (role === 'frame') { state.levelId = levelId; state.pageSurface = new URL(sender.url).searchParams.get('surface') === 'page'; }

  port.onMessage.addListener(message => {
    if (state.closed || !message || message.version !== 3) return;
    if(message.type==='EVENT_VIEW'){
      const view=BiliMashSurfaceProtocol.eventView(message);
      if(role==='parent'&&state.pageSurface&&state.videos&&view)state.frame?.postMessage({version:3,type:'EVENT_VIEW',...view});return;
    }
    if(message.type==='EVENT_ACTION'){
      const action=BiliMashSurfaceProtocol.eventAction(message);
      if(role==='parent'&&state.pageSurface&&state.videos&&state.gameState===2&&action){
        state.eventPending??=new Set();if(state.eventPending.has(action.id))return;
        state.eventPending.add(action.id);state.frame?.postMessage({version:3,type:'EVENT_ACTION',...action});
      }return;
    }
    if(message.type==='EVENT_RESULT'){
      if(role==='frame'&&state.pageSurface&&state.videos&&state.eventPending?.has(message.id)&&typeof message.ok==='boolean'){
        state.eventPending.delete(message.id);state.parent?.postMessage({version:3,type:'EVENT_RESULT',id:message.id,ok:message.ok,reason:['inactive','invalid','hidden','funds','cooldown','late','used'].includes(message.reason)?message.reason:''});
      }return;
    }
    if(message.type==='AUDIO_CONTROL'){
      const action=BiliMashSurfaceProtocol.audioAction(message);
      if(role==='parent'&&state.pageSurface&&state.videos&&action)state.frame?.postMessage({version:3,type:'AUDIO_CONTROL',...action});return;
    }
    if(message.type==='AUDIO_STATE'){
      const audio=BiliMashSurfaceProtocol.audioState(message.state);
      if(role==='frame'&&state.pageSurface&&state.videos&&audio)state.parent?.postMessage({version:3,type:'AUDIO_STATE',state:audio});return;
    }
    if (role === 'frame' && message.type === 'PING') return;
    if (role === 'frame' && message.type === 'FRAME_READY') {
      if (message.levelId === state.levelId) state.parent?.postMessage({ type: 'FRAME_READY', version: 3, levelId: state.levelId });
    } else if (role === 'parent' && message.type === 'BIND_VIDEOS') {
      const videos = message.videos;
      if (state.videos || !state.frame || message.levelId !== state.levelId || !Array.isArray(videos) || videos.length !== 5 || videos.some(id => !validVideo(id)) || new Set(videos).size !== 5) return;
      state.videos = videos.slice();
      state.frame.postMessage({ type: 'BIND_VIDEOS', version: 3, levelId: state.levelId, videos: state.videos });
    } else if (role === 'frame' && message.type === 'BOUND') {
      if (state.videos && message.levelId === state.levelId && message.count === 5) state.parent?.postMessage({ type: 'BOUND', version: 3, levelId: state.levelId, count: 5 });
    } else if (role === 'parent' && message.type === 'PAGE_BOMB') {
      const id=message.requestId;
      if(!state.pageSurface||!state.videos||!Number.isInteger(id)||id<1||id>1000000||id<=(state.lastBomb||0)||state.pendingBomb)return;
      state.lastBomb=id;
      if(state.gameState!==2){state.parent.postMessage({version:3,type:'BOMB_RESULT',requestId:id,ok:false});return;}
      state.pendingBomb=id;state.frame.postMessage({version:3,type:'PAGE_BOMB',requestId:id});
    } else if (role === 'frame' && message.type === 'BOMB_RESULT') {
      if(!state.pendingBomb||message.requestId!==state.pendingBomb||typeof message.ok!=='boolean'||(message.ok&&message.cost!==250))return;
      state.pendingBomb=null;state.parent.postMessage({version:3,type:'BOMB_RESULT',requestId:message.requestId,ok:message.ok,reason:['funds','cooldown'].includes(message.reason)?message.reason:'unavailable'});
    } else if (role === 'parent' && message.type === 'REQUEST_SUPPLY') {
      if(state.pageSurface&&state.videos&&state.gameState===2&&state.breached.size<5)state.frame?.postMessage({version:3,type:'REQUEST_SUPPLY'});
    } else if (role === 'parent' && message.type === 'RECYCLE_VIDEO') {
      const id=message.videoId;
      if(!state.pageSurface||!state.videos||!BiliMashWebEconomy.videoId(id)||state.videos.includes(id))return;
      if(state.pendingRecycle.has(id))return;
      if(state.gameState!==2||state.recycled.has(id)||state.recycled.size+state.pendingRecycle.size>=5){state.parent.postMessage({version:3,type:'RECYCLE_RESULT',videoId:id,ok:false,reason:'unavailable'});return;}
      state.pendingRecycle.add(id);state.frame.postMessage({version:3,type:'RECYCLE_VIDEO',videoId:id});
    } else if (role === 'parent' && message.type === 'RESCUE_ROW') {
      const row=message.row;
      if(!state.pageSurface||!state.videos||!BiliMashWebEconomy.rowId(row))return;
      if(state.pendingRescue.has(row))return;
      if(state.gameState!==2||!state.breached.has(row)||state.rescued.has(row)||state.rescued.size+state.pendingRescue.size>=2){state.parent.postMessage({version:3,type:'RESCUE_RESULT',row,ok:false,reason:'unavailable'});return;}
      state.pendingRescue.add(row);state.frame.postMessage({version:3,type:'RESCUE_ROW',row});
    } else if (role === 'frame' && message.type === 'RECYCLE_RESULT') {
      const id=message.videoId;if(!state.pendingRecycle.has(id)||typeof message.ok!=='boolean')return;
      if(message.ok && message.amount!==BiliMashWebEconomy.rules.recycleReward)return;
      state.pendingRecycle.delete(id);if(message.ok)state.recycled.add(id);
      state.parent.postMessage({version:3,type:'RECYCLE_RESULT',videoId:id,ok:message.ok,amount:message.ok?50:0});
    } else if (role === 'frame' && message.type === 'RESCUE_RESULT') {
      const row=message.row;if(!state.pendingRescue.has(row)||typeof message.ok!=='boolean')return;
      if(message.ok && (message.cost!==BiliMashWebEconomy.rules.rescueCost||!state.breached.has(row)))return;
      state.pendingRescue.delete(row);if(message.ok){state.breached.delete(row);state.rescued.add(row);}
      state.parent.postMessage({version:3,type:'RESCUE_RESULT',row,videoId:state.videos[row-1],ok:message.ok,reason:message.reason==='funds'?'funds':'unavailable'});
    } else if (role === 'parent' && message.type === 'PLANT_AT') {
      const input = BiliMashSurfaceProtocol.input(message);
      if (state.pageSurface && state.videos && input && !state.breached.has(input.row)) state.frame?.postMessage({ type: 'PLANT_AT', version: 3, ...input });
    } else if (role === 'parent' && message.type === 'SELECT_TOOL') {
      if (state.pageSurface && state.videos && state.breached.size < 5 && ['plant','shovel'].includes(message.tool))
        state.frame?.postMessage({type:'SELECT_TOOL',version:3,tool:message.tool});
    } else if (role === 'parent' && message.type === 'REMOVE_PLANT') {
      const input = BiliMashSurfaceProtocol.input(message);
      if (state.pageSurface && state.videos && input && !state.breached.has(input.row) && Number.isInteger(message.plantKey) && message.plantKey > 0 && message.plantKey <= 1000000)
        state.frame?.postMessage({type:'REMOVE_PLANT',version:3,...input,plantKey:message.plantKey});
    } else if (role === 'parent' && message.type === 'COLLECT_SUN') {
      if (state.pageSurface && state.videos && state.breached.size < 5 && BiliMashSurfaceProtocol.sunId(message.id))
        state.frame?.postMessage({ type:'COLLECT_SUN', version:3, id:message.id });
    } else if (role === 'frame' && message.type === 'SURFACE_FRAME') {
      if (!state.pageSurface || !state.videos) return;
      const frame = BiliMashSurfaceProtocol.frame(message.frame);
      if (frame) { state.gameState=frame.state; state.parent?.postMessage({ type: 'SURFACE_FRAME', version: 3, frame }); }
    } else if (role === 'frame' && message.type === 'ZOMBIE_DEFEATED') {
      const spawn = spawnFor(state.levelId, message.zombieId);
      if (state.breached.has(message.row) || !state.videos || !spawn || message.row !== spawn.row || state.videos[message.row - 1] !== message.videoId || !validVideo(message.videoId) || state.seen.has(message.zombieId)) return;
      state.seen.add(message.zombieId);
      state.parent?.postMessage({ type: 'ZOMBIE_DEFEATED', version: 3, zombieId: message.zombieId, row: message.row, videoId: message.videoId });
    } else if (role === 'frame' && message.type === 'ZOMBIE_BREACH') {
      const spawn = spawnFor(state.levelId, message.zombieId);
      if (state.breachSeen.has(message.zombieId) || state.breached.has(message.row) || !state.videos || !spawn || state.seen.has(message.zombieId)) return;
      if (message.row !== spawn.row || state.videos[message.row - 1] !== message.videoId || !validVideo(message.videoId)) return;
      state.breached.add(message.row);
      state.breachSeen.add(message.zombieId);
      state.parent?.postMessage({ type: 'ZOMBIE_BREACH', version: 3, zombieId: message.zombieId, row: message.row, videoId: message.videoId });
    } else if (role === 'frame' && message.type === 'FRAME_ERROR') {
      state.parent?.postMessage({ type: 'FRAME_ERROR', version: 3 });
    }
  });
  port.onDisconnect.addListener(() => {
    if (state.closed) return;
    state.closed = true;
    sessions.delete(key);
    try { state[role === 'parent' ? 'frame' : 'parent']?.disconnect(); } catch {}
  });
});
