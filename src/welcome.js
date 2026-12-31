// 🎁 الترحيب والمكافآت (الجزء العام): شارة «🌱 جديد»، ذكرى التسجيل، غرفة الترحيب، صندوق الترحيب
// ⚠️ مفيش كوينز: الصندوق فيه قطع لأيام بس (والسيرفر هو اللي بيتأكد من كل حاجة)
import { useEffect, useState } from 'react'
import { pb } from './pb/client.js'

const IS_PB = import.meta.env.VITE_BACKEND === 'pb'
const DAY = 86400000
let pub = null, pubP = null
export function loadRewardsPublic() {
  if (!IS_PB) return Promise.resolve(null)
  if (pub) return Promise.resolve(pub)
  if (!pubP) pubP = pb.send('/api/kemet/rewards/public', { method: 'GET', requestKey: null }).then((r) => (pub = r)).catch(() => { pubP = null; return null })
  return pubP
}
export function useRewardsPublic() {
  const [v, setV] = useState(pub)
  useEffect(() => { let on = true; loadRewardsPublic().then((r) => on && setV(r)); return () => { on = false } }, [])
  return v
}
const createdMs = (p) => { const c = p?.created; if (!c) return 0; const t = new Date(String(c).replace(' ', 'T')).getTime(); return isFinite(t) ? t : 0 }
export const memberDays = (p) => { const t = createdMs(p); return t ? (Date.now() - t) / DAY : null }
// 🌱 عضو جديد (أول كام يوم — الأدمن بيحدد)
export const isNewbie = (p, days = 7) => { const d = memberDays(p); return d != null && d < (days || 0) }
// 🎂 ذكرى التسجيل: شهر، ٦ شهور، سنة، سنتين...
export function anniversaryOf(p) {
  const d = memberDays(p)
  if (d == null || d < 30) return null
  const y = Math.floor(d / 365)
  if (y >= 1) return y === 1 ? 'عضو من سنة' : y === 2 ? 'عضو من سنتين' : `عضو من ${y} سنين`
  const m = Math.floor(d / 30)
  return m >= 6 ? 'عضو من ٦ شهور' : m >= 3 ? 'عضو من ٣ شهور' : 'عضو من شهر'
}
export const welcomeCan = (to) => pb.send(`/api/kemet/welcome/can?to=${encodeURIComponent(to || '')}`, { method: 'GET', requestKey: null })
export const giveWelcomeBox = (to) => pb.send('/api/kemet/welcome/box', { method: 'POST', body: { to } })
export const welcomeInbox = () => pb.send('/api/kemet/welcome/inbox', { method: 'GET', requestKey: null })
export const openWelcomeBox = (id) => pb.send('/api/kemet/welcome/open', { method: 'POST', body: { id } })

// ===== المرحلة ٢: أيام الدخول + المستوى + لفّة اليوم المجانية (قطع بس) =====
export const rewardsMe = () => pb.send('/api/kemet/rewards/me', { method: 'GET', requestKey: null })
export const rewardsSpin = () => pb.send('/api/kemet/rewards/spin', { method: 'POST' })
// مرة لكل فتحة للتطبيق: السيرفر بيحسب الأيام ورا بعض، ولو فيه مكافأة بنقول للصندوق يظهر
export function rewardsCheckin() {
  if (!IS_PB) return Promise.resolve(null)
  return pb.send('/api/kemet/rewards/checkin', { method: 'POST', requestKey: null })
    .then((r) => { if (r?.got?.length) window.dispatchEvent(new Event('kemet-rewards')); return r })
    .catch(() => null)
}
