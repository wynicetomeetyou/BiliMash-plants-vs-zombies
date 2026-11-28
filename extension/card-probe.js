// A single-card smoke test using the shared homepage adapter and its cleanup.
(() => {
  'use strict';
  if (globalThis.BiliMashCardProbe) return;

  function create({ adapter }) {
    let active = true, id = null;

    function detect() {
      if (!active || id) return;
      const card = adapter.scan().find(({ node }) => {
        const rect = node.getBoundingClientRect();
        return rect.bottom > 0 && rect.top < innerHeight && rect.right > 0 && rect.left < innerWidth;
      });
      if (!card) return;
      id = card.id;
      if (!adapter.select(card.node).ok) id = null;
    }

    function current() {
      return active && id ? adapter.list().find(record => record.id === id) || null : null;
    }

    function toggle() {
      const record = current();
      if (!record) return { ok: false, reason: 'no-card' };
      return record.desiredHidden ? adapter.restore(id) : adapter.hide(id);
    }

    function stop() {
      active = false;
      const previous = id;
      id = null;
      if (previous) adapter.deselect(previous);
    }

    return Object.freeze({ detect, current, toggle, stop });
  }

  globalThis.BiliMashCardProbe = Object.freeze({ create });
})();
