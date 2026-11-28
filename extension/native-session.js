// Project original engine sprites onto original homepage covers. No card relocation.
(() => {
  'use strict';
  function create({ container, overlayRoot, adapter, videos, levelId = 'basic', onStopped, onRestart, onReset, onRestore, onChangeLevel, runtimeReady = () => Boolean(chrome.runtime?.id) }) {
    const level = BiliMashLevels[levelId];
    if (!level || videos.length !== 5 || new Set(videos.map(v => v.id)).size !== 5) throw new Error('需要五张不同的视频');
    const targets = videos.map(v => ({ ...adapter.list().find(r => r.id === v.id) }));
    const session = crypto.randomUUID();
    const port = chrome.runtime.connect({ name: 'bilimash-pvz:parent:' + session });
    let disposed = false, stopped = false, frame = null, raf = 0, kills = 0;
    function disconnect() {
      // Chrome can invalidate a content script before its existing handlers end.
      // Cleanup must still restore the page when this Port no longer exists.
      if (!chrome.runtime?.id) return;
      try { port.disconnect(); } catch (error) { if (chrome.runtime?.id) throw error; }
    }
    function send(message) {
      if (disposed || stopped || !runtimeReady()) return;
      try { port.postMessage(message); } catch (error) {
        if (!runtimeReady()) return;
        if (/disconnected port/i.test(error.message)) stop('游戏连接已断开，视频已恢复。请重新开始。');
        else throw error;
      }
    }
    const lostRows = new Set(), seen = new Set(), cache = new Map();
    const controls = document.createElement('section'); controls.className = 'native-controls';
    const bar = document.createElement('div'); bar.className = 'native-bar';
    const status = document.createElement('p'); status.className = 'native-status'; status.setAttribute('role', 'status');
    status.textContent = '正在加载本地角色…'; bar.append(status);
    function button(text, action) { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.onclick = action; bar.append(b); }
    button(levelId === 'basic' ? '挑战关卡' : '普通防守', onChangeLevel);
    button(levelId === 'basic' ? '重新开始' : '重新挑战', onRestart);
    button('更换视频', onReset); button('一键恢复B站', onRestore); button('退出游戏', onRestore);
    bar.hidden = true;
    const viewport = document.createElement('div'); viewport.className = 'native-engine-controls';
    const iframe = document.createElement('iframe'); iframe.title = 'BiliMash 植物大战僵尸风塔防';
    iframe.setAttribute('sandbox', 'allow-scripts allow-same-origin'); iframe.referrerPolicy = 'no-referrer';
    iframe.src = chrome.runtime.getURL('pvz/index.html') + '?level=' + levelId + '&surface=page#' + session;
    viewport.append(iframe); controls.append(bar, viewport); container.append(controls);
    const guide = BiliMashGuide.create(controls);
    button('操作提示', () => { bar.hidden = true; guide.expand(true); });
    const coach = BiliMashGuideCoach.create(overlayRoot, guide);
    const sunlight = BiliMashSunlightLayer.create(overlayRoot, id => send({version:3,type:'COLLECT_SUN',id}));
    const decor = ['left','right'].map(side => { const n = document.createElement('div'); n.className = 'native-edge '+side; n.setAttribute('aria-hidden','true'); overlayRoot.append(n); return n; });
    const outcome = document.createElement('aside'); outcome.className = 'native-outcome'; outcome.hidden = true; outcome.setAttribute('role','status');
    const outcomeArt = document.createElement('img'); outcomeArt.alt = '';
    const outcomeTitle = document.createElement('strong'), outcomeText = document.createElement('p');
    outcome.append(outcomeArt,outcomeTitle,outcomeText); overlayRoot.append(outcome);
    const canvas = document.createElement('canvas'); canvas.className = 'native-sprites'; canvas.setAttribute('aria-hidden', 'true'); overlayRoot.append(canvas);
    const ctx = canvas.getContext('2d');
    const guards = targets.map((record, i) => {
      // A combined selector would pick the outer .wrap before its cover.
      const cover = record.node.querySelector('.bili-video-card__image') || record.node.querySelector('.bili-video-card__image--wrap') || record.node.querySelector('.cover') || record.node.querySelector('a[href]');
      const inertLease = BiliMashTemporaryInert.acquire(record.node);
      const el = document.createElement('div'); el.className = 'native-defense-card'; el.dataset.row = i + 1; el.dataset.state = 'defending';
      el.setAttribute('aria-label', `防线 ${i + 1}：${record.title}`);
      const label = document.createElement('span'); label.className = 'native-card-state'; label.textContent = `${i + 1} · 守护中`; el.append(label);
      const slots = [];
      for (let col = 1; col <= 9; col++) {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'native-slot'; b.dataset.col = col;
        b.setAttribute('aria-label', `防线${i + 1}第${col}格部署`); b.style.left = (160 + (col - 1) * 80) / 9 + '%';
        b.style.width = 80 / 9 + '%'; b.textContent = '+'; b.hidden = true;
        b.onclick = e => {
          e.preventDefault(); e.stopPropagation();
          const actual = cover?.getBoundingClientRect(), overlay = el.getBoundingClientRect();
          if (!actual || adapter.cardFromTarget(record.node)?.id !== record.id || ['left', 'top', 'width', 'height'].some(key => Math.abs(actual[key] - overlay[key]) > 2)) return;
          if (!stopped && frame?.state === 2) {
            const plant = frame.occupied.find(p => p.row === i + 1 && p.col === col);
            if (frame.tool === 'shovel' && plant?.plantKey) send({version:3,type:'REMOVE_PLANT',row:i+1,col,plantKey:plant.plantKey});
            else if (frame.tool !== 'shovel' && frame.selected) send({ version: 3, type: 'PLANT_AT', row: i + 1, col });
          }
        };
        el.append(b); slots.push(b);
      }
      for (const name of ['click', 'auxclick', 'dblclick', 'contextmenu']) el.addEventListener(name, e => { e.preventDefault(); e.stopPropagation(); });
      overlayRoot.append(el);
      return { record, cover, el, label, slots, inertLease, rect: null, dangerAnimation:null };
    });
    const garden = BiliMashGardenUI.create({controls,bar,overlayRoot,guards,level,send:message=>send({...message,version:3})});
    const audioPanel = BiliMashAudioPanel.create({controls,send:message=>send({...message,version:3})});
    const supply = BiliMashBannerSupply.create(overlayRoot,message=>send({...message,version:3}));
    const actions = BiliMashHomepageActions.create({controls,overlayRoot,guards,
      send:message=>send({...message,version:3}),
      onActivate:()=>guide.expand(false),onUnsafeStop:stop,
      onRescued:row=>{
        const g=guards[row-1],record=adapter.list().find(r=>r.id===g.record.id);
        if(!g.record.node.isConnected||record?.node!==g.record.node)return false;
        g.roll?.cancel();g.roll=null;delete g.el.dataset.rolling;
        if(!adapter.restore(g.record.id).ok||adapter.cardFromTarget(g.record.node)?.id!==g.record.id)return false;
        lostRows.delete(row);g.el.dataset.state='defending';g.label.textContent=`${row} · 抢救成功`;
        return true;
      }});
    const bomb = BiliMashPageBomb.create({controls,overlayRoot,guards,
      send:message=>send({...message,version:3}),onUnsafeStop:stop,onActivate:()=>{guide.expand(false);actions.cancel();}});
    const pageEvents=BiliMashHomepageEvents.create({controls,overlayRoot,guards,send:message=>send({...message,version:3}),onUnsafeStop:stop});
    const resize = new ResizeObserver(() => { controls.style.setProperty('--yard-dock-height', controls.offsetHeight + 'px'); const scale = controls.clientWidth / 900; viewport.style.height = BiliMashSurfaceProtocol.controlHeight * scale + 'px'; iframe.style.transform = `scale(${scale})`; }); resize.observe(controls);
    function releaseCards() {
      pageEvents.dispose(); bomb.dispose(); supply.dispose(); actions.dispose(); coach.dispose(); audioPanel.dispose(); garden.dispose();
      decor.forEach(n => n.remove()); outcome.remove();
      sunlight.dispose();
      adapter.restoreAll();
      for (const g of guards) {
        g.roll?.cancel();g.roll=null;
        g.dangerAnimation?.cancel(); g.dangerAnimation = null;
        g.inertLease.release();
        g.el.remove();
      }
      canvas.remove();
    }
    function stop(reason) {
      if (stopped || disposed) return;
      stopped = true; cancelAnimationFrame(raf);
      iframe.remove(); disconnect(); releaseCards(); bar.hidden = false; onStopped?.(); status.textContent = reason;
    }
    function imageFor(path) {
      if (!cache.has(path)) {
        const image = new Image(); image.onerror = () => stop('角色素材加载失败，本局已停止并恢复视频。请重新加载扩展。');
        image.src = chrome.runtime.getURL('pvz/assets/' + path); cache.set(path, image);
      }
      return cache.get(path);
    }
    function draw() {
      if (disposed || stopped || !runtimeReady()) return;
      const records = adapter.list();
      for (const g of guards) {
        const current = records.find(r => r.id === g.record.id);
        const identity = adapter.cardFromTarget(g.record.node);
        if (!g.record.node.isConnected || !g.cover?.isConnected || current?.node !== g.record.node || (!current.hidden && identity?.id !== g.record.id)) {
          stop('首页推荐已变化，本局已停止并恢复视频。点击「更换视频」重新布防。'); return;
        }
        const r = g.cover.getBoundingClientRect(); g.rect = r;
        g.el.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;--unit:${r.width / 900}px`;
      }
      const dpr = Math.min(devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(innerWidth * dpr) || canvas.height !== Math.round(innerHeight * dpr)) { canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, innerWidth, innerHeight);
      let drawn = 0;
      for (const command of frame?.draws || []) {
        const g = guards[command.row - 1], r = g.rect;
        if (g.el.dataset.state === 'lost' || r.bottom < 0 || r.top > innerHeight) continue;
        const image = imageFor(command.path); if (!image.complete || !image.naturalWidth) continue;
        const s = r.width / 900, baseline = 90 + command.row * 90;
        ctx.save(); ctx.beginPath(); ctx.rect(r.left, r.top, r.width, r.height); ctx.clip(); ctx.globalAlpha = command.alpha;
        // Enlarge the sprite artwork around its cell center; logical positions,
        // hit tests and damage still belong entirely to the original engine.
        const art = command.kind === 'bullet' ? 1.75 : 2.5;
        ctx.drawImage(image, r.left + (command.x - command.w * (art - 1) / 2) * s, r.bottom - 8 + (command.y - baseline) * s * art, command.w * s * art, command.h * s * art);
        ctx.restore(); drawn++;
      }
      canvas.dataset.drawn = drawn;
      sunlight.draw(guards, iframe, controls);
      coach.draw(guards, iframe, controls);
      supply.draw();
      actions.draw();
      bomb.draw();
      pageEvents.draw();
      if(stopped||disposed)return;
      raf = requestAnimationFrame(draw);
    }
    function updateFrame(data) {
      audioPanel.enable();
      const next = BiliMashSurfaceProtocol.frame(data); if (!next) return; frame = next; sunlight.update(next); garden.update(next); actions.update(next); supply.update(next); bomb.update(next);pageEvents.update(next);
      const recommendation = guide.update(next);
      coach.update(next, recommendation);
      for (const [i, g] of guards.entries()) {
        const danger = next.state === 2 && next.danger.includes(i + 1); g.el.dataset.danger = danger;
        // Animate the actual original DOM card. Never overwrite its style/filter;
        // cancelling just this animation reveals whatever Bilibili currently owns.
        if (danger && !g.dangerAnimation && g.el.dataset.state !== 'lost') {
          const base = getComputedStyle(g.record.node).filter;
          const prefix = base === 'none' ? '' : base+' ';
          g.dangerAnimation = g.record.node.animate([
            { filter:prefix+'sepia(0.25) saturate(0.65)' },
            { filter:prefix+'sepia(0.65) saturate(0.4) brightness(0.8)' }
          ], { duration:matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 900, direction:'alternate', iterations:Infinity });
        } else if (!danger && g.dangerAnimation) { g.dangerAnimation.cancel(); g.dangerAnimation = null; }
        if (g.el.dataset.state !== 'lost') {
          g.label.textContent = `${i + 1} · ${next.state === 4 ? '守住了！' : danger ? '潜航器接近！' : next.tool === 'shovel' ? '点击已有装置铲除' : next.selected ? '点下方空位部署' : '守护中'}`;
          if (next.state === 4) g.el.dataset.state = 'saved';
        }
        for (const [j, slot] of g.slots.entries()) {
          const occupied = next.occupied.some(p => p.row === i + 1 && p.col === j + 1);
          const shoveling = next.tool === 'shovel';
          slot.hidden = lostRows.has(i+1) || next.state !== 2 || (shoveling ? !occupied : !next.selected);
          slot.disabled = shoveling ? !occupied : occupied;
          slot.dataset.tool = shoveling ? 'shovel' : 'plant'; slot.textContent = shoveling ? '铲' : '+';
          slot.setAttribute('aria-label', `防线${i+1}第${j+1}格${shoveling?'铲除装置':'部署'}`);
          slot.dataset.guide = guide.expanded && next.selected === recommendation.plant && recommendation.row === i+1 && recommendation.col === j+1;
        }
      }
      if ([4,5].includes(next.state)) {
        outcome.hidden = false; outcome.dataset.state = next.state === 4 ? 'won' : 'lost';
        outcomeArt.src = chrome.runtime.getURL('pvz/assets/' + (next.state === 4 ? 'plants/sunflower/idle/idle_00.png' : 'zombieWon.png'));
        outcomeArt.onerror = () => { outcomeArt.hidden = true; };
        outcomeTitle.textContent = next.state === 4 ? '首页守住了！' : '所有推荐均已失守';
        outcomeText.textContent = next.state === 4 ? `守住了 ${5-lostRows.size} 条推荐。菜单中可重新开始；退出会恢复全部视频。` : '视频只是暂时隐藏。打开菜单重新开始，或退出恢复全部视频。';
      }
      status.textContent = next.state === 0 ? '点开始本局，再选装置 → 点封面空位' : next.state === 4 ? `守住了 ${5-lostRows.size} 条推荐` : next.state === 5 ? '全部失守 · 菜单中可重新开始' : `守护 ${5-lostRows.size}/5 · 击退 ${kills} · 点能量珠收集`;
    }

    function breach(message) {
      seen.add(message.zombieId);
      lostRows.add(message.row);
      const g = guards[message.row - 1]; g.el.dataset.state = 'lost'; g.label.textContent = `${message.row} · 失守`;
      g.dangerAnimation?.cancel(); g.dangerAnimation = null;
      status.textContent = `第 ${message.row} 张推荐失守 · 继续守护剩余 ${5-lostRows.size} 条`;
      g.slots.forEach(slot => { slot.hidden = true; });
      g.el.dataset.rolling='true';
      g.roll=BiliMashCardRoll.create(overlayRoot,g.record.node,()=>{
        g.roll=null;delete g.el.dataset.rolling;
        if(!disposed&&!stopped&&lostRows.has(message.row)&&!adapter.hide(g.record.id).ok)stop('视频已变化，本局已恢复。');
      });
    }
    const spawnFor = id => typeof id === 'string' && /^z(?:0|[1-9]\d*)$/.test(id) ? level.spawns[Number(id.slice(1))] : null;
    port.onMessage.addListener(message => {
      if (disposed || stopped || !runtimeReady() || message?.version !== 3) return;
      if (message.type === 'FRAME_READY' && message.levelId === levelId) send({ version: 3, type: 'BIND_VIDEOS', levelId, videos: targets.map(t => t.id) });
      else if (message.type === 'SURFACE_FRAME') updateFrame(message.frame);
      else if (message.type === 'AUDIO_STATE') audioPanel.update(message.state);
      else if (message.type === 'EVENT_RESULT') pageEvents.message(message);
      else if (['RECYCLE_RESULT','RESCUE_RESULT'].includes(message.type)) actions.message(message);
      else if (message.type==='BOMB_RESULT') bomb.message(message);
      else if (message.type === 'FRAME_ERROR') status.textContent = '素材加载失败：请在下方重试，或一键恢复B站。';
      else if (['ZOMBIE_DEFEATED', 'ZOMBIE_BREACH'].includes(message.type)) {
        const spawn = spawnFor(message.zombieId);
        if (lostRows.has(message.row) || !spawn || spawn.row !== message.row || targets[message.row - 1]?.id !== message.videoId || seen.has(message.zombieId)) return;
        if (message.type === 'ZOMBIE_DEFEATED') { seen.add(message.zombieId); kills++; } else breach(message);
      }
    });
    port.onDisconnect.addListener(() => { if (!disposed && !stopped) stop('连接已断开，视频已恢复。请重新开始。'); });
    raf = requestAnimationFrame(draw);
    function dispose() {
      if (disposed) return; disposed = true; cancelAnimationFrame(raf); resize.disconnect();
      disconnect(); iframe.remove(); releaseCards(); controls.remove(); cache.clear();
    }
    return Object.freeze({ dispose });
  }
  globalThis.BiliMashNativeSession = Object.freeze({ create });
})();
