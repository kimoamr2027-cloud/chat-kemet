// 📞 المكالمات الخاصة (صوت بس): البدء والرد والإنهاء من السيرفر، والصوت نفسه من LiveKit
import { useSyncExternalStore } from 'react'
import { pb, live } from './pb/client.js'

export const startCall = (to) => pb.send('/api/kemet/call/start', { method: 'POST', body: { to } })
// ⚡ المتصل بيه وهو بيرن: تصريح اتصال من غير سماع ولا كلام (بيتفتحوا بعد الرد)
export const prepCall = (id) => pb.send('/api/kemet/call/prep', { method: 'POST', body: { id }, requestKey: null })
export const answerCall = (id, ok) => pb.send('/api/kemet/call/answer', { method: 'POST', body: { id, ok: !!ok } })
export const registerFcm = (token) => pb.send('/api/kemet/push/fcm', { method: 'POST', body: { token } }).catch(() => {})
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

// 📞 سجل مكالماتي (آخر ٥٠) — القاعدة بتسمح بس للي اتصل أو اللي اتصلوا بيه
export async function myCalls(me) {
  const r = await pb.collection('calls').getList(1, 50, { filter: pb.filter('caller = {:me} || callee = {:me}', { me }), sort: '-created', requestKey: null })
  return r.items
}
// المكالمات الفايتة اللي لسه ماشفتهاش (علشان العلامة الحمرا)
const SEEN = 'kemet-calls-seen'
export const callsSeenAt = () => { try { return Number(localStorage.getItem(SEEN)) || 0 } catch { return 0 } }
export const markCallsSeen = () => { try { localStorage.setItem(SEEN, String(Date.now())) } catch { /* مش مهم */ } }
export async function newMissed(me) {
  try {
    const since = new Date(callsSeenAt() || Date.now() - 7 * 864e5).toISOString().replace('T', ' ')
    const r = await pb.collection('calls').getList(1, 1, { filter: pb.filter('callee = {:me} && status = "missed" && created > {:since}', { me, since }), requestKey: null })
    return r.totalItems
  } catch { return 0 }
}

// ⏰ «تذكير» من شاشة المكالمة: بنفكّرك تكلّمه بعد ١٠ دقايق (جوه التطبيق)
const REMIND = 'kemet-call-remind'
export const reminders = () => { try { return JSON.parse(localStorage.getItem(REMIND) || '[]') } catch { return [] } }
const saveReminders = (l) => { try { localStorage.setItem(REMIND, JSON.stringify(l.slice(-10))) } catch { /* مش مهم */ } }
export function remindLater(uid, name, ms = 10 * 60000) { saveReminders([...reminders().filter((r) => r.uid !== uid), { uid, name, at: Date.now() + ms }]) }
export const dropReminder = (uid) => saveReminders(reminders().filter((r) => r.uid !== uid))
