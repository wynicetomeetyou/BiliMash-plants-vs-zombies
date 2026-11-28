/* by：弦云孤赫——David Yang
** github - https://github.com/yangyunhe369
*/
/**
 * 游戏运行主函数
 */
class Main {
  constructor () {
    let m = {
      allSunVal: 200,                           // 能量珠总数量
      loading: null,                            // loading 动画对象
      sunnum: null,                             // 能量珠实例对象
      cars: [],                                 // 实例化应急艇对象数组
      cars_info: {                              // 初始化参数
        x: 170,                                 // x 轴坐标
        y: 102,                                 // y 轴坐标
        position: [
          {row: 1},
          {row: 2},
          {row: 3},
          {row: 4},
          {row: 5},
        ],                                 
      },
      cards: [],                                // 实例化装置卡片对象数组
      cards_info: {                             // 初始化参数
        x: 0,                                   // x 轴坐标
        y: 0,                                   // y 轴坐标
        position: [
          {name: 'sunflower', row: 1, sun_val: 50, timer_spacing: 5 * 1000},
          {name: 'wallnut', row: 2, sun_val: 50, timer_spacing: 12 * 1000},
          {name: 'peashooter', row: 3, sun_val: 100, timer_spacing: 7 * 1000},
          {name: 'repeater', row: 4, sun_val: 150, timer_spacing: 10 * 1000},
          {name: 'gatlingpea', row: 5, sun_val: 200, timer_spacing: 15 * 1000},
          {name: 'chomper', row: 6, sun_val: 200, timer_spacing: 15 * 1000},
          {name: 'cherrybomb', row: 7, sun_val: 250, timer_spacing: 25 * 1000},
        ]
      },
      plants: [],                               // 实例化装置对象数组
      zombies: [],                              // 实例化潜航器对象数组
      plants_info: {                            // 初始化参数
        type: 'plant',                          // 角色类型
        x: 250,                                 // 初始 x 轴坐标，递增量 80
        y: 92,                                  // 初始 y 轴坐标，递增量 100
        position: [                             // section：装置类别，row：横行坐标（最大值为 5），col：竖列坐标（最大值为 9）
          // 设置初始数据：{section: 'sunflower', row: 1, col: 1},
        ]
      },
      zombies_info: {                           // 初始化参数
        type: 'zombie',                         // 角色类型
        x: 170,                                 // x轴坐标
        y: 15,                                  // y轴坐标
        position: [                             // section：潜航器类别，row：横行坐标（最大值为 5），col：竖列坐标（最大值为 13）
          // 设置初始数据：{section: 'zombie', row: 1, col: 1},
        ]
      },
      zombies_idx: 0,                            // 随机生成潜航器 idx
      zombies_row: 0,                            // 随机生成潜航器的行坐标
      zombies_iMax: 50,                          // 随机生成潜航器数量上限
      sunTimer: null,                            // 全局定时器，用于控制全局定时生成能量珠
      sunTimer_difference: 20,                   // 定时生成能量珠时间差值（单位：秒）
      zombieTimer: null,                         // 全局定时器，用于控制全局定时生成潜航器
      zombieTimer_difference: 12,                // 定时生成潜航器时间差值（单位：秒）
      game: null,                                // 游戏引擎对象
      fps: 60,
    }
    Object.assign(this, m)
    this.mode = window.BiliMashMode
    this.level = window.BiliMashLevels[this.mode.levelId]
    this.challengeTicks = 0
    this.cartsUsed = new Set()
    this.lostRows = new Set()
    this.pending = new Set()
    this.zombies_iMax = this.mode.zombies
    this.currentWave = 0
    this.cars_info.x = 80
    this.cars_info.y = this.mode.grid.y + this.mode.grid.height - 60
    this.cards_info.y = 16
    this.cards_info.position = this.cards_info.position
      .filter(card => ['sunflower', 'peashooter', 'wallnut', 'repeater', 'cherrybomb', 'gatlingpea', 'chomper'].includes(card.name))
      .sort((a, b) => ['sunflower', 'peashooter', 'wallnut', 'repeater', 'cherrybomb', 'gatlingpea', 'chomper'].indexOf(a.name) - ['sunflower', 'peashooter', 'wallnut', 'repeater', 'cherrybomb', 'gatlingpea', 'chomper'].indexOf(b.name))
      .map((card, index) => ({ ...card, row: index + 1 }))
    this.plants_info.x = this.mode.grid.x + 10
    this.plants_info.y = this.mode.grid.y + 15
    this.zombies_info.y = this.plants_info.y - 77

  }
  // 设置随机生成潜航器信息
  setZombiesInfo () {
    this.zombies_info.position = this.level.spawns.map(spawn => ({ ...spawn, section: 'zombie', col: 11 }))
  }
  // Advance on the same ticks as movement/combat: throttling cannot fast-forward
  // the spawn table while the battlefield is frozen in a background tab.
  tickChallenge () {
    if (this.level.timing !== 'timeline' || this.game.state !== this.game.state_RUNNING) return
    const elapsed = ++this.challengeTicks * 1000 / this.fps
    while (this.zombies_idx < this.spawnQueue.length && this.level.spawns[this.zombies_idx].atMs <= elapsed) {
      const zombie = this.spawnQueue[this.zombies_idx++]
      if (this.currentWave !== zombie.wave) window.BiliMashPresentation?.phase(zombie.wave, this.level.phases[zombie.wave - 1].title)
      this.currentWave = zombie.wave
      if (!zombie.retired) zombie.state = zombie.state_RUN
    }
  }
  // 清除全局定时器
  clearTiemr () {
    let self = this
    window.BiliMashSurface?.clearSuns()
    for (const timer of self.pending) clearTimeout(timer)
    self.pending.clear()
    self.cards.forEach(card => card.clearTimers())
    document.getAnimations().forEach(animation => animation.cancel())
    document.querySelectorAll('.sun-img:not(.systemSun)').forEach(sun => sun.remove())
    // 清除全局能量珠生成定时器
    clearInterval(self.sunTimer)
    // 清除全局潜航器生成定时器
    clearInterval(self.zombieTimer)
    // 清除潮灯的能量珠生成定时器
    for (let plant of self.plants) {
      if (plant.section === 'sunflower') {
        plant.clearSunTimer()
      }
    }
  }
  // Own delayed effects so a finished round cannot keep producing sun or damage.
  schedule (callback, delay) {
    const timer = setTimeout(() => {
      this.pending.delete(timer)
      if (this.game.state === this.game.state_RUNNING) callback()
    }, delay)
    this.pending.add(timer)
    return timer
  }
  // 设置全局能量珠、潜航器生成定时器
  setTimer () {
    let self = this,
        zombies = self.zombies
    clearInterval(self.sunTimer)
    clearInterval(self.zombieTimer)
    // 设置全局能量珠定时器
    self.sunTimer = setInterval(function () {
      if (window.BiliMashSurface?.sunSpawned(0, 0)) return
      // 生成全局能量珠动画
      let left = parseInt(window.getComputedStyle(document.getElementsByClassName('systemSun')[0],null).left), // 获取当前元素left值
          top = '-100px',
          keyframes1 = [
            { transform: 'translate(0,0)', opacity: 0 },
            { offset: .5,transform: 'translate(0,300px)', opacity: 1 },
            { offset: .75,transform: 'translate(0,300px)', opacity: 1 },
            { offset: 1,transform: 'translate(-'+ (left - 110) +'px,50px)',opacity: 0 }
          ]
      document.getElementsByClassName('systemSun')[0].animate(keyframes1,keyframesOptions)
      self.schedule(function () {
        // 增加能量珠数量
        self.sunnum.changeSunNum()
        // 重新设置系统能量珠定位
        document.getElementsByClassName('systemSun')[0].style.left = Math.floor(Math.random() * 200 + 300) + 'px'
        document.getElementsByClassName('systemSun')[0].style.top = '-100px'
      }, 2700)
    }, 1000 * self.sunTimer_difference)
    // The challenge uses the same game tick, while basic keeps its original timer.
    if (self.level.timing === 'timeline') return
    // 设置生成潜航器定时器
    self.zombieTimer = setInterval(function () {
      if (self.zombies_idx >= self.spawnQueue.length) {
        return clearInterval(self.zombieTimer)
      }
      const zombie = self.spawnQueue[self.zombies_idx]
      // The second finite wave waits for all bodies from the first to finish.
      // Unspawned objects remain registered, so wave one can never win early.
      if (zombie.wave > 1 && self.spawnQueue.some(item => item.wave < zombie.wave && !item.isDel)) return
      self.currentWave = zombie.wave
      window.BiliMashPresentation?.phase(zombie.wave, self.level.phases[zombie.wave - 1].title)
      if (!zombie.retired) zombie.state = zombie.state_RUN
      self.zombies_idx++
    }, 1000 * self.zombieTimer_difference)
  }
  // 创建应急艇对象初始化数组
  setCars (cars_info) {
    let self = this
    for (let car of cars_info.position) {
      let info = {
        x: cars_info.x,
        y: cars_info.y + self.mode.grid.height * (car.row - 1),
        row: car.row,
      }
      self.cars.push(Car.new(info))
    }
  }
  // 创建卡片对象初始化数组
  setCards (cards_info) {
    let self = this
    for (let card of cards_info.position) {
      /**
       * 卡片初始化信息
       * name: 卡片名称
       * row: 卡片行坐标
       * sun_val: 能量珠消耗数量
       * timer_spacing: 卡片冷却时间
       * y: y 轴坐标
       */
      let info = {
        name: card.name,
        row: card.row,
        sun_val: card.sun_val,
        timer_spacing: card.timer_spacing,
        y: 8,
      }
      const instance = Card.new(info)
      instance.x = -104 + 104 * (card.row - 1)
      self.cards.push(instance)
    }
  }
  // 创建初始信息包含角色
  setRoles (roles_info) {
    let self = this,
        type = roles_info.type
    // 根据坐标创建对应角色坐标数组
    for (let role of roles_info.position) {
      /**
       * 角色初始化信息
       * type: 角色类型
       * x: x 轴坐标
       * y: y 轴坐标
       * col: 列坐标
       * row: 行坐标
       */
      let info = {
        type: roles_info.type,
        section: role.section,
        x: roles_info.x + self.mode.grid.width * (role.col - 1),
        y: roles_info.y + self.mode.grid.height * (role.row - 1),
        col: role.col,
        row: role.row,
        variant: role.variant,
        wave: role.wave,
      }
      // 由角色坐标数组创建对应角色
      if (type === 'plant') {
        self.plants.push(Plant.new(info))
      } else if (type === 'zombie') {
        self.zombies.push(Zombie.new(info))
      }
    }

  }
  // 游戏启动程序
  start () {
    let self = this
    // 创建 loading 对象，绘制 loading 画面
    self.loading = Animation.new({type: 'loading'}, 'write', 55)
    // 创建 能量珠 实例对象
    self.sunnum = SunNum.new()
    self.sunnum.x = 250
    // 生成潜航器数组信息
    self.setZombiesInfo()
    // 创建 应急艇 实例对象数组，可清除一整行潜航器
    self.setCars(self.cars_info)
    // 创建 卡片 实例对象数组，左上角可放置装置卡片
    self.setCards(self.cards_info)
    // 创建 装置 实例对象数组，绘制装置
    self.setRoles(self.plants_info)
    // 创建 潜航器 实例对象数组，绘制潜航器
    self.setRoles(self.zombies_info)
    // Spawn identity stays stable while dead objects are removed from zombies.
    self.spawnQueue = self.zombies.slice()
    // 创建游戏引擎类
    self.game = Game.new()
  }
}
window._main = new Main()
// bootstrap.js waits for the local asset cache before starting the engine.
