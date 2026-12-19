// الاتصال بسيرفر PocketBase بتاعنا (على Oracle)
// الدخول نفسه لسه بجوجل/Firebase، وبعدين بنبدّل توكن Firebase بتوكن PocketBase
import { subscribe } from './recover.js'
import PocketBase from 'pocketbase'
import { useCallback, useState } from 'react'

export const PB_URL = import.meta.env.VITE_PB_URL || 'https://158-101-231-239.sslip.io'
export const pb = new PocketBase(PB_URL)
pb.autoCancellation(false)
if (import.meta.env.VITE_USE_EMULATOR) window.__pb = pb

// لما الحساب يتغير (خروج، أو دخول بحساب تاني): نفتح اتصال التحديثات اللحظية (realtime) من جديد بتوكن الحساب الجديد.
// من غير كده السيرفر بيرفض الاشتراكات ("authorization don't match") لأن الاتصال القديم اتفتح بتوكن الحساب اللي قبله.
// تجديد التوكن لنفس العضو مابيعملش حاجة.
let rtUid = pb.authStore.isValid ? pb.authStore.record?.id || '' : ''
pb.authStore.onChange((token, record) => {
  const uid = (token && record?.id) || ''
  if (uid === rtUid) return
  rtUid = uid
  const rt = pb.realtime
  if (!rt.clientId && !rt.eventSource) return
  if (rt.hasSubscriptionListeners()) rt.connect().catch(() => {})
  else rt.disconnect()
})

// الدخول الجاري: مربوط بالعضو نفسه (uid) ورقم «جيل» — لو حصل خروج أو دخول بحساب تاني أثناء الطلب،
// الرد القديم مايتحفظش (قبل كده pending كان مشترك بين أي حسابين، فممكن حساب يدخل بتوكن حساب تاني
// أو الخروج يتلغي لما رد دخول قديم يوصل بعده)
let pending = null
let pendingUid = null
let gen = 0
// بيتنادى بعد ما Firebase يقول إن العضو داخل
export function pbLogin(fbUser) {
  if (!fbUser) { pbLogout(); return Promise.resolve(null) }
  if (pb.authStore.isValid && pb.authStore.record?.id === fbUser.uid) return Promise.resolve(pb.authStore.record)
  if (pending && pendingUid === fbUser.uid) return pending
  const my = ++gen
  pendingUid = fbUser.uid
  const p = fbUser.getIdToken()
    .then((idToken) => pb.send('/api/kemet/auth', { method: 'POST', body: { idToken } }))
    .then((r) => {
      if (my !== gen) return null // في دخول/خروج أحدث: نسيب الرد ده
      pb.authStore.save(r.token, r.record)
      return r.record
    })
    .finally(() => { if (pending === p) { pending = null; pendingUid = null } })
  pending = p
  return p
}
// خروج: بيلغي أي دخول جاري كمان
export function pbLogout() {
  gen++
  pending = null
  pendingUid = null
  pb.authStore.clear()
  MEM.clear()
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
const realtimeIssue = (operation, collection, error) => {
  if (error?.isAbort) return
  // The SSE client may already be gone when a screen releases its listener.
  if (operation === 'unsubscribe' && (error?.status === 0 ||
      (error?.status === 404 && /client id/i.test(error?.response?.message || error?.message || '')))) return
  import('../diag.js').then(({ logDiag }) => logDiag(`realtime.${operation}`, error, { collection, status: error?.status })).catch(() => {})
}
const stopSubscription = (unsub, collection) => {
  Promise.resolve().then(unsub).catch((e) => realtimeIssue('unsubscribe', collection, e))
}
export function live(collection, topic, cb, opts) {
  const key = `${collection}|${topic}|${JSON.stringify(opts || {})}`
  let s = subs.get(key)
  if (!s) {
    s = { cbs: new Set(), unsub: null, timer: null, dead: false }
    subs.set(key, s)
    const me = s
    subscribe(pb.realtime, collection + "/" + topic, (ev) => me.cbs.forEach((f) => f(ev)), opts)
      .then((u) => { me.unsub = u; if (me.dead) stopSubscription(u, collection) })
      .catch((e) => {
        realtimeIssue('subscribe', collection, e)
        if (subs.get(key) === me) subs.delete(key)
      })
  }
  clearTimeout(s.timer)
  const w = (ev) => cb(ev)
  s.cbs.add(w)
  return () => {
    s.cbs.delete(w)
    if (s.cbs.size) return
    clearTimeout(s.timer)
    s.timer = setTimeout(() => {
      if (s.cbs.size || subs.get(key) !== s) return
      subs.delete(key)
      s.dead = true
      if (s.unsub) stopSubscription(s.unsub, collection)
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

// ===== ذاكرة الجلسة: لما ترجع لصفحة فتحتها قبل كده بتظهر على طول بآخر بيانات، وبعدين بتتحدّث لوحدها =====
// (في الميموري بس، وبتتمسح مع الخروج)
const MEM = new Map()
export function useMem(key, init) {
  const pick = () => (MEM.has(key) ? MEM.get(key) : init)
  const [s, setS] = useState(() => ({ k: key, v: pick() }))
  const set = useCallback((x) => setS((o) => {
    const v = typeof x === 'function' ? x(o.k === key ? o.v : pick()) : x
    if (key) MEM.set(key, v)
    return { k: key, v }
  }), [key]) // eslint-disable-line react-hooks/exhaustive-deps
  return [s.k === key ? s.v : pick(), set]
}
