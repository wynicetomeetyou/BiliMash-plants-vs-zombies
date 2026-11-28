// Present the original homepage card nodes beside their defense rows.
// Nodes keep their parents and links; all owned changes have a reversible ledger.
(() => {
  'use strict';
  if (globalThis.BiliMashHomeBattlefield) return;

  function create({ adapter, videos, slots, onUnavailable } = {}) {
    if (!adapter || !Array.isArray(videos) || videos.length !== 5 || !Array.isArray(slots) || slots.length !== 5 || new Set(videos.map(video => video.id)).size !== 5) {
      throw new Error('战场需要五个不同的视频目标与五个定位框。');
    }
    const targets = videos.map((video, index) => ({ id: video.id, row: index + 1, slot: slots[index], reason: null }));
    const pins = new Map();
    const events = new AbortController();
    let disposed = false, frame = 0;

    function identityMatches(node, id) {
      if (!(node instanceof HTMLElement) || !node.isConnected || node.ownerDocument !== document || !node.matches('.bili-video-card,.feed-card,.bili-feed-card')) return false;
      if (node.hasAttribute('data-bvid') && node.getAttribute('data-bvid') !== id) return false;
      const identities = new Set();
      for (const anchor of node.querySelectorAll('a[href]')) {
        try {
          const url = new URL(anchor.getAttribute('href'), location.href);
          if (!['http:', 'https:'].includes(url.protocol) || !['bilibili.com', 'www.bilibili.com'].includes(url.hostname) || url.username || url.password) continue;
          const match = /^\/video\/(BV[1-9A-HJ-NP-Za-km-z]{10})\/?$/.exec(url.pathname);
          if (match) identities.add(match[1]);
        } catch { /* An unrelated malformed link is not a video identity. */ }
      }
      return identities.size === 1 && identities.has(id);
    }

    function unsafeAncestor(node) {
      for (let parent = node.parentElement; parent; parent = parent.parentElement) {
        const css = getComputedStyle(parent);
        if (css.transform !== 'none' || css.perspective !== 'none' || css.filter !== 'none' || (css.backdropFilter && css.backdropFilter !== 'none') || /(?:layout|paint|strict|content)/.test(css.contain) || /(?:transform|perspective|filter)/.test(css.willChange) || (css.contentVisibility && css.contentVisibility !== 'visible')) return true;
        // A child's enormous z-index cannot escape an ancestor stacking context.
        // Refuse it instead of showing an apparently empty target behind the UI.
        if (Number(css.opacity) < 1 || css.isolation === 'isolate' || (css.mixBlendMode && css.mixBlendMode !== 'normal') || /(?:^|,\s*)opacity(?:,|$)/.test(css.willChange) || ['fixed', 'sticky'].includes(css.position)) return true;
        if (css.zIndex !== 'auto') {
          const parentDisplay = parent.parentElement ? getComputedStyle(parent.parentElement).display : '';
          if (css.position !== 'static' || /^(?:inline-)?(?:flex|grid)$/.test(parentDisplay)) return true;
        }
      }
      return false;
    }

    function styleMap(style) {
      return [...style].map(name => [name, style.getPropertyValue(name), style.getPropertyPriority(name)]).sort((a, b) => a[0].localeCompare(b[0]));
    }

    function write(pin, name, value) {
      const style = pin.node.style;
      if (!pin.properties.has(name)) pin.properties.set(name, { value: style.getPropertyValue(name), priority: style.getPropertyPriority(name), applied: null });
      const saved = pin.properties.get(name);
      if (style.getPropertyValue(name) !== value || style.getPropertyPriority(name) !== 'important') style.setProperty(name, value, 'important');
      // Save the browser's normalized serialization, not the input spelling.
      saved.applied = style.getPropertyValue(name);
    }

    function release(id) {
      const pin = pins.get(id);
      if (!pin) return;
      pins.delete(id);
      for (const [name, saved] of pin.properties) {
        const style = pin.node.style;
        if (style.getPropertyValue(name) !== saved.applied || style.getPropertyPriority(name) !== 'important') continue;
        if (saved.value) style.setProperty(name, saved.value, saved.priority);
        else style.removeProperty(name);
      }
      if (pin.node.getAttribute('inert') === '') {
        if (pin.inert === null) pin.node.removeAttribute('inert');
        else pin.node.setAttribute('inert', pin.inert);
      }
      // Restore exact attribute spelling only when no concurrent site edits remain.
      if (JSON.stringify(styleMap(pin.node.style)) === JSON.stringify(pin.initialStyles)) {
        if (pin.styleAttribute === null) pin.node.removeAttribute('style');
        else pin.node.setAttribute('style', pin.styleAttribute);
      }
      pin.placeholder.remove();
    }

    function capture(node, id) {
      const rect = node.getBoundingClientRect();
      const image = node.querySelector('.bili-video-card__image--wrap,.bili-video-card__image,.bili-video-card__cover') || node.querySelector('a[href] img');
      const imageRect = image?.getBoundingClientRect();
      if (!imageRect || rect.width <= 0 || rect.height <= 0 || imageRect.width <= 0 || imageRect.height <= 0) return null;
      const css = getComputedStyle(node);
      const placeholder = document.createElement('div');
      placeholder.setAttribute('data-bilimash-placeholder', id);
      placeholder.setAttribute('aria-hidden', 'true');
      placeholder.style.cssText = `display:block;box-sizing:border-box;pointer-events:none;width:${rect.width}px;max-width:100%;height:${rect.height}px;min-height:${rect.height}px;`;
      for (const name of ['margin-top', 'margin-right', 'margin-bottom', 'margin-left', 'grid-area', 'order', 'align-self', 'justify-self', 'flex-grow', 'flex-shrink', 'flex-basis']) placeholder.style.setProperty(name, css.getPropertyValue(name));
      const pin = {
        node, placeholder, properties: new Map(), styleAttribute: node.getAttribute('style'), initialStyles: styleMap(node.style), inert: node.getAttribute('inert'),
        width: rect.width, height: rect.height,
        image: { x: imageRect.left - rect.left, y: imageRect.top - rect.top, width: imageRect.width, height: imageRect.height }
      };
      node.before(placeholder);
      pins.set(id, pin);
      // Own individual longhands so a pre-existing margin-left or animation
      // duration is never erased by assigning/restoring a shorthand.
      for (const [name, value] of Object.entries({ position: 'fixed', right: 'auto', bottom: 'auto', width: `${rect.width}px`, height: `${rect.height}px`, 'min-width': '0px', 'max-width': 'none', 'min-height': '0px', 'max-height': 'none', 'margin-top': '0px', 'margin-right': '0px', 'margin-bottom': '0px', 'margin-left': '0px', 'transform-origin': 'top left', 'pointer-events': 'none', 'z-index': '2147483001', 'transition-property': 'none', 'animation-name': 'none' })) write(pin, name, value);
      node.inert = true;
      return pin;
    }

    function unavailable(target, reason) {
      release(target.id);
      if (target.reason === reason) return;
      target.reason = reason;
      onUnavailable?.({ id: target.id, row: target.row, reason });
    }

    function refresh() {
      if (disposed) return;
      const records = adapter.list();
      for (const target of targets) {
        if (disposed) break;
        const record = records.find(item => item.id === target.id);
        const node = record?.node;
        if (!record || record.status !== 'ready' || !identityMatches(node, target.id)) { unavailable(target, 'target-changed'); continue; }
        if (unsafeAncestor(node)) { unavailable(target, 'unsupported-layout'); continue; }
        const anchor = target.slot?.querySelector('.thumbnail-anchor');
        const rect = anchor?.isConnected ? anchor.getBoundingClientRect() : null;
        if (!rect || rect.width <= 0 || rect.height <= 0) { unavailable(target, 'target-slot-missing'); continue; }
        let pin = pins.get(target.id);
        if (pin && pin.node !== node) { release(target.id); pin = null; }
        if (!pin) pin = capture(node, target.id);
        if (!pin) { unavailable(target, 'thumbnail-missing'); continue; }
        target.reason = null;
        const image = pin.image;
        const scale = Math.max(rect.width / image.width, rect.height / image.height);
        const width = rect.width / scale, height = rect.height / scale;
        const cropX = image.x + (image.width - width) / 2, cropY = image.y + (image.height - height) / 2;
        write(pin, 'left', `${rect.left - cropX * scale}px`);
        write(pin, 'top', `${rect.top - cropY * scale}px`);
        write(pin, 'transform', `scale(${scale})`);
        write(pin, 'clip-path', `inset(${cropY}px ${Math.max(0, pin.width - cropX - width)}px ${Math.max(0, pin.height - cropY - height)}px ${cropX}px)`);
      }
    }

    function schedule() {
      if (!disposed && !frame) frame = requestAnimationFrame(() => { frame = 0; refresh(); });
    }
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['href', 'data-bvid', 'class', 'style'] });
    const resize = new ResizeObserver(schedule);
    for (const { slot } of targets) if (slot) resize.observe(slot);
    window.addEventListener('scroll', schedule, { capture: true, passive: true, signal: events.signal });
    window.addEventListener('resize', schedule, { passive: true, signal: events.signal });
    document.addEventListener('load', schedule, { capture: true, signal: events.signal });

    function dispose() {
      if (disposed) return;
      disposed = true;
      events.abort(); observer.disconnect(); resize.disconnect(); cancelAnimationFrame(frame);
      for (const id of [...pins.keys()]) release(id);
    }
    refresh();
    return Object.freeze({ refresh, dispose });
  }
  globalThis.BiliMashHomeBattlefield = Object.freeze({ create });
})();
