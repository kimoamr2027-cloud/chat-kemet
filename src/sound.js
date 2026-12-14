// أصوات الشات (معمولة بالكود، من غير ملفات)
// الآيفون مش بيسمح بالصوت غير بعد أول لمسة، فبنفتح الصوت مع أول لمسة في التطبيق
import { isIOS } from './browser.js'

let ctx
// وإحنا بنسجّل فويس مانشغّلش أي صوت (علشان المايك والسماعة مايتخانقوش)
let busy = false
export const setAudioBusy = (b) => { busy = b }
// 🎙 وانت في غرفة صوتية: أصوات الشات كلها بتسكت، ومابنلمسش الصوت مع كل دوسة
// (على الآيفون كل دوسة كانت بتشغّل صوت فاضي وتفتح الصوت من الأول، فصوت الغرفة يتقطّع أو يوطى)
let voiceOn = false
export const setVoiceActive = (b) => { voiceOn = !!b }
function getCtx() {
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)()
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
    return ctx
  } catch { return null }
}
function unlock() {
  if (voiceOn) return
  const c = getCtx()
  if (!c) return
  try {
    const b = c.createBuffer(1, 1, 22050)
    const s = c.createBufferSource()
    s.buffer = b; s.connect(c.destination); s.start(0)
  } catch {}
  if (c.state === 'running') ['touchend', 'pointerdown', 'keydown'].forEach((e) => window.removeEventListener(e, unlock, true))
}
// الآيفون بس محتاج الفتح ده؛ باقي الموبايلات بنعمل الصوت وقت ما نحتاجه
if (typeof window !== 'undefined' && isIOS()) ['touchend', 'pointerdown', 'keydown'].forEach((e) => window.addEventListener(e, unlock, true))

// نغمة: كل نوتة [تردد، بداية، مدة]
function play(notes, { type = 'sine', vol = 0.16 } = {}) {
  if (busy || voiceOn || document.visibilityState === 'hidden') return
  const c = getCtx()
  if (!c) return
  if (c.state !== 'running') {
    c.resume().then(() => c.state === 'running' && !busy && tones(c, notes, type, vol)).catch(() => {})
    return
  }
  tones(c, notes, type, vol)
}
function tones(c, notes, type, vol) {
  const t0 = c.currentTime + 0.01
  for (const [f, at, d] of notes) {
    const o = c.createOscillator()
    const g = c.createGain()
    o.type = type
    o.frequency.setValueAtTime(f, t0 + at)
    g.gain.setValueAtTime(0.0001, t0 + at)
    g.gain.exponentialRampToValueAtTime(vol, t0 + at + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + d)
    o.connect(g).connect(c.destination)
    o.start(t0 + at)
    o.stop(t0 + at + d + 0.02)
  }
}

// رسالة خاص: "تن-تن"
export const playMessage = () => play([[880, 0, 0.18], [1175, 0.13, 0.28]])
// حد دخل الغرفة: نغمة طالعة هادية
export const playJoin = () => play([[523, 0, 0.22], [659, 0.1, 0.22], [784, 0.2, 0.35]], { type: 'triangle', vol: 0.13 })
// إشعار عام
export const playNotif = () => play([[880, 0, 0.14], [660, 0.12, 0.2]])

// الإعداد بيتقري وقت الصوت علشان لو اتغيّر من الإعدادات يتطبق على طول
export function soundOn(key) {
  try { return JSON.parse(localStorage.getItem('kemet-settings') || '{}').on?.[key] !== false } catch { return true }
}

// لودو
export const playDice = () => play([[300, 0, 0.05], [420, 0.06, 0.05], [350, 0.12, 0.05], [520, 0.18, 0.08]], { type: 'square', vol: 0.05 })
export const playStep = () => play([[660, 0, 0.09]], { type: 'triangle', vol: 0.12 })
export const playTurn = () => play([[784, 0, 0.15], [988, 0.12, 0.25]], { vol: 0.14 })
export const playWin = () => play([[523, 0, 0.18], [659, 0.15, 0.18], [784, 0.3, 0.18], [1047, 0.45, 0.5]], { type: 'triangle', vol: 0.16 })

// المؤثرات المقصودة داخل الغرفة، مستقلة عن أصوات الإشعارات.
export const ROOM_SOUND_EFFECTS = [
  { id: 'cheer', label: 'تشجيع', icon: '🙌', noise: [[0, .32, 700], [.25, .37, 1200], [.52, .32, 950]] },
  { id: 'win', label: 'فوز', icon: '🏆', notes: [[523, 0, .15], [659, .13, .15], [784, .26, .15], [1047, .39, .4]] },
  { id: 'kiss', label: 'قبلة', icon: '💋', noise: [[0, .09, 1900], [.12, .09, 1400]], notes: [[740, .04, .13]] },
  { id: 'whistle', label: 'صفارة', icon: '📣', notes: [[1890, 0, .14], [2350, .1, .22], [2010, .3, .13]], type: 'sine' },
  { id: 'clap', label: 'تصفيق', icon: '👏', noise: [[0, .12, 1700], [.17, .11, 1450], [.33, .12, 1850], [.5, .11, 1300]] },
  { id: 'laugh', label: 'ضحكة', icon: '😄', notes: [[390, 0, .12], [470, .13, .1], [420, .26, .13], [340, .4, .18]] },
  { id: 'romantic', label: 'رومانسي', icon: '💗', notes: [[523, 0, .28], [659, .14, .3], [880, .28, .46]], type: 'sine' },
  { id: 'welcome', label: 'ترحيب', icon: '👋', notes: [[659, 0, .16], [880, .14, .19], [988, .32, .3]] },
  { id: 'game', label: 'ألعاب', icon: '🎮', notes: [[392, 0, .08], [523, .1, .08], [784, .2, .1], [1047, .31, .2]], type: 'square' },
]
export const ROOM_SOUND_DELAY = 1800
export const isRoomSound = (id) => ROOM_SOUND_EFFECTS.some((effect) => effect.id === id)
export const prepareRoomSound = () => { getCtx() }

let noiseBuffer
export function playRoomSound(id) {
  const effect = ROOM_SOUND_EFFECTS.find((item) => item.id === id)
  if (!effect || busy || document.hidden) return
  const c = getCtx()
  if (!c) return
  const playEffect = () => {
    if (c.state !== 'running' || busy || document.hidden) return
    if (effect.notes) tones(c, effect.notes, effect.type || 'triangle', .05)
    if (!effect.noise) return
    if (!noiseBuffer) {
      noiseBuffer = c.createBuffer(1, Math.ceil(c.sampleRate * .4), c.sampleRate)
      const samples = noiseBuffer.getChannelData(0)
      for (let i = 0; i < samples.length; i += 1) samples[i] = Math.random() * 2 - 1
    }
    for (const [offset, duration, pitch] of effect.noise) {
      const time = c.currentTime + .01 + offset
      const source = c.createBufferSource()
      const filter = c.createBiquadFilter()
      const gain = c.createGain()
      source.buffer = noiseBuffer
      filter.type = 'bandpass'
      filter.frequency.value = pitch
      gain.gain.setValueAtTime(.0001, time)
      gain.gain.exponentialRampToValueAtTime(.16, time + .008)
      gain.gain.exponentialRampToValueAtTime(.0001, time + duration)
      source.connect(filter).connect(gain).connect(c.destination)
      source.start(time)
      source.stop(time + duration + .01)
    }
  }
  if (c.state === 'running') playEffect()
  else c.resume().then(playEffect).catch(() => {})
}
