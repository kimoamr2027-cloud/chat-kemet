import { useEffect, useState } from 'react'
import { pb } from './pb/client.js'

// 🎙 موجات الصوت و🏛 خلفيات الحفلات (رسم CSS متحرك) — الأسعار هنا للعرض بس، اللي بيتحسب في server/pb_hooks/perkslib.js
export const WAVES = [
  { id: 'gold', name: 'هالة الدهب', price: 6000, days: 30 },
  { id: 'nile', name: 'موج النيل', price: 7000, days: 30 },
  { id: 'stars', name: 'نجوم الليل', price: 8000, days: 30 },
  { id: 'lotus', name: 'لوتس وردي', price: 9000, days: 30 },
  { id: 'fire', name: 'نار رع', price: 12000, days: 30 },
]
export const THEMES = [
  { id: 'nile', name: 'ليل النيل', price: 15000, days: 30 },
  { id: 'ra', name: 'شمس رع', price: 18000, days: 30 },
  { id: 'lotus', name: 'حديقة اللوتس', price: 18000, days: 30 },
  { id: 'giza', name: 'أهرامات الجيزة', price: 22000, days: 30 },
]
export const waveInfo = (id) => WAVES.find((x) => x.id === id) || null
export const themeInfo = (id) => THEMES.find((x) => x.id === id) || null

// 🎙🏛 ترتيب وإخفاء من اللوحة (config/shopcat): بنجيبه مرة واحدة ونشاركه
let catCache = null
let catLoad = null
const catSubs = new Set()
export function setShopCat(c) { catCache = c; catSubs.forEach((f) => f(c)) }
export function useShopCat() {
  const [c, setC] = useState(catCache)
  useEffect(() => {
    catSubs.add(setC)
    if (!catCache && !catLoad && import.meta.env.VITE_BACKEND === 'pb') {
      catLoad = pb.send('/api/kemet/shopcat', { method: 'GET', requestKey: null }).then(setShopCat).catch(() => {}).finally(() => { catLoad = null })
    }
    return () => { catSubs.delete(setC) }
  }, [])
  return c
}
// القايمة بالترتيب، والمخفي بيختفي (الأدمن بيشوفه بعلامة)
export function arrange(list, cat, admin) {
  const order = cat?.order || []
  const hidden = cat?.hidden || []
  const pos = (id) => { const i = order.indexOf(id); return i < 0 ? 1000 + list.findIndex((x) => x.id === id) : i }
  return list.filter((x) => admin || !hidden.includes(x.id)).map((x) => (hidden.includes(x.id) ? { ...x, hidden: true } : x)).sort((a, b) => pos(a.id) - pos(b.id))
}
