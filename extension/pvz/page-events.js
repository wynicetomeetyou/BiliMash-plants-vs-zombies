// The iframe owns all page-event clocks, health, charges, and combat effects.
(() => {
  'use strict';
  const RAID_MS = 30000, MAX_DELTA_MS = 250;
  function hashSeed(seed) {
    let hash = 2166136261;
    for (const letter of String(seed ?? '').slice(0, 512)) hash = Math.imul(hash ^ letter.charCodeAt(0), 16777619);
    return hash >>> 0;
  }
  function create(main, { seed = '', now = () => performance.now() } = {}) {
    const hash = hashSeed(seed), challenge = main.mode.levelId === 'challenge';
    const kinds = hash % 2 ? ['button', 'banner'] : ['banner', 'button'];
    const items = [], supportedWaves = new Set(), invalidKinds = new Set(), task = { row: hash % 5 + 1, state: 'pending' };
    let viewport = { banner: false, button: false, visible: false };
    let lastAt = now(), elapsed = 0, freeAvailable = !challenge, support = null;
    let nextEventAt = RAID_MS;
    const running = () => main.game?.state === 2;
    const shown = kind => viewport.visible && viewport[kind] && !invalidKinds.has(kind);
    const no = reason => ({ ok: false, reason });

    function settleTask() {
      if (task.state === 'pending' && [4, 5].includes(main.game?.state)) {
        task.state = main.lostRows?.has(task.row) ? 'lost' : 'saved';
      }
    }
    function view(value) {
      if (!value || ['banner', 'button', 'visible'].some(key => typeof value[key] !== 'boolean')) return false;
      const invalid = value.invalid === undefined ? [] : value.invalid;
      if (!Array.isArray(invalid) || invalid.length > 2 || new Set(invalid).size !== invalid.length || invalid.some(kind => !kinds.includes(kind))) return false;
      if (Object.keys(viewport).some(key => viewport[key] !== value[key])) lastAt = now();
      viewport = { banner: value.banner, button: value.button, visible: value.visible };
      for (const kind of invalid) invalidKinds.add(kind);
      // A replaced source is permanently retired for this session, not defeated.
      // Keep its remaining health and event slot so cancellation cannot grant a fresh event.
      for (const item of items) if (invalidKinds.has(item.kind) && item.hp > 0) item.status = 'cancelled';
      return true;
    }
    function supportNeighbor() {
      const wave = main.currentWave;
      if (![1, 2, 3].includes(wave) || supportedWaves.has(wave) || typeof Bullet === 'undefined') return;
      const rowValid = row => Number.isInteger(row) && row >= 1 && row <= 5 && !main.lostRows?.has(row);
      const threats = (main.zombies || []).filter(zombie => rowValid(zombie.row) && zombie.life > 0 && !zombie.isDel && !zombie.retired && zombie.state !== zombie.state_IDLE && zombie.x < 350).sort((a, b) => a.x - b.x);
      for (const zombie of threats) {
        const plant = (main.plants || []).find(plant => rowValid(plant.row) && Math.abs(plant.row - zombie.row) === 1 && plant.life > 0 && !plant.isDel && plant.canShoot && plant.x < zombie.x + 10);
        if (!plant) continue;
        // Keep the original projectile, speed, collision, damage, and owner list.
        // Only this bonus shot changes lane; no ordinary firing clock is touched.
        const bullet = Bullet.new(plant);
        bullet.targetRow = zombie.row;
        bullet.y += (zombie.row - plant.row) * main.mode.grid.height;
        plant.bullets.push(bullet);
        supportedWaves.add(wave);
        support = { from: plant.row, to: zombie.row, serial: supportedWaves.size };
        window.BiliMashPresentation?.cue('shoot');
        return;
      }
    }
    function tick() {
      const at = now(), delta = Number.isFinite(at) && Number.isFinite(lastAt) ? Math.max(0, Math.min(MAX_DELTA_MS, at - lastAt)) : 0;
      lastAt = at;
      settleTask();
      if (!running() || !viewport.visible) return;
      supportNeighbor();
      if (shown('banner') || shown('button')) elapsed += delta;
      for (const item of items) {
        if (item.status !== 'raiding' || !shown(item.kind)) continue;
        item.elapsed = Math.min(RAID_MS, item.elapsed + delta);
        item.progress = item.elapsed / RAID_MS;
        if (item.trap === 'arming') {
          item.trapElapsed += delta;
          if (item.trapElapsed >= 2000) item.trap = 'ready';
        }
        if (item.trap === 'ready' && item.progress >= 0.55) {
          item.hp = 0;
          item.trap = 'spent';
          item.status = 'rescued';
        } else if (item.progress === 1) item.status = item.kind === 'banner' ? 'occupied' : 'escaped';
      }
      const due = (items.length === 0 && main.currentWave >= 2) || elapsed >= nextEventAt;
      if (items.length >= (challenge ? 2 : 1) || !due) return;
      const kind = kinds.find(kind => shown(kind) && !items.some(item => item.kind === kind));
      if (kind) {
        items.push({ id: items.length + 1, kind, status: 'raiding', progress: 0, hp: 10, trap: 'none', elapsed: 0 });
        // The second challenge event waits from the first actual start, including an early wave-two start.
        nextEventAt = elapsed + RAID_MS;
      }
    }
    function action(value) {
      if (!running()) return no('inactive');
      if (!value || ![1, 2].includes(value.id) || !['rescue', 'trap'].includes(value.action)) return no('invalid');
      const item = items.find(item => item.id === value.id);
      if (!item) return no('invalid');
      if (item.status === 'cancelled') return no('invalid');
      if (item.hp <= 0 || item.status === 'rescued') return no('used');
      if (!shown(item.kind)) return no('hidden');
      if (value.action === 'trap') {
        if (item.trap !== 'none') return no('used');
        if (item.status !== 'raiding' || item.progress >= 0.45) return no('late');
        if (!main.game.canDrawMousePlant || main.game.cardSection !== 'chomper') return no('invalid');
        const card = main.cards?.find(card => card.name === 'chomper');
        if (!card?.canClick) return no('cooldown');
        if (main.allSunVal < card.sun_val) return no('funds');
        main.sunnum.changeSunNum(-card.sun_val);
        card.canClick = false;
        card.changeState();
        card.drawCountDown();
        main.game.cancelSelection();
        item.trap = 'arming';
        item.trapElapsed = 0;
        return { ok: true };
      }
      if (!freeAvailable) {
        const payment = main.webEconomy?.bomb();
        if (!payment?.ok) return no(['inactive', 'funds', 'cooldown'].includes(payment?.reason) ? payment.reason : 'cooldown');
      }
      freeAvailable = false;
      item.hp = Math.max(0, item.hp - 20);
      if (item.hp === 0) {
        item.status = 'rescued';
        if (item.trap !== 'none') item.trap = 'spent';
      }
      return { ok: true };
    }
    function snapshot() {
      settleTask();
      return {
        items: items.map(({ id, kind, status, progress, hp, trap }) => ({ id, kind, status, progress, hp, trap, free: freeAvailable && hp > 0 && status !== 'cancelled' })),
        support: support && { ...support },
        task: { ...task },
      };
    }
    return Object.freeze({ view, tick, action, snapshot, supplyBlocked: () => items.some(item => item.kind === 'banner' && item.status === 'occupied' && item.hp > 0) });
  }
  globalThis.BiliMashPageEvents = Object.freeze({ create });
})();
