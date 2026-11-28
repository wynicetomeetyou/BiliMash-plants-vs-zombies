(() => {
  'use strict';
  if (globalThis.BiliMashPvZSession) return;
  function create({ container, overlayRoot, adapter, videos, levelId = 'basic', onRestart, onReset, onRestore, onChangeLevel }) {
    const level = typeof levelId === 'string' && Object.hasOwn(globalThis.BiliMashLevels || {}, levelId) ? globalThis.BiliMashLevels[levelId] : null;
    if (!level) throw new Error('不支持的植物大战僵尸风塔防关卡。');
    if (!Array.isArray(videos) || videos.length !== 5 || videos.some(record => typeof record?.id !== 'string' || !/^BV[1-9A-HJ-NP-Za-km-z]{10}$/.test(record.id)) || new Set(videos.map(record => record.id)).size !== 5) {
      throw new Error('五行战场需要五张不同的真实视频卡片。');
    }
    // Freeze this round's row order, even if the page adapter later refreshes its records.
    const targets = videos.map(record => Object.freeze({ id: record.id, title: record.title }));
    const session = crypto.randomUUID();
    const port = chrome.runtime.connect({ name: 'bilimash-pvz:parent:' + session });
    const seen = new Set(), effects = new Set();
    let disposed = false, kills = 0, breached = false, suspended = false, battlefield = null;
    const shell = document.createElement('div');
    shell.className = 'pvz-shell';
    const status = document.createElement('p');
    status.className = 'pvz-status';
    status.setAttribute('role', 'status');
    status.textContent = '正在加载植物大战僵尸风塔防…';
    const restart = document.createElement('button');
    restart.type = 'button';
    restart.textContent = levelId === 'challenge' ? '重新挑战' : '重新开始';
    restart.onclick = () => { if (!disposed) onRestart(); };
    const reset = document.createElement('button');
    reset.type = 'button';
    reset.textContent = '更换视频';
    reset.title = '恢复所有视频并返回选卡界面';
    reset.onclick = () => { if (!disposed) onReset(); };
    const restore = document.createElement('button');
    restore.type = 'button';
    restore.textContent = '一键恢复B站';
    restore.title = '结束本局，恢复所有视频并退出游戏';
    restore.onclick = () => { if (!disposed) onRestore(); };
    const toolbar = document.createElement('div');
    toolbar.className = 'pvz-toolbar';
    toolbar.append(status);
    if (onChangeLevel) {
      const changeLevel = document.createElement('button');
      changeLevel.type = 'button';
      changeLevel.textContent = levelId === 'basic' ? '挑战：最后防线' : '返回普通防守';
      changeLevel.onclick = () => { if (!disposed) onChangeLevel(); };
      toolbar.append(changeLevel);
    }
    toolbar.append(restart, reset, restore);
    const board = document.createElement('div');
    board.className = 'pvz-board';
    const inner = document.createElement('div');
    inner.className = 'pvz-board-inner';
    const targetList = document.createElement('div');
    targetList.className = 'lane-targets';
    const heading = document.createElement('div');
    heading.className = 'lane-heading';
    heading.textContent = '守住你的推荐';
    const subtitle = document.createElement('small');
    subtitle.textContent = '失守时，对应推荐会暂时消失';
    heading.append(subtitle);
    targetList.append(heading);
    const slots = [];
    for (const [index, target] of targets.entries()) {
      const item = document.createElement('div');
      item.className = 'lane-target';
      item.dataset.videoId = target.id;
      item.dataset.state = 'defending';
      const thumbnail = document.createElement('div');
      thumbnail.className = 'thumbnail-anchor';
      const info = document.createElement('div');
      info.className = 'lane-info';
      const title = document.createElement('p');
      title.className = 'lane-target-title';
      title.textContent = target.title;
      title.title = target.title;
      const state = document.createElement('span');
      state.className = 'lane-state';
      state.textContent = `第 ${index + 1} 行 · 守护中`;
      info.append(title, state);
      item.append(thumbnail, info);
      targetList.append(item);
      slots.push(item);
    }
    const viewport = document.createElement('div');
    viewport.className = 'pvz-viewport';
    const iframe = document.createElement('iframe');
    iframe.title = 'BiliMash 植物大战僵尸风塔防';
    iframe.setAttribute('sandbox', 'allow-scripts allow-same-origin');
    iframe.referrerPolicy = 'no-referrer';
    iframe.src = chrome.runtime.getURL('pvz/index.html') + '?level=' + levelId + '#' + session;
    viewport.append(iframe);
    inner.append(targetList, viewport);
    board.append(inner);
    shell.append(toolbar, board);
    container.append(shell);

    function suspendForPageChange() {
      if (disposed || suspended) return;
      suspended = true;
      iframe.remove();
      port.disconnect();
      adapter.restoreAll();
      battlefield?.dispose();
      const error = document.createElement('div');
      error.className = 'battlefield-error';
      error.setAttribute('role', 'alert');
      error.textContent = '首页内容或布局已变化，本局已停止并恢复视频。点击「更换视频」重新布防。';
      board.append(error);
      status.textContent = '需要重新布防 · 视频已恢复';
    }

    const spawnFor = id => typeof id === 'string' && /^z(?:0|[1-9]\d*)$/.test(id) ? level.spawns[Number(id.slice(1))] : null;
    function updateStatus() {
      status.textContent = `${levelId === 'basic' ? '普通防守' : level.title} · 守护 5 条推荐 · 已击退 ${kills}/${level.spawns.length}`;
      if (kills === level.spawns.length) slots.forEach((slot, index) => { slot.dataset.state = 'saved'; slot.querySelector('.lane-state').textContent = `第 ${index + 1} 行 · 守住了`; });
    }
    function feedback(title, rect, row) {
      if (!rect || rect.width <= 0 || rect.height <= 0) return;
      const marker = document.createElement('div');
      marker.className = 'pvz-cleanup pvz-breach';
      marker.textContent = `第 ${row} 行被啃食：` + title;
      marker.setAttribute('aria-hidden', 'true');
      marker.style.cssText = `left:${rect.left}px;top:${rect.top}px;width:${rect.width}px;height:${rect.height}px;box-sizing:border-box;box-shadow:inset 0 0 20px rgba(165,43,27,.25);background:repeating-linear-gradient(135deg,rgba(165,43,27,.2) 0 12px,rgba(165,43,27,.08) 12px 24px)`;
      overlayRoot.append(marker);
      const reduced = globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const frames = reduced ? [{ opacity: 1 }, { opacity: 0 }] : [
        { opacity: 1, clipPath: 'inset(0 0 0 0)', transform: 'translateX(0)' },
        { opacity: .95, clipPath: 'polygon(0 0,75% 0,65% 15%,80% 30%,55% 50%,70% 70%,50% 85%,60% 100%,0 100%)', transform: 'translateX(-3px)' },
        { opacity: 0, clipPath: 'polygon(0 0,10% 0,5% 15%,15% 30%,0 50%,10% 70%,0 85%,5% 100%,0 100%)', transform: 'translateX(0)' }
      ];
      const animation = marker.animate(frames, { duration: reduced ? 160 : 1100, easing: reduced ? 'linear' : 'steps(5, end)' });
      const effect = { cleanup };
      function cleanup() {
        if (!effects.delete(effect)) return;
        animation.onfinish = null;
        animation.oncancel = null;
        animation.cancel();
        marker.remove();
        // A hidden target may be recycled by Bilibili. Remove the short-lived
        // outline on any viewport move instead of tracking a stale rectangle.
        globalThis.removeEventListener('scroll', cleanup, true);
        globalThis.removeEventListener('resize', cleanup);
      }
      effects.add(effect);
      animation.onfinish = cleanup;
      animation.oncancel = cleanup;
      globalThis.addEventListener('scroll', cleanup, { capture: true, passive: true });
      globalThis.addEventListener('resize', cleanup, { passive: true });
    }
    port.onMessage.addListener(message => {
      if (disposed || suspended || message?.version !== 3) return;
      if (message.type === 'FRAME_READY' && message.levelId === levelId) port.postMessage({ type: 'BIND_VIDEOS', version: 3, levelId, videos: targets.map(record => record.id) });
      else if (message.type === 'BOUND' && message.levelId === levelId && message.count === 5) updateStatus();
      else if (message.type === 'FRAME_ERROR') status.textContent = '本地素材加载失败，详见游戏内清单；可重试或点击「一键恢复B站」。';
      else if (message.type === 'ZOMBIE_DEFEATED') {
        const spawn = spawnFor(message.zombieId);
        if (breached || !spawn || message.row !== spawn.row || targets[message.row - 1]?.id !== message.videoId || seen.has(message.zombieId)) return;
        seen.add(message.zombieId);
        kills++;
        updateStatus();
      } else if (message.type === 'ZOMBIE_BREACH') {
        const spawn = spawnFor(message.zombieId);
        if (breached || !spawn || message.row !== spawn.row || seen.has(message.zombieId) || targets[message.row - 1]?.id !== message.videoId) return;
        breached = true;
        const records = adapter.list();
        // A breach can affect only the card bound to its row; never choose a fallback.
        const target = records.find(item => item.id === targets[message.row - 1].id);
        const rect = target?.node?.isConnected ? target.node.getBoundingClientRect() : null;
        if (!target || target.hidden || target.desiredHidden) {
          status.textContent = `第 ${message.row} 行防线被突破；对应目标当前不可隐藏。点击「一键恢复B站」可恢复页面。`;
        } else if (adapter.hide(target.id).ok) {
          slots[message.row - 1].dataset.state = 'lost';
          slots[message.row - 1].querySelector('.lane-state').textContent = `第 ${message.row} 行 · 被啃掉了`;
          feedback(target.title, rect, message.row);
          status.textContent = `第 ${message.row} 行的推荐被啃掉了：` + target.title + '。点击「一键恢复B站」即可找回。';
        } else {
          status.textContent = `第 ${message.row} 行防线被突破，但对应视频已变化，本次未隐藏；点击「一键恢复B站」恢复页面。`;
        }
      }
    });
    port.onDisconnect.addListener(() => { if (!disposed && !suspended) status.textContent = '游戏连接已断开，请退出后重新进入。'; });
    function scaleBoard() {
      if (disposed) return;
      inner.style.transform = `scale(${board.clientWidth / 1120})`;
      battlefield?.refresh();
    }
    const resize = new ResizeObserver(() => {
      scaleBoard();
    });
    resize.observe(board);
    scaleBoard();
    battlefield = globalThis.BiliMashHomeBattlefield?.create({ adapter, videos: targets, slots, onUnavailable: suspendForPageChange }) || null;
    if (suspended) battlefield?.dispose();
    function dispose() {
      if (disposed) return;
      disposed = true;
      resize.disconnect();
      port.disconnect();
      for (const effect of [...effects]) effect.cleanup();
      // Hidden-state snapshots were taken after docking; release those first.
      adapter.restoreAll();
      battlefield?.dispose();
      // Removing the browsing context also cancels every legacy timer/listener.
      iframe.remove();
      shell.remove();
    }
    return Object.freeze({ dispose });
  }
  globalThis.BiliMashPvZSession = Object.freeze({ create });
})();
