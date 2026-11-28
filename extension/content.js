(() => {
  'use strict';
  const ROOT_ID = 'bilimash-root';
  if (window.top !== window || location.origin !== 'https://www.bilibili.com' || document.getElementById(ROOT_ID)) return;
  let host, shadow, game, picker, session, yard, contextExpired = false, runtimeWatch = 0;
  const isHomepage = () => location.pathname === '/';
  function runtimeReady() {
    if (contextExpired) return false;
    if (chrome.runtime?.id) return true;
    contextExpired = true; clearInterval(runtimeWatch); runtimeWatch = 0;
    window.navigation?.removeEventListener('navigatesuccess', route); window.removeEventListener('popstate', route); window.removeEventListener('pageshow', route);
    clearGame();
    if (isHomepage() && host?.isConnected) {
      // No extension API or asset URL is safe in this old document now.
      const notice=document.createElement('aside'),message=document.createElement('p'),refresh=document.createElement('button');
      notice.setAttribute('role','status');notice.style.cssText='pointer-events:auto;padding:12px 16px;border:1px solid #9c7946;border-radius:7px;background:#f4e7c5;color:#44311c;font:14px/1.6 "Microsoft YaHei",sans-serif;box-shadow:0 3px 12px #0003';
      message.textContent='扩展已更新或停用，游戏已结束，网页已恢复。';message.style.margin='0 0 8px';
      refresh.type='button';refresh.textContent='刷新B站';refresh.style.cssText='cursor:pointer;padding:5px 12px;font:inherit';refresh.onclick=()=>location.reload();
      notice.append(message,refresh);shadow.replaceChildren(notice);
    } else unmount();
    return false;
  }
  function clearGame() { session?.dispose(); session = null; picker?.dispose(); picker = null; game?.remove(); game = null; yard?.dispose(); yard = null; }
  function exitGame() { clearGame(); if (!runtimeReady()) return; if (isHomepage()) showEntry(); else unmount(); }
  function showEntry() {
    if (!shadow || shadow.querySelector('.entry')) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'entry'; b.textContent = '进入植物大战僵尸风塔防'; b.onclick = () => enterGame(); shadow.append(b);
  }
  function enterGame(manual = false) {
    if (!runtimeReady()) return;
    if (game || !isHomepage()) return;
    shadow.querySelector('.entry')?.remove();
    yard = BiliMashYardScene.create();
    game = document.createElement('section'); game.className = 'game'; game.id = 'bilimash-game'; game.setAttribute('aria-label', 'BiliMash 植物大战僵尸风塔防 首页保卫战'); shadow.append(game);
    const setup = document.createElement('div'); setup.className = 'native-setup'; game.append(setup);
    const intro = document.createElement('p'); intro.textContent = '保卫首页 · 视频保持原位，装置在封面上抵挡潜航器。失守的那张视频会暂时消失，退出全部恢复。'; setup.append(intro);
    picker = BiliMashCardPicker.create({ container: setup, overlayRoot: shadow, autoProbe: false });
    let levelId = 'basic';
    function launch() {
      if (!runtimeReady()) return;
      if (session) return;
      const videos = picker.beginGame(5); if (!videos) return;
      setup.hidden = true;
      function start() {
        if (!runtimeReady()) return;
        session?.dispose(); picker.adapter.restoreAll();
        if (!yard) yard = BiliMashYardScene.create();
        if (videos.some(v => { const r = picker.adapter.list().find(r => r.id === v.id); return !r?.node || picker.adapter.cardFromTarget(r.node)?.id !== v.id; })) { clearGame(); enterGame(true); return; }
        session = BiliMashNativeSession.create({ container: game, overlayRoot: shadow, adapter: picker.adapter, videos, levelId,
          runtimeReady, onStopped: () => { yard?.dispose(); yard = null; runtimeReady(); }, onRestart: start, onRestore: exitGame, onReset: () => { clearGame(); enterGame(true); },
          onChangeLevel: () => { levelId = levelId === 'basic' ? 'challenge' : 'basic'; start(); } });
      }
      start();
    }
    function useCurrent() {
      if (!runtimeReady()) return;
      picker.setSelecting(false);
      for (const record of picker.adapter.list()) picker.adapter.deselect(record.id);
      const seen = new Set();
      const cards = picker.adapter.scan().filter(c => { if (seen.has(c.id)) return false; seen.add(c.id); return true; });
      const visible = c => { const r = c.node.getBoundingClientRect(); return r.bottom > 60 && r.top < innerHeight - 160 && r.right > 0 && r.left < innerWidth; };
      cards.sort((a, b) => Number(visible(b)) - Number(visible(a)));
      for (const card of cards.slice(0, 5)) picker.adapter.select(card.node);
      if (picker.adapter.list().length === 5) launch();
      else intro.textContent = `识别到 ${picker.adapter.list().length}/5 张视频。等首页加载或向下滚动，再点击「使用当前视频」。`;
    }
    for (const [text, action] of [['守护这5条视频', launch], ['使用当前视频', useCurrent], ['退出游戏', exitGame]]) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.onclick = action; setup.append(b);
    }
    if (manual) picker.setSelecting(true); else useCurrent();
  }
  function mount() {
    if (host?.isConnected) return;
    host = document.createElement('div'); host.id = ROOT_ID;
    host.style.cssText = 'all:initial!important;position:fixed!important;right:16px!important;bottom:16px!important;z-index:2147483000!important;display:block!important;pointer-events:none!important;';
    shadow = host.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = `
      :host{font-family:"Microsoft YaHei",Arial,sans-serif;color:#18191c}*{box-sizing:border-box}p{margin:0}
      [hidden]{display:none!important}button{font:600 12px/1.4 "Microsoft YaHei",Arial,sans-serif;cursor:pointer;border:1px solid #ddd;border-radius:6px;background:#fff;color:#24272e;padding:7px 10px;pointer-events:auto}
      button:hover{background-color:#f1f7f9}button:focus-visible{outline:3px solid #00aeec;outline-offset:2px}button:disabled{cursor:not-allowed;opacity:.4}
      .entry{background:#fb7299;color:white;border:0;font-size:15px;padding:12px 20px;box-shadow:0 4px 20px #0004}
      .game{width:min(900px,calc(100vw - 32px));font:13px/1.5 "Microsoft YaHei",Arial,sans-serif;pointer-events:none}
      .native-controls,.native-setup{position:relative;z-index:4;background:#f7f7f8;border:1px solid #e3e5e7;border-radius:12px;box-shadow:0 6px 30px #0003;overflow:hidden;pointer-events:auto}
      .native-setup{padding:16px;max-height:70vh;overflow:auto}.native-setup>button{margin:8px 5px 0 0}
      .native-bar{display:flex;align-items:center;gap:6px;padding:8px 10px;background:#fff}.native-bar button{white-space:nowrap;padding:6px 8px;font-size:11px}
      .native-bar button:last-child{color:#d93b6c;border-color:#f4b9cb}.native-status{flex:1;font-size:12px;line-height:1.4;color:#444;min-width:0}
      .native-engine-controls{height:90px;overflow:hidden}.native-engine-controls iframe{display:block;border:0;width:900px;height:90px;transform-origin:top left;background:transparent}
      .native-defense-card{position:fixed;z-index:1;border:1px solid #00aeec;border-radius:6px;pointer-events:auto;overflow:hidden;background:linear-gradient(0deg,#111b 0,transparent 45%);touch-action:pan-y}
      .native-card-state{position:absolute;top:6px;left:6px;background:#123e4ee8;color:#d2f3ff;border-radius:4px;padding:3px 7px;font:600 11px/1.4 "Microsoft YaHei",Arial,sans-serif;pointer-events:none}
      .native-defense-card[data-danger=true]{border-color:#ff9e45}.native-defense-card[data-danger=true] .native-card-state{background:#843716}
      .native-defense-card[data-state=lost]{border:2px dashed #fb7299;background:repeating-linear-gradient(135deg,#fb729912 0 12px,transparent 12px 24px)}.native-defense-card[data-state=lost] .native-card-state{background:#a92e52;color:#fff}
      .native-defense-card[data-state=saved]{border-color:#53c995}
      .native-slot{position:absolute;bottom:8px;height:calc(90 * var(--unit));padding:0;border-radius:2px;border:1px dashed #b5f1ff;color:white;background:#00aeec40;font-size:18px;z-index:1}
      .native-slot:hover{background:#00aeec99}.native-slot:disabled{opacity:.15;background:transparent}.native-sprites{position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:2}
      .native-guide{position:relative;padding:10px 100px 10px 14px;background:#eef8fc;border-bottom:1px solid #c9e7f2;min-height:70px;color:#173b4d}
      .native-guide-title{font-size:15px;display:block;margin-bottom:4px}.native-guide-body{font-size:12px;line-height:1.6}.native-guide>button{position:absolute;right:10px;top:10px;background:transparent;color:#356073;border-color:#b9dbe9;font-size:11px}
      .native-guide.collapsed{min-height:38px;padding-top:8px;padding-bottom:8px}.native-guide.collapsed .native-guide-body{display:none}.native-guide-hint{font-size:12px;color:#a23e16;margin-top:4px;font-weight:600}
      .native-slot[data-guide=true]{border:3px solid #ffcf42;background:#e6a70077;box-shadow:0 0 0 3px #fff9}
      .native-sun{position:fixed;z-index:5;width:48px;height:48px;pointer-events:none;filter:drop-shadow(0 2px 5px #9e6f0033)}.native-sun img{width:48px;height:48px}.native-sun span{position:absolute;right:-18px;top:14px;background:#fff4bc;color:#795800;border-radius:10px;padding:1px 5px;font:bold 13px Arial}
      .native-guide{padding:8px 14px;background:#fff;color:#24272e;border-bottom:1px solid #e3e5e7;min-height:0}
      .native-guide-title{font-size:14px;line-height:24px;padding-right:90px;margin-bottom:5px}
      .native-guide-body{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
      .native-guide-steps{list-style:none;display:flex;gap:6px;padding:0;margin:0}
      .native-guide-steps li{flex:1;min-width:0;display:flex;align-items:center;gap:7px;padding:4px 8px;border:1px solid #e3e5e7;border-radius:6px;background:#f7f7f8;font-size:12px;font-weight:600;color:#717780}
      .native-guide-steps img{width:32px;height:32px;object-fit:contain;opacity:.5}
      .native-guide-steps li[data-active=true]{border:2px solid #ff4f00;padding:3px 7px;color:#bd3900;background:#fff}
      .native-guide-steps li[data-active=true] img,.native-guide-steps li[data-done=true] img{opacity:1}
      .native-guide-steps li[data-done=true]{color:#286b4b}
      .native-guide.collapsed .native-guide-steps{display:none}.native-guide.collapsed .native-guide-title{margin:0}
      .native-coach,.native-coach-ring,.native-coach-ghost,.native-coach-feedback{position:fixed;pointer-events:none!important;box-sizing:border-box}
      .native-coach{z-index:8;display:flex;align-items:center;gap:12px;width:320px;max-width:calc(100vw - 16px);padding:12px 16px;background:#fff;color:#24272e;border:2px solid #ff4f00;border-radius:12px;box-shadow:0 6px 24px #0003;font-family:"Microsoft YaHei",Arial,sans-serif}
      .native-coach img{width:52px;height:58px;object-fit:contain;flex-shrink:0}.native-coach strong{display:block;font-size:19px;line-height:1.35}.native-coach span{display:block;font-size:12px;line-height:1.5;color:#606772;margin-top:5px}
      .native-coach::after{content:"";position:absolute;left:var(--arrow-x);width:18px;height:18px;background:#ff4f00;transform:translateX(-50%) rotate(45deg);z-index:-1}
      .native-coach[data-side=above]::after{bottom:-10px}.native-coach[data-side=below]::after{top:-10px}
      .native-coach-ring{z-index:6;border:3px solid #ff4f00;border-radius:8px;box-shadow:0 0 0 3px #fff9;animation:coach-focus 1.3s ease-in-out infinite}
      .native-coach-ghost{z-index:5;object-fit:contain;opacity:.65;filter:drop-shadow(0 0 4px #fff);animation:coach-preview 1.3s ease-in-out infinite}
      .native-defense-card[data-guide-target=true]{border:2px solid #ff4f00}
      .native-coach-feedback{z-index:7;background:#146c43;color:white;border-radius:6px;padding:6px 10px;font:600 14px/1.4 "Microsoft YaHei",Arial,sans-serif;box-shadow:0 3px 12px #0003;white-space:nowrap}
      @keyframes coach-focus{50%{box-shadow:0 0 0 8px #ff4f0030}}
      @keyframes coach-preview{50%{opacity:.38}}
      @media(prefers-reduced-motion:reduce){.native-coach-ring,.native-coach-ghost{animation:none}}
      @media(max-width:700px){.native-bar{flex-wrap:wrap}.native-status{flex-basis:100%}}
    `;
    style.textContent += BiliMashInvasionTheme.css;
    shadow.append(style); document.documentElement.append(host); showEntry();
  }
  function unmount() { clearInterval(runtimeWatch); runtimeWatch = 0; clearGame(); host?.remove(); host = shadow = null; }
  function route() { if (!runtimeReady()) return; if (isHomepage()) { mount(); if (!runtimeWatch) runtimeWatch = setInterval(runtimeReady, 500); } else unmount(); }
  window.navigation?.addEventListener('navigatesuccess', route); window.addEventListener('popstate', route); window.addEventListener('pagehide', unmount); window.addEventListener('pageshow', route); route();
})();
