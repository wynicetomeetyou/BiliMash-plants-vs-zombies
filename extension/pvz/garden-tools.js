// The original engine still owns planting, combat and removal from its array.
(() => {
  'use strict';
  const identities = new WeakMap(); let sequence = 0, selectedTool = 'plant';
  const valid = (n,max) => Number.isInteger(n) && n > 0 && n <= max;
  function identity(plant) { if (!identities.has(plant)) identities.set(plant, ++sequence); return identities.get(plant); }
  function select(main, tool) {
    if (!main?.game || main.game.state !== main.game.state_RUNNING || !['plant','shovel'].includes(tool)) return false;
    selectedTool = tool;
    if (tool === 'shovel') main.game.cancelSelection();
    return true;
  }
  function remove(main, input) {
    if (!main?.game || main.game.state !== main.game.state_RUNNING || selectedTool !== 'shovel' || !input || !valid(input.row,5) || !valid(input.col,9) || !valid(input.plantKey,1000000)) return false;
    const plant = main.plants.find(p => !p.isDel && p.row === input.row && p.col === input.col && identity(p) === input.plantKey);
    if (!plant) return false;
    plant.clearSunTimer(); plant.isDel = true; plant.bullets.length = 0; plant.hitEffects.length = 0;
    // drawImage() performs the usual array removal and releases eating zombies.
    selectedTool = 'plant'; main.game.cancelSelection();
    return true;
  }
  globalThis.BiliMashGardenTools = Object.freeze({ identity, select, remove, tool:() => selectedTool });
})();
