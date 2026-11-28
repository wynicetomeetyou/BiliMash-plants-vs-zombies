// Read-only visual coaching. All clicks pass through to the original controls.
(() => {
  'use strict';
  function create(root, guide) {
    const ring = document.createElement('div'); ring.className = 'native-coach-ring';
    const bubble = document.createElement('aside'); bubble.className = 'native-coach'; bubble.setAttribute('role','status');
    const art = document.createElement('img'), copy = document.createElement('div'), title = document.createElement('strong'), detail = document.createElement('span');
    art.alt = ''; copy.append(title,detail); bubble.append(art,copy);
    const ghost = document.createElement('img'); ghost.className = 'native-coach-ghost'; ghost.alt = ''; ghost.setAttribute('aria-hidden','true');
    const feedback = document.createElement('div'); feedback.className = 'native-coach-feedback'; feedback.setAttribute('role','status');
    const nodes = [ring,bubble,ghost,feedback]; nodes.forEach(n => { n.hidden = true; root.append(n); });
    let frame = null, next = null, oldEarned = 0, oldPlants = new Set(), feedbackUntil = 0, feedbackTarget = null;
    function image(node, path) { const url = chrome.runtime.getURL('pvz/assets/' + path); if (node.src !== url) node.src = url; }
    function update(value, step) {
      frame = value; next = BiliMashGuide.action(value,step);
      const plants = new Set(value.occupied.map(p => `${p.row}:${p.col}:${p.section}`));
      const planted = value.occupied.find(p => !oldPlants.has(`${p.row}:${p.col}:${p.section}`));
      if (value.state === 2 && value.earned > oldEarned) {
        feedback.textContent = `能量珠到账 +${value.earned-oldEarned}`; feedbackTarget = { key:'sun' }; feedbackUntil = performance.now()+1800;
      } else if (value.state === 2 && planted) {
        feedback.textContent = '部署成功'; feedbackTarget = planted; feedbackUntil = performance.now()+1500;
      }
      oldEarned = value.earned; oldPlants = plants;
    }
    function controlRect(key, iframe) {
      const c = frame?.controls.find(c => c.key === key); if (!c) return null;
      const r = iframe.getBoundingClientRect(), scale = r.width/900;
      return { left:r.left+c.x*scale, top:r.top+c.y*scale, width:c.w*scale, height:c.h*scale };
    }
    function targetRect(action, guards, iframe) {
      if (action.sunId) return root.querySelector(`.native-sun[data-id="${action.sunId}"]`)?.getBoundingClientRect() || null;
      if (action.key) return controlRect(action.key,iframe);
      const guard = guards[action.row-1]; if (!guard || !action.col) return null;
      const slot = guard.slots[action.col-1];
      if (!slot.hidden) return slot.getBoundingClientRect();
      const r = guard.cover.getBoundingClientRect(), scale = r.width/900;
      const height = Math.max(28,90*scale);
      return { left:r.left+(160+(action.col-1)*80)*scale, top:r.bottom-12-height, width:80*scale, height };
    }
    function draw(guards, iframe, controls) {
      const active = frame && guide.expanded && [0,2].includes(frame.state);
      guards.forEach((g,i) => { const value = String(!!(active && next && !next.key && next.row === i+1)); if (g.el.dataset.guideTarget !== value) g.el.dataset.guideTarget = value; });
      if (!active) { nodes.forEach(n => n.hidden = true); return; }
      const bar = controls.getBoundingClientRect();
      let showingFeedback = false;
      if (feedbackTarget && performance.now() < feedbackUntil) {
        const r = targetRect(feedbackTarget,guards,iframe);
        if (r && r.top >= 0 && (feedbackTarget.key || r.top+r.height < bar.top)) {
          showingFeedback = true;
          feedback.style.left = Math.max(8,Math.min(innerWidth-170,r.left+r.width/2-70))+'px';
          feedback.style.top = Math.max(8,r.top-32)+'px';
        }
      }
      feedback.hidden = !showingFeedback;
      let r = next && targetRect(next,guards,iframe);
      if (!r) { ring.hidden = bubble.hidden = ghost.hidden = true; return; }
      const clipped = !next.key && (r.top < 10 || r.top+r.height > (next.sunId ? innerHeight-8 : bar.top-8) || r.left < 0 || r.left+r.width > innerWidth);
      let label = next.title, sub = next.detail;
      if (clipped) {
        ring.hidden = ghost.hidden = true;
        label = `${r.top<10?'向上':'向下'}滚动，找到第 ${next.row} 张视频`;
        sub = '让草边封面露出来，再按箭头部署';
        r = { left:bar.left+bar.width/2-20, top:bar.top, width:40, height:1 };
      } else {
        ring.hidden = false; ring.style.cssText = `left:${r.left-5}px;top:${r.top-5}px;width:${r.width+10}px;height:${r.height+10}px`;
        ghost.hidden = next.kind !== 'place';
        if (next.kind === 'place') {
          ghost.hidden = false; image(ghost,next.image);
          const size = Math.max(38,Math.min(58,r.width*1.7));
          ghost.style.cssText = `left:${r.left+r.width/2-size/2}px;top:${r.top+r.height-size}px;width:${size}px;height:${size}px`;
        }
      }
      bubble.hidden = false; bubble.dataset.action = clipped?'scroll':next.kind;
      if (title.textContent !== label) title.textContent = label;
      if (detail.textContent !== sub) detail.textContent = sub;
      image(art,next.image);
      const width = bubble.offsetWidth, height = bubble.offsetHeight;
      const left = Math.max(8,Math.min(innerWidth-width-8,r.left+r.width/2-width/2));
      const above = r.top-height-22;
      const top = above >= 8 ? above : r.top+r.height+22;
      bubble.dataset.side = above>=8?'above':'below';
      bubble.style.left = left+'px'; bubble.style.top = Math.max(8,Math.min(innerHeight-height-8,top))+'px';
      bubble.style.setProperty('--arrow-x',Math.max(20,Math.min(width-20,r.left+r.width/2-left))+'px');
    }
    function dispose() { nodes.forEach(n => n.remove()); }
    return Object.freeze({ update, draw, dispose });
  }
  globalThis.BiliMashGuideCoach = Object.freeze({ create });
})();
