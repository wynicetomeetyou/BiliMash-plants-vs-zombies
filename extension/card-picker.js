(() => {
  'use strict';
  if (globalThis.BiliMashCardPicker) return;

  function create({ container, overlayRoot, autoProbe = true }) {
    let disposed = false, selecting = false, inputEvents = null, frame = 0, cardProbe = null, playing = false;
    let selectionShield = null;
    const selectionTargets = new Map();
    const viewportEvents = new AbortController();
    const style = document.createElement('style');
    style.textContent = `
      .card-picker { align-self:stretch; justify-self:stretch; width:100%; min-width:0; padding:14px; color:#171717; }
      .picker-toolbar { display:flex; align-items:center; flex-wrap:wrap; gap:10px; }
      .picker-toolbar button,.picker-row button { padding:7px 10px; font-size:12px; }
      .picker-toolbar .secondary,.picker-row button { background:#fff; color:#002fa7; }
      .card-picker button:disabled { cursor:default; color:#777; border-color:#c9cbd0; background:#f7f7f8; }
      .picker-count { margin-right:auto; font-size:13px; }
      .picker-notice { margin:10px 0; min-height:20px; color:#555; font-size:12px; }
      .picker-list { list-style:none; margin:0; padding:0; max-height:min(260px,40vh); overflow:auto; }
      .picker-row { padding:9px 0; border-top:1px solid #dfe1e5; }
      .picker-title { display:block; overflow:hidden; white-space:nowrap; text-overflow:ellipsis; font-size:13px; }
      .picker-meta { display:flex; align-items:center; flex-wrap:wrap; gap:8px; margin-top:5px; }
      .picker-meta small { margin-right:auto; color:#616672; font-size:11px; }
      .card-selection-mark { position:fixed; z-index:-1; border:2px solid #002fa7; pointer-events:none; }
      .card-selection-mark span { position:absolute; top:0; left:0; background:#002fa7; color:#fff; padding:2px 7px; font:600 13px/1.4 Arial,sans-serif; }
      .card-selection-shield { position:fixed; inset:0; z-index:-1; pointer-events:auto; touch-action:pan-y; }
      .card-select-target { position:fixed; margin:0; padding:0; border:2px solid #002fa7; background:transparent; pointer-events:auto; touch-action:pan-y; text-align:left; }
      .card-select-target:hover { background:rgba(0,47,167,.08); }
      .card-select-target[aria-pressed="true"] { border-width:3px; background:rgba(0,47,167,.08); }
      .card-select-target span { position:absolute; left:0; top:0; padding:4px 8px; background:#002fa7; color:white; font:600 13px/1.4 Arial,sans-serif; pointer-events:none; }
    `;
    const panel = document.createElement('div');
    panel.className = 'card-picker';
    const toolbar = document.createElement('div');
    toolbar.className = 'picker-toolbar';
    const selectButton = document.createElement('button');
    selectButton.type = 'button';
    selectButton.textContent = '选择视频';
    const testButton = document.createElement('button');
    testButton.type = 'button';
    testButton.textContent = '测试：隐藏卡片';
    testButton.disabled = true;
    testButton.hidden = !autoProbe;
    const count = document.createElement('span');
    count.className = 'picker-count';
    count.setAttribute('aria-live', 'polite');
    const restoreAll = document.createElement('button');
    restoreAll.type = 'button';
    restoreAll.className = 'secondary';
    restoreAll.textContent = '全部恢复';
    restoreAll.hidden = !autoProbe;
    toolbar.append(testButton, selectButton, count, restoreAll);
    const notice = document.createElement('p');
    notice.className = 'picker-notice';
    notice.setAttribute('role', 'status');
    notice.textContent = '自动识别当前可见的一张视频；点击测试按钮隐藏，再点击恢复。';
    const list = document.createElement('ol');
    list.className = 'picker-list';
    const overlays = document.createElement('div');
    overlays.setAttribute('aria-hidden', 'true');
    overlayRoot.append(overlays);
    panel.append(toolbar, notice, list);
    container.append(style, panel);

    const adapter = BiliMashBilibili.createAdapter({ onChange: render, onLayout: scheduleOutlines });
    cardProbe = BiliMashCardProbe.create({ adapter });
    if (!autoProbe) cardProbe.stop();
    function message(text) { notice.textContent = text; }

    function clearSelectionTargets() {
      selectionShield?.remove();
      selectionShield = null;
      selectionTargets.clear();
    }

    function selectCard(node, id, button) {
      if (!selecting || disposed) return;
      // A feed can recycle the same DOM node between rendering a button and its
      // click. Never let a stale selection button choose the replacement video.
      const card = adapter.cardFromTarget(node);
      const bounds = node.getBoundingClientRect(), targetBounds = button.getBoundingClientRect();
      const aligned = ['left', 'top', 'width', 'height'].every(key => Math.abs(bounds[key] - targetBounds[key]) < 2);
      if (!card || card.id !== id || !aligned) {
        message('这张卡片刚刚更新，请重新选择。');
        scheduleOutlines();
        return;
      }
      const existing = adapter.list().find(record => record.id === id);
      if (existing) { adapter.deselect(id); message('已取消选择。'); return; }
      const result = adapter.select(node);
      message(result.ok ? (adapter.list().length === 5 ? '已选 5 张，点击「完成选择」。' : '继续点击带有「选择」标记的视频卡片。') : result.reason === 'limit' ? '最多选择 5 张，请先取消一张。' : '此卡片暂时无法识别，请选择另一张。');
    }

    function drawSelectionTargets() {
      if (!selectionShield) return;
      const current = new Set();
      const records = adapter.list();
      for (const card of adapter.scan()) {
        const rect = card.node.getBoundingClientRect();
        if (rect.bottom <= 0 || rect.top >= innerHeight || rect.right <= 0 || rect.left >= innerWidth) continue;
        current.add(card.node);
        let entry = selectionTargets.get(card.node);
        if (entry && entry.id !== card.id) { entry.button.remove(); selectionTargets.delete(card.node); entry = null; }
        if (!entry) {
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'card-select-target';
          button.dataset.cardId = card.id;
          button.append(document.createElement('span'));
          button.addEventListener('click', () => selectCard(card.node, card.id, button));
          entry = { id: card.id, button };
          selectionTargets.set(card.node, entry);
          selectionShield.append(button);
        }
        const index = records.findIndex(record => record.id === card.id);
        entry.button.style.cssText = `left:${rect.left}px;top:${rect.top}px;width:${rect.width}px;height:${rect.height}px;`;
        entry.button.setAttribute('aria-pressed', String(index >= 0));
        entry.button.setAttribute('aria-label', (index >= 0 ? '取消选择 ' : '选择 ') + card.title);
        entry.button.firstChild.textContent = index >= 0 ? `第 ${index + 1} 行 · 已选` : '选择';
      }
      for (const [node, entry] of selectionTargets) {
        if (!current.has(node)) { entry.button.remove(); selectionTargets.delete(node); }
      }
    }

    function drawOutlines() {
      frame = 0;
      if (disposed) return;
      if (playing) { overlays.replaceChildren(); return; }
      cardProbe.detect();
      overlays.replaceChildren();
      if (selecting) { drawSelectionTargets(); return; }
      adapter.list().forEach((record, index) => {
        if (!record.node?.isConnected || record.hidden || record.status !== 'ready') return;
        const rect = record.node.getBoundingClientRect();
        if (rect.bottom < 0 || rect.top > innerHeight || rect.right < 0 || rect.left > innerWidth) return;
        const outline = document.createElement('div');
        outline.className = 'card-selection-mark';
        outline.style.cssText = `left:${rect.left}px;top:${rect.top}px;width:${rect.width}px;height:${rect.height}px;`;
        const number = document.createElement('span');
        number.textContent = String(index + 1);
        outline.append(number);
        overlays.append(outline);
      });
    }
    function scheduleOutlines() { if (!disposed && !frame) frame = requestAnimationFrame(drawOutlines); }

    function render() {
      if (disposed) return;
      const records = adapter.list();
      const testCard = cardProbe?.current();
      testButton.textContent = testCard?.desiredHidden ? '测试：恢复卡片' : '测试：隐藏卡片';
      testButton.disabled = !testCard || (!testCard.desiredHidden && testCard.status !== 'ready');
      count.textContent = `已选 ${records.length}/5`;
      restoreAll.disabled = !records.some(record => record.desiredHidden);
      list.replaceChildren();
      for (const record of records) {
        const row = document.createElement('li');
        row.className = 'picker-row';
        row.dataset.videoId = record.id;
        const title = document.createElement('span');
        title.className = 'picker-title';
        title.textContent = record.title;
        title.title = record.title;
        const meta = document.createElement('div');
        meta.className = 'picker-meta';
        const status = document.createElement('small');
        const state = record.status === 'ambiguous' ? '节点有歧义' : record.status === 'missing' ? '当前页面未找到' : record.hidden ? '已隐藏' : '可见';
        status.textContent = `${record.id} · ${state}${record.desiredHidden && !record.hidden ? ' · 待隐藏' : ''}`;
        const hide = document.createElement('button');
        hide.type = 'button';
        hide.textContent = '隐藏';
        hide.setAttribute('aria-label', '隐藏 ' + record.id);
        hide.disabled = record.hidden || record.status !== 'ready';
        hide.onclick = () => {
          const result = adapter.hide(record.id);
          message(result.ok ? '已隐藏对应视频，可随时恢复。' : '卡片已变化或有歧义，本次未隐藏，请重新选择。');
        };
        const restore = document.createElement('button');
        restore.type = 'button';
        restore.textContent = '恢复';
        restore.setAttribute('aria-label', '恢复 ' + record.id);
        restore.disabled = !record.desiredHidden;
        restore.onclick = () => { adapter.restore(record.id); message('已取消该视频的隐藏。'); };
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.textContent = '取消选择';
        remove.setAttribute('aria-label', '取消选择 ' + record.id);
        remove.onclick = () => { adapter.deselect(record.id); message('已取消选择，并恢复该视频。'); };
        meta.append(...(autoProbe ? [status, hide, restore, remove] : [remove]));
        row.append(title, meta);
        list.append(row);
      }
      scheduleOutlines();
    }

    function setSelecting(value) {
      if (disposed || playing) return;
      inputEvents?.abort();
      inputEvents = null;
      clearSelectionTargets();
      selecting = !!value;
      if (selecting) {
        cardProbe.stop();
        inputEvents = new AbortController();
        // Receive input in an independent shadow subtree instead of cancelling
        // link clicks after page-level pointer/window listeners have run. The
        // blank area also shields unknown card layouts from accidental opening.
        selectionShield = document.createElement('div');
        selectionShield.className = 'card-selection-shield';
        selectionShield.setAttribute('role', 'group');
        selectionShield.setAttribute('aria-label', '选择要守护的视频');
        overlayRoot.append(selectionShield);
        for (const type of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'dblclick', 'auxclick', 'contextmenu']) {
          selectionShield.addEventListener(type, event => {
            if (type === 'auxclick' || type === 'contextmenu') event.preventDefault();
            event.stopPropagation();
            if (type === 'click' && event.target === selectionShield) message('请选择带有「选择」标记的视频；选卡期间网页链接已锁定。');
          }, { signal: inputEvents.signal });
        }
        // Keep keyboard users on the independent controls as well. No inert,
        // tabindex or href attributes are written to original page nodes.
        window.addEventListener('focusin', event => {
          if (!event.composedPath().includes(overlayRoot.host)) selectButton.focus({ preventScroll: true });
        }, { capture: true, signal: inputEvents.signal });
        overlayRoot.addEventListener('keydown', event => {
          if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setSelecting(false); selectButton.focus({ preventScroll: true }); return; }
          if (event.key !== 'Tab') return;
          const buttons = [...overlayRoot.querySelectorAll('button:not(:disabled)')].filter(button => !button.hidden && button.getClientRects().length && getComputedStyle(button).visibility === 'visible');
          if (!buttons.length) return;
          const index = buttons.indexOf(overlayRoot.activeElement);
          const next = event.shiftKey ? (index <= 0 ? buttons.length - 1 : index - 1) : (index + 1) % buttons.length;
          event.preventDefault();
          buttons[next].focus({ preventScroll: true });
        }, { capture: true, signal: inputEvents.signal });
        selectButton.focus({ preventScroll: true });
        drawSelectionTargets();
      }
      selectButton.textContent = selecting ? '完成选择' : '选择视频';
      selectButton.setAttribute('aria-pressed', String(selecting));
      message(selecting ? '点击带有「选择」标记的视频，再次点击可取消；最多 5 张。选卡期间网页链接已锁定，可滚动页面。' : '选择已完成。');
      scheduleOutlines();
    }

    selectButton.onclick = () => setSelecting(!selecting);
    testButton.onclick = () => {
      const result = cardProbe.toggle();
      message(result.ok ? (cardProbe.current()?.desiredHidden ? '已隐藏测试卡片，再次点击测试按钮即可恢复。' : '已恢复测试卡片。') : '卡片已变化，本次未隐藏。');
    };
    restoreAll.onclick = () => { adapter.restoreAll(); message('已恢复本轮全部视频。'); };
    window.addEventListener('scroll', scheduleOutlines, { capture: true, passive: true, signal: viewportEvents.signal });
    window.addEventListener('resize', scheduleOutlines, { passive: true, signal: viewportEvents.signal });
    document.addEventListener('load', scheduleOutlines, { capture: true, signal: viewportEvents.signal });
    render();

    function dispose() {
      if (disposed) return;
      disposed = true;
      inputEvents?.abort();
      clearSelectionTargets();
      viewportEvents.abort();
      cancelAnimationFrame(frame);
      cardProbe.stop();
      adapter.dispose();
      overlays.remove();
      panel.remove();
      style.remove();
    }
    function beginGame(requiredCount = 0) {
      cardProbe.stop();
      setSelecting(false);
      adapter.restoreAll();
      const records = adapter.list();
      if (requiredCount && (records.length !== requiredCount || records.some(record => record.status !== 'ready' || !record.node?.isConnected))) {
        message(`请手动选择 ${requiredCount} 张当前可识别的视频，按选择顺序对应第 1–${requiredCount} 行。`);
        return null;
      }
      playing = true;
      panel.hidden = true;
      overlays.replaceChildren();
      return records.map(({ id, title }) => ({ id, title }));
    }
    return Object.freeze({ adapter, beginGame, dispose, setSelecting });
  }

  globalThis.BiliMashCardPicker = Object.freeze({ create });
})();
