// 📅 أحداث الشات: حالة الحدث + العدّاد + «فكّرني»
import { useEffect, useState } from 'react'
import { pb } from './pb/client.js'

export const HOT_PARTY = 20 // الحفلة اللي فيها 20 أو أكتر بتظهر في البانرات لوحدها

// upcoming: لسه، live: شغال، done: خلص، plain: بانر من غير ميعاد
export function evState(b, now) {
  if (!b.at) return 'plain'
  if (now < b.at) return 'upcoming'
  if (now < (b.end || b.at)) return 'live'
  return 'done'
}

// الوقت الباقي كأجزاء: [['2', 'يوم'], ['05', 'س']]
export function countdown(ms) {
  const m = Math.max(0, Math.ceil(ms / 60000))
  const d = Math.floor(m / 1440)
  const h = Math.floor((m % 1440) / 60)
  const mm = m % 60
  const pad = (n) => String(n).padStart(2, '0')
  if (d > 0) return h ? [[String(d), 'يوم'], [pad(h), 'س']] : [[String(d), 'يوم']]
  if (h > 0) return [[pad(h), 'س'], [pad(mm), 'د']]
  const x = Math.max(1, mm)
  return [[String(x), x === 1 ? 'دقيقة' : x === 2 ? 'دقيقتين' : x <= 10 ? 'دقايق' : 'دقيقة']]
}

const DAYS = ['الأحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت']
export function whenText(ms) {
  const d = new Date(ms)
  const now = new Date()
  const t = d.toLocaleTimeString('ar-EG-u-nu-latn', { hour: 'numeric', minute: '2-digit' })
  const day = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const diff = Math.round((day - today) / 86400000)
  if (diff === 0) return `النهارده · ${t}`
  if (diff === 1) return `بكرة · ${t}`
  if (diff === -1) return `امبارح · ${t}`
  if (diff > 1 && diff < 7) return `${DAYS[d.getDay()]} · ${t}`
  return `${d.getDate()}/${d.getMonth() + 1} · ${t}`
}

// ساعة بتتحدّث كل شوية (للعدّاد)
export function useNow(every = 15000) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), every)
    return () => clearInterval(t)
  }, [every])
  return now
}

// «فكّرني»: حالة مشتركة بين البانر وصفحة الأحداث
let mine = null
const subs = new Set()
const emit = () => subs.forEach((f) => f(mine))
let loading = null
function loadMine() {
  if (!loading) loading = pb.send('/api/kemet/events/mine', { requestKey: null }).then((r) => { mine = new Set(r || []); emit() }).catch(() => { mine = new Set(); emit() })
  return loading
}
export function useReminders() {
  const [s, setS] = useState(mine)
  useEffect(() => {
    subs.add(setS)
    if (!mine) loadMine()
    return () => { subs.delete(setS) }
  }, [])
  return s || new Set()
}
export async function setReminder(id, on) {
  await pb.send('/api/kemet/events/remind', { method: 'POST', body: { id, on } })
  mine = new Set(mine || [])
  if (on) mine.add(id); else mine.delete(id)
  emit()
}

// ترتيب البانرات: الشغال → الحفلات المولّعة → الجاي (الأقرب) → التتويج → الفايزين → العادية
export function bannerItems(list, parties, now) {
  const hot = (parties || [])
    .map((p) => ({ p, n: Math.max(p.here || 0, p.seated?.length || 0) }))
    .filter((x) => x.n >= HOT_PARTY && !x.p.locked)
    .sort((a, b) => b.n - a.n)
    .slice(0, 2)
    .map(({ p, n }) => ({ id: `hot-${p.id}`, auto: true, hot: n, title: `حفلة «${p.name}» مولّعة!`, sub: `${n} واحد جوه دلوقتي`, e: '🔥', color: 'red', link: `/voice/${p.id}` }))
  const all = (list || []).filter((b) => b.place !== 'rooms').map((b) => ({ ...b, st: b.crown ? 'crown' : evState(b, now) }))
  const pick = (st) => all.filter((b) => b.st === st)
  const upcoming = pick('upcoming').sort((a, b) => a.at - b.at)
  const winners = pick('done').filter((b) => b.winner)
  return [...pick('live'), ...hot.map((b) => ({ ...b, st: 'hot' })), ...upcoming, ...pick('crown'), ...winners, ...pick('plain')]
}
