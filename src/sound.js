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
let themeSound

// The theme clips are local cues. Play only in response to an app action.
export function playThemeSound(cue, { inRoom = false } = {}) {
  if (busy || (voiceOn && !inRoom) || document.hidden || !soundOn('sound')) return
  themeSound?.pause()
  themeSound = new Audio(`${import.meta.env.BASE_URL}themes/royal-night/${cue}.m4a`)
  themeSound.play().catch(() => {})
}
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

const roomActivityNotes = {
  chat: [[520, 0, .08]],
  gift: [[880, 0, .16], [1174, .08, .22]],
  win: [[440, 0, .11], [554, .08, .11], [659, .16, .22]],
  couple: [[660, 0, .13], [990, .12, .18]],
}
export function prepareRoomActivitySound() {
  if (!busy && soundOn('sound') && ctx?.state !== 'running') getCtx()
}
let lastActivitySound = -Infinity
export function playRoomActivitySound(kind) {
  if (busy || document.hidden || !soundOn('sound')) return
  const now = performance.now()
  if (now - lastActivitySound < 280 || !roomActivityNotes[kind] || ctx?.state !== 'running') return
  lastActivitySound = now
  tones(ctx, roomActivityNotes[kind], 'sine', kind === 'chat' ? .025 : .035)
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

// تسجيلات قصيرة ومضبوطة المستوى لأزرار المؤثرات داخل الغرفة.
export const ROOM_SOUND_EFFECTS = [
  { id: 'cheer', label: 'تشجيع', icon: '🙌' },
  { id: 'win', label: 'فوز', icon: '🏆' },
  { id: 'kiss', label: 'رنّة', icon: '🔔', clip: 'chime' },
  { id: 'whistle', label: 'صفارة', icon: '📣' },
  { id: 'clap', label: 'تصفيق', icon: '👏' },
  { id: 'laugh', label: 'ضحكة', icon: '😄' },
  { id: 'romantic', label: 'رومانسي', icon: '💗' },
  { id: 'welcome', label: 'ترحيب', icon: '👋' },
  { id: 'game', label: 'ألعاب', icon: '🎮' },
]
export const ROOM_SOUND_DELAY = 1800
export const isRoomSound = (id) => ROOM_SOUND_EFFECTS.some((effect) => effect.id === id)

const soundClips = import.meta.glob('./assets/room-sounds/*.mp3', { eager: true, query: '?url', import: 'default' })
const loadedClips = new Map()
function loadRoomClip(context, effect) {
  const key = effect.clip || effect.id
  if (!loadedClips.has(key)) {
    const url = soundClips[`./assets/room-sounds/${key}.mp3`]
    const audio = fetch(url).then((response) => {
      if (!response.ok) throw new Error('Room sound download failed')
      return response.arrayBuffer()
    }).then((bytes) => context.decodeAudioData(bytes)).catch((error) => {
      loadedClips.delete(key)
      throw error
    })
    loadedClips.set(key, audio)
  }
  return loadedClips.get(key)
}

export function prepareRoomSound() {
  const context = getCtx()
  if (context) for (const effect of ROOM_SOUND_EFFECTS) loadRoomClip(context, effect).catch(() => {})
}

export async function playRoomSound(id, canPlay) {
  const effect = ROOM_SOUND_EFFECTS.find((item) => item.id === id)
  if (!effect || busy || document.hidden) return
  const context = getCtx()
  if (!context) return
  const started = performance.now()
  try {
    const buffer = await loadRoomClip(context, effect)
    if (context.state !== 'running' || busy || document.hidden || !canPlay() || performance.now() - started > 1000) return
    const source = context.createBufferSource()
    const gain = context.createGain()
    source.buffer = buffer
    gain.gain.value = .65
    source.connect(gain).connect(context.destination)
    source.addEventListener('ended', () => { source.disconnect(); gain.disconnect() }, { once: true })
    source.start()
  } catch { /* المؤثر مش جاهز على الجهاز */ }
}
