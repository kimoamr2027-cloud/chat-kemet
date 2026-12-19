// 📱 الجسر بين الموقع وتطبيق أندرويد الأصلي (شات كيمت)
// التطبيق بيحط window.KemetAndroid جوه الـ WebView، والموقع بيكلّمه بيه
// والتطبيق بيبعت للموقع أحداث «kemet-native» (زرار في الإشعار، مكالمة جاية...)
import { useEffect, useRef } from 'react'

export const nativeApp = () => typeof window !== 'undefined' && !!window.KemetAndroid

function call(name, ...args) {
  try { return window.KemetAndroid?.[name]?.(...args) } catch { return undefined }
}

// الغرفة الصوتية شغالة: التطبيق يشغّل خدمة الخلفية + إشعار «إنت في غرفة صوتية»
// علشان الصوت مايفصلش لما العضو يروح واتساب أو يقفل الشاشة
export function nativeVoice(state) {
  if (!nativeApp()) return
  call('voice', JSON.stringify(state || { on: false }))
}

// 🔑 الدخول بجوجل: التطبيق بيفتح المتصفح، وبيرجّعلنا تذكرة الدخول من جوجل (idToken)
export const nativeGoogleReady = () => nativeApp() && typeof window.KemetAndroid.googleLogin === 'function'
let googleWaiting = false
export const nativeGoogleWaiting = () => googleWaiting
export function nativeGoogle() {
  googleWaiting = true
  return new Promise((resolve, reject) => {
    let off = () => {}
    const timer = setTimeout(() => { off(); googleWaiting = false; reject(Object.assign(new Error('timeout'), { code: 'auth/popup-closed-by-user' })) }, 10 * 60 * 1000)
    off = onNative(({ action, state }) => {
      if (action !== 'google') return
      clearTimeout(timer); off(); googleWaiting = false
      try {
        const t = JSON.parse(state || '{}')
        if (t.idToken) resolve(t)
        else reject(Object.assign(new Error('cancelled'), { code: 'auth/popup-closed-by-user' }))
      } catch (e) { reject(e) }
    })
    call('googleLogin')
  })
}

// 🎵 أغاني الموبايل (من أي تطبيق) للغرفة — أندرويد ١٠+ بس
export const nativeCaptureReady = () => nativeApp() && typeof window.KemetAndroid.capture === 'function'
export function nativeCapture(on) {
  if (nativeCaptureReady()) call('capture', !!on)
}

// 🎵 مشغّل الأغاني: قايمة الأغاني اللي على الموبايل [{id, title, artist, dur}]
export const nativeSongsReady = () => nativeApp() && typeof window.KemetAndroid.songs === 'function'
export function nativeSongs() {
  return new Promise((resolve, reject) => {
    let off = () => {}
    const timer = setTimeout(() => { off(); reject(new Error('مقدرناش نجيب أغاني الموبايل')) }, 2 * 60 * 1000)
    off = onNative(({ action, state }) => {
      if (action !== 'songs') return
      clearTimeout(timer); off()
      if (state === 'denied') return reject(Object.assign(new Error('لازم توافق على إذن «الموسيقى والمقاطع الصوتية» علشان نعرض أغانيك'), { denied: true }))
      try {
        const list = JSON.parse(state || '[]')
        if (!Array.isArray(list)) throw new Error('bad')
        resolve(list.map((s) => ({ id: String(s.id), title: String(s.title || 'أغنية'), artist: String(s.artist || ''), dur: Number(s.dur) || 0 })))
      } catch { reject(new Error('مقدرناش نجيب أغاني الموبايل')) }
    })
    call('songs')
  })
}
// رابط ملف الأغنية جوه التطبيق (التطبيق بيقراه من الموبايل على طول)
export const nativeSongUrl = (id) => `${location.origin}/__/kemet-song/${encodeURIComponent(id)}`

// الموقع بيشغّل صوت بنفسه (مشغّل الغرفة أو أغانيك): بنقول للتطبيق علشان مايحسبهاش «أغنية من تطبيق تاني»
const mediaBusy = new Set()
export function nativeMediaBusy(key, on) {
  const before = mediaBusy.size > 0
  if (on) mediaBusy.add(key)
  else mediaBusy.delete(key)
  const after = mediaBusy.size > 0
  if (before !== after && nativeApp() && typeof window.KemetAndroid.media === 'function') call('media', after)
}

// ⏮ ⏯ ⏭ للتطبيق التاني اللي شغّال الأغنية
export const nativeMediaKeyReady = () => nativeApp() && typeof window.KemetAndroid.mediaKey === 'function'
export function nativeMediaKey(key) { if (nativeMediaKeyReady()) call('mediaKey', key) }
// 🎧 فيه سماعة متوصلة؟ (null = مش عارفين)
export function nativeHeadphones() {
  if (!nativeApp() || typeof window.KemetAndroid.headphones !== 'function') return null
  const v = call('headphones')
  return typeof v === 'boolean' ? v : null
}

// 🔔 رقم الجهاز في FCM (الرنّة والتطبيق مقفول) — فاضي لو التطبيق قديم أو لسه ماوصلش
// 🔊 مكبر الصوت في المكالمات (تطبيق أندرويد بس): 'on' | 'off' | 'reset'
export const nativeSpeakerReady = () => nativeApp() && typeof window.KemetAndroid.speaker === 'function'
export function nativeSpeaker(mode) { if (nativeSpeakerReady()) call('speaker', mode) }

// 🎧 الصوت يطلع منين في المكالمة (أندرويد ١٢+): [{id, kind: earpiece|speaker|bt|wired|usb, name, on}]
export const nativeOutputsReady = () => nativeApp() && typeof window.KemetAndroid.outputs === 'function'
export function nativeOutputs() {
  if (!nativeOutputsReady()) return []
  try { const l = JSON.parse(call('outputs') || '[]'); return Array.isArray(l) ? l : [] } catch { return [] }
}
export function nativeOutput(id) { if (nativeOutputsReady()) call('output', String(id)) }

// 🫧 بيانات الشريط العائم فوق التطبيقات التانية (الصورة + الوقت)
export function nativeFloatInfo(info) {
  if (nativeApp() && typeof window.KemetAndroid.floatInfo === 'function') call('floatInfo', JSON.stringify(info || {}))
}

export function nativeFcmToken() {
  if (!nativeApp() || typeof window.KemetAndroid.fcmToken !== 'function') return ''
  try { return String(window.KemetAndroid.fcmToken() || '') } catch { return '' }
}

export function onNative(handler) {
  const fn = (e) => handler(e.detail || {})
  window.addEventListener('kemet-native', fn)
  return () => window.removeEventListener('kemet-native', fn)
}

// 🚀 التطبيق بيقدر يحدّث نفسه من جوه (نسخة v47 وأحدث من الـ APK)
export const nativeSelfUpdate = () => nativeApp() && typeof window.KemetAndroid.updateApp === 'function' && !!call('canSelfUpdate')
export const nativeUpdateApp = (url) => call('updateApp', url)
export const nativeInstallUpdate = () => call('installUpdate')

// بيربط الغرفة الصوتية بالتطبيق: الإشعار + أزراره + المكالمات
export function useNativeVoice({ roomId, title, connected, mic, canTalk, setMic, exit }) {
  const live = useRef({})
  live.current = { mic, canTalk, setMic, exit }
  const callMuted = useRef(false)
  useEffect(() => {
    if (!nativeApp()) return undefined
    nativeVoice(roomId && connected ? { on: true, title: title || 'غرفة صوتية', mic: !!mic, canTalk: !!canTalk } : { on: false })
  }, [roomId, title, connected, mic, canTalk])
  useEffect(() => () => nativeVoice({ on: false }), [])
  useEffect(() => {
    if (!nativeApp()) return undefined
    return onNative(({ action, state }) => {
      const c = live.current
      if (action === 'mic' && c.canTalk) c.setMic(!c.mic).catch(() => {})
      else if (action === 'leave') c.exit()
      else if (action === 'call') {
        // 📞 مكالمة: المايك يتقفل، ويرجع يتفتح لوحده بعد ما تخلص (لو كان مفتوح قبلها)
        if (state === 'busy' && c.mic) { callMuted.current = true; c.setMic(false).catch(() => {}) }
        else if (state === 'idle' && callMuted.current) { callMuted.current = false; if (c.canTalk) c.setMic(true).catch(() => {}) }
      }
    })
  }, [])
}
