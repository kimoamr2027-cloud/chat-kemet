// 👑 أساطير كيمت: سجل الإطارات المتحركة (من public/frames/legends/catalog.json) + الأسعار من السيرفر
// إضافة إطار جديد = فولدر صور + سطر في catalog.json + تفعيله من لوحة الأدمن (من غير تعديل الكود)
import { useEffect, useState, useSyncExternalStore } from 'react'
import { pb } from './pb/client.js'

const BASE = import.meta.env.BASE_URL
export const RARITIES = {
  rare: { name: 'نادر', c: '#3FA9F5' },
  epic: { name: 'ملحمي', c: '#A855F7' },
  legendary: { name: 'أسطوري', c: '#F5B700' },
  mythic: { name: 'خرافي', c: '#FF4D6D' },
  imperial: { name: 'إمبراطوري', c: '#E9B23A' },
}
let cat = null
let loading = null
const subs = new Set()
function load() {
  if (loading) return loading
  loading = fetch(`${BASE}frames/legends/catalog.json`, { cache: 'no-cache' }).then((r) => r.json()).then((j) => {
    cat = Object.fromEntries((j.frames || []).map((f) => {
      const d = `${BASE}frames/legends/${f.dir}/`
      const still = { lg: `${d}static-320.webp`, sm: `${d}static-128.webp` }
      // engine=royal: الصورة ثابتة والمؤثرات لايف (CSS) فوقها — مفيش ملف متحرك تقيل
      if (f.engine === 'royal') return [f.id, { ...f, anim: still, still, mask: `${d}gold-320.webp` }]
      return [f.id, { ...f, anim: { lg: `${d}anim-320.webp`, sm: `${d}anim-128.webp` }, still }]
    }))
    subs.forEach((s) => s())
  }).catch(() => { loading = null })
  return loading
}
export const isLegend = (id) => typeof id === 'string' && id.startsWith('lg-')
export function useLegends() {
  return useSyncExternalStore((cb) => { subs.add(cb); load(); return () => subs.delete(cb) }, () => cat, () => null)
}
export const legendOf = (id) => (cat && cat[id]) || null

// الأسعار والتفعيل من السيرفر (اللي الأدمن بيظبطه)
export function useFrameCat() {
  const [c, setC] = useState(null)
  useEffect(() => { pb.send('/api/kemet/framecat', { requestKey: null }).then(setC).catch(() => setC({ rarity: {}, frames: {} })) }, [])
  return [c, setC]
}
export const saveFrameCat = (body) => pb.send('/api/kemet/framecat', { method: 'POST', body })

// ⚙️ جودة الحركة حسب الجهاز: off (ثابت) / low (صغير بس) / high
export const motionTier = (() => {
  if (typeof window === 'undefined') return 'off'
  try {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return 'off'
    if (navigator.connection?.saveData) return 'off'
    const mem = navigator.deviceMemory || 4
    const cpu = navigator.hardwareConcurrency || 4
    if (mem <= 2 || cpu <= 2) return 'off'
    if (mem <= 3 || cpu <= 4) return 'low'
  } catch { /* مش مهم */ }
  return 'high'
})()
// أقصى عدد إطارات بتتحرك في نفس الوقت (الباقي بيبان ثابت) — علشان الغرف الزحمة والبطارية
const MAX_LIVE = motionTier === 'high' ? 8 : 4
let live = 0
export const takeSlot = () => (live < MAX_LIVE ? (live++, true) : false)
export const freeSlot = () => { live = Math.max(0, live - 1) }
