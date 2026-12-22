// 🐧 ICE BATTLE — مشهد Phaser: الجزيرة، والبطاريق، والتحكم، والمؤثرات
// الحسبة من sim.js (نفس كود السيرفر):
// - الفردي: الحسبة بتشتغل هنا على الجهاز، وبنسجّل أوامر اللاعب علشان السيرفر يعيد الجولة ويتأكد
// - الأونلاين: السيرفر هو الحكم. هنا بنتوقع الخطوات الجاية من آخر حالة وصلت (prediction) علشان الحركة تبان فورية
import Phaser from 'phaser'
import { STEP, HZ, K, R0, PR, PHYS, init, step, radiusAt, soloPlayers, results } from './sim.js'

const W = 720, H = 1280
const CX = 360, CY = 560 // نص الجزيرة على الشاشة
const ARENA_SCALE = 300 / 420 // صورة الجزيرة: سطح الجليد الداخلي نص قطره ~٤٢٠ بكسل
const ARENA_ORIGIN_Y = 339 / 811
const PENG_H = 112, PENG = ['penguin_yellow', 'penguin_green', 'penguin_red', 'penguin_blue']
export const COLORS = [0xffd23a, 0x2fbf5a, 0xe5383b, 0x2f6bff]
const PU_IMG = ['power_speed', 'power_shield', 'dash_button']
const JOY = { x: 150, y: 1110, r: 78 }
const DASH_BTN = { x: 590, y: 1105, r: 82 }
const sx = (x) => CX + x, sy = (y) => CY + y * K

class IceScene extends Phaser.Scene {
  constructor(o) { super('ice'); this.o = o }

  preload() {
    const b = this.o.base + 'games/ice-battle/'
    ;['background', 'ice_arena', 'ice_obstacle', 'power_speed', 'power_shield', 'dash_button', ...PENG].forEach((k) => this.load.image(k, b + k + '.webp'))
    this.load.on('loaderror', (f) => this.o.onError?.(new Error('asset ' + f.key)))
  }

  create() {
    const g = this.make.graphics({ x: 0, y: 0, add: false })
    g.fillStyle(0xffffff, 1); g.fillCircle(8, 8, 8); g.generateTexture('dot', 16, 16); g.clear()
    g.fillStyle(0xffffff, 1); g.fillPoint(0, 0, 1); g.fillTriangle(0, 6, 7, 0, 12, 9); g.fillTriangle(0, 6, 12, 9, 4, 13); g.generateTexture('chunk', 13, 14); g.destroy()

    this.bg = this.add.image(W / 2, H / 2, 'background').setDisplaySize(W, H)
    // موج خفيف فوق المية
    this.waveT = 0
    this.arena = this.add.image(CX, CY, 'ice_arena').setOrigin(0.5, ARENA_ORIGIN_Y).setScale(ARENA_SCALE).setDepth(1)
    this.cracks = this.add.graphics().setDepth(2)
    this.ring = this.add.graphics().setDepth(2)
    this.shadows = this.add.graphics().setDepth(3)
    this.fx = this.add.graphics().setDepth(900) // موجات التصادم
    this.waves = []
    this.peng = new Map(); this.obs = []; this.pus = new Map()
    // مؤثرات (pooling: emitters ثابتة بتتنقل)
    this.snow = this.add.particles(0, 0, 'dot', { x: { min: 0, max: W }, y: -10, lifespan: 7000, speedY: { min: 30, max: 70 }, speedX: { min: -15, max: 15 }, scale: { min: 0.15, max: 0.4 }, alpha: { min: 0.4, max: 0.9 }, frequency: 160, quantity: 1 }).setDepth(950)
    this.burstE = this.add.particles(0, 0, 'dot', { speed: { min: 80, max: 300 }, angle: { min: 0, max: 360 }, lifespan: { min: 250, max: 600 }, scale: { start: 0.6, end: 0 }, tint: [0xffffff, 0xbfefff], emitting: false }).setDepth(905)
    this.chunkE = this.add.particles(0, 0, 'chunk', { speed: { min: 60, max: 220 }, angle: { min: 200, max: 340 }, gravityY: 600, lifespan: { min: 500, max: 900 }, rotate: { min: 0, max: 360 }, scale: { min: 0.6, max: 1.3 }, tint: [0xe8fbff, 0x9fdcff], emitting: false }).setDepth(906)
    this.splashE = this.add.particles(0, 0, 'dot', { speed: { min: 120, max: 340 }, angle: { min: 220, max: 320 }, gravityY: 700, lifespan: { min: 400, max: 800 }, scale: { start: 0.7, end: 0.1 }, tint: [0xffffff, 0x8fe3ff, 0x3fb0ff], emitting: false }).setDepth(907)
    this.trailE = this.add.particles(0, 0, 'dot', { lifespan: 380, speed: 0, scale: { start: 0.45, end: 0 }, alpha: { start: 0.6, end: 0 }, emitting: false }).setDepth(4)
    this.dashE = this.add.particles(0, 0, 'dot', { lifespan: 300, speed: { min: 10, max: 40 }, scale: { start: 0.8, end: 0 }, alpha: { start: 0.9, end: 0 }, blendMode: 'ADD', emitting: false }).setDepth(899)
    this.confE = this.add.particles(W / 2, 300, 'dot', { speed: { min: 200, max: 520 }, angle: { min: 200, max: 340 }, gravityY: 500, lifespan: 1800, scale: { start: 0.6, end: 0.2 }, tint: [0xffd23a, 0x2fbf5a, 0xe5383b, 0x2f6bff, 0xffffff], emitting: false }).setDepth(990)

    // التحكم: جويستيك شمال تحت + زرار اندفاع يمين تحت
    this.inp = { x: 0, y: 0 }; this.dashN = 0; this.keyDash = false
    this.joyBase = this.add.circle(JOY.x, JOY.y, JOY.r, 0x0a2a55, 0.35).setStrokeStyle(4, 0xbfefff, 0.6).setDepth(980)
    this.joyKnob = this.add.circle(JOY.x, JOY.y, 34, 0xe8fbff, 0.85).setStrokeStyle(3, 0x2f6bff, 0.8).setDepth(981)
    this.dashBtn = this.add.image(DASH_BTN.x, DASH_BTN.y, 'dash_button').setDisplaySize(DASH_BTN.r * 2, DASH_BTN.r * 2).setDepth(980).setInteractive({ useHandCursor: true })
    this.cdArc = this.add.graphics().setDepth(982)
    this.joyId = -1
    this.input.addPointer(2)
    this.dashBtn.on('pointerdown', (p) => { p.event?.stopPropagation?.(); this.pressDash() })
    this.input.on('pointerdown', (p, over) => {
      if (over && over.includes(this.dashBtn)) return
      if (this.joyId < 0 && p.worldX < W * 0.62 && p.worldY > H * 0.45) {
        this.joyId = p.id; this.joyBase.setPosition(p.worldX, p.worldY); this.joyKnob.setPosition(p.worldX, p.worldY); this.joyMove(p)
      }
    })
    this.input.on('pointermove', (p) => { if (p.id === this.joyId) this.joyMove(p) })
    const up = (p) => { if (p.id === this.joyId) { this.joyId = -1; this.inp.x = 0; this.inp.y = 0; this.joyBase.setPosition(JOY.x, JOY.y); this.joyKnob.setPosition(JOY.x, JOY.y) } }
    this.input.on('pointerup', up); this.input.on('pointerupoutside', up)
    this.keys = this.input.keyboard?.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,SPACE')
    this.input.keyboard?.on('keydown-SPACE', () => this.pressDash())

    this.mode = 'idle'; this.st = null; this.acc = 0
    this.o.onReady?.()
  }

  joyMove(p) {
    const bx = this.joyBase.x, by = this.joyBase.y
    let dx = p.worldX - bx, dy = p.worldY - by
    const d = Math.hypot(dx, dy), m = JOY.r
    if (d > m) { dx = dx / d * m; dy = dy / d * m }
    this.joyKnob.setPosition(bx + dx, by + dy)
    // المحور الرأسي على الشاشة مضغوط (2.5D): بنرجّعه لإحداثيات الجليد
    this.inp.x = Math.round(dx / m * 100); this.inp.y = Math.round(dy / m * 100)
  }
  pressDash() {
    if (this.mode === 'idle' || this.paused) return
    this.dashN++
    this.tweens.add({ targets: this.dashBtn, scaleX: this.dashBtn.scaleX * 0.88, scaleY: this.dashBtn.scaleY * 0.88, duration: 70, yoyo: true })
    if (this.mode === 'solo') this.soloDash = true
    else if (this.mode === 'online' && this.base) this.pend.push({ n: this.dashN, t: Math.max(this.estTick(), this.base.t) })
  }
  readKeys() {
    if (!this.keys || this.joyId >= 0) return
    const k = this.keys
    const x = (k.D.isDown || k.RIGHT.isDown ? 1 : 0) - (k.A.isDown || k.LEFT.isDown ? 1 : 0)
    const y = (k.S.isDown || k.DOWN.isDown ? 1 : 0) - (k.W.isDown || k.UP.isDown ? 1 : 0)
    if (x || y || this.kbUsed) { const n = Math.hypot(x, y) || 1; this.inp.x = Math.round(x / n * 100); this.inp.y = Math.round(y / n * 100); this.kbUsed = !!(x || y) }
  }

  // ===== تشغيل =====
  // الفردي: seed من السيرفر، والبوتات ٣
  startSolo(r) {
    this.reset()
    this.mode = 'solo'; this.set = r.set; this.me = 0
    this.st = init(r.seed, r.set, soloPlayers(r.c))
    this.prev = this.snapPos(this.st)
    this.log = { mv: [], ds: [] }; this.lastMv = null; this.acc = 0; this.soloDash = false; this.humanOut = 0
    this.names = { 0: this.o.myName || 'You', 1: '🤖 AI', 2: '🤖 AI', 3: '🤖 AI' }
    this.buildSprites()
  }
  // الأونلاين: أول حالة من السيرفر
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
    // المؤثرات من السيرفر (كل حدث مرة واحدة)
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
    this.cracks.clear(); this.ring.clear(); this.shadows.clear(); this.fx.clear(); this.waves = []
    this.ended = false; this.st = null; this.base = null
    this.arena.setScale(ARENA_SCALE).setAlpha(1)
  }
  buildSprites() {
    for (const p of this.st.p) {
      const spr = this.add.image(0, 0, PENG[p.c]).setOrigin(0.5, 0.93)
      spr.setScale(PENG_H / spr.height)
      const label = p.id === this.me ? '▼ ' + (this.o.youLabel || 'YOU') : (this.names[p.id] || (p.bot ? '🤖 AI' : ''))
      const name = this.add.text(0, 0, label, { fontFamily: 'Arial, sans-serif', fontSize: '22px', fontStyle: 'bold', color: p.id === this.me ? '#fff36b' : '#ffffff', stroke: '#0a2a55', strokeThickness: 5 }).setOrigin(0.5, 1)
      const fx = this.add.graphics()
      this.peng.set(p.id, { spr, name, fx, base: PENG_H / spr.height, rx: sx(p.x), ry: sy(p.y), bob: Math.random() * 6 })
    }
    for (const o of this.st.o) {
      const s = this.add.image(sx(o.x), sy(o.y), 'ice_obstacle').setOrigin(0.5, 0.88)
      s.setScale((o.r * 2.6) / s.width); s.setDepth(sy(o.y) + 10); s.oref = o
      this.obs.push(s)
    }
  }
  snapPos(st) { const m = {}; for (const p of st.p) m[p.id] = [p.x, p.y]; return m }

  // ===== الخطوة =====
  update(_, dtRaw) {
    const dt = Math.min(dtRaw, 100)
    this.waveT += dt
    this.bg.y = H / 2 + Math.sin(this.waveT / 1400) * 3
    this.readKeys()
    if (this.mode === 'idle' || !this.st) { this.drawCd(0); return }
    let frac = 1
    if (this.mode === 'solo') {
      if (!this.paused && !this.ended) {
        this.acc += dt
        let n = 0
        while (this.acc >= STEP && n < 5 && !this.st.end) {
          this.acc -= STEP; n++
          const t = this.st.t, x = this.inp.x, y = this.inp.y
          if (!this.lastMv || this.lastMv[0] !== x || this.lastMv[1] !== y) { this.log.mv.push([t, x, y]); this.lastMv = [x, y] }
          const d = this.soloDash && this.st.p[0].a && this.st.p[0].dc === 0 ? 1 : 0
          if (this.soloDash && this.st.p[0].a && this.st.p[0].dc === 0) this.log.ds.push(t)
          this.soloDash = false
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
      if (!this.ended && (T !== this.predT)) this.predict(T)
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
    const st = this.st
    // الجزيرة
    const sc = ARENA_SCALE * st.R / R0
    this.arena.setScale(sc)
    this.cracks.clear(); this.ring.clear()
    if (st.warn && !st.end) {
      const Rn = radiusAt(st.t + 40, this.set), a = 0.45 + 0.35 * Math.sin(this.waveT / 90)
      this.ring.lineStyle(5, 0xff5a5a, a).strokeEllipse(CX, CY, Rn * 2, Rn * 2 * K)
      this.cracks.lineStyle(3, 0x4aa8ff, 0.85)
      for (let i = 0; i < 18; i++) {
        const ang = (i / 18) * Math.PI * 2 + 0.2, r1 = st.R - 4, r2 = Rn + 6
        this.cracks.beginPath(); this.cracks.moveTo(sx(Math.cos(ang) * r1), sy(Math.sin(ang) * r1))
        this.cracks.lineTo(sx(Math.cos(ang + 0.05) * (r1 + r2) / 2), sy(Math.sin(ang + 0.05) * (r1 + r2) / 2))
        this.cracks.lineTo(sx(Math.cos(ang - 0.03) * r2), sy(Math.sin(ang - 0.03) * r2)); this.cracks.strokePath()
      }
    }
    // البلورات
    for (const s of this.obs) {
      const o = st.o.find((x) => Math.abs(x.x - s.oref.x) < 0.01 && Math.abs(x.y - s.oref.y) < 0.01)
      if (o && !o.a && !s.sunk) { s.sunk = true; this.tweens.add({ targets: s, y: s.y + 60, alpha: 0, duration: 600 }) }
    }
    // القدرات
    const seen = new Set()
    for (const u of st.u) {
      const key = u.t0 + ':' + u.k
      seen.add(key)
      let s = this.pus.get(key)
      if (!s) { s = this.add.image(sx(u.x), sy(u.y), PU_IMG[u.k]).setOrigin(0.5, 0.8); s.setScale(52 / s.width); this.pus.set(key, s); this.tweens.add({ targets: s, scale: { from: 0, to: s.scale }, duration: 260, ease: 'Back.easeOut' }) }
      s.setPosition(sx(u.x), sy(u.y) - 8 + Math.sin(this.waveT / 220 + u.t0) * 5).setDepth(sy(u.y))
    }
    this.pus.forEach((s, k) => { if (!seen.has(k)) { this.pus.delete(k); this.tweens.add({ targets: s, scale: 0, alpha: 0, duration: 200, onComplete: () => s.destroy() }) } })
    // البطاريق + الظل
    this.shadows.clear()
    let alive = 0, meP = null
    for (const p of st.p) {
      const v = this.peng.get(p.id)
      if (!v) continue
      if (p.id === this.me) meP = p
      if (p.a) alive++
      const pv = this.prev[p.id] || [p.x, p.y]
      const lx = pv[0] + (p.x - pv[0]) * frac, ly = pv[1] + (p.y - pv[1]) * frac
      // تنعيم التصحيحات اللي بتيجي من السيرفر
      const k = this.mode === 'online' ? 0.55 : 1
      v.rx += (sx(lx) - v.rx) * k; v.ry += (sy(ly) - v.ry) * k
      const spd = Math.hypot(p.vx, p.vy)
      if (!p.a && p.f <= 0) { v.spr.setVisible(false); v.name.setVisible(false); v.fx.clear(); continue }
      v.spr.setVisible(true); v.name.setVisible(true)
      let sink = 0, alpha = 1
      if (!p.a) { const f = p.f / PHYS.fallT; sink = (1 - f) * 70; alpha = f }
      // ميلان وضغط ونطة حسب الحركة (البطريق بيفضل واقف)
      v.bob += dt / 120
      const lean = Phaser.Math.Clamp(p.vx / 900, -0.28, 0.28)
      const sq = p.da > 0 ? 0.14 : Math.min(0.08, spd / 3000)
      const bounce = spd > 30 && p.a ? Math.abs(Math.sin(v.bob)) * 4 : 0
      v.spr.setPosition(v.rx, v.ry + sink - bounce).setRotation(lean).setAlpha(alpha)
      v.spr.setScale(v.base * (1 + sq * 0.6) * (p.a ? 1 : 0.7 + 0.3 * alpha), v.base * (1 - sq) * (p.a ? 1 : 0.7 + 0.3 * alpha))
      v.spr.setFlipX(p.fx < -0.2)
      v.spr.setDepth(v.ry + 5)
      v.name.setPosition(v.rx, v.ry - PENG_H - 4 + sink).setDepth(v.ry + 6).setAlpha(alpha)
      if (p.a) this.shadows.fillStyle(0x0a2a55, 0.28).fillEllipse(v.rx, v.ry + 2, PR * 2.1, PR * 0.75)
      // درع/سرعة/اندفاع قوي
      v.fx.clear().setDepth(v.ry + 7)
      if (p.sh > 0) {
        const pulse = 0.5 + 0.2 * Math.sin(this.waveT / 120)
        v.fx.fillStyle(0x9fe8ff, 0.18 * pulse + 0.08).fillEllipse(v.rx, v.ry - PENG_H * 0.45, PENG_H * 1.05, PENG_H * 1.15)
        v.fx.lineStyle(3, 0xd8f8ff, pulse).strokeEllipse(v.rx, v.ry - PENG_H * 0.45, PENG_H * 1.05, PENG_H * 1.15)
      }
      if (p.pw) { v.fx.lineStyle(4, 0xffc23a, 0.6 + 0.3 * Math.sin(this.waveT / 80)).strokeEllipse(v.rx, v.ry + 2, PR * 2.6, PR * 1.0) }
      if (p.a && !this.o.low) {
        if (p.sp > 0) { this.trailE.setParticleTint(0x7fd8ff); this.trailE.emitParticleAt(v.rx + (Math.random() - 0.5) * 20, v.ry - 6) }
        else if (spd > 140 && Math.random() < 0.5) { this.trailE.setParticleTint(0xffffff); this.trailE.emitParticleAt(v.rx + (Math.random() - 0.5) * 16, v.ry) }
        if (p.da > 0) { this.dashE.setParticleTint(p.pd > 0 ? 0xffb020 : COLORS[p.c]); this.dashE.emitParticleAt(v.rx, v.ry - PENG_H * 0.4, 3) }
      }
    }
    // موجات التصادم
    this.fx.clear()
    this.waves = this.waves.filter((w) => {
      w.t += dt
      const f = w.t / w.d
      if (f >= 1) return false
      this.fx.lineStyle(w.lw * (1 - f), w.c, 0.9 * (1 - f)).strokeEllipse(w.x, w.y, w.r * f * 2, w.r * f * 2 * K)
      return true
    })
    // الكولداون على زرار الاندفاع
    const cdMax = Math.round(this.set.dashCd * HZ)
    this.drawCd(meP && meP.a ? meP.dc / cdMax : 0, meP && meP.pw)
    const left = Math.max(0, this.set.duration * HZ - st.t) / HZ
    this.o.onStats?.({ left, ot: st.ot, alive, total: st.p.length, me: meP ? { a: meP.a, el: meP.el, sp: meP.sp, sh: meP.sh, pw: meP.pw } : null, t: st.t })
  }
  drawCd(f, pw) {
    this.cdArc.clear()
    this.dashBtn.setAlpha(f > 0 ? 0.6 : 1)
    if (pw) this.cdArc.lineStyle(7, 0xffc23a, 0.9).strokeCircle(DASH_BTN.x, DASH_BTN.y, DASH_BTN.r + 6)
    if (f > 0) {
      this.cdArc.fillStyle(0x06142e, 0.55).slice(DASH_BTN.x, DASH_BTN.y, DASH_BTN.r - 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * f, false).fillPath()
    }
  }

  // ===== الأحداث =====
  onEvent(e) {
    const low = this.o.low
    if (e.k === 'hit') {
      const x = sx(e.x), y = sy(e.y) - 30
      this.waves.push({ x, y: y + 30, r: 50 + Math.min(80, e.s / 6), d: 380, t: 0, c: e.sh ? 0x9fe8ff : 0xffffff, lw: 7 })
      this.burstE.emitParticleAt(x, y, low ? 4 : 10)
      if (e.s > 260 && !low) this.cameras.main.shake(120, 0.006)
      this.o.sound?.('hit')
    } else if (e.k === 'dash') { this.o.sound?.('dash') }
    else if (e.k === 'bump') { this.burstE.emitParticleAt(sx(e.x), sy(e.y) - 20, low ? 3 : 6); this.o.sound?.('hit') }
    else if (e.k === 'fall') {
      const x = sx(e.x), y = sy(e.y)
      this.time.delayedCall(250, () => {
        this.splashE.emitParticleAt(x, y, low ? 8 : 22)
        this.waves.push({ x, y, r: 70, d: 700, t: 0, c: 0xd8f8ff, lw: 6 })
        this.o.sound?.('splash')
      })
      if (e.id === this.me) this.o.vibrate?.(80)
    } else if (e.k === 'obfall') {
      this.chunkE.emitParticleAt(sx(e.x), sy(e.y), low ? 4 : 10); this.o.sound?.('splash')
    } else if (e.k === 'crack') {
      this.o.sound?.('crack')
      const st = this.st, R = st ? st.R : R0
      for (let i = 0; i < (low ? 4 : 10); i++) { const a = Math.random() * Math.PI * 2; this.chunkE.emitParticleAt(sx(Math.cos(a) * R), sy(Math.sin(a) * R), 2) }
    } else if (e.k === 'pu') {
      const v = this.peng.get(e.id)
      if (v) { this.dashE.setParticleTint([0x7fd8ff, 0xbfefff, 0xffc23a][e.p]); this.dashE.emitParticleAt(v.rx, v.ry - 50, low ? 6 : 16) }
      this.o.sound?.('power')
    } else if (e.k === 'ot') this.o.onOvertime?.()
  }
  finish(res, win) {
    this.o.onEnd?.({ res, win, log: this.log, mode: this.mode })
    if (win === this.me && !this.o.low) { this.confE.explode(60); this.time.delayedCall(300, () => this.confE.explode(40)) }
  }
  getInput() { return { x: this.inp.x, y: this.inp.y, dn: this.dashN } }
}

export function createIce(el, opts) {
  const scene = new IceScene(opts)
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: el,
    width: W,
    height: H,
    backgroundColor: '#0a3a7a',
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
