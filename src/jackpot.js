// ⚡ جاكبوت هدايا الحظ + شريط مكاسب الحظ
import { useEffect, useState } from 'react'
import { pb } from './pb/client.js'

export const JP_SPLIT = [40, 25, 15, 12, 8]
export const GAME_NAMES = { chariot: '🏇 سباق العربات', number: '🔢 رقم الحظ', horus: '🦅 حورس ولا أنوبيس', lion: '🦁 عجلة الأسد', roulette: '🎯 روليت كيمت', slots: '🎰 سلوت الكنوز', fish: '🐟 صيد النيل', gems: '💎 لاكي جيمز', fruit: '🍇 فروت رويال' }

// حالة الجاكبوت (بتتحدّث كل ١٥ ثانية طول ما الشاشة مفتوحة)
export function useJackpot(on = true) {
  const [s, setS] = useState(null)
  useEffect(() => {
    if (!on) return
    let dead = false
    const load = () => pb.send('/api/kemet/jackpot', { method: 'GET', requestKey: null }).then((r) => { if (!dead) setS(r) }).catch(() => {})
    load()
    const t = setInterval(load, 15000)
    return () => { dead = true; clearInterval(t) }
  }, [on])
  return s
}

export function clock(ms) {
  const t = Math.max(0, Math.floor(ms / 1000))
  const p = (n) => String(n).padStart(2, '0')
  return `${p(Math.floor(t / 3600))}:${p(Math.floor((t % 3600) / 60))}:${p(t % 60)}`
}

export const jackpotAdmin = () => pb.send('/api/kemet/jackpot/admin', { method: 'GET', requestKey: null })
export const setJackpotAdmin = (body) => pb.send('/api/kemet/jackpot/admin', { method: 'POST', body })
