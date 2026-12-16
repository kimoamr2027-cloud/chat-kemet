// 📞 المكالمات الخاصة (صوت بس): البدء والرد والإنهاء من السيرفر، والصوت نفسه من LiveKit
import { useSyncExternalStore } from 'react'
import { pb, live } from './pb/client.js'

export const startCall = (to) => pb.send('/api/kemet/call/start', { method: 'POST', body: { to } })
export const answerCall = (id, ok) => pb.send('/api/kemet/call/answer', { method: 'POST', body: { id, ok: !!ok } })
export const endCall = (id) => pb.send('/api/kemet/call/end', { method: 'POST', body: { id } }).catch(() => {})

// المكالمة الحالية (واحدة بس في المرة): { id, dir: 'out'|'in', other, otherName, status, url?, token?, answeredAt? }
let cur = null
const subs = new Set()
const emit = () => subs.forEach((f) => f())
export const getCall = () => cur
export function setCall(c) { cur = typeof c === 'function' ? c(cur) : c; emit() }
export const useCall = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, getCall)

// زرار 📞: بيبدأ المكالمة ويفتح شاشتها على طول (وهي بترن)
export function dial(other, otherName) {
  if (cur) return Promise.reject(new Error('انت في مكالمة دلوقتي'))
  setCall({ id: '', dir: 'out', other, otherName, status: 'dialing' })
  return startCall(other).then((r) => {
    if (!cur || cur.status !== 'dialing') { endCall(r.id); return }
    setCall({ ...cur, id: r.id, status: 'ringing', url: r.url, token: r.token, ringMs: r.ringMs || 45000 })
  }).catch((e) => { setCall(null); throw e })
}

// تغييرات مكالماتي لحظياً (المكالمات الجاية + رد التاني)
export const watchCalls = (cb) => live('calls', '*', (ev) => cb(ev.record, ev.action))

// مكالمة جاية لسه بترن (لو التطبيق اتفتح من الإشعار)
export async function ringingFor(me) {
  try {
    const r = await pb.collection('calls').getList(1, 1, { filter: `callee = '${me}' && status = 'ringing'`, sort: '-created', requestKey: null })
    return r.items[0] || null
  } catch { return null }
}

// ===== 📞 تطبيق أندرويد: الرنة والتطبيق مقفول (Firebase Cloud Messaging) =====
const native = (name, ...args) => { try { return window.KemetAndroid?.[name]?.(...args) } catch { return undefined } }
// توكن FCM للموبايل ده ("" لو التطبيق قديم أو Firebase مش متجهّز)
export const nativeFcmToken = () => (typeof window !== 'undefined' && native('fcmToken')) || ''
// بنسجّل التوكن للعضو اللي داخل (مرة لكل عضو/توكن)
let sentFcm = ''
export function registerFcm(me, token) {
  const t = token || nativeFcmToken()
  if (!me || !t || sentFcm === me + t) return
  sentFcm = me + t
  pb.send('/api/kemet/push/fcm', { method: 'POST', body: { token: t } }).catch(() => { sentFcm = '' })
}
// خروج من الحساب: الموبايل ده مايرنّش للحساب ده تاني
export function unregisterFcm() {
  const t = nativeFcmToken()
  const auth = pb.authStore.token
  sentFcm = ''
  if (!t || !auth) return
  pb.send('/api/kemet/push/fcm/off', { method: 'POST', body: { token: t }, headers: { Authorization: auth } }).catch(() => {})
}
// المكالمة اللي اتفتحت من إشعار التطبيق: { id, act: 'answer' | 'show' } أو null
export function takeNativeCall() {
  try { return JSON.parse(native('takeCall') || 'null') } catch { return null }
}
// شاشة المكالمة الجاية ظهرت (وبترن): رنة إشعار التطبيق تقف
export const nativeCallShown = (id) => native('callShown', id)
// المكالمة خلصت: التطبيق يرجّع شاشة القفل زي ما كانت
export const nativeCallDone = () => native('callDone')
// «رد» من الإشعار: شاشة المكالمة بترد لوحدها أول ما تفتح
let autoAnswer = ''
export const setAutoAnswer = (id) => { autoAnswer = id || '' }
export const takeAutoAnswer = (id) => { if (!id || autoAnswer !== id) return false; autoAnswer = ''; return true }
