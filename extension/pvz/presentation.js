/* Original BiliMash presentation and synthesized sounds; no external recordings.
 * This module never advances combat, chooses a result, or changes a video card.
 * Every cue is requested by a real game event. */
(() => {
  'use strict';
  const ui = Object.fromEntries(['sound-toggle', 'sound-status', 'sound-volume', 'sound-preview', 'phase-banner', 'danger-status', 'cart-status', 'round-result']
    .map(id => [id, document.getElementById(id)]));
  const voices = new Set(), animations = new Map(), lastCue = new Map(), cartRows = new Set();
  const maxVoices = 8, cooldown = { shoot: 180, hit: 75, sun: 100, plant: 70, wave: 700, cart: 120, breach: 500 };
  let context, master, limiter, volume = .6, started = false, muted = false, disposed = false, finished = false, audioFailed = false;
  let lastPhase = '', lastPhaseIndex = null, lastDanger = '';

  function showSound(failed = audioFailed) {
    audioFailed = failed;
    const button = ui['sound-toggle'], status = ui['sound-status'];
    if (button) {
      button.textContent = failed ? '音效：不可用' : muted ? '音效：关' : '音效：开';
      button.setAttribute('aria-pressed', String(muted));
      button.setAttribute('aria-label', muted ? '开启音效' : '静音');
    }
    if (status) {
      status.hidden = !failed;
      status.textContent = failed ? '音效不可用，已静音；仍可继续游戏。' : '';
    }
    if (ui['sound-preview']) ui['sound-preview'].disabled = muted || volume === 0 || disposed || finished;
  }
  function release(voice, stop = false) {
    if (!voices.delete(voice)) return;
    voice.source.onended = null;
    if (stop) { try { voice.source.stop(); } catch (_) { /* already ended */ } }
    for (const node of voice.nodes) { try { node.disconnect(); } catch (_) { /* disconnected */ } }
  }
  function stopVoices() { for (const voice of [...voices]) release(voice, true); }
  function soundUnavailable() {
    if (disposed) return;
    muted = true;
    stopVoices();
    showSound(true);
  }
  // Called directly from the start/unmute click: resume is not deferred past
  // user activation. Audio failure is independent from the game start path.
  function start() {
    if (disposed) return Promise.resolve(false);
    started = true;
    if (muted) return Promise.resolve(false);
    try {
      if (!context) {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) throw new Error('AudioContext unavailable');
        context = new Audio();
        master = context.createGain();
        master.gain.value = volume * .5;
        limiter = context.createDynamicsCompressor();
        limiter.threshold.value = -8; limiter.knee.value = 6; limiter.ratio.value = 12;
        limiter.attack.value = .002; limiter.release.value = .12;
        master.connect(limiter); limiter.connect(context.destination);
      }
      const resumed = context.resume();
      return Promise.resolve(resumed).then(() => {
        if (disposed) return false;
        if (context.state !== 'running') { soundUnavailable(); return false; }
        showSound(false);
        return true;
      }).catch(() => { soundUnavailable(); return false; });
    } catch (_) { soundUnavailable(); return Promise.resolve(false); }
  }
  function toggleSound() {
    if (disposed) return;
    muted = !muted;
    showSound();
    if (muted) { stopVoices(); return Promise.resolve(false); }
    return start();
  }
  function changeVolume() {
    const value = Number(ui['sound-volume']?.value);
    if (!Number.isFinite(value) || disposed) return;
    volume = Math.min(100, Math.max(0, value)) / 100;
    if (master) master.gain.value = volume * .5;
    if (volume === 0) stopVoices();
    showSound();
  }
  async function previewHit() {
    if (disposed || finished || muted || volume === 0) return;
    if (await start()) cue('hit');
  }
  function makeVoice({ from = 440, to = from, duration = 0.12, delay = 0, type = 'sine', volume = 0.2, noise = false, attack = .015, category = 'other' }) {
    if (disposed || muted || context?.state !== 'running' || voices.size >= maxVoices) return;
    const nodes = [];
    let voice;
    try {
      const source = noise ? context.createBufferSource() : context.createOscillator();
      nodes.push(source);
      if (noise) {
        // A fixed, authored pseudo-noise sequence, not a sampled copyrighted SFX.
        const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * duration), context.sampleRate);
        const channel = buffer.getChannelData(0);
        let seed = 1234567;
        for (let i = 0; i < channel.length; i++) {
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
          channel[i] = (seed / 0x100000000) * 2 - 1;
        }
        source.buffer = buffer;
      } else { source.type = type; }
      const gain = context.createGain(), at = context.currentTime + delay;
      nodes.push(gain);
      if (noise) {
        const filter = context.createBiquadFilter();
        nodes.push(filter); filter.type = 'lowpass'; filter.frequency.value = from;
        source.connect(filter); filter.connect(gain);
      } else {
        source.frequency.setValueAtTime(from, at);
        source.frequency.exponentialRampToValueAtTime(to, at + duration);
        source.connect(gain);
      }
      gain.gain.setValueAtTime(0.001, at);
      gain.gain.linearRampToValueAtTime(volume, at + Math.min(attack, duration / 3));
      gain.gain.exponentialRampToValueAtTime(0.001, at + duration);
      gain.connect(master);
      voice = { source, nodes, category }; voices.add(voice);
      source.onended = () => release(voice);
      source.start(at); source.stop(at + duration + 0.02);
    } catch (_) {
      if (voice) release(voice, true);
      else for (const node of nodes) { try { node.disconnect(); } catch (_) { /* partial construction */ } }
      soundUnavailable();
    }
  }
  function cue(type, details = {}) {
    if (disposed || finished || !started) return;
    if (type === 'cart' && Number.isInteger(details.row) && details.row >= 1 && details.row <= 5) {
      if (cartRows.has(details.row)) return;
      cartRows.add(details.row);
      const banner = ui['cart-status'];
      if (banner) {
        banner.hidden = false;
        banner.textContent = `第 ${details.row} 行推车出动`;
        animate(banner, [{ opacity: 0.3, transform: 'translateX(-5px)' }, { opacity: 1, transform: 'translateX(0)' }], 350);
      }
    }
    if (muted || volume === 0 || context?.state !== 'running') return;
    const now = performance.now(), previous = lastCue.get(type);
    if (previous !== undefined && now - previous < (cooldown[type] || 0)) return;
    lastCue.set(type, now);
    switch (type) {
      case 'plant': makeVoice({ from: 190, to: 290, type: 'triangle', duration: 0.12 }); break;
      case 'shoot': makeVoice({ from: 850, to: 380, duration: 0.055, volume: 0.13, category:'shoot' }); break;
      case 'hit': {
        // Reserve a complete two-layer impact, even when shots/sun cues fill the mix.
        while (voices.size > maxVoices - 2) release([...voices].find(v => v.category === 'shoot') || voices.values().next().value, true);
        const armored = details.armored === true;
        makeVoice({ from:armored ? 3400 : 2400, duration:armored ? .10 : .15, noise:true, volume:.65, attack:.003, category:'hit' });
        makeVoice({ from:armored ? 740 : 210, to:armored ? 260 : 65, duration:armored ? .09 : .13, type:'triangle', volume:armored ? .38 : .55, attack:.003, category:'hit' });
        break;
      }
      case 'sun':
        makeVoice({ from: 660, to: 880, duration: 0.13, volume: 0.15 });
        makeVoice({ from: 990, duration: 0.12, delay: 0.09, volume: 0.1 }); break;
      case 'wave':
        makeVoice({ from: 220, to: 330, type: 'triangle', duration: 0.24 });
        makeVoice({ from: 330, to: 440, type: 'triangle', duration: 0.21, delay: 0.18 }); break;
      case 'cart':
        makeVoice({ from: 75, to: 160, type: 'sawtooth', duration: 0.48, volume: 0.11 });
        makeVoice({ from: 600, duration: 0.32, noise: true, volume: 0.14 }); break;
      case 'breach': makeVoice({ from: 650, duration: 0.28, noise: true, volume: 0.23 }); break;
      case 'win':
        [523.25, 659.25, 783.99, 1046.5].forEach((from, i) => makeVoice({ from, duration: i === 3 ? 0.32 : 0.18, delay: i * 0.14, volume: 0.16 })); break;
      case 'lose': makeVoice({ from: 220, to: 110, type: 'triangle', duration: 0.6, volume: 0.23 }); break;
    }
  }
  function animate(node, frames, duration) {
    if (!node || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || !node.animate) return;
    animations.get(node)?.cancel();
    const animation = node.animate(frames, { duration, easing: 'ease-out' });
    animations.set(node, animation);
    animation.onfinish = () => { if (animations.get(node) === animation) animations.delete(node); };
  }
  function phase(index, title) {
    if (disposed || finished || !Number.isInteger(index) || index < 1 || typeof title !== 'string') return;
    const key = `${index}:${title}`;
    if (key === lastPhase) return;
    lastPhase = key;
    if (lastPhaseIndex !== index) { lastPhaseIndex = index; cue('wave'); }
    const banner = ui['phase-banner'];
    if (!banner) return;
    banner.hidden = false;
    banner.textContent = `第 ${index} 阶段 · ${title.slice(0, 100)}`;
    animate(banner, [{ opacity: 0.3, transform: 'translateY(-5px)' }, { opacity: 1, transform: 'translateY(0)' }], 400);
  }
  function danger(rows) {
    if (disposed || finished || !Array.isArray(rows)) return;
    const valid = [...new Set(rows.filter(row => Number.isInteger(row) && row >= 1 && row <= 5))].sort();
    const key = valid.join('、');
    if (key === lastDanger) return;
    lastDanger = key;
    const banner = ui['danger-status'];
    if (!banner) return;
    banner.hidden = !valid.length;
    banner.textContent = valid.length ? `防线告急 · 第 ${key} 行` : '';
    if (valid.length) animate(banner, [{ opacity: 0.45 }, { opacity: 1 }], 450);
  }
  function finish(won, details = {}) {
    if (disposed || finished || typeof won !== 'boolean') return;
    stopVoices();
    cue(won ? 'win' : 'lose');
    finished = true;
    showSound();
    const result = ui['round-result'];
    if (ui['danger-status']) ui['danger-status'].hidden = true;
    if (ui['cart-status']) ui['cart-status'].hidden = true;
    if (!result) return;
    const title = document.createElement('strong'), stats = document.createElement('p'), action = document.createElement('p');
    const row = Number.isInteger(details.row) && details.row >= 1 && details.row <= 5 ? details.row : null;
    title.textContent = won ? '胜利！防线守住了' : '所有推荐均已失守';
    const levelId = window._main?.mode?.levelId;
    const levelTitle = details.levelTitle || window.BiliMashLevels?.[levelId]?.title || '';
    const values = [];
    if (typeof levelTitle === 'string' && levelTitle) values.push(levelTitle.slice(0, 100));
    if (Number.isInteger(details.kills) && details.kills >= 0) values.push(`击败 ${details.kills} 只`);
    if (Number.isInteger(details.cartsUsed) && details.cartsUsed >= 0 && details.cartsUsed <= 5) values.push(`应急艇已用 ${details.cartsUsed}/5`);
    stats.textContent = values.join(' · ');
    action.textContent = '可重新挑战，或一键恢复 B 站。';
    result.setAttribute('data-outcome', won ? 'win' : 'lose');
    result.replaceChildren(title, stats, action);
    result.hidden = false;
    animate(result, [{ opacity: 0, transform: 'translateY(12px) scale(.97)' }, { opacity: 1, transform: 'translateY(0) scale(1)' }], 500);
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    stopVoices();
    for (const animation of animations.values()) animation.cancel();
    animations.clear();
    ui['sound-toggle']?.removeEventListener('click', toggleSound);
    ui['sound-volume']?.removeEventListener('input', changeVolume);
    ui['sound-preview']?.removeEventListener('click', previewHit);
    window.removeEventListener('pagehide', dispose);
    try { master?.disconnect(); } catch (_) { /* already detached */ }
    try { limiter?.disconnect(); } catch (_) { /* already detached */ }
    try { context?.close().catch(() => {}); } catch (_) { /* already closed */ }
  }
  ui['sound-toggle']?.addEventListener('click', toggleSound);
  ui['sound-volume']?.addEventListener('input', changeVolume);
  ui['sound-preview']?.addEventListener('click', previewHit);
  window.addEventListener('pagehide', dispose);
  showSound();
  window.BiliMashPresentation = Object.freeze({ start, cue, phase, danger, finish, dispose });
})();
