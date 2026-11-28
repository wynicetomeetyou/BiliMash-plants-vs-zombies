// Authoritative drops live in the extension iframe, never in the webpage.
(() => {
  'use strict';
  const lifetime = 10000, flight = 600;
  const validId = id => Number.isInteger(id) && id > 0 && id <= 1000000;
  function create({ now, isRunning, credit, setTimer, clearTimer }) {
    let serial = 0;
    const drops = new Map();
    function collect(id) {
      const drop = validId(id) && drops.get(id);
      if (!drop || drop.collectedAt !== null || !isRunning()) return false;
      drop.collectedAt = now();
      clearTimer(drop.timer);
      drop.timer = null;
      credit(25);
      return true;
    }
    function spawn(row, col, source) {
      if (!isRunning() || !Number.isInteger(row) || !Number.isInteger(col) ||
        !(row === 0 ? col === 0 : row >= 1 && row <= 5 && col >= 1 && col <= 9) || (source!==undefined && (source!=='banner'||row!==0))) return null;
      const id = ++serial;
      const drop = { id, row, col, kind:row === 0 ? 'sky' : 'plant', source, at:now(), collectedAt:null, timer:null };
      drops.set(id,drop);
      drop.timer = setTimer(() => collect(id),lifetime);
      return id;
    }
    function snapshot() {
      if (!isRunning()) { clear(); return []; }
      const time = now(), list = [];
      for (const [id,d] of drops) {
        if (d.collectedAt === null && time - d.at >= lifetime) collect(id);
        if (d.collectedAt !== null && time - d.collectedAt > flight) { drops.delete(id); continue; }
        list.push({ id, row:d.row, col:d.col, kind:d.kind, ...(d.source?{source:d.source}:{}), age:Math.min(lifetime,Math.max(0,time-d.at)),
          collectedAge:d.collectedAt === null ? null : Math.min(flight,Math.max(0,time-d.collectedAt)) });
      }
      return list;
    }
    function clear() { for (const d of drops.values()) clearTimer(d.timer); drops.clear(); }
    function clearRow(row) { for (const [id,d] of drops) if (d.row === row && d.collectedAt === null) { clearTimer(d.timer); drops.delete(id); } }
    return Object.freeze({ spawn, collect, snapshot, clear, clearRow });
  }
  globalThis.BiliMashSunCollection = Object.freeze({ create, lifetime, flight, validId });
})();
