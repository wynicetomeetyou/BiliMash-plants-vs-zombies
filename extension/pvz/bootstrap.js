// Start the legacy engine only after every required bitmap has decoded.
(() => {
  'use strict';
  const start = document.getElementById('js-startGame-btn');
  const issues = document.getElementById('asset-issues');
  const list = document.getElementById('asset-issue-list');
  const retry = document.getElementById('asset-retry');
  let busy = false, disposed = false, started = false;
  async function boot() {
    if (busy || disposed || started) return;
    busy = true; retry.disabled = true; start.disabled = true;
    start.textContent = '正在加载本地素材…';
    const result = await BiliMashAssets.load(progress => {
      if (!disposed) start.textContent = `正在加载素材 ${progress.loaded}/${progress.total}…`;
    });
    busy = false;
    if (disposed) return;
    list.replaceChildren();
    for (const failure of result.failures) {
      const li = document.createElement('li');
      li.textContent = `assets/${failure.path} — ${failure.reason}${failure.required ? '（必需）' : '（可选，使用透明背景）'}`;
      list.append(li);
    }
    issues.hidden = result.failures.length === 0;
    // Optional background warnings must not cover playable seed-tray controls.
    issues.open = !result.ok;
    retry.hidden = result.ok;
    retry.disabled = false;
    if (!result.ok) {
      start.textContent = '必需素材加载失败';
      window.BiliMashPvZ?.assetsFailed();
      return;
    }
    started = true;
    document.querySelector('.systemSun').src = BiliMashAssets.url('sun.gif');
    window._main.start();
    start.textContent = '正在连接游戏…';
    window.BiliMashPvZ?.assetsReady();
  }
  retry.addEventListener('click', boot);
  window.addEventListener('pagehide', () => {
    disposed = true; BiliMashAssets.dispose();
    window._main.game?.clearGameTimer(); window._main.clearTiemr();
  }, { once: true });
  boot();
})();
