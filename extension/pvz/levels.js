// One trusted catalog shared by the game, content script and internal relay.
(() => {
  'use strict';
  const basic = Array.from({ length: 10 }, (_, i) => ({ row: i % 5 + 1, variant: i < 5 ? 'normal' : 'conehead', wave: i < 5 ? 1 : 2, atMs: (i + 1) * 12000 }));
  const challenge = [];
  const add = (seconds, row, variant, wave) => challenge.push({ atMs: seconds * 1000, row, variant, wave });
  for (let row = 1; row <= 5; row++) add(8 + (row - 1) * 6, row, 'normal', 1);
  for (const start of [32, 42]) for (let row = 1; row <= 5; row++) add(start + row - 1, row, 'normal', 2);
  for (const start of [60, 62, 64]) for (let row = 1; row <= 5; row++) add(start, row, 'conehead', 3);
  for (let row = 1; row <= 5; row++) add(92 + (row - 1) * 4, row, 'normal', 3);
  challenge.sort((a, b) => a.atMs - b.atMs);
  function level(id, title, timing, spawns, phases) {
    return Object.freeze({ id, title, timing,
      spawns: Object.freeze(spawns.map(Object.freeze)), phases: Object.freeze(phases.map(Object.freeze)) });
  }
  globalThis.BiliMashLevels = Object.freeze({
    basic: level('basic', '五行防守', 'clear-wave', basic, [{ atMs: 0, title: '普通进攻' }, { atMs: 0, title: '护甲编队' }]),
    challenge: level('challenge', '最后防线', 'timeline', challenge, [
      { atMs: 8000, title: '普通试探' },
      { atMs: 32000, title: '多路增援' },
      { atMs: 60000, title: '最后一波 · 留意追击' }
    ])
  });
})();
