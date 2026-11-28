// Local registry for the original Reef Defense artwork.
(() => {
  'use strict';
  const required = new Set(['sun.gif', allImg.bullet, allImg.bulletHit, allImg.sunback, allImg.car]);
  function collect(value) {
    if (typeof value === 'string') { required.add(value); return; }
    if (value.path) {
      for (let i = 0; i < value.len; i++) required.add(value.path.replace('*', String(i).padStart(2, '0')));
    } else Object.values(value).forEach(collect);
  }
  for (const name of ['sunflower', 'peashooter', 'wallnut', 'repeater', 'cherrybomb', 'gatlingpea', 'chomper']) {
    collect(allImg.plants[name]); collect(allImg.plantsCard[name]);
  }
  collect(allImg.zombies); collect(allImg.loading);
  const entries = new Map([...required].map(path => [path, { path, required: true, state: 'pending', image: null }]));
  entries.set(allImg.bg, { path: allImg.bg, required: false, state: 'pending', image: null });
  const base = new URL('./assets/', document.baseURI);
  let pending = null, disposed = false;
  function url(path) {
    if (!entries.has(path) || !/^[\w/-]+\.(png|gif|jpg)$/i.test(path)) throw new Error('Unregistered local asset: ' + path);
    return new URL(path, base).href;
  }
  function report() {
    const all = [...entries.values()];
    return {
      ok: !disposed && all.filter(e => e.required).every(e => e.state === 'loaded'),
      total: all.length, loaded: all.filter(e => e.state === 'loaded').length,
      failures: all.filter(e => e.state === 'failed').map(e => ({ path: e.path, required: e.required, reason: e.reason }))
    };
  }
  function loadOne(entry) {
    if (entry.state === 'loaded') return Promise.resolve();
    return new Promise(resolve => {
      const image = new Image(); let settled = false;
      entry.state = 'loading'; entry.image = image;
      const finish = reason => {
        if (settled) return;
        settled = true; clearTimeout(timer); image.onload = image.onerror = null; entry.cancel = null;
        entry.state = reason ? 'failed' : 'loaded'; entry.reason = reason || null;
        resolve();
      };
      const timer = setTimeout(() => finish('加载超时（10 秒）'), 10000);
      entry.cancel = () => finish('加载已取消');
      image.onerror = () => finish('文件缺失或无法解码');
      image.onload = async () => {
        try {
          await image.decode();
          finish(image.naturalWidth > 0 && image.naturalHeight > 0 ? null : '图片尺寸无效');
        } catch { finish('图片解码失败'); }
      };
      image.src = url(entry.path);
    });
  }
  function load(onProgress = () => {}) {
    if (pending) return pending;
    if (disposed) return Promise.resolve(report());
    pending = Promise.all([...entries.values()].map(entry => loadOne(entry).then(() => onProgress(report()))))
      .then(() => report()).finally(() => { pending = null; });
    return pending;
  }
  function image(path) {
    url(path); // Keep every caller inside the explicit local manifest.
    const entry = entries.get(path);
    return entry.state === 'loaded' ? entry.image : null;
  }
  function dispose() {
    disposed = true;
    for (const entry of entries.values()) entry.cancel?.();
  }
  window.BiliMashAssets = Object.freeze({ load, image, url, report, dispose });
})();
