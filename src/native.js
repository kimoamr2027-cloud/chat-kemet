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

export function onNative(handler) {
  const fn = (e) => handler(e.detail || {})
  window.addEventListener('kemet-native', fn)
  return () => window.removeEventListener('kemet-native', fn)
}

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
