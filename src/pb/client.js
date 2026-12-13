// الاتصال بسيرفر PocketBase بتاعنا (على Oracle)
// الدخول نفسه لسه بجوجل/Firebase، وبعدين بنبدّل توكن Firebase بتوكن PocketBase
import PocketBase from 'pocketbase'

export const PB_URL = import.meta.env.VITE_PB_URL || 'https://158-101-231-239.sslip.io'
export const pb = new PocketBase(PB_URL)
pb.autoCancellation(false)
if (import.meta.env.VITE_USE_EMULATOR) window.__pb = pb

let pending = null
// بيتنادى بعد ما Firebase يقول إن العضو داخل
export function pbLogin(fbUser) {
  if (!fbUser) { pb.authStore.clear(); return Promise.resolve(null) }
  if (pb.authStore.isValid && pb.authStore.record?.id === fbUser.uid) return Promise.resolve(pb.authStore.record)
  if (pending) return pending
  pending = fbUser.getIdToken()
    .then((idToken) => pb.send('/api/kemet/auth', { method: 'POST', body: { idToken } }))
    .then((r) => { pb.authStore.save(r.token, r.record); return r.record })
    .finally(() => { pending = null })
  return pending
}
// بعد ما الزائر يسجّل: نجيب توكن جديد علشان السيرفر يعرف إنه بقى عضو مسجّل
export async function pbRefresh(fbUser) {
  const idToken = await fbUser.getIdToken(true)
  const r = await pb.send('/api/kemet/auth', { method: 'POST', body: { idToken } })
  pb.authStore.save(r.token, r.record)
  return r.record
}
export const pbReady = () => pending || Promise.resolve(pb.authStore.record)

// تاريخ PocketBase ("2026-11-17 14:28:46.354Z") ← Date
export const toDate = (s) => (s ? new Date(String(s).replace(' ', 'T')) : null)
export const pbTime = (d) => d.toISOString().replace('T', ' ')
// قيمة نص جوه فلتر (من غير ما حد يكسر الفلتر)
export const q = (v) => `'${String(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`

// اشتراك لحظي في مجموعة (بيرجّع دالة إلغاء)
// كل اشتراك (نفس المجموعة والفلتر) بيتعمل مرة واحدة ويتشارك بين الشاشات،
// والإلغاء بيستنى ٣ ثواني: مكتبة PocketBase فيها مشكلة لو اشتراك اتلغى واتعمل تاني
// بنفس الشكل بسرعة (الشاشة بتبطّل تسمع من غير ما حد يحس)
const subs = new Map()
let realtimeClient = newRealtimeClient()
let retryTimer = null
let retryDelay = 1000
let lastRealtimeReport = 0

function newRealtimeClient() {
  const client = new PocketBase(PB_URL, pb.authStore)
  client.autoCancellation(false)
  return client
}

function realtimeIssue(operation, collection, error) {
  if (error?.isAbort || Date.now() - lastRealtimeReport < 30000) return
  lastRealtimeReport = Date.now()
  import('../diag.js').then(({ logDiag }) => logDiag(`realtime.${operation}`, error, { collection, status: error?.status })).catch(() => {})
}

function recoverRealtime(client, operation, collection, error) {
  if (client !== realtimeClient) return
  if (error?.status && error.status < 500 && error.status !== 429 && !error.isAbort) {
    realtimeIssue(operation, collection, error)
    return
  }
  if (operation !== 'unsubscribe' || error?.status !== 0) realtimeIssue(operation, collection, error)
  realtimeClient = newRealtimeClient()
  // The SDK can keep a listener even when subscribe() rejects. Reset the
  // dedicated connection once, then reattach the app's still-active callbacks.
  client.realtime.unsubscribe().catch(() => {})
  for (const sub of subs.values()) { sub.unsubscribe = null; sub.invalidated = true }
  retryTimer = setTimeout(() => {
    retryTimer = null
    for (const sub of subs.values()) if (sub.callbacks.size) subscribeRealtime(sub)
  }, retryDelay)
  retryDelay = Math.min(retryDelay * 2, 30000)
}

function subscribeRealtime(sub) {
  const client = realtimeClient
  sub.invalidated = false
  client.collection(sub.collection).subscribe(sub.topic, (event) => {
    if (client === realtimeClient) sub.callbacks.forEach((callback) => callback(event))
  }, sub.options).then((unsubscribe) => {
    if (client !== realtimeClient || !subs.has(sub.key) || subs.get(sub.key) !== sub) {
      unsubscribe().catch(() => {})
      return
    }
    sub.unsubscribe = unsubscribe
    retryDelay = 1000
  }).catch((error) => {
    if (subs.get(sub.key) === sub) recoverRealtime(client, 'subscribe', sub.collection, error)
  })
}

export function live(collection, topic, callback, options) {
  const key = `${collection}|${topic}|${JSON.stringify(options || {})}`
  let sub = subs.get(key)
  const listener = (event) => callback(event)
  if (!sub) {
    sub = { key, collection, topic, options, callbacks: new Set([listener]), unsubscribe: null, timer: null }
    subs.set(key, sub)
    if (retryTimer === null) subscribeRealtime(sub)
  } else {
    clearTimeout(sub.timer)
    const wasIdle = sub.callbacks.size === 0
    sub.callbacks.add(listener)
    if (wasIdle && !sub.unsubscribe && retryTimer === null && sub.invalidated) subscribeRealtime(sub)
  }
  return () => {
    sub.callbacks.delete(listener)
    if (sub.callbacks.size) return
    clearTimeout(sub.timer)
    sub.timer = setTimeout(() => {
      if (sub.callbacks.size || subs.get(key) !== sub) return
      subs.delete(key)
      const client = realtimeClient
      sub.unsubscribe?.().catch((error) => recoverRealtime(client, 'unsubscribe', collection, error))
      if (!subs.size && retryTimer !== null) {
        clearTimeout(retryTimer)
        retryTimer = null
        retryDelay = 1000
      }
    }, 3000)
  }
}

// ===== ذاكرة على الموبايل: الشاشة بتفتح على طول بآخر حاجة شفناها، وبعدين بتتحدّث من السيرفر =====
const CK = 'kemet-c1-'
export function cacheGet(key) {
  try { return JSON.parse(localStorage.getItem(CK + key) || 'null') } catch { return null }
}
export function cacheSet(key, value) {
  try { localStorage.setItem(CK + key, JSON.stringify(value)) } catch {
    // الذاكرة اتملت: نمسح الذاكرة القديمة بتاعتنا ونجرب تاني
    try { for (const k of Object.keys(localStorage)) if (k.startsWith(CK)) localStorage.removeItem(k); localStorage.setItem(CK + key, JSON.stringify(value)) } catch {}
  }
}
