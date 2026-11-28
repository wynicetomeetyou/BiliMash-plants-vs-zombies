// Original Reef Defense score. Independent of combat and synthesized SFX.
(() => {
  'use strict';
  const audio = document.createElement('audio'); audio.id = 'bgm-audio'; audio.preload = 'auto'; audio.loop = true; audio.volume = .25;
  audio.src = 'audio/reef-tide.wav'; document.body.append(audio);
  let started = false, finished = false, disposed = false, enabled = true, failed = false;
  const panel = document.createElement('div'); panel.id = 'music-controls';
  const toggle = document.createElement('button'); toggle.type = 'button'; toggle.id = 'music-toggle';
  const volume = document.createElement('input'); volume.type = 'range'; volume.min = '0'; volume.max = '100'; volume.value = '25'; volume.setAttribute('aria-label','背景音乐音量');
  const name = document.createElement('span'); name.textContent = '潮池回声'; name.id = 'music-name';
  function render() { toggle.textContent = failed ? '音乐：重试' : enabled ? '音乐：开' : '音乐：关'; toggle.setAttribute('aria-pressed', String(enabled)); toggle.title = failed ? '音乐暂时无法播放，点击重试' : '循环播放本地标题音乐'; }
  function stop() { audio.pause(); try { audio.currentTime = 0; } catch {} }
  async function play() {
    if (!started || !enabled || finished || disposed) return;
    try { await audio.play(); if (disposed || finished || !enabled) audio.pause(); else { failed = false; render(); } }
    catch { if (!disposed && !finished) { failed = true; render(); } }
  }
  toggle.onclick = () => { if (failed) { failed = false; enabled = true; audio.load(); } else enabled = !enabled; render(); if (enabled) play(); else audio.pause(); };
  volume.oninput = () => { audio.volume = Number(volume.value) / 100; };
  panel.append(name,toggle,volume); document.getElementById('audio-settings').append(panel); render();
  document.getElementById('js-startGame-btn').addEventListener('click', () => { if (!started && !document.getElementById('js-startGame-btn').disabled && _main.game.state <= 2) { started = true; play(); } });
  audio.addEventListener('error', () => { if (!disposed) { failed = true; render(); } });
  function finish() { if (finished) return; finished = true; stop(); }
  function dispose() { if (disposed) return; disposed = true; stop(); audio.removeAttribute('src'); audio.load(); }
  window.BiliMashMusic = Object.freeze({ finish, dispose });
  window.addEventListener('pagehide', dispose, { once:true });
})();
