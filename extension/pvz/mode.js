/* BiliMash ruleset; combat uses the upstream classes and loop. */
window.BiliMashMode = Object.freeze({
  levelId: new URLSearchParams(location.search).get('level') === 'challenge' ? 'challenge' : 'basic',
  rows: 5, columns: 9, zombies: new URLSearchParams(location.search).get('level') === 'challenge' ? BiliMashLevels.challenge.spawns.length : BiliMashLevels.basic.spawns.length, width: 900, height: 600,
  grid: Object.freeze({ x: 160, y: 90, width: 80, height: 90 }),
  waves: Object.freeze(['normal', 'conehead']),
  // Set to 'lawn' to draw the packaged background; BiliMash defaults to transparent.
  background: 'transparent'
});
