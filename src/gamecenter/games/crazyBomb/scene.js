// 💣 CRAZY BOMB — مشهد Phaser: الحلبة، والشخصيات، والقنبلة والعداد، والرمي، والانفجار، والتحكم
// الحسبة من sim.js (نفس كود السيرفر):
// - الفردي: الحسبة بتشتغل هنا على الجهاز، وبنسجّل أوامر اللاعب علشان السيرفر يعيد الجولة ويتأكد
// - الأونلاين: السيرفر هو الحكم. هنا بنتوقع الخطوات الجاية من آخر حالة وصلت (prediction) علشان الحركة تبان فورية
import Phaser from 'phaser'
import { STEP, HZ, K, R0, PR, PHYS, init, step, soloPlayers, results } from './sim.js'

const W = 720, H = 1280
const CX = 360, CY = 590 // نص الحلبة على الشاشة
const ARENA_SCALE = 300 / 410 // صورة الحلبة: الأرضية جوه الحلقة نص قطرها ~٤١٠ بكسل
const ARENA_ORIGIN_Y = 330 / 733
const CH = 118 // طول الشخصية
const CHAR = ['char_yellow', 'char_green', 'char_red', 'char_blue']
const DAZED = ['dazed_yellow', 'dazed_green', 'dazed_red', 'dazed_blue']
export const COLORS = [0xffd23a, 0x2fbf5a, 0xe5383b, 0x2f6bff]
const PU_IMG = ['power_speed', 'power_shield']
const JOY = { x: 150, y: 1110, r: 78 }
const BTN = { x: 590, y: 1105, r: 84 }
const sx = (x) => CX + x, sy = (y) => CY + y * K

class BombScene extends Phaser.Scene {
  constructor(o) { super('bomb'); this.o = o }

  preload() {
    const b = this.o.base + 'games/crazy-bomb/'
    ;['background', 'arena', 'crate', 'bomb', 'explosion', 'power_speed', 'power_shield', 'throw_button', ...CHAR, ...DAZED].forEach((k) => this.load.image(k, b + k + '.webp'))
    this.load.on('loaderror', (f) => this.o.onError?.(new Error('asset ' + f.key)))
  }

  create() {
    const g = this.make.graphics({ x: 0, y: 0, add: false })
    g.fillStyle(0xffffff, 1); g.fillCircle(8, 8, 8); g.generateTexture('dot', 16, 16); g.clear()
    g.fillStyle(0xffffff, 1); g.fillTriangle(0, 6, 7, 0, 12, 9); g.fillTriangle(0, 6, 12, 9, 4, 13); g.generateTexture('chunk', 13, 14); g.destroy()

    this.bg = this.add.image(W / 2, H / 2, 'background').setDisplaySize(W, H)
    this.waveT = 0
    this.arena = this.add.image(CX, CY, 'arena').setOrigin(0.5, ARENA_ORIGIN_Y).setScale(ARENA_SCALE).setDepth(1)
    this.marks = this.add.graphics().setDepth(2) // دايرة تحت اللي ماسك القنبلة
    this.shadows = this.add.graphics().setDepth(3)
    this.fx = this.add.graphics().setDepth(900) // موجات
    this.waves = []
    this.peng = new Map(); this.obs = []; this.pus = new Map()
    // القنبلة (واحدة بس في الماتش) + العداد على شاشتها
    this.bomb = this.add.image(0, 0, 'bomb').setOrigin(0.5, 0.55).setVisible(false).setDepth(950)
    this.bombBase = 74 / this.bomb.width
    this.bomb.setScale(this.bombBase)
    this.bombTxt = this.add.text(0, 0, '', { fontFamily: 'Courier New, monospace', fontSize: '26px', fontStyle: 'bold', color: '#ff4040', stroke: '#300000', strokeThickness: 2 }).setOrigin(0.5).setDepth(951).setVisible(false)
    this.bombShadow = this.add.ellipse(0, 0, 40, 14, 0x0a0420, 0.35).setDepth(3).setVisible(false)
    this.boomImg = this.add.image(0, 0, 'explosion').setVisible(false).setDepth(960)
    this.spark = this.add.particles(0, 0, 'dot', { lifespan: 260, speed: { min: 20, max: 80 }, scale: { start: 0.35, end: 0 }, tint: [0xffe066, 0xff8a2a], blendMode: 'ADD', frequency: 45, emitting: false }).setDepth(952)
    // مؤثرات (pooling: emitters ثابتة بتتنقل)
    this.ambient = this.add.particles(0, 0, 'dot', { x: { min: 0, max: W }, y: { min: 0, max: H }, lifespan: 4000, speedY: { min: -12, max: -30 }, scale: { min: 0.08, max: 0.22 }, alpha: { start: 0.6, end: 0 }, tint: [0x9f7bff, 0x4fe3ff, 0xff4fd8], blendMode: 'ADD', frequency: 220 }).setDepth(940)
    this.burstE = this.add.particles(0, 0, 'dot', { speed: { min: 80, max: 300 }, angle: { min: 0, max: 360 }, lifespan: { min: 250, max: 600 }, scale: { start: 0.6, end: 0 }, tint: [0xffffff, 0x9fe8ff, 0xff9ff3], blendMode: 'ADD', emitting: false }).setDepth(905)
    this.chunkE = this.add.particles(0, 0, 'chunk', { speed: { min: 120, max: 380 }, angle: { min: 0, max: 360 }, gravityY: 500, lifespan: { min: 500, max: 1000 }, rotate: { min: 0, max: 360 }, scale: { min: 0.8, max: 1.6 }, tint: [0x7a3cff, 0xffb020, 0x40e0ff], emitting: false }).setDepth(961)
    this.trailE = this.add.particles(0, 0, 'dot', { lifespan: 380, speed: 0, scale: { start: 0.45, end: 0 }, alpha: { start: 0.6, end: 0 }, emitting: false }).setDepth(4)
    this.flyE = this.add.particles(0, 0, 'dot', { lifespan: 300, speed: { min: 5, max: 30 }, scale: { start: 0.55, end: 0 }, alpha: { start: 0.9, end: 0 }, tint: [0xff8a2a, 0xffe066], blendMode: 'ADD', emitting: false }).setDepth(949)
    this.confE = this.add.particles(W / 2, 300, 'dot', { speed: { min: 200, max: 520 }, angle: { min: 200, max: 340 }, gravityY: 500, lifespan: 1800, scale: { start: 0.6, end: 0.2 }, tint: [0xffd23a, 0x2fbf5a, 0xe5383b, 0x2f6bff, 0xffffff], emitting: false }).setDepth(990)

    // التحكم: جويستيك شمال تحت + زرار الرمي يمين تحت
    this.inp = { x: 0, y: 0 }; this.thrN = 0
    this.joyBase = this.add.circle(JOY.x, JOY.y, JOY.r, 0x1a0b45, 0.4).setStrokeStyle(4, 0x9fe8ff, 0.6).setDepth(980)
    this.joyKnob = this.add.circle(JOY.x, JOY.y, 34, 0xe8e0ff, 0.85).setStrokeStyle(3, 0x8a4dff, 0.8).setDepth(981)
    this.btn = this.add.image(BTN.x, BTN.y, 'throw_button').setDisplaySize(BTN.r * 2, BTN.r * 2).setDepth(980).setInteractive({ useHandCursor: true })
    this.btnScale = this.btn.scaleX
    this.cdArc = this.add.graphics().setDepth(982)
    this.joyId = -1
    this.input.addPointer(2)
    this.btn.on('pointerdown', (p) => { p.event?.stopPropagation?.(); this.pressThrow() })
    this.input.on('pointerdown', (p, over) => {
      if (over && over.includes(this.btn)) return
      if (this.joyId < 0 && p.worldX < W * 0.62 && p.worldY > H * 0.45) {
        this.joyId = p.id; this.joyBase.setPosition(p.worldX, p.worldY); this.joyKnob.setPosition(p.worldX, p.worldY); this.joyMove(p)
      }
    })
    this.input.on('pointermove', (p) => { if (p.id === this.joyId) this.joyMove(p) })
    const up = (p) => { if (p.id === this.joyId) { this.joyId = -1; this.inp.x = 0; this.inp.y = 0; this.joyBase.setPosition(JOY.x, JOY.y); this.joyKnob.setPosition(JOY.x, JOY.y) } }
    this.input.on('pointerup', up); this.input.on('pointerupoutside', up)
    this.keys = this.input.keyboard?.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,SPACE')
    this.input.keyboard?.on('keydown-SPACE', () => this.pressThrow())

    this.mode = 'idle'; this.st = null; this.acc = 0; this.lastSec = -1
    this.o.onReady?.()
  }

  joyMove(p) {
    const bx = this.joyBase.x, by = this.joyBase.y
    let dx = p.worldX - bx, dy = p.worldY - by
    const d = Math.hypot(dx, dy), m = JOY.r
    if (d > m) { dx = dx / d * m; dy = dy / d * m }
    this.joyKnob.setPosition(bx + dx, by + dy)
    this.inp.x = Math.round(dx / m * 100); this.inp.y = Math.round(dy / m * 100)
  }
  pressThrow() {
    if (this.mode === 'idle' || this.paused) return
    this.thrN++
    this.tweens.add({ targets: this.btn, scaleX: this.btnScale * 0.88, scaleY: this.btnScale * 0.88, duration: 70, yoyo: true })
    if (this.mode === 'solo') this.soloThrow = true
    else if (this.mode === 'online' && this.base) this.pend.push({ n: this.thrN, t: Math.max(Math.floor(this.estTick()), this.base.t) })
  }
  readKeys() {
    if (!this.keys || this.joyId >= 0) return
    const k = this.keys
    const x = (k.D.isDown || k.RIGHT.isDown ? 1 : 0) - (k.A.isDown || k.LEFT.isDown ? 1 : 0)
    const y = (k.S.isDown || k.DOWN.isDown ? 1 : 0) - (k.W.isDown || k.UP.isDown ? 1 : 0)
    if (x || y || this.kbUsed) { const n = Math.hypot(x, y) || 1; this.inp.x = Math.round(x / n * 100); this.inp.y = Math.round(y / n * 100); this.kbUsed = !!(x || y) }
  }

  // ===== تشغيل =====
  startSolo(r) {
    this.reset()
    this.mode = 'solo'; this.set = r.set; this.me = 0
    this.st = init(r.seed, r.set, soloPlayers(r.c))
    this.prev = this.snapPos(this.st)
    this.log = { mv: [], ds: [] }; this.lastMv = null; this.acc = 0; this.soloThrow = false; this.humanOut = 0
    this.names = { 0: this.o.myName || 'You', 1: '🤖 AI', 2: '🤖 AI', 3: '🤖 AI' }
    this.buildSprites()
  }
  startOnline(snap, offset) {
    this.reset()
    this.mode = 'online'; this.set = snap.set; this.me = snap.seat; this.offset = offset
    this.startAt = snap.startAt; this.names = snap.names || {}
    this.base = snap; this.pend = []; this.hist = {}; this.predT = -1; this.seenEv = snap.t
    this.st = JSON.parse(JSON.stringify(snap.st)); this.prev = this.snapPos(this.st)
    this.buildSprites()
  }
  pushSnap(snap, offset) {
    if (this.mode !== 'online' || !this.base || snap.id !== this.base.id) return
    if (snap.t < this.base.t) return
    this.offset = offset * 0.2 + this.offset * 0.8
    this.base = snap; this.names = snap.names || this.names
    this.pend = this.pend.filter((p) => p.n > snap.ack)
    this.predT = -1
    for (const [t, evs] of snap.ev || []) if (t > this.seenEv) { evs.forEach((e) => this.onEvent(e)); this.seenEv = t }
    if (snap.end && !this.ended) { this.ended = true; this.st = JSON.parse(JSON.stringify(snap.st)); this.finish(snap.res, snap.win) }
  }
  estTick() { return (Date.now() + this.offset - this.startAt) / STEP }
  setPaused(p) { this.paused = p }
  stop() { this.reset(); this.mode = 'idle' }
  reset() {
    this.peng.forEach((v) => { v.spr.destroy(); v.name.destroy(); v.fx.destroy() }); this.peng.clear()
    this.obs.forEach((o) => o.destroy()); this.obs = []
    this.pus.forEach((s) => s.destroy()); this.pus.clear()
    this.marks.clear(); this.shadows.clear(); this.fx.clear(); this.waves = []
    this.bomb.setVisible(false); this.bombTxt.setVisible(false); this.bombShadow.setVisible(false); this.spark.stop()
    this.ended = false; this.st = null; this.base = null; this.lastSec = -1
  }
  buildSprites() {
    for (const p of this.st.p) {
      const spr = this.add.image(0, 0, CHAR[p.c]).setOrigin(0.5, 0.96)
      spr.setScale(CH / spr.height)
      const label = p.id === this.me ? '▼ ' + (this.o.youLabel || 'YOU') : (this.names[p.id] || (p.bot ? '🤖 AI' : ''))
      const name = this.add.text(0, 0, label, { fontFamily: 'Arial, sans-serif', fontSize: '21px', fontStyle: 'bold', color: p.id === this.me ? '#fff36b' : '#ffffff', stroke: '#1a0b45', strokeThickness: 5 }).setOrigin(0.5, 1)
      const fx = this.add.graphics()
      this.peng.set(p.id, { spr, name, fx, base: CH / spr.height, rx: sx(p.x), ry: sy(p.y), bob: Math.random() * 6, dz: false })
    }
    for (const o of this.st.o) {
      const s = this.add.image(sx(o.x), sy(o.y), 'crate').setOrigin(0.5, 0.82)
      s.setScale((o.r * 2.5) / s.width); s.setDepth(sy(o.y) + 10)
      this.obs.push(s)
    }
  }
  snapPos(st) { const m = {}; for (const p of st.p) m[p.id] = [p.x, p.y]; if (st.b.f) m.f = [st.b.f.x, st.b.f.y]; return m }

  // ===== الخطوة =====
  update(_, dtRaw) {
    const dt = Math.min(dtRaw, 100)
    this.waveT += dt
    this.readKeys()
    if (this.mode === 'idle' || !this.st) { this.drawBtn(0, false); return }
    let frac = 1
    if (this.mode === 'solo') {
      if (!this.paused && !this.ended) {
        this.acc += dt
        let n = 0
        while (this.acc >= STEP && n < 5 && !this.st.end) {
          this.acc -= STEP; n++
          const t = this.st.t, x = this.inp.x, y = this.inp.y, me = this.st.p[0]
          if (!this.lastMv || this.lastMv[0] !== x || this.lastMv[1] !== y) { this.log.mv.push([t, x, y]); this.lastMv = [x, y] }
          const d = this.soloThrow && me.a && this.st.b.h === 0 && me.tc === 0 ? 1 : 0
          if (d) this.log.ds.push(t)
          this.soloThrow = false
          this.prev = this.snapPos(this.st)
          step(this.st, this.set, [{ x, y, d }, null, null, null])
          this.st.ev.forEach((e) => this.onEvent(e))
          if (!this.humanOut && !this.st.p[0].a) { this.humanOut = this.st.t; this.o.onOut?.({ log: this.log }) }
        }
        if (this.st.end && !this.ended) { this.ended = true; this.finish(results(this.st), this.st.win) }
      }
      frac = Math.min(1, this.acc / STEP)
    } else if (this.mode === 'online') {
      const e = this.estTick(), T = Math.max(this.base.t, Math.floor(e))
      if (!this.ended && T !== this.predT) this.predict(T)
      frac = this.ended ? 1 : Math.min(1, Math.max(0, e - Math.floor(e)))
    }
    this.render(frac, dt)
  }
  // نتوقع من آخر حالة جت من السيرفر لحد دلوقتي
  predict(T) {
    const b = this.base, st = JSON.parse(JSON.stringify(b.st))
    const tgt = Math.min(T, b.t + 30)
    this.hist[tgt] = { x: this.inp.x, y: this.inp.y }
    for (const k in this.hist) if (k < b.t - 5) delete this.hist[k]
    let prev = this.snapPos(st)
    while (st.t < tgt && !st.end) {
      const inputs = [null, null, null, null]
      for (const p of st.p) {
        if (p.bot) continue
        if (p.id === this.me) {
          const h = this.hist[st.t] || this.inp
          inputs[p.id] = { x: h.x, y: h.y, d: this.pend.some((q) => q.t === st.t) ? 1 : 0 }
        } else if (b.idle && b.idle[p.id]) inputs[p.id] = null
        else { const i = b.inp && b.inp[p.id]; inputs[p.id] = { x: i ? i[0] : 0, y: i ? i[1] : 0, d: 0 } }
      }
      prev = this.snapPos(st)
      step(st, this.set, inputs)
    }
    st.ev = []
    this.prev = prev; this.st = st; this.predT = T
  }

  // ===== الرسم =====
  render(frac, dt) {
    const st = this.st, b = st.b
    this.marks.clear()
    // القدرات
    const seen = new Set()
    for (const u of st.u) {
      const key = u.t0 + ':' + u.k
      seen.add(key)
      let s = this.pus.get(key)
      if (!s) { s = this.add.image(sx(u.x), sy(u.y), PU_IMG[u.k]).setOrigin(0.5, 0.8); s.setScale(50 / s.width); s.base = s.scale; this.pus.set(key, s); this.tweens.add({ targets: s, scale: { from: 0, to: s.scale }, duration: 260, ease: 'Back.easeOut' }) }
      s.setPosition(sx(u.x), sy(u.y) - 8 + Math.sin(this.waveT / 220 + u.t0) * 5).setDepth(sy(u.y))
    }
    this.pus.forEach((s, k) => { if (!seen.has(k)) { this.pus.delete(k); this.tweens.add({ targets: s, scale: 0, alpha: 0, duration: 200, onComplete: () => s.destroy() }) } })
    // الشخصيات + الظل
    this.shadows.clear()
    let alive = 0, meP = null, holder = null
    for (const p of st.p) {
      const v = this.peng.get(p.id)
      if (!v) continue
      if (p.id === this.me) meP = p
      if (p.a) alive++
      const pv = this.prev[p.id] || [p.x, p.y]
      const lx = pv[0] + (p.x - pv[0]) * frac, ly = pv[1] + (p.y - pv[1]) * frac
      const k = this.mode === 'online' ? 0.55 : 1
      v.rx += (sx(lx) - v.rx) * k; v.ry += (sy(ly) - v.ry) * k
      if (!p.a) {
        // الشخصية دايخة بعد الانفجار وبعدين بتختفي
        if (!v.dz) { v.dz = true; v.spr.setTexture(DAZED[p.c]); v.base = CH * 1.05 / v.spr.height; v.dzT = 0 }
        v.dzT += dt
        const f = Math.min(1, v.dzT / 1600)
        v.spr.setPosition(v.rx, v.ry - Math.sin(Math.min(1, v.dzT / 500) * Math.PI) * 40).setRotation(Math.sin(v.dzT / 90) * 0.12).setScale(v.base).setAlpha(1 - Math.max(0, f - 0.6) / 0.4).setDepth(v.ry + 5)
        v.name.setVisible(false); v.fx.clear()
        if (f >= 1) v.spr.setVisible(false)
        continue
      }
      if (b.h === p.id) holder = { p, v }
      const spd = Math.hypot(p.vx, p.vy)
      v.bob += dt / 110
      const lean = Phaser.Math.Clamp(p.vx / 900, -0.22, 0.22)
      const sq = Math.min(0.08, spd / 3000)
      const bounce = spd > 30 ? Math.abs(Math.sin(v.bob)) * 5 : 0
      v.spr.setPosition(v.rx, v.ry - bounce).setRotation(lean).setAlpha(1)
      v.spr.setScale(v.base * (1 + sq * 0.6), v.base * (1 - sq))
      v.spr.setFlipX(p.fx < -0.2)
      v.spr.setDepth(v.ry + 5)
      v.name.setPosition(v.rx, v.ry - CH - 6).setDepth(v.ry + 6)
      this.shadows.fillStyle(0x0a0420, 0.32).fillEllipse(v.rx, v.ry + 2, PR * 2.2, PR * 0.8)
      v.fx.clear().setDepth(v.ry + 7)
      if (p.sh > 0) {
        const pulse = 0.5 + 0.2 * Math.sin(this.waveT / 120)
        v.fx.fillStyle(0x6fe8ff, 0.16 * pulse + 0.08).fillEllipse(v.rx, v.ry - CH * 0.45, CH * 1.05, CH * 1.15)
        v.fx.lineStyle(3, 0xbff6ff, pulse).strokeEllipse(v.rx, v.ry - CH * 0.45, CH * 1.05, CH * 1.15)
      }
      if (!this.o.low) {
        if (p.sp > 0) { this.trailE.setParticleTint(0xffe066); this.trailE.emitParticleAt(v.rx + (Math.random() - 0.5) * 20, v.ry - 8) }
        else if (spd > 150 && Math.random() < 0.4) { this.trailE.setParticleTint(0xb9a8ff); this.trailE.emitParticleAt(v.rx + (Math.random() - 0.5) * 16, v.ry) }
      }
    }
    // القنبلة: فوق راس اللي ماسكها، أو طايرة
    const left = b.t / HZ, active = b.h >= 0 || !!b.f
    if (active) {
      const urgent = left <= 3
      let bx, by, gy
      if (holder) {
        bx = holder.v.rx; gy = holder.v.ry; by = gy - CH - 38 + Math.sin(this.waveT / 160) * 4
        holder.v.name.setY(by - 44)
        const pulse = 0.55 + 0.35 * Math.sin(this.waveT / (urgent ? 60 : 140))
        this.marks.lineStyle(5, 0xff3b5c, pulse).strokeEllipse(bx, gy + 2, PR * 3.2, PR * 1.2)
        this.marks.fillStyle(0xff3b5c, 0.12 * pulse).fillEllipse(bx, gy + 2, PR * 3.2, PR * 1.2)
        this.bomb.setRotation(urgent ? Math.sin(this.waveT / 30) * 0.18 : Math.sin(this.waveT / 300) * 0.06).setDepth(gy + 50)
        this.bombShadow.setVisible(false)
      } else {
        const f = b.f, pv = this.prev.f || [f.x, f.y]
        const lx = pv[0] + (f.x - pv[0]) * frac, ly = pv[1] + (f.y - pv[1]) * frac
        const prog = 1 - f.ft / PHYS.throwT, arc = Math.sin(Math.min(1, prog) * Math.PI) * 50
        bx = sx(lx); gy = sy(ly); by = gy - 40 - arc
        this.bomb.setRotation(this.bomb.rotation + dt / 60).setDepth(gy + 50)
        this.bombShadow.setVisible(true).setPosition(bx, gy).setDepth(gy - 1)
        if (!this.o.low) this.flyE.emitParticleAt(bx, by, 2)
      }
      const s = this.bombBase * (urgent ? 1 + 0.12 * Math.abs(Math.sin(this.waveT / 90)) : 1)
      this.bomb.setVisible(true).setPosition(bx, by).setScale(s).setTint(urgent && Math.sin(this.waveT / 70) > 0 ? 0xff9a9a : 0xffffff)
      const sec = Math.max(0, Math.ceil(left))
      this.bombTxt.setVisible(true).setText(String(sec)).setPosition(bx - 1, by + 0.07 * this.bomb.displayHeight).setDepth(this.bomb.depth + 1).setRotation(this.bomb.rotation).setColor(urgent ? '#ff2020' : '#ff5050')
      this.spark.setPosition(bx + this.bomb.displayWidth * 0.42, by - this.bomb.displayHeight * 0.52)
      if (!this.spark.emitting) this.spark.start()
      // صوت التكتكة كل ثانية (وأسرع في الآخر)
      if (sec !== this.lastSec) { this.lastSec = sec; if (sec > 0) this.o.sound?.(urgent ? 'tick2' : 'tick') }
    } else {
      this.bomb.setVisible(false); this.bombTxt.setVisible(false); this.bombShadow.setVisible(false)
      if (this.spark.emitting) this.spark.stop()
      this.lastSec = -1
    }
    // موجات
    this.fx.clear()
    this.waves = this.waves.filter((w) => {
      w.t += dt
      const f = w.t / w.d
      if (f >= 1) return false
      this.fx.lineStyle(w.lw * (1 - f), w.c, 0.9 * (1 - f)).strokeEllipse(w.x, w.y, w.r * f * 2, w.r * f * 2 * K)
      return true
    })
    const mine = meP && meP.a && b.h === meP.id
    const cdMax = Math.round(this.set.throwCd * HZ)
    this.drawBtn(meP && meP.a ? meP.tc / cdMax : 0, mine)
    this.o.onStats?.({ left: active ? left : 0, active, rd: st.rd, gap: st.gap, alive, total: st.p.length, hold: b.h, me: meP ? { a: meP.a, el: meP.el, sp: meP.sp, sh: meP.sh, hold: !!mine } : null, t: st.t })
  }
  drawBtn(f, holding) {
    this.cdArc.clear()
    this.btn.setAlpha(holding && f <= 0 ? 1 : 0.5)
    if (holding && f <= 0) this.cdArc.lineStyle(7, 0xffb020, 0.6 + 0.35 * Math.sin(this.waveT / 90)).strokeCircle(BTN.x, BTN.y, BTN.r + 6)
    if (f > 0) this.cdArc.fillStyle(0x0a0420, 0.55).slice(BTN.x, BTN.y, BTN.r - 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * f, false).fillPath()
  }

  // ===== الأحداث =====
  onEvent(e) {
    const low = this.o.low
    if (e.k === 'boom') {
      const x = sx(e.x), y = sy(e.y) - 50
      this.boomImg.setVisible(true).setPosition(x, y).setScale(0.15).setAlpha(1).setRotation(Math.random() * 0.6 - 0.3)
      this.tweens.add({ targets: this.boomImg, scale: 0.95, duration: 260, ease: 'Back.easeOut' })
      this.tweens.add({ targets: this.boomImg, alpha: 0, delay: 380, duration: 420, onComplete: () => this.boomImg.setVisible(false) })
      this.chunkE.emitParticleAt(x, y, low ? 8 : 22)
      this.waves.push({ x, y: y + 50, r: PHYS.blast * 1.2, d: 520, t: 0, c: 0xffb020, lw: 9 })
      if (!low) this.cameras.main.shake(260, 0.014)
      this.o.sound?.('boom')
      if (e.id === this.me) this.o.vibrate?.(200)
      this.o.onBoom?.(e)
    } else if (e.k === 'pass') {
      const v = this.peng.get(e.id)
      if (v) { this.burstE.emitParticleAt(v.rx, v.ry - CH - 30, low ? 4 : 10); this.waves.push({ x: v.rx, y: v.ry, r: 50, d: 300, t: 0, c: 0xff3b5c, lw: 6 }) }
      this.o.sound?.(e.how === 'throw' ? 'catch' : e.how === 'back' ? 'back' : 'pass')
      if (e.id === this.me && e.how !== 'back') this.o.vibrate?.(40)
      this.o.onPass?.(e)
    } else if (e.k === 'throw') this.o.sound?.('throw')
    else if (e.k === 'block') { const v = this.peng.get(e.id); if (v) this.burstE.emitParticleAt(v.rx, v.ry - CH * 0.5, low ? 3 : 8); this.o.sound?.('block') }
    else if (e.k === 'bump') { this.burstE.emitParticleAt(sx(e.x), sy(e.y) - 20, low ? 2 : 5); this.o.sound?.('bump') }
    else if (e.k === 'round') { this.o.sound?.('round'); this.o.onRound?.(e) }
    else if (e.k === 'pu') {
      const v = this.peng.get(e.id)
      if (v) { this.flyE.emitParticleAt(v.rx, v.ry - 50, low ? 6 : 16) }
      this.o.sound?.('power')
    }
  }
  finish(res, win) {
    this.o.onEnd?.({ res, win, log: this.log, mode: this.mode })
    if (win === this.me && !this.o.low) { this.confE.explode(60); this.time.delayedCall(300, () => this.confE.explode(40)) }
  }
  getInput() { return { x: this.inp.x, y: this.inp.y, dn: this.thrN } }
}

export function createBomb(el, opts) {
  const scene = new BombScene(opts)
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: el,
    width: W,
    height: H,
    backgroundColor: '#1a0b45',
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    // صوت Phaser مقفول: الأصوات من audio.js (AudioContext لوحده، بعيد عن صوت الروم)
    audio: { noAudio: true },
    banner: false,
    fps: { target: opts.fps30 ? 30 : 60, limit: opts.fps30 ? 30 : 60 },
    render: { antialias: true, powerPreference: 'low-power' },
    input: { activePointers: 3 },
    scene,
  })
  return {
    game,
    startSolo: (r) => scene.startSolo(r),
    startOnline: (s, off) => scene.startOnline(s, off),
    pushSnap: (s, off) => scene.pushSnap(s, off),
    getInput: () => scene.getInput(),
    setPaused: (p) => scene.setPaused(p),
    setLow: (v) => { opts.low = v },
    stop: () => scene.stop(),
    pause: () => { try { game.loop.sleep() } catch (_) { /* */ } },
    resume: () => { try { game.loop.wake() } catch (_) { /* */ } },
    destroy: () => { try { game.destroy(true) } catch (_) { /* */ } },
    _scene: scene,
  }
}
