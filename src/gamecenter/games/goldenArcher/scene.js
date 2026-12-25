// 🏹 GOLDEN ARCHER — مشهد Phaser: القوس والوتر والسهم والأهداف والمؤثرات
// الحسبة (مكان الأهداف والإصابة والنقاط) من sim.js — نفس الكود اللي السيرفر بيعيد بيه حساب الجولة
// المشهد مابيقررش النتيجة الرسمية: بيعرض بس، والسيرفر بيحسب من الأسهم
import Phaser from 'phaser'
import { W, H, FIELD, FLIGHT, MIN_GAP, schedule, posAt, resolve } from './sim.js'

// القوس (bow.webp مقاسه 113×560 بعد شيل الوتر): الوتر بيترسم في اللعبة علشان يتشد
const BOW_W = 113, BOW_H = 560, BOW_SCALE = 0.62
const BOW_ORIGIN = { x: 0.34, y: 0.5 } // نص المسكة
const STRING_X = 108.3, STRING_TOP = 36, STRING_BOT = 513, NOCK_Y = 274.5
const PULL = 62 // أقصى شد للوتر (بكسل الصورة)
const BOW_POS = { x: 360, y: 1105 }
const ARROW_LEN = 250 // طول السهم على الشاشة
const AIM_Y = { min: 120, max: 900 }
const TYPE_IMG = { normal: 'target_normal', gold: 'target_gold', special: 'target_special' }

class ArcherScene extends Phaser.Scene {
  constructor(opts) { super('archer'); this.o = opts }

  preload() {
    const b = this.o.base + 'games/golden-archer/'
    ;['background', 'bow', 'arrow', 'crosshair', 'shoot_button', 'target_normal', 'target_gold', 'target_special', 'trophy'].forEach((k) => this.load.image(k, b + k + '.webp'))
    this.load.on('loaderror', (f) => this.o.onError?.(new Error('asset ' + f.key)))
  }

  create() {
    // نقط صغيرة للمؤثرات (من غير صور زيادة)
    const g = this.make.graphics({ x: 0, y: 0, add: false })
    g.fillStyle(0xffffff, 1); g.fillCircle(8, 8, 8); g.generateTexture('spark', 16, 16); g.clear()
    g.fillStyle(0xffffff, 1); g.fillTriangle(8, 0, 16, 8, 8, 16); g.fillTriangle(8, 0, 0, 8, 8, 16); g.generateTexture('crystal', 16, 16); g.destroy()

    this.add.image(W / 2, H / 2, 'background').setDisplaySize(W, H)
    this.targetLayer = this.add.layer()
    this.fxLayer = this.add.layer()
    this.arrows = this.add.group({ classType: Phaser.GameObjects.Image, maxSize: 12 })
    this.pool = { normal: [], gold: [], special: [] }
    this.sprites = new Map() // id → sprite

    // القوس + الوتر + السهم اللي عليه
    this.bow = this.add.image(BOW_POS.x, BOW_POS.y, 'bow').setOrigin(BOW_ORIGIN.x, BOW_ORIGIN.y).setScale(BOW_SCALE).setDepth(20)
    this.string = this.add.graphics().setDepth(21)
    this.nocked = this.add.image(0, 0, 'arrow').setOrigin(0.02, 0.5).setDepth(22)
    this.nocked.setScale(ARROW_LEN / this.nocked.width)
    this.pull = 0
    this.aim = { x: W / 2, y: 420 }
    this.cross = this.add.image(this.aim.x, this.aim.y, 'crosshair').setDisplaySize(96, 98).setDepth(40).setAlpha(0.95)
    this.shootBtn = this.add.image(612, 1150, 'shoot_button').setDisplaySize(150, 150).setDepth(45).setInteractive({ useHandCursor: true })
    this.shootBtn.on('pointerdown', (p, x, y, ev) => { ev?.stopPropagation?.(); this.pressBtn(); this.fire() })

    // اللمس: بيحرّك التصويب بس. الماوس: الحركة بتصوّب والضغطة بتضرب
    this.input.on('pointerdown', (p, over) => {
      if (over && over.includes(this.shootBtn)) return
      this.setAim(p.worldX, p.worldY)
      if (!p.wasTouch) this.fire()
    })
    this.input.on('pointermove', (p) => {
      if (p.wasTouch && !p.isDown) return
      if (p.isDown && p.downElement && this.shootBtn.getBounds().contains(p.downX, p.downY)) return
      this.setAim(p.worldX, p.worldY)
    })
    this.keys = this.input.keyboard?.addKeys('SPACE,ENTER,LEFT,RIGHT,UP,DOWN')
    this.input.keyboard?.on('keydown-SPACE', () => this.fire())
    this.input.keyboard?.on('keydown-ENTER', () => this.fire())

    // مؤثرات
    this.trail = this.add.particles(0, 0, 'spark', { lifespan: 260, speed: 0, scale: { start: 0.55, end: 0 }, alpha: { start: 0.9, end: 0 }, tint: [0xffe07a, 0xffc23a], frequency: 14, emitting: false, blendMode: 'ADD' }).setDepth(30)
    this.state = 'idle'
    this.layoutBow()
    this.o.onReady?.()
  }

  // ===== الجولة =====
  // round: { seed, set, mode:'solo'|'ch', startAt (ms سيرفر), offset (فرق ساعة السيرفر) }
  startRound(round) {
    this.clearRound()
    this.round = round
    this.list = schedule(round.seed, round.set)
    this.dead = {}
    this.shots = []
    this.flying = []
    this.stats = { score: 0, shots: 0, hits: 0, bulls: 0, combo: 0, maxCombo: 0 }
    this.dur = round.set.duration * 1000
    this.gameT = 0
    this.lastShot = -MIN_GAP
    this.pull = 1
    this.state = 'play'
    this.lastEmit = 0
    this.emit(true)
  }
  clearRound() {
    this.sprites.forEach((s) => this.release(s)); this.sprites.clear()
    this.arrows?.getChildren().forEach((a) => { this.tweens.killTweensOf(a); a.setActive(false).setVisible(false) })
    this.state = 'idle'
  }
  // وقت الجولة: في التحدي من ساعة السيرفر (مابيقفش)، وفي الفردي بيقف لما اللعبة تتصغّر
  now() {
    if (!this.round) return 0
    if (this.round.mode === 'ch') return Date.now() + this.round.offset - this.round.startAt
    return this.gameT
  }
  setPaused(p) { this.pausedSolo = p }

  update(_, dtRaw) {
    const dt = Math.min(dtRaw, 100)
    // تصويب بالكيبورد
    if (this.keys) {
      const k = this.keys, sp = 0.7 * dt
      if (k.LEFT.isDown || k.RIGHT.isDown || k.UP.isDown || k.DOWN.isDown) this.setAim(this.aim.x + (k.RIGHT.isDown - k.LEFT.isDown) * sp, this.aim.y + (k.DOWN.isDown - k.UP.isDown) * sp)
    }
    if (this.state !== 'play') { this.layoutBow(); return }
    if (this.round.mode !== 'ch' && !this.pausedSolo) this.gameT += dt
    const t = this.now()
    // شد الوتر وهو بيتعبّى (Bow Draw)
    const since = t - this.lastShot
    const want = since >= MIN_GAP ? 1 : Math.max(0, (since - 90) / (MIN_GAP - 90))
    this.pull = want
    this.layoutBow()
    this.drawTargets(t)
    this.landArrows(t)
    this.fxDecay?.()
    if (t - this.lastEmit > 100) this.emit()
    if (t >= this.dur && !this.flying.length) this.endRound()
  }

  // ===== الأهداف =====
  take(type) {
    const s = this.pool[type].pop() || this.targetLayer.add(this.add.image(0, 0, TYPE_IMG[type]))
    s.setActive(true).setVisible(true).setAlpha(1)
    s.ttype = type
    if (s.glow) s.glow.setVisible(true)
    return s
  }
  release(s) {
    this.tweens.killTweensOf(s)
    s.setActive(false).setVisible(false)
    if (s.glow) { this.tweens.killTweensOf(s.glow); s.glow.setVisible(false) }
    if (s.stuck) { s.stuck.forEach((a) => a.setActive(false).setVisible(false)); s.stuck = null }
    this.pool[s.ttype].push(s)
  }
  drawTargets(t) {
    const seen = new Set()
    for (let i = 0; i < this.list.length; i++) {
      const tg = this.list[i]
      if (t < tg.t0 - 10 || t >= tg.t0 + tg.life + 220) continue
      if (this.dead[tg.id]) continue
      const live = t >= tg.t0 && t < tg.t0 + tg.life
      const p = live ? posAt(tg, t) : posAt(tg, Math.min(Math.max(t, tg.t0), tg.t0 + tg.life - 1))
      let s = this.sprites.get(tg.id)
      if (!s) {
        s = this.take(tg.type); s.tid = tg.id; s.setDepth(tg.id); this.sprites.set(tg.id, s)
        if (tg.type === 'special' && !this.o.low) {
          if (!s.glow) s.glow = this.targetLayer.add(this.add.image(0, 0, 'spark').setTint(0xb06bff).setBlendMode('ADD'))
          s.glow.setVisible(true).setAlpha(0.5)
          this.tweens.add({ targets: s.glow, alpha: { from: 0.25, to: 0.7 }, duration: 380, yoyo: true, repeat: -1 })
        }
      }
      seen.add(tg.id)
      // ظهور واختفاء (شكل بس — الإصابة بتتحسب على الوقت الحقيقي للهدف)
      const k = t < tg.t0 + 150 ? Math.max(0.05, (t - tg.t0) / 150) : !live ? Math.max(0, 1 - (t - tg.t0 - tg.life) / 220) : 1
      const d = tg.r * 2 * (0.7 + 0.3 * k)
      s.setPosition(p.x, p.y).setDisplaySize(d, d).setAlpha(k)
      if (s.glow?.visible) s.glow.setPosition(p.x, p.y).setDisplaySize(d * 1.35, d * 1.35)
      if (s.stuck) s.stuck.forEach((a) => a.setPosition(p.x + a.ox, p.y + a.oy).setAlpha(k))
    }
    this.sprites.forEach((s, id) => { if (!seen.has(id) && !s.dying) { this.release(s); this.sprites.delete(id) } })
  }

  // ===== التصويب والإطلاق =====
  setAim(x, y) {
    this.aim.x = Phaser.Math.Clamp(x, 20, W - 20)
    this.aim.y = Phaser.Math.Clamp(y, AIM_Y.min, AIM_Y.max)
    this.cross?.setPosition(this.aim.x, this.aim.y)
  }
  angle() {
    const a = Math.atan2(this.aim.y - BOW_POS.y, this.aim.x - BOW_POS.x)
    return Phaser.Math.Clamp(a, -Math.PI + 0.3, -0.3)
  }
  // نقطة من صورة القوس → مكانها في الشاشة
  bowPoint(lx, ly) {
    const r = this.bow.rotation, s = BOW_SCALE
    const x = (lx - BOW_ORIGIN.x * BOW_W) * s, y = (ly - BOW_ORIGIN.y * BOW_H) * s
    return { x: BOW_POS.x + x * Math.cos(r) - y * Math.sin(r), y: BOW_POS.y + x * Math.sin(r) + y * Math.cos(r) }
  }
  layoutBow() {
    const a = this.angle()
    this.bow.setRotation(a + Math.PI) // القوس في الصورة بيبص للشمال
    const top = this.bowPoint(STRING_X, STRING_TOP), bot = this.bowPoint(STRING_X, STRING_BOT)
    const nock = this.bowPoint(STRING_X + PULL * this.pull, NOCK_Y)
    this.string.clear().lineStyle(3, 0x2a4fd6, 1).beginPath().moveTo(top.x, top.y).lineTo(nock.x, nock.y).lineTo(bot.x, bot.y).strokePath()
    this.string.lineStyle(1, 0xaecbff, 0.8).beginPath().moveTo(top.x, top.y).lineTo(nock.x, nock.y).lineTo(bot.x, bot.y).strokePath()
    const ready = this.state === 'play' ? this.pull > 0.15 : true
    this.nocked.setVisible(ready).setPosition(nock.x, nock.y).setRotation(a).setAlpha(this.state === 'play' ? Math.min(1, this.pull * 1.4) : 1)
    this.nock = nock
  }
  pressBtn() {
    this.tweens.add({ targets: this.shootBtn, scaleX: this.shootBtn.scaleX * 0.9, scaleY: this.shootBtn.scaleY * 0.9, duration: 70, yoyo: true })
  }
  fire() {
    if (this.state !== 'play' || this.pausedSolo) return
    const t = Math.round(this.now())
    if (t < 0 || t > this.dur) return
    if (t - this.lastShot < MIN_GAP) return
    const shot = { t, x: Math.round(this.aim.x), y: Math.round(this.aim.y) }
    this.shots.push(shot); this.lastShot = t; this.stats.shots++
    this.o.sound?.('arrow_release')
    setTimeout(() => this.o.sound?.('bow_draw'), 90)
    // السهم بيطير لحد نقطة التصويب (الإصابة بتتحسب لما يوصل)
    const a = this.angle(), n = this.nock
    const arrow = this.arrows.get(0, 0, 'arrow')
    if (!arrow) return
    arrow.setActive(true).setVisible(true).setDepth(35).setOrigin(1, 0.5).setAlpha(1)
    const sc = ARROW_LEN / arrow.width
    arrow.setScale(sc).setRotation(Math.atan2(shot.y - n.y, shot.x - n.x))
    const tip = { x: n.x + Math.cos(a) * ARROW_LEN, y: n.y + Math.sin(a) * ARROW_LEN }
    arrow.setPosition(tip.x, tip.y)
    this.tweens.add({ targets: arrow, x: shot.x, y: shot.y, scaleX: sc * 0.5, scaleY: sc * 0.5, duration: FLIGHT, ease: 'Sine.easeOut' })
    if (!this.o.low) { this.trail.startFollow(arrow, -Math.cos(arrow.rotation) * 20, -Math.sin(arrow.rotation) * 20); this.trail.start() }
    this.flying.push({ shot, arrow, at: t + FLIGHT })
    this.pull = 0
    this.emit(true)
  }
  landArrows(t) {
    while (this.flying.length && t >= this.flying[0].at) {
      const f = this.flying.shift()
      if (!this.flying.length) this.trail.stop()
      const hit = resolve(this.list, this.dead, f.shot, this.round.set)
      if (hit) this.onHit(hit, f)
      else this.onMiss(f)
    }
  }
  onHit(hit, f) {
    const st = this.stats
    st.score += hit.pts; st.hits++; st.combo++; st.maxCombo = Math.max(st.maxCombo, st.combo)
    if (hit.ring === 2) st.bulls++
    const s = this.sprites.get(hit.id)
    const arrow = f.arrow
    this.tweens.killTweensOf(arrow)
    arrow.setPosition(f.shot.x, f.shot.y)
    if (s) {
      s.dying = true
      arrow.ox = f.shot.x - s.x; arrow.oy = f.shot.y - s.y
      ;(s.stuck = s.stuck || []).push(arrow)
      // رد فعل الهدف: نطة وبعدين يختفي
      const d = s.displayWidth
      this.tweens.add({ targets: s, displayWidth: d * 1.18, displayHeight: d * 1.18, duration: 110, yoyo: true, onComplete: () => {
        this.tweens.add({ targets: [s, ...(s.stuck || [])], alpha: 0, duration: 260, onComplete: () => { s.dying = false; this.release(s); this.sprites.delete(hit.id) } })
      } })
    } else this.fadeArrow(arrow)
    const colors = hit.type === 'special' ? [0xc58cff, 0x8a3dff, 0xffffff] : hit.type === 'gold' ? [0xffe07a, 0xffc23a, 0x7ab8ff] : [0xffe07a, 0xffffff]
    this.burst(f.shot.x, f.shot.y, hit.ring === 2 ? 26 : 14, colors, hit.type === 'special' ? 'crystal' : 'spark')
    this.floatText(f.shot.x, f.shot.y - 30, '+' + hit.pts, hit.type === 'special' ? '#e3c2ff' : '#ffe07a', 46)
    if (hit.ring === 2) {
      this.o.sound?.('bullseye')
      this.floatText(W / 2, 330, Math.random() < 0.5 ? 'BULLSEYE!' : 'PERFECT!', '#fff3b0', 64, true)
      if (!this.o.low) this.cameras.main.shake(140, 0.005)
      this.o.vibrate?.(30)
    } else this.o.sound?.('target_hit')
    this.emit(true)
  }
  onMiss(f) {
    this.stats.combo = 0
    this.fadeArrow(f.arrow)
    this.emit(true)
  }
  fadeArrow(a) {
    this.tweens.add({ targets: a, alpha: 0, y: a.y - 20, duration: 240, onComplete: () => a.setActive(false).setVisible(false) })
  }
  burst(x, y, n, tint, tex) {
    if (this.o.low) n = Math.ceil(n / 3)
    const e = this.add.particles(x, y, tex, { speed: { min: 120, max: 360 }, angle: { min: 0, max: 360 }, lifespan: { min: 300, max: 650 }, scale: { start: tex === 'crystal' ? 1 : 0.7, end: 0 }, tint, blendMode: 'ADD', emitting: false }).setDepth(38)
    e.explode(n)
    this.time.delayedCall(800, () => e.destroy())
  }
  floatText(x, y, text, color, size, big) {
    const t = this.add.text(x, y, text, { fontFamily: 'Arial Black, Arial, sans-serif', fontSize: size + 'px', color, stroke: '#3a1d00', strokeThickness: big ? 8 : 6 }).setOrigin(0.5).setDepth(50)
    if (big) t.setShadow(0, 0, '#ffd34a', 18, true, true)
    this.tweens.add({ targets: t, y: y - (big ? 40 : 70), alpha: { from: 1, to: 0 }, scale: big ? { from: 0.6, to: 1.15 } : 1, duration: big ? 900 : 700, ease: 'Cubic.easeOut', onComplete: () => t.destroy() })
  }
  emit(force) {
    const t = this.now()
    this.lastEmit = t
    this.o.onStats?.({ t: Math.max(0, Math.min(this.dur, t)), left: Math.max(0, this.dur - t), ...this.stats })
    void force
  }
  endRound() {
    this.state = 'over'
    this.trail.stop()
    this.emit(true)
    this.o.onEnd?.({ shots: this.shots.slice(), stats: { ...this.stats } })
  }
  stopRound() { this.clearRound(); this.round = null }
}

// mount: نفس شكل باقي ألعاب المركز
export function createArcher(el, opts) {
  const scene = new ArcherScene(opts)
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: el,
    width: W,
    height: H,
    backgroundColor: '#0b1a3a',
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    // صوت Phaser مقفول: الأصوات من audio.js (AudioContext لوحده، بعيد عن صوت الروم)
    audio: { noAudio: true },
    banner: false,
    fps: { target: 60, limit: 60 },
    render: { antialias: true, powerPreference: 'low-power' },
    input: { activePointers: 2 },
    scene,
  })
  return {
    game,
    start: (round) => scene.startRound(round),
    stop: () => scene.stopRound(),
    setPaused: (p) => scene.setPaused(p),
    setLow: (v) => { opts.low = v },
    pause: () => { try { game.loop.sleep() } catch (_) { /* */ } },
    resume: () => { try { game.loop.wake() } catch (_) { /* */ } },
    destroy: () => { try { game.destroy(true) } catch (_) { /* */ } },
    fire: () => scene.fire(),
    _scene: scene,
  }
}

export { FIELD }
