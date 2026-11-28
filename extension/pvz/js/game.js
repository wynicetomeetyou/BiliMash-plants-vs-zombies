/* by：弦云孤赫——David Yang
** github - https://github.com/yangyunhe369
*/
/**
 * 游戏引擎函数
 */
class Game {
  constructor () {
    let g = {
      actions: {},                                                  // 注册按键操作
      keydowns: {},                                                 // 按键事件对象
      cardSunVal: null,                                             // 当前选中装置卡片index以及需消耗能量珠值
      cardSection: '',                                              // 绘制随鼠标移动装置类别
      canDrawMousePlant: false,                                     // 能否绘制随鼠标移动装置
      canLayUp: false,                                              // 能否放置装置
      mousePlant: null,                                             // 鼠标绘制装置对象
      mouseX: 0,                                                    // 鼠标 x 轴坐标
      mouseY: 0,                                                    // 鼠标 y 轴坐标
      mouseRow: 0,                                                  // 鼠标移动至可部署装置区域的行坐标
      mouseCol: 0,                                                  // 鼠标移动至可部署装置区域的列坐标
      state: 0,                                                     // 游戏状态值，初始默认为 0
      state_LOADING: 0,                                             // 准备阶段
      state_START: 1,                                               // 开始游戏
      state_RUNNING: 2,                                             // 游戏开始运行
      state_STOP: 3,                                                // 暂停游戏
      state_PLANTWON: 4,                                            // 游戏结束，玩家胜利
      state_ZOMBIEWON: 5,                                           // 游戏结束，潜航器胜利
      canvas: document.getElementById("canvas"),                    // canvas元素
      context: document.getElementById("canvas").getContext("2d"),  // canvas画布
      timer: null,                                                  // 轮询定时器
      fps: window._main.fps,                                        // 动画帧数
    }
    Object.assign(this, g)
    this.backgroundMode = window._main.mode.background
  }
  // 创建，并初始化当前对象
  static new () {
    let g = new this()
    g.init()
    return g
  }
  // 清除当前游戏定时器
  clearGameTimer () {
    let g = this
    clearInterval(g.timer)
  }
  // The lawn is optional in every game state. Sprites keep their own opacity.
  drawBg () {
    const cxt = this.context, mode = window._main.mode, grid = mode.grid
    if (this.backgroundMode === 'lawn') {
      const lawn = imageFromPath(allImg.bg)
      if (lawn) cxt.drawImage(lawn, 0, 0, mode.width, mode.height)
    }
    cxt.save()
    cxt.fillStyle = 'rgba(255,255,255,.45)'
    cxt.strokeStyle = 'rgba(0,47,167,.18)'
    cxt.lineWidth = 1
    for (let row = 0; row < mode.rows; row++) {
      const y = grid.y + row * grid.height
      for (let col = 0; col < mode.columns; col++) {
        const x = grid.x + col * grid.width
        cxt.fillRect(x, y, grid.width, grid.height)
        cxt.strokeRect(x, y, grid.width, grid.height)
      }
      cxt.save(); cxt.fillStyle = '#002fa7'; cxt.font = '18px Arial'
      cxt.fillText(String(row + 1), 56, y + grid.height / 2); cxt.restore()
    }
    cxt.strokeStyle = '#bc2434'
    cxt.beginPath(); cxt.moveTo(50, grid.y); cxt.lineTo(50, grid.y + mode.rows * grid.height); cxt.stroke()
    cxt.restore()
    window._main.sunnum.draw(cxt)
  }
  // 绘制小汽车
  drawCars () {
    let g = this,
        cxt = g.context,
        cars = window._main.cars                    // 小汽车对象
    // 绘制装置卡片
    for (let i = cars.length - 1; i >= 0; i--) {
      const car = cars[i]
      if (car.x > window._main.mode.width + car.w) cars.splice(i, 1)
      else car.draw(g, cxt)
    }
  }
  // 绘制装置卡片
  drawCards () {
    let g = this,
        cxt = g.context,
        cards = window._main.cards                  // 装置卡片对象
    // 绘制装置卡片
    for (let card of cards) {
      card.draw(cxt)
    }
  }
  // Finish once. All delayed production, cooldown and combat effects stop here.
  finish (state) {
    if (this.state !== this.state_RUNNING) return
    this.state = state
    this.cancelSelection()
    window._main.clearTiemr()
    this.clearGameTimer()
    const result = document.getElementById('round-result')
    result.hidden = false
    const won = state === this.state_PLANTWON, main = window._main
    result.textContent = won ? `守住 ${main.mode.rows-main.lostRows.size} 条推荐！` : '所有推荐均已失守。'
    window.BiliMashPresentation?.finish(won, { row: this.breachedRow,
      survivors: main.mode.rows-main.lostRows.size, kills: main.spawnQueue.filter(z => z.isDel && !z.retired).length, cartsUsed: main.cartsUsed.size, levelTitle: main.level.title })
  }
  drawLoading () { this.drawBg() }
  // 绘制所有子弹的函数
  drawBullets (plants) {
    let g = this,
        context = g.context,
        canvas_w = g.canvas.width + 60
    for (let item of plants) {
      item.bullets.forEach(function (bullet, idx, arr) {
        // 绘制子弹
        bullet.draw(g, context)
        // 移除超出射程的子弹
        if (bullet.x >= canvas_w) {
          arr.splice(idx, 1)
        }
      })
    }
  }
  // 绘制角色血量
  drawBlood (role) {
    let g = this,
        cxt = g.context,
        x = role.x,
        y = role.y
    cxt.fillStyle = 'red'
    cxt.font = '18px Microsoft YaHei'
    if (role.type === 'plant') {
      cxt.fillText(role.life, x + 30, y - 10)
    } else if (role.type === 'zombie') {
      cxt.fillText(role.life, x + 85, y + 10)
    }
  }
  // Reuse the original Plant/Zombie attack and animation methods.
  updateImage (plants, zombies) {
    if (this.state !== this.state_RUNNING) return
    for (const plant of plants) {
      if (!plant.isDel) { plant.canAttack(); plant.update(this) }
    }
    for (const zombie of zombies) {
      if (zombie.isDel || zombie.state === zombie.state_IDLE) continue
      if (zombie.life > 0 && zombie.x < 50) {
        const main = window._main
        if (main.lostRows.has(zombie.row)) continue
        this.breachedRow = zombie.row
        main.lostRows.add(zombie.row)
        window.BiliMashPvZ?.zombieBreached(zombie)
        // Retire this lane, including its future spawns. Retirement is not a kill.
        for (const z of main.spawnQueue) if (z.row === zombie.row && !z.isDel) { z.retired = true; z.isDel = true }
        for (const p of plants) if (p.row === zombie.row) { p.isDel = true; p.clearSunTimer(); p.bullets.length = 0; p.hitEffects.length = 0 }
        main.cars = main.cars.filter(car => car.row !== zombie.row)
        window.BiliMashSurface?.clearRow(zombie.row)
        if (main.lostRows.size === main.mode.rows) { this.finish(this.state_ZOMBIEWON); return }
        continue
      }
      zombie.canAttack()
      zombie.update(this)
    }
  }
  drawImage (plants, zombies) {
    const removed = []
    for (let i = plants.length - 1; i >= 0; i--) {
      if (plants[i].isDel) removed.push(...plants.splice(i, 1))
      else plants[i].draw(this.context)
    }
    for (let i = zombies.length - 1; i >= 0; i--) {
      const zombie = zombies[i]
      if (zombie.isDel) {
        if (!zombie.retired) window.BiliMashPvZ?.zombieDefeated(zombie)
        zombies.splice(i, 1)
        continue
      }
      if (zombie.state !== zombie.state_IDLE) zombie.draw(this.context)
      for (const plant of removed) {
        if (zombie.attackPlantID === plant.id) {
          zombie.canMove = true
          if (zombie.life > 2) zombie.changeAnimation('run')
        }
      }
    }
    // Unspawned zombies remain in the array, so an early kill cannot win the round.
    if (zombies.length === 0) this.finish(this.state_PLANTWON)
  }
  // 检测当前鼠标移动坐标，并处理相关事件
  getMousePos () {
    let g = this,
        _main = window._main,
        cxt = g.context,
        cards = _main.cards,
        x = g.mouseX,
        y = g.mouseY
    // 鼠标移动绘制装置
    if (g.canDrawMousePlant) {
      g.mousePlantCallback(x, y)
    }
  }
  // 鼠标移动绘制装置
  mousePlantCallback (x, y) {
    let g = this,
        _main = window._main,
        cxt = g.context,
        row = Math.floor((y - _main.mode.grid.y) / _main.mode.grid.height) + 1,               // 定义行坐标
        col = Math.floor((x - _main.mode.grid.x) / _main.mode.grid.width) + 1                // 定义列坐标
    // 绘制装置信息
    let plant_info = {
          type: 'plant',
          section: g.cardSection,
          x: _main.plants_info.x + _main.mode.grid.width * (col - 1),
          y: _main.plants_info.y + _main.mode.grid.height * (row - 1),
          row: row,
          col: col,
        }
    g.mouseRow = row
    g.mouseCol = col
    // 判断是否在可部署区域
    if (row >= 1 && row <= _main.mode.rows && col >= 1 && col <= _main.mode.columns && !_main.lostRows.has(row)) {
      g.canLayUp = true
      // 判断当前位置是否可放置装置
      for (let plant of _main.plants) {
        if (row === plant.row && col === plant.col) {
          g.canLayUp = false
        }
      }
    } else {
      g.canLayUp = false
    }
    // 绘制随鼠标移动装置函数
    if (g.canDrawMousePlant) {
      g.drawMousePlant(plant_info)
    }
  }
  // Reuse one sprite preview instead of constructing a new animation each frame.
  drawMousePlant (plant_info) {
    if (!this.mouseInside || !this.mousePlant) return
    const plant = this.mousePlant
    plant.x = this.canLayUp ? plant_info.x + (plant.section === 'wallnut' ? 15 : 0) : this.mouseX - 35
    plant.y = this.canLayUp ? plant_info.y : this.mouseY - 40
    plant.isHurt = true
    plant.update(this)
    plant.draw(this.context)
  }
  // 注册事件
  registerAction (key, callback) {
    this.actions[key] = callback
  }
  // Keep the upstream interval-based update/draw loop and role methods.
  setTimer (_main) {
    _main.tickChallenge()
    this.context.clearRect(0, 0, this.canvas.width, this.canvas.height)
    this.drawBg()
    // Each lane's original cart gets the first chance to intercept, before loss.
    this.drawCars()
    if (this.state !== this.state_LOADING) this.drawCards()
    if (this.state === this.state_RUNNING) {
      this.updateImage(_main.plants, _main.zombies)
      if (this.state === this.state_RUNNING) this.drawImage(_main.plants, _main.zombies)
      this.drawBullets(_main.plants)
      this.getMousePos()
    }
    const status = document.getElementById('round-status')
    const text = `第 ${_main.currentWave || 1}/${_main.level.phases.length} 轮 · 已出场 ${_main.zombies_idx}/${_main.zombies_iMax} · 剩余 ${_main.zombies.length} 只`
    if (status.textContent !== text) status.textContent = text
    if (this.state === this.state_RUNNING) window.BiliMashPresentation?.danger([...new Set(_main.zombies.filter(z => z.state !== z.state_IDLE && !z.isDel && z.life > 0 && z.x < 350).map(z => z.row))].sort())
  }
  cancelSelection () {
    this.canDrawMousePlant = this.canLayUp = false
    this.mousePlant = this.cardSunVal = null
    document.querySelectorAll('.cards-item').forEach(card => card.setAttribute('aria-pressed', 'false'))
  }
  // Client coordinates and the current rect cover scaling, scrolling and resizing.
  readPointer (event) {
    const rect = this.canvas.getBoundingClientRect()
    this.mouseX = (event.clientX - rect.left) * this.canvas.width / rect.width
    this.mouseY = (event.clientY - rect.top) * this.canvas.height / rect.height
    this.mouseInside = true
    this.mousePlantCallback(this.mouseX, this.mouseY)
  }
  /**
   * 初始化函数
   * _main: 游戏入口函数对象
   */
  init () {
    const g = this, main = window._main
    g.timer = setInterval(() => g.setTimer(main), 1000 / g.fps)
    g.canvas.addEventListener('mousemove', event => {
      if (g.canDrawMousePlant) g.readPointer(event)
    })
    g.canvas.addEventListener('mouseleave', () => { g.mouseInside = false })
    document.getElementById('js-startGame-btn').onclick = function () {
      if (this.disabled || g.state !== g.state_LOADING) return
      this.hidden = true
      g.state = g.state_RUNNING
      window.BiliMashPresentation?.start()
      document.querySelector('.cards-list').classList.add('show')
      main.setTimer()
    }
    document.querySelectorAll('.cards-item').forEach((button, idx) => {
      button.onclick = () => {
        g.cancelSelection()
        const card = main.cards[idx]
        if (g.state !== g.state_RUNNING || !card.canClick || main.allSunVal < card.sun_val) return
        g.cardSection = card.name
        g.cardSunVal = { idx, val: card.sun_val }
        g.canDrawMousePlant = true
        g.mouseInside = false
        g.mousePlant = Plant.new({ type: 'plant', section: card.name, x: 0, y: 0, row: 1, col: 1 })
        button.setAttribute('aria-pressed', 'true')
      }
    })
    g.canvas.addEventListener('click', event => {
      if (g.state !== g.state_RUNNING || !g.canDrawMousePlant) return
      g.readPointer(event)
      const card = main.cards[g.cardSunVal.idx]
      if (g.canLayUp && card.canClick && main.allSunVal >= card.sun_val) {
        const plant = Plant.new({
          type: 'plant', section: card.name,
          x: main.plants_info.x + main.mode.grid.width * (g.mouseCol - 1),
          y: main.plants_info.y + main.mode.grid.height * (g.mouseRow - 1), row: g.mouseRow, col: g.mouseCol,
          canSetTimer: card.name === 'sunflower'
        })
        main.plants.push(plant)
        window.BiliMashPresentation?.cue('plant')
        main.sunnum.changeSunNum(-card.sun_val)
        card.canClick = false
        card.changeState()
        card.drawCountDown()
      }
      g.cancelSelection()
    })
    window.addEventListener('keydown', event => { if (event.key === 'Escape') g.cancelSelection() })
  }
}
