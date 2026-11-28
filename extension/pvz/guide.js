// Two-step, read-only guidance. Completion comes from real plants, not timers.
(() => {
  'use strict';
  const names = { sunflower: '潮灯', peashooter: '脉冲塔', wallnut: '晶盾', repeater:'双流塔', cherrybomb:'潮汐雷',gatlingpea:'四管炮',chomper:'漩涡阱' };
  const costs = { sunflower: 50, peashooter: 100, wallnut: 50, repeater:150, cherrybomb:250,gatlingpea:200,chomper:200 };
  const quickTip = '选装置 → 点封面空位；点能量珠 +25，10 秒未点自动收集';
  const done = { id:'defend', title:'上手完成，接下来由你守护首页', body:'点击能量珠 +25，10 秒未点自动收集。给其他视频补水弹；晶盾挡住潜航器。' };
  // Kept only in this content-script document; restart/re-entry need no replay.
  let dismissedInPage = false;
  function describe(frame) {
    const plants = frame.occupied || [], flowers = plants.filter(p => p.section === 'sunflower');
    const rows = new Set(plants.filter(p => p.section === 'peashooter').map(p => p.row));
    let step;
    if (frame.state === 0) step = { id:'ready', title:'守住眼前这 5 张视频', body:'每张封面是一条防线。点「开始本局」，再跟着提示种装置；失守的视频会暂时消失，退出全部恢复。' };
    else if (frame.state === 4) step = { id:'won', title:'你守住了首页！', body:'所有潜航器已消灭。可以重新挑战，也可以退出恢复正常浏览。' };
    else if (frame.state === 5) step = { id:'lost', title:'五张视频均已失守', body:'点击「重新开始」再试一次，或点「一键恢复B站」找回视频。开局先种潮灯，再给每张封面配水弹。' };
    else if (frame.tool === 'shovel') step = { id:'shovel', title:'拆卸已选中：点击已有装置', body:'一次铲一株，不返还能量珠。再点拆卸或选择装置可取消。' };
    else if (!flowers.length) step = { id:'sunflower', title:'1 / 2　种一株潮灯', body:'点潮灯（50 能量珠），再点封面空位。', plant:'sunflower', row:[1,2,3,4,5].find(r=>!frame.lostRows?.includes(r)) || 1, col:1 };
    else if (!rows.size) step = { id:'peashooter', title:'2 / 2　种一株脉冲塔', body:'点水弹（100 能量珠），再点封面另一个空位。它保护同一张视频。', plant:'peashooter', row:flowers[0].row, col:3 };
    else step = done;
    if (step.plant) {
      if (plants.some(p => p.row === step.row && p.col === step.col)) step.col = [1,2,3,4,5,6,7,8,9].find(c => !plants.some(p => p.row === step.row && p.col === c));
      if (frame.sun < costs[step.plant]) step.body = `下一株${names[step.plant]}需要 ${costs[step.plant]} 能量珠，还差 ${costs[step.plant]-frame.sun}。点击能量珠收集后再种；没点的能量珠会在产生 10 秒后自动收集。`;
    }
    const hint = frame.notice === 'funds' ? `能量珠不足：${names[frame.noticePlant]}需要 ${costs[frame.noticePlant]}，当前 ${frame.sun}。点击页面上的能量珠，或等 10 秒自动收集。` : frame.notice === 'cooldown' ? `${names[frame.noticePlant]}冷却中，等模块卡下方进度条填满。` : frame.notice === 'start' ? '请先点击「开始本局」，然后选择装置。' : '';
    return { ...step, hint };
  }
  const sprite = plant => `plants/${plant}/idle/idle_00.png`;
  function action(frame, step = describe(frame)) {
    if (frame.state === 0) return { kind:'start', key:'start', title:'点这里，开始守护', detail:'守住 5 张真实推荐', image:'car.png' };
    if (frame.state !== 2 || frame.tool === 'shovel' || step.id === 'defend') return null;
    const drop = frame.suns?.find(s => s.collectedAge == null);
    if (drop && step.plant && frame.sun < costs[step.plant]) return {
      kind:'collect', sunId:drop.id, row:drop.row, col:drop.col, image:'sun.gif',
      title:'点这颗能量珠，收集 25', detail:'+25 能量珠 · 10 秒未点自动收集'
    };
    if (step.plant) {
      const common = { row:step.row, col:step.col, image:sprite(step.plant), plant:step.plant };
      if (frame.sun < costs[step.plant]) return { ...common, kind:'funds', key:'sun', title:`还差 ${costs[step.plant]-frame.sun} 能量珠`, detail:'点击能量珠 +25', image:'sun.gif' };
      if (frame.selected === step.plant && step.col) return { ...common, kind:'place', title:`点这里种${names[step.plant]}`, detail:`第 ${step.row} 张视频 · 点亮处` };
      if (frame.controls?.some(c => c.key === step.plant && !c.ready)) return { ...common, kind:'cooldown', key:step.plant, title:'等按钮冷却结束', detail:'进度条填满后可用' };
      return { ...common, kind:'select', key:step.plant, title:`先点${names[step.plant]}`, detail:`${costs[step.plant]} 能量珠 · 再点封面空位` };
    }
    return null;
  }
  function create(container) {
    const root = document.createElement('aside'); root.className = 'native-guide';
    const title = document.createElement('strong'), body = document.createElement('p'), hint = document.createElement('p'), toggle = document.createElement('button');
    title.className = 'native-guide-title'; body.className = 'native-guide-body'; hint.className = 'native-guide-hint'; hint.setAttribute('role','status');
    let completed = false, lastFrame = null, lastStep = null;
    function summary() {
      if (lastStep) title.textContent = root.classList.contains('collapsed') && lastFrame.state === 2 && lastFrame.tool !== 'shovel' ? quickTip : lastStep.title;
    }
    function expand(value) {
      root.classList.toggle('collapsed',!value); toggle.textContent = value?'跳过指引':'操作提示';
      toggle.setAttribute('aria-expanded',String(value)); summary();
    }
    toggle.type = 'button'; expand(!dismissedInPage);
    toggle.onclick = () => { const opening = root.classList.contains('collapsed'); if (!opening) dismissedInPage = true; expand(opening); };
    const strip = document.createElement('ol'); strip.className = 'native-guide-steps'; strip.setAttribute('aria-label','入门步骤');
    const stages = [['sunflower','种潮灯',sprite('sunflower')], ['peashooter','种水弹',sprite('peashooter')]];
    stages.forEach(([id, text, path], index) => {
      const item = document.createElement('li'), img = document.createElement('img'), label = document.createElement('span');
      item.dataset.step = id; img.src = chrome.runtime.getURL('pvz/assets/' + path); img.alt = ''; label.textContent = `${index+1}. ${text}`;
      item.append(img,label); strip.append(item);
    });
    root.append(title, toggle, strip, body, hint); container.prepend(root);
    return { expand, get expanded() { return !root.classList.contains('collapsed'); }, update(frame) {
      let step = describe(frame);
      if (frame.state === 2 && step.id === 'defend' && !completed) {
        completed = true; dismissedInPage = true; expand(false);
      }
      if (completed && frame.state === 2 && frame.tool !== 'shovel') step = { ...done, hint:step.hint };
      lastFrame = frame; lastStep = step; root.dataset.step = step.id; root.dataset.coached = String(['ready','sunflower','peashooter'].includes(step.id));
      summary(); body.textContent = step.body; hint.textContent = step.hint; hint.hidden = !step.hint;
      const current = stages.findIndex(s => s[0] === step.id);
      [...strip.children].forEach((item,i) => { item.dataset.active = i === current; item.dataset.done = (current >= 0 && i < current) || step.id === 'defend' || step.id === 'won'; if (i === current) item.setAttribute('aria-current','step'); else item.removeAttribute('aria-current'); });
      return step;
    } };
  }
  globalThis.BiliMashGuide = Object.freeze({ describe, action, create });
})();
