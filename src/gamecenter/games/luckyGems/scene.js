// 💎 LUCKY GEMS — مشهد Phaser: البكرات بس. النتيجة دايماً من السيرفر، والمشهد بيحرّكها
// فكرة البكرات (حاويات بتلف وبتبدّل الرموز) مستوحاة من phaser-slot-machine-demo (رخصة MIT، شوف LICENSE-phaser-slot-machine-demo.txt)
// مكتوبة من جديد. مفيش أي صور ولا أصوات من المشروع ده
import Phaser from 'phaser'

// الترتيب لازم يطابق السيرفر (lucklib.js GEMS_W): من الأرخص للأغلى
export const SYMBOLS = ['cherry', 'watermelon', 'grapes', 'bell', 'star', 'ruby', 'crown', 'diamond']
export const LINES = [[1, 1, 1, 1, 1], [0, 0, 0, 0, 0], [2, 2, 2, 2, 2], [0, 1, 2, 1, 0], [2, 1, 0, 1, 2]]
const LINE_COLORS = [0xffd24a, 0x4ad8ff, 0xff5ad1, 0x7dff6a, 0xffa040]

const W = 720, H = 690
const FRAME_Y = 30 // reel_frame.webp مقاسها 720×494
const COL_X0 = 50.5, COL_PITCH = 127.5, CELL_W = 108.5
const ROW_Y0 = 51, ROW_PITCH = 134.5, CELL_H = 117
const SYM = 104
const colX = (c) => COL_X0 + CELL_W / 2 + c * COL_PITCH
const rowY = (r) => FRAME_Y + ROW_Y0 + CELL_H / 2 + r * ROW_PITCH
const SPEED = 2.6 // بكسل لكل ms وهي بتلف
const rnd = () => Math.floor(Math.random() * SYMBOLS.length)

class Reel {
  constructor(scene, c) {
    this.scene = scene; this.c = c
    this.offset = 0 // من 0 لـ ROW_PITCH
    this.state = 'idle' // idle | spin | stop
    // ٥ رموز: واحد فوق الشباك، ٣ جوه، وواحد تحت
    this.syms = []
    for (let i = 0; i < 5; i++) {
      const s = scene.add.image(colX(c), 0, 'sym_' + SYMBOLS[rnd()]).setDisplaySize(SYM, SYM)
      this.syms.push(s)
    }
    this.queue = []
    this.layout()
  }
  layout() {
    this.syms.forEach((s, i) => { s.y = rowY(i - 1) + this.offset })
  }
  setGrid(col) { // col = [فوق، نص، تحت]
    for (let r = 0; r < 3; r++) this.syms[r + 1].setTexture('sym_' + SYMBOLS[col[r]]).setDisplaySize(SYM, SYM)
  }
  current() { return [1, 2, 3].map((i) => SYMBOLS.indexOf(this.syms[i].texture.key.slice(4))) }
  start() {
    this.state = 'spin'; this.queue = []
    this.syms.forEach((s) => { this.scene.tweens.killTweensOf(s); s.setAlpha(1).setDisplaySize(SYM, SYM) })
  }
  // الرموز اللي هتنزل من فوق بالترتيب: تحت، نص، فوق، وبعدهم رمز عشوائي فوق الشباك
  stopWith(col, onDone) {
    this.queue = [col[2], col[1], col[0], rnd()]
    this.final = col; this.onDone = onDone; this.state = 'stop'
  }
  step(dt) {
    if (this.state === 'idle') return
    this.offset += SPEED * dt
    while (this.offset >= ROW_PITCH) {
      this.offset -= ROW_PITCH
      // اللي تحت خرج: نرجعه فوق
      const out = this.syms.pop()
      let k
      if (this.state === 'stop') {
        k = this.queue.shift()
        if (this.queue.length === 0) { this.syms.unshift(out); out.setTexture('sym_' + SYMBOLS[k]).setDisplaySize(SYM, SYM); this.land(); return }
      } else k = rnd()
      out.setTexture('sym_' + SYMBOLS[k]).setDisplaySize(SYM, SYM)
      this.syms.unshift(out)
    }
    this.layout()
  }
  land() {
    this.state = 'idle'
    this.offset = 0
    this.layout()
    // نطة صغيرة وهي بتقف
    this.syms.forEach((s) => this.scene.tweens.add({ targets: s, y: s.y + 14, duration: 90, yoyo: true, ease: 'Quad.easeOut' }))
    const cb = this.onDone; this.onDone = null
    if (cb) cb()
  }
}

class GemsScene extends Phaser.Scene {
  constructor(base, hooks) { super('gems'); this.base = base; this.hooks = hooks }
  preload() {
    const b = this.base + 'games/lucky-gems/'
    this.load.image('bg', b + 'background.webp')
    this.load.image('frame', b + 'reel_frame.webp')
    this.load.image('play', b + 'play_button.webp')
    SYMBOLS.forEach((s) => this.load.image('sym_' + s, b + 'symbol_' + s + '.webp'))
    this.load.on('loaderror', (f) => this.hooks.onError?.(new Error('asset: ' + f.key)))
  }
  create() {
    const bg = this.add.image(W / 2, H / 2, 'bg')
    bg.setScale(Math.max(W / bg.width, H / bg.height))
    // الرموز تحت الإطار، ومقصوصة على الشباك بس
    const maskG = this.make.graphics({ x: 0, y: 0, add: false })
    maskG.fillStyle(0xffffff).fillRect(COL_X0, FRAME_Y + ROW_Y0, 5 * COL_PITCH, 3 * ROW_PITCH - (ROW_PITCH - CELL_H))
    const mask = maskG.createGeometryMask()
    this.reels = []
    for (let c = 0; c < 5; c++) {
      const r = new Reel(this, c)
      r.syms.forEach((s) => s.setMask(mask))
      this.reels.push(r)
    }
    this.add.image(W / 2, FRAME_Y + 247, 'frame')
    this.lineG = this.add.graphics()
    this.play = this.add.image(W / 2, 608, 'play').setDisplaySize(130, 130).setInteractive({ useHandCursor: true })
    this.play.on('pointerdown', () => { if (!this.busy) this.hooks.onPlay?.() })
    this.tweens.add({ targets: this.play, scale: this.play.scale * 1.05, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' })
    this.busy = false
    this.hooks.onReady?.()
  }
  update(_, dt) {
    const d = Math.min(dt, 50)
    for (const r of this.reels || []) r.step(d)
  }
  grid() { return this.reels.map((r) => r.current()) }
  setBusy(b) {
    this.busy = b
    this.play.setAlpha(b ? 0.55 : 1)
  }
  startSpin() {
    this.clearLines()
    this.setBusy(true)
    this.reels.forEach((r) => r.start())
  }
  // g[بكرة][صف] من السيرفر. بيرجّع Promise لما آخر بكرة تقف
  stopAt(g) {
    return new Promise((resolve) => {
      let left = 5
      this.reels.forEach((r, c) => {
        this.time.delayedCall(250 + c * 220, () => r.stopWith(g[c], () => { if (--left === 0) { this.setBusy(false); resolve() } }))
      })
    })
  }
  clearLines() {
    this.lineG.clear()
    this.lineTimer?.remove()
    this.lineTimer = null
    this.reels.forEach((r) => r.syms.forEach((s) => { this.tweens.killTweensOf(s); s.setAlpha(1).setDisplaySize(SYM, SYM) }))
    if (this.reels.every((r) => r.state === 'idle')) this.reels.forEach((r) => r.layout())
  }
  // نرسم الخطوط الكسبانة وننوّر رموزها، واحد ورا التاني
  showLines(lines) {
    this.clearLines()
    if (!lines?.length) return
    let k = 0
    const draw = () => {
      const ln = lines[k % lines.length]; k++
      const path = LINES[ln.i]
      this.lineG.clear()
      this.lineG.lineStyle(10, LINE_COLORS[ln.i], 0.35)
      this.lineG.beginPath()
      path.forEach((row, c) => (c ? this.lineG.lineTo(colX(c), rowY(row)) : this.lineG.moveTo(colX(c), rowY(row))))
      this.lineG.strokePath()
      this.lineG.lineStyle(4, LINE_COLORS[ln.i], 1)
      this.lineG.beginPath()
      path.forEach((row, c) => (c ? this.lineG.lineTo(colX(c), rowY(row)) : this.lineG.moveTo(colX(c), rowY(row))))
      this.lineG.strokePath()
      for (let c = 0; c < 5; c++) {
        const s = this.reels[c].syms[path[c] + 1]
        this.tweens.killTweensOf(s)
        s.setDisplaySize(SYM, SYM).setAlpha(c < ln.n ? 1 : 0.45)
        if (c < ln.n) this.tweens.add({ targets: s, scaleX: s.scaleX * 1.12, scaleY: s.scaleY * 1.12, duration: 260, yoyo: true, repeat: 1 })
      }
    }
    draw()
    if (lines.length > 1) this.lineTimer = this.time.addEvent({ delay: 1400, loop: true, callback: draw })
  }
}

// mount: بيبني اللعبة جوه el. كل لعبة في المركز بتصدّر نفس الشكل ده
export function createGems(el, { base, onPlay, onReady, onError }) {
  const scene = new GemsScene(base, { onPlay, onReady, onError })
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: el,
    width: W,
    height: H,
    backgroundColor: '#0c0847',
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    // مفيش صوت خالص: علشان مانلمسش الصوت بتاع الروم (LiveKit)
    audio: { noAudio: true },
    banner: false,
    fps: { target: 60, limit: 60 },
    render: { antialias: true, powerPreference: 'low-power' },
    scene,
  })
  return {
    game,
    startSpin: () => scene.startSpin(),
    stopAt: (g) => scene.stopAt(g),
    showLines: (l) => scene.showLines(l),
    grid: () => scene.grid(),
    pause: () => { try { game.loop.sleep() } catch (_) { /* */ } },
    resume: () => { try { game.loop.wake() } catch (_) { /* */ } },
    destroy: () => { try { game.destroy(true) } catch (_) { /* */ } },
  }
}
