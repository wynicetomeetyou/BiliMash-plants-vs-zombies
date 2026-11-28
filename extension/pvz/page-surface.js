// Presentation adapter: capture the original sprite draws, never decide combat.
(() => {
  'use strict';
  if (new URLSearchParams(location.search).get('surface') !== 'page') return;
  document.body.classList.add('page-surface');
  const sun = document.createElement('p'); sun.id = 'page-sun';
  const balance = document.createElement('strong'); balance.textContent = '200';
  const caption = document.createElement('small'); caption.textContent = '能量珠';
  // SeedBank.png already contains the permanent sun emblem. A second GIF here
  // looks like collected drops piling up even when every drop was removed.
  sun.append(balance, caption); document.body.append(sun);
  const audioSummary=document.querySelector('#audio-settings summary'),audioIcon=audioSummary.querySelector('img');
  const markAudio=()=>audioSummary.classList.toggle('icon-ready',!!audioIcon.naturalWidth);
  audioIcon.addEventListener('load',markAudio);audioIcon.addEventListener('error',markAudio);markAudio();
  // Mouse users get the native title tooltip; keyboard users also see a name
  // below the card. Do not retain that label when focus leaves the iframe.
  const focusTray=()=>document.body.classList.toggle('tray-focused',document.hasFocus());
  window.addEventListener('focus',focusTray);window.addEventListener('blur',focusTray);focusTray();
  const names = {sunflower:'潮灯',peashooter:'脉冲塔',wallnut:'晶盾',repeater:'双流塔',cherrybomb:'潮汐雷',gatlingpea:'四管炮',chomper:'漩涡阱'};
  let earned = 0, notice = '', noticePlant = '', noticeUntil = 0;
  const suns = BiliMashSunCollection.create({ now:() => performance.now(), isRunning:() => _main.game?.state === 2,
    credit:amount => _main.sunnum.changeSunNum(amount), setTimer:(fn,delay) => setTimeout(fn,delay), clearTimer:id => clearTimeout(id) });
  window.BiliMashSurface = Object.freeze({
    sunSpawned(row, col) { suns.spawn(row,col); return true; },
    spawnSupply() { return suns.spawn(0,0,'banner'); },
    collectSun(id) { return suns.collect(id); },
    clearSuns() { suns.clear(); },
    clearRow(row) { suns.clearRow(row); },
    sunEarned(amount) { if (_main.game?.state === 2 && amount > 0) earned += amount; }
  });
  window.addEventListener('pagehide',() => suns.clear(),{ once:true });
  document.querySelectorAll('.cards-list .cards-item').forEach((button) => button.addEventListener('click', () => {
    window.BiliMashGardenTools?.select(_main, 'plant');
    const card = _main.cards?.find(card => card.name === button.dataset.section); if (!card) return;
    notice = _main.game.state !== 2 ? 'start' : !card.canClick ? 'cooldown' : _main.allSunVal < card.sun_val ? 'funds' : '';
    noticePlant = card.name; noticeUntil = performance.now() + 4000;
  }));
  let active = null, commands = [], collecting = false, tick = 0, lastState = -1;
  const context = document.getElementById('canvas').getContext('2d');
  const draw = context.drawImage.bind(context);
  context.drawImage = function (image, x, y, w, h) {
    if (collecting && active && image) {
      const url = new URL(image.src, location.href), prefix = new URL('assets/', location.href);
      const path = url.origin === prefix.origin && url.pathname.startsWith(prefix.pathname) ? url.pathname.slice(prefix.pathname.length) : '';
      const row=path==='bullet_hit.png'?Math.floor((y+6-_main.mode.grid.y)/_main.mode.grid.height)+1:active.row;
      if (window.BiliMashSurfaceProtocol.localImage(path)) commands.push({ row, kind: active.kind, armored: active.armored, path, x, y, w: w ?? image.naturalWidth, h: h ?? image.naturalHeight, alpha: this.globalAlpha });
    }
    return draw(...arguments);
  };
  for (const [Type, kind] of [[Car, 'car'], [Plant, 'plant'], [Zombie, 'zombie'], [Bullet, 'bullet']]) {
    const original = Type.prototype.draw;
    Type.prototype.draw = function (...args) {
      const previous = active;
      const row = kind === 'bullet' ? Math.floor((this.y - _main.mode.grid.y) / _main.mode.grid.height) + 1 : this.row;
      active = this === _main.game?.mousePlant ? null : { row, kind, armored: (this.armor || 0) > 0 };
      try { return original.apply(this, args); } finally { active = previous; }
    };
  }
  const original = Game.prototype.setTimer;
  Game.prototype.setTimer = function (main) {
    collecting = (++tick % 2 === 0) || this.state !== lastState;
    commands = [];
    main.pageEvents?.tick();
    original.call(this, main);
    // finish() stops the source loop; always send that final actual state.
    if (!collecting && this.state === lastState) return;
    const now = performance.now();
    const sunDrops = suns.snapshot();
    const frame = { tool: BiliMashGardenTools.tool(), state: this.state, sun: main.allSunVal, selected: this.canDrawMousePlant ? this.cardSection : '', wave: main.currentWave, spawned: main.zombies_idx, remaining: main.zombies.length,
      suns: sunDrops, earned, lostRows: [...main.lostRows], web: main.webEconomy?.snapshot(),events:main.pageEvents?.snapshot(),
      notice: now < noticeUntil ? notice : '', noticePlant,
      draws: commands, occupied: main.plants.filter(p => !p.isDel).map(p => ({ row: p.row, col: p.col, section: p.section, plantKey: BiliMashGardenTools.identity(p) })),
      danger: [...new Set(main.zombies.filter(z => z.state !== z.state_IDLE && !z.isDel && z.life > 0 && z.x < 350).map(z => z.row))] };
    lastState = this.state;
    balance.textContent = frame.sun;
    sun.setAttribute('aria-label',`${frame.sun} 能量珠`);sun.title=`能量珠 ${frame.sun}`;
    if (this.state === 4 || this.state === 5) window.BiliMashMusic?.finish();
    const recommendation = window.BiliMashGuide.describe(frame);
    main.cards.forEach((card, index) => {
      const button = document.querySelectorAll('.cards-item')[index];
      const src = window.BiliMashAssets.url(allImg.plantsCard[card.name][card.canClick && main.allSunVal >= card.sun_val ? 'img' : 'imgG']);
      const value = `url("${src}")`;
      if (button.style.backgroundImage !== value) button.style.backgroundImage = value;
      button.title = `${names[card.name]} · ${card.sun_val} 能量珠${card.canClick ? '' : ` · 冷却 ${card.timer_num} 秒`}`;
      button.dataset.cost = card.sun_val;
      button.dataset.cooling = String(!card.canClick);
      button.style.setProperty('--cooldown-ready',String(Math.max(0,Math.min(1,1-card.timer_num/(card.timer_spacing/1000)))));
      button.dataset.guide = recommendation.plant === card.name && this.state === 2;
      button.querySelector('.card-intro').textContent = names[card.name];
    });
    frame.controls = [];
    function measure(key, element, ready = true) {
      const r = element.getBoundingClientRect();
      if (r.width > 0 && r.height > 0 && r.x >= 0 && r.y >= 0 && r.right <= 900 && r.bottom <= BiliMashSurfaceProtocol.controlHeight) frame.controls.push({ key, x:r.x, y:r.y, w:r.width, h:r.height, ready });
    }
    measure('start', document.getElementById('js-startGame-btn'), !document.getElementById('js-startGame-btn').disabled);
    measure('sun', sun);
    main.cards.forEach((card, index) => measure(card.name, document.querySelectorAll('.cards-item')[index], card.canClick));
    window.BiliMashPvZ?.renderFrame(frame);
  };
})();
