// The iframe owns events and charges. This module only projects them onto bound page objects.
(() => {
  'use strict';
  function create({ overlayRoot, controls, guards, send, onUnsafeStop }) {
    let frame = null, disposed = false, lastView = '', viewAt = -Infinity, supportUntil = 0, supportKey = '';
    const now = () => performance.now();
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = chrome.runtime.getURL('page-events.css'); overlayRoot.append(css);
    const targets = { banner: target('.bili-header__banner'), button: target('.roll-btn') }, objects = new Map();
    const badge = document.createElement('span'); badge.className = 'page-event-task-badge'; badge.textContent = '本局守护目标';
    const result = document.createElement('p'); result.className = 'page-event-task-result'; result.hidden = true; result.setAttribute('role', 'status'); controls.append(result);
    const support = document.createElement('div'); support.className = 'page-event-support'; support.hidden = true; support.setAttribute('aria-hidden', 'true'); overlayRoot.append(support);

    function fingerprint(node) {
      // Background images identify banner content. Exclude our filter/transform leases from identity.
      return JSON.stringify([node.tagName, node.textContent, node.getAttribute('href'), node.getAttribute('title'), node.getAttribute('aria-label'), getComputedStyle(node).backgroundImage,
        [...node.querySelectorAll('a,img,source,video')].map(n => [n.tagName, n.getAttribute('href'), n.getAttribute('src'), n.getAttribute('srcset'), n.getAttribute('poster')])]);
    }
    function target(selector) { return { selector, node: null, identity: '', disabled: false, lease: null, dx: 0, rect: null, visible: false }; }
    function release(t) {
      const lease = t.lease;
      if (lease) {
        const style = t.node.style;
        if (t.node.getAttribute('style') === lease.last && !lease.external) {
          if (lease.original === null) t.node.removeAttribute('style'); else t.node.setAttribute('style', lease.original);
        } else {
          for (const [key, value] of lease.props) if (style.getPropertyValue(key) === value.ours && style.getPropertyPriority(key) === value.ourPriority) {
            if (value.before) style.setProperty(key, value.before, value.priority); else style.removeProperty(key);
          }
          if (lease.original === null && !style.length) t.node.removeAttribute('style');
        }
      }
      t.lease = null; t.dx = 0;
    }
    function write(t, key, value) {
      if (!t.lease) t.lease = { original: t.node.getAttribute('style'), last: t.node.getAttribute('style'), external: false, props: new Map() };
      const lease = t.lease, style = t.node.style;
      if (t.node.getAttribute('style') !== lease.last) lease.external = true;
      if (!lease.props.has(key)) lease.props.set(key, { before: style.getPropertyValue(key), priority: style.getPropertyPriority(key) });
      style.setProperty(key, value, 'important');
      Object.assign(lease.props.get(key), { ours: style.getPropertyValue(key), ourPriority: style.getPropertyPriority(key) });
      lease.last = t.node.getAttribute('style');
    }
    function valid(t) {
      if (t.disabled) return false;
      if (!t.node) {
        t.node = document.querySelector(t.selector);
        if (!t.node) return false;
        t.identity = fingerprint(t.node);
        const transform = getComputedStyle(t.node).transform;
        t.baseTransform = transform && transform !== 'none' ? transform : '';
        const filter = getComputedStyle(t.node).filter;
        t.baseFilter = filter && filter !== 'none' ? filter : '';
      }
      const changed = !t.node.isConnected || document.querySelector(t.selector) !== t.node || fingerprint(t.node) !== t.identity;
      const conflict = t.lease && [...t.lease.props].some(([key, value]) => t.node.style.getPropertyValue(key) !== value.ours || t.node.style.getPropertyPriority(key) !== value.ourPriority);
      if (changed || conflict) { release(t); t.disabled = true; t.visible = false; return false; }
      return true;
    }
    function onScreen(rect) { return rect && rect.width > 0 && rect.height > 0 && rect.right > 0 && rect.left < innerWidth && rect.bottom > 0 && rect.top < innerHeight; }
    function measure(t) {
      if (!valid(t)) return false;
      const r = t.node.getBoundingClientRect();
      t.rect = { left: r.left - t.dx, right: r.right - t.dx, top: r.top, bottom: r.bottom, width: r.width, height: r.height };
      if (document.hidden || !onScreen(t.rect)) return false;
      for (let n = t.node; n && n.nodeType === 1; n = n.parentElement) {
        const s = getComputedStyle(n), ownHidden = n === t.node && t.lease?.props.get('visibility')?.ours === 'hidden';
        if (s.display === 'none' || s.opacity === '0' || (!ownHidden && (s.visibility === 'hidden' || s.visibility === 'collapse'))) return false;
      }
      return true;
    }
    function picture(className, path) {
      const image = document.createElement('img'); image.className = className; image.alt = ''; image.draggable = false; image.src = chrome.runtime.getURL('pvz/assets/' + path);
      image.onerror = () => { image.hidden = true; }; return image;
    }
    function pose(image, category, state, count) {
      const index = reduced ? 0 : Math.floor(now() / 110) % count;
      const url = chrome.runtime.getURL(`pvz/assets/${category}/${state}/${state}_${String(index).padStart(2, '0')}.png`);
      if (image.src !== url) image.src = url;
    }
    function makeObject(item) {
      const el = document.createElement('div'); el.className = 'page-event-object'; el.dataset.eventId = item.id; el.dataset.kind = item.kind; el.dataset.reduced = String(reduced); el.hidden = true;
      const zombie = picture('page-event-zombie', 'zombies/run/run_00.png');
      const cherry = picture('page-event-cherry', 'plants/cherrybomb/idle/idle_00.png'); cherry.hidden = true;
      const plant = picture('page-event-plant', 'plants/chomper/idle/idle_00.png'); plant.hidden = true;
      const decor = document.createElement('div'); decor.className = 'page-event-wilt'; decor.setAttribute('aria-hidden', 'true');
      const label = document.createElement('span'); label.className = 'page-event-label';
      const rescue = document.createElement('button'); rescue.type = 'button'; rescue.className = 'page-event-rescue';
      const rescueIcon = picture('', 'plants/cherrybomb/idle/idle_00.png'), price = document.createElement('span'); rescue.append(rescueIcon, price);
      const trap = document.createElement('button'); trap.type = 'button'; trap.className = 'page-event-trap'; trap.append(picture('', 'plants/chomper/idle/idle_00.png'));
      const trapPrice = document.createElement('span'); trapPrice.textContent = '埋伏 · 200'; trap.append(trapPrice);
      const notice = document.createElement('span'); notice.className = 'page-event-notice'; notice.hidden = true; notice.setAttribute('role', 'status');
      el.append(decor, zombie, plant, cherry, label, rescue, trap, notice); overlayRoot.append(el);
      const obj = { el, zombie, plant, cherry, decor, label, rescue, price, trap, notice, item, pending: null, noticeUntil: 0, cherryUntil: 0, biteUntil: 0 };
      rescue.onclick = e => action(obj, 'rescue', e); trap.onclick = e => action(obj, 'trap', e); return obj;
    }
    function canTrap(item) { return frame?.state === 2 && frame.selected === 'chomper' && frame.tool !== 'shovel' && item.status === 'raiding' && item.progress < .45 && item.trap === 'none'; }
    function render(obj) {
      const item = obj.item, active = frame?.state === 2 && !['rescued', 'cancelled'].includes(item.status);
      obj.el.dataset.status = item.status; obj.el.dataset.trap = item.trap;
      obj.rescue.hidden = !active;
      obj.price.textContent = item.free ? '免费' : '250';
      obj.rescue.title = item.free ? '首次潮汐雷救援免费' : '潮汐雷救援 · 250 能量珠';
      obj.rescue.setAttribute('aria-label', `${item.kind === 'banner' ? '救回横幅' : '救回换一换'}，${item.free ? '本局首次免费' : '250 能量珠'}`);
      obj.rescue.disabled = !active || Boolean(obj.pending) || (!item.free && (frame.sun < 250 || !frame.controls?.some(c => c.key === 'cherrybomb' && c.ready)));
      obj.trap.hidden = !canTrap(item);
      obj.trap.disabled = Boolean(obj.pending) || frame.sun < 200 || !frame.controls?.some(c => c.key === 'chomper' && c.ready);
      obj.trap.setAttribute('aria-label', '在高亮路径放置漩涡阱，200 能量珠');
      obj.label.textContent = item.status === 'occupied' ? '横幅被占领 · 可忽略' : item.status === 'escaped' ? '换一换被搬走 · 可救回' : item.status === 'rescued' ? '已救回' : item.kind === 'banner' ? '潜航器啃食横幅' : '潜航器搬走换一换';
    }
    function action(obj, actionName, event) {
      event.preventDefault(); event.stopPropagation();
      if (disposed || frame?.state !== 2 || obj.el.hidden || obj.pending) return;
      const t = targets[obj.item.kind];
      if (!measure(t)) { draw(); return; }
      render(obj);
      const control = actionName === 'rescue' ? obj.rescue : obj.trap;
      if (control.disabled || control.hidden) return;
      obj.pending = actionName; render(obj); send({ type: 'EVENT_ACTION', id: obj.item.id, action: actionName });
    }
    function update(next) {
      if (disposed) return; frame = next;
      const data = next.events || { items: [], support: null, task: null }, keep = new Set();
      for (const item of data.items || []) {
        keep.add(item.id); let obj = objects.get(item.id);
        if (obj && obj.item.kind !== item.kind) { obj.el.remove(); objects.delete(item.id); obj = null; }
        if (!obj) { obj = makeObject(item); objects.set(item.id, obj); }
        if (item.trap === 'spent' && obj.item.trap !== 'spent') obj.biteUntil = now() + 700;
        obj.item = item; render(obj);
      }
      for (const [id, obj] of objects) if (!keep.has(id)) { obj.el.remove(); objects.delete(id); }
      const task = data.task, guard = task && guards[task.row - 1];
      if (guard && next.state === 2 && task.state === 'pending') { guard.el.append(badge); badge.hidden = false; }
      else { badge.remove(); badge.hidden = true; }
      result.hidden = !guard || ![4, 5].includes(next.state) || task.state === 'pending';
      result.textContent = result.hidden ? '' : `${task.state === 'saved' ? '守住了' : '未守住'}「${guard.record.title}」`;
      result.title = result.textContent;
      const incoming = data.support, key = incoming && `${incoming.serial}:${incoming.from}:${incoming.to}`;
      if (incoming && key !== supportKey) { supportKey = key; supportUntil = now() + (reduced ? 550 : 950); }
      draw();
    }
    function position(node, x, y) { node.style.left = `${Math.round(x)}px`; node.style.top = `${Math.round(y)}px`; }
    function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }
    function drawObject(obj) {
      const item = obj.item, t = targets[item.kind], r = t.rect;
      obj.el.hidden = !t.visible || frame?.state !== 2 || item.status === 'cancelled';
      if (obj.el.hidden) return;
      const progress = clamp(item.progress, 0, 1), anchorX = item.kind === 'banner' ? r.left + r.width * (.18 + progress * .6) : r.left;
      const dx = item.kind === 'button' && item.status !== 'rescued' && !reduced ? Math.max(0, innerWidth - r.right + 100) * progress : 0;
      if (item.kind === 'button' && item.status !== 'rescued') {
        if (!reduced) { write(t, 'transform', `translateX(${dx}px)${t.baseTransform ? ' ' + t.baseTransform : ''}`); t.dx = dx; }
        if (item.status === 'escaped') { write(t, 'visibility', 'hidden'); write(t, 'pointer-events', 'none'); }
      } else if (item.kind === 'banner') {
        const wilt = item.status === 'occupied' ? 1 : item.status === 'raiding' ? progress : 0;
        if (wilt > 0) write(t, 'filter', `${t.baseFilter ? t.baseFilter + ' ' : ''}grayscale(${(.75 * wilt).toFixed(3)}) sepia(${(.45 * wilt).toFixed(3)}) brightness(${(1 - .22 * wilt).toFixed(3)})`);
        else release(t);
      }
      const movedX = item.kind === 'button' ? r.left + dx : anchorX;
      // These assets include transparent margins. Keep their natural canvas size so the body stays legible.
      const spriteScale = Math.min(1, innerWidth / 166, innerHeight / 144), spriteWidth = 166 * spriteScale, spriteHeight = 144 * spriteScale;
      const zombieX = clamp(movedX - 100 * spriteScale, 0, innerWidth - spriteWidth), zombieY = clamp(r.bottom - spriteHeight, 0, innerHeight - spriteHeight);
      obj.zombie.style.width = `${spriteWidth}px`; obj.zombie.style.height = `${spriteHeight}px`;
      position(obj.zombie, zombieX, zombieY); obj.zombie.hidden = item.status === 'rescued' || item.status === 'escaped';
      pose(obj.zombie, 'zombies', item.kind === 'banner' || item.status === 'occupied' ? 'attack' : 'run', item.kind === 'banner' || item.status === 'occupied' ? 21 : 31);
      const actionX = clamp(item.status === 'escaped' ? r.left : movedX, 8, innerWidth - 170), actionY = clamp(r.bottom + 6, 8, innerHeight - 100);
      position(obj.rescue, actionX, actionY); position(obj.label, actionX, actionY + 36); position(obj.notice, actionX, actionY + 57);
      const pathX = item.kind === 'banner' ? r.left + r.width * .48 : r.left + Math.max(0, innerWidth - r.right + 100) * .5;
      position(obj.trap, clamp(pathX, 8, innerWidth - 130), clamp(r.bottom - 46, 8, innerHeight - 58));
      position(obj.plant, clamp(pathX - 12, 0, innerWidth - 84), clamp(r.bottom - 78, 0, innerHeight - 84));
      obj.plant.hidden = item.trap === 'none';
      if (!obj.plant.hidden) {
        const state = item.trap === 'spent' ? now() < obj.biteUntil ? 'attack' : 'digest' : 'idle';
        pose(obj.plant, 'plants/chomper', state, state === 'attack' ? 9 : state === 'digest' ? 6 : 13);
      }
      obj.decor.hidden = item.kind !== 'banner' || item.status !== 'occupied'; position(obj.decor, r.left, r.top); obj.decor.style.width = `${r.width}px`; obj.decor.style.height = `${r.height}px`;
      obj.cherry.hidden = now() >= obj.cherryUntil; position(obj.cherry, zombieX, zombieY + 14); if (!obj.cherry.hidden) pose(obj.cherry, 'plants/cherrybomb', 'attack', 5);
      if (obj.noticeUntil && now() >= obj.noticeUntil) obj.notice.hidden = true;
    }
    function draw() {
      if (disposed) return;
      const active = frame?.state === 2;
      for (const [kind, t] of Object.entries(targets)) {
        const effect = [...objects.values()].find(o => o.item.kind === kind && !['rescued', 'cancelled'].includes(o.item.status));
        if (!active || !effect) release(t);
        t.visible = measure(t);
        // An invisible object cannot be clicked; keep the old transform while paused so it resumes at the same place.
      }
      const view = { type: 'EVENT_VIEW', banner: targets.banner.visible, button: targets.button.visible, visible: !document.hidden };
      const invalid = Object.keys(targets).filter(kind => targets[kind].disabled);
      if (invalid.length) view.invalid = invalid;
      const key = JSON.stringify(view);
      if (key !== lastView || now() - viewAt >= 250) { lastView = key; viewAt = now(); send(view); }
      for (const obj of objects.values()) drawObject(obj);
      const link = frame?.events?.support;
      support.hidden = !active || !link || now() >= supportUntil || document.hidden;
      if (!support.hidden) {
        const from = guards[link.from - 1], to = guards[link.to - 1];
        const a = (from?.cover || from?.record.node)?.getBoundingClientRect(), b = (to?.cover || to?.record.node)?.getBoundingClientRect();
        support.hidden = !from?.record.node.isConnected || !to?.record.node.isConnected || !onScreen(a) || !onScreen(b);
        if (!support.hidden) {
          const x = a.left + a.width / 2, y = a.top + a.height / 2, dx = b.left + b.width / 2 - x, dy = b.top + b.height / 2 - y;
          position(support, x, y); support.style.width = `${Math.hypot(dx, dy)}px`; support.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`;
        }
      }
    }
    function message(value) {
      if (disposed || value?.type !== 'EVENT_RESULT') return;
      const obj = objects.get(value.id); if (!obj || !obj.pending) return;
      if (value.ok && obj.pending === 'rescue') obj.cherryUntil = now() + 550;
      if (!value.ok) {
        const reasons = { inactive: '本局已结束', hidden: '目标暂不可见', funds: '能量珠不足', cooldown: '装置恢复中', late: '已错过埋伏位置', used: '已经布置过', invalid: '本次操作未生效' };
        obj.notice.textContent = reasons[value.reason] || '本次操作未生效'; obj.notice.hidden = false; obj.noticeUntil = now() + 2400;
      }
      obj.pending = null; render(obj); draw();
    }
    function dispose() {
      if (disposed) return; disposed = true;
      document.removeEventListener('visibilitychange', draw);
      for (const t of Object.values(targets)) release(t);
      for (const obj of objects.values()) { obj.rescue.onclick = null; obj.trap.onclick = null; obj.el.remove(); }
      objects.clear(); badge.remove(); result.remove(); support.remove(); css.remove(); frame = null;
    }
    // A background tab can suspend rAF before the next draw; notify the engine at the transition itself.
    document.addEventListener('visibilitychange', draw);
    return Object.freeze({ update, draw, message, dispose });
  }
  globalThis.BiliMashHomepageEvents = Object.freeze({ create });
})();
