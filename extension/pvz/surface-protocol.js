// Plain data only. Shared by the authenticated relay and the page renderer.
(() => {
  'use strict';
  const controlHeight = 88;
  const sunId = id => Number.isInteger(id) && id >= 1 && id <= 1000000;
  const integer = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
  const number = (n, min, max) => Number.isFinite(n) && n >= min && n <= max;
  const localImage = path => typeof path === 'string' && path.length <= 160 && !path.includes('..') && /^(?:(?:plants|zombies)\/[A-Za-z0-9_/-]+|car|bullet|bullet_hit)\.(?:png|gif)$/.test(path);
  function input(value) { return value && integer(value.row, 1, 5) && integer(value.col, 1, 9) ? { row: value.row, col: value.col } : null; }
  function frame(value) {
    if (!value || ![0, 2, 4, 5].includes(value.state) || !integer(value.sun, 0, 1000000) || !['', 'sunflower', 'peashooter', 'wallnut', 'repeater', 'cherrybomb', 'gatlingpea', 'chomper'].includes(value.selected) || !integer(value.wave, 0, 3) || !integer(value.spawned, 0, 35) || !integer(value.remaining, 0, 35)) return null;
    if (!Array.isArray(value.draws) || value.draws.length > 200 || !Array.isArray(value.occupied) || value.occupied.length > 45 || !Array.isArray(value.danger) || value.danger.length > 5) return null;
    const lostRows = value.lostRows ?? [];
    if (!Array.isArray(lostRows) || lostRows.length > 5 || new Set(lostRows).size !== lostRows.length || lostRows.some(row => !integer(row,1,5))) return null;
    const web=value.web ?? {recycled:0,rescuedRows:[]};
    const supplyRemaining=web?.supplyRemaining??0;if(!integer(supplyRemaining,0,30000))return null;
    if(!web || !integer(web.recycled,0,5) || !Array.isArray(web.rescuedRows) || web.rescuedRows.length>2 || new Set(web.rescuedRows).size!==web.rescuedRows.length || web.rescuedRows.some(row=>!integer(row,1,5)))return null;
    const draws = [];
    for (const d of value.draws) {
      if (!d || !integer(d.row, 1, 5) || !localImage(d.path) || !number(d.x, -2000, 3000) || !number(d.y, -2000, 3000) || !number(d.w, 1, 1024) || !number(d.h, 1, 1024) || !number(d.alpha, 0, 1) || !['plant', 'zombie', 'car', 'bullet'].includes(d.kind)) return null;
      draws.push({ row: d.row, path: d.path, x: d.x, y: d.y, w: d.w, h: d.h, alpha: d.alpha, kind: d.kind, armored: d.armored === true });
    }
    const plants = ['', 'sunflower', 'peashooter', 'wallnut', 'repeater', 'cherrybomb', 'gatlingpea', 'chomper'];
    const occupied = value.occupied.map(v => input(v) && plants.includes(v.section ?? '') && (v.plantKey == null || integer(v.plantKey,1,1000000)) ? { ...input(v), section: v.section ?? '', ...(v.plantKey == null ? {} : {plantKey:v.plantKey}) } : null);
    const tool = value.tool ?? 'plant'; if (!['plant','shovel'].includes(tool)) return null;
    if (occupied.some(v => !v) || value.danger.some(row => !integer(row, 1, 5))) return null;
    const sourceSuns = value.suns ?? [], earned = value.earned ?? 0, notice = value.notice ?? '', noticePlant = value.noticePlant ?? '';
    if (!Array.isArray(sourceSuns) || sourceSuns.length > 128 || !integer(earned, 0, 1000000) || !['', 'funds', 'cooldown', 'start'].includes(notice) || !plants.includes(noticePlant)) return null;
    if ((notice === 'funds' || notice === 'cooldown') && !noticePlant) return null;
    const suns = [], ids = new Set();
    for (const s of sourceSuns) {
      if (!s || !sunId(s.id) || ids.has(s.id) || !number(s.age, 0, 10000) || (s.collectedAge != null && !number(s.collectedAge, 0, 600)) || (s.kind === 'sky' ? s.row !== 0 || s.col !== 0 : s.kind !== 'plant' || !input(s))) return null;
      if(s.source!==undefined&&(s.source!=='banner'||s.kind!=='sky'))return null;
      ids.add(s.id); suns.push({ id: s.id, row: s.row, col: s.col, kind: s.kind,...(s.source?{source:s.source}:{}), age: s.age, collectedAge:s.collectedAge ?? null });
    }
    const sourceControls = value.controls ?? [], controls = [], keys = new Set();
    if (!Array.isArray(sourceControls) || sourceControls.length > 9) return null;
    for (const c of sourceControls) {
      if (!c || !['start', 'sun', 'sunflower', 'peashooter', 'wallnut', 'repeater', 'cherrybomb', 'gatlingpea', 'chomper'].includes(c.key) || keys.has(c.key) || typeof c.ready !== 'boolean' || !number(c.x, 0, 900) || !number(c.y, 0, controlHeight) || !number(c.w, 1, 900) || !number(c.h, 1, controlHeight) || c.x + c.w > 900 || c.y + c.h > controlHeight) return null;
      keys.add(c.key); controls.push({ key:c.key, x:c.x, y:c.y, w:c.w, h:c.h, ready:c.ready });
    }
    const pageEvents=value.events===undefined?undefined:events(value.events);if(pageEvents===null)return null;
    return { ...(pageEvents===undefined?{}:{events:pageEvents}), web:{recycled:web.recycled,rescuedRows:web.rescuedRows.slice(),supplyRemaining}, lostRows: lostRows.slice(), tool, state: value.state, sun: value.sun, selected: value.selected, wave: value.wave, spawned: value.spawned, remaining: value.remaining, draws, occupied, suns, earned, notice, noticePlant, controls, danger: [...new Set(value.danger)] };
  }
  function eventAction(v){return v&&integer(v.id,1,2)&&['rescue','trap'].includes(v.action)?{id:v.id,action:v.action}:null;}
  function eventView(v){
    if(!v||!['banner','button','visible'].every(k=>typeof v[k]==='boolean'))return null;
    const invalid=v.invalid??[];if(!Array.isArray(invalid)||invalid.length>2||new Set(invalid).size!==invalid.length||invalid.some(k=>!['banner','button'].includes(k)))return null;
    return {banner:v.banner,button:v.button,visible:v.visible,...(invalid.length?{invalid:invalid.slice()}:{})};
  }
  function events(v){
    if(!v||!Array.isArray(v.items)||v.items.length>2||!v.task||!integer(v.task.row,1,5)||!['pending','saved','lost'].includes(v.task.state))return null;
    const ids=new Set(),kinds=new Set(),items=[];
    for(const e of v.items){
      if(!e||!integer(e.id,1,2)||ids.has(e.id)||!['banner','button'].includes(e.kind)||kinds.has(e.kind)||!['raiding','occupied','rescued','escaped','cancelled'].includes(e.status)||!number(e.progress,0,1)||!integer(e.hp,0,10)||!['none','arming','ready','spent'].includes(e.trap)||typeof e.free!=='boolean')return null;
      if((e.status==='rescued')!==(e.hp===0))return null;
      ids.add(e.id);kinds.add(e.kind);items.push({id:e.id,kind:e.kind,status:e.status,progress:e.progress,hp:e.hp,trap:e.trap,free:e.free});
    }
    let support=null;if(v.support!=null){const s=v.support;if(!integer(s.from,1,5)||!integer(s.to,1,5)||Math.abs(s.from-s.to)!==1||!integer(s.serial,1,3))return null;support={from:s.from,to:s.to,serial:s.serial};}
    return {items,support,task:{row:v.task.row,state:v.task.state}};
  }
  function audioAction(v){
    if(!v||!['state','music','sound','preview','music-volume','sound-volume'].includes(v.control))return null;
    if(v.control.endsWith('-volume'))return integer(v.value,0,100)?{control:v.control,value:v.value}:null;
    return v.value===undefined?{control:v.control}:null;
  }
  function audioState(v){
    if(!v||!integer(v.musicVolume,0,100)||!integer(v.soundVolume,0,100))return null;
    const out={musicVolume:v.musicVolume,soundVolume:v.soundVolume};
    for(const k of ['musicEnabled','soundEnabled','musicFailed','soundFailed','previewDisabled']){if(typeof v[k]!=='boolean')return null;out[k]=v[k];}return out;
  }
  globalThis.BiliMashSurfaceProtocol = Object.freeze({ input, frame, localImage, controlHeight, sunId, audioAction, audioState, eventAction,eventView,events });
})();
