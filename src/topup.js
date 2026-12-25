// شحن الكوينز بفودافون كاش (يدوي): العضو بيحوّل ويبعت الطلب، والأدمن بيوافق
// الباقات الحقيقية على السيرفر (server/pb_hooks/topup.pb.js)
import { useEffect, useState } from 'react'
import { pb, live } from './pb/client.js'

// [جنيه، كوين داخلي] — العضو بيشوفها ×٣٠ (cu.js): ١٠٠٠ جنيه = ١٬٥٠٠٬٠٠٠ كوين
export const PACKS = [[10, 500], [25, 1250], [50, 2500], [100, 5000], [200, 10000], [500, 25000], [1000, 50000]]
export const bonusOf = ([egp, coins]) => Math.max(0, coins - egp * 50)
// سعر الباقة بالدولار (تقريب لفوق) — للباقات من ٥٠ جنيه وطالع
export const usdOf = (egp, rate) => (egp >= 50 && rate > 0 ? Math.max(1, Math.ceil(egp / rate)) : 0)

export const getPay = () => pb.send('/api/kemet/pay', { method: 'GET' })
export const sendTopup = (pack, sender, proof, method = 'vodafone', to = '') => pb.send('/api/kemet/topup', { method: 'POST', body: { pack, sender, proof, method, to } })
export const payAdmin = () => pb.send('/api/kemet/pay/admin', { method: 'GET' })
export const savePay = (body) => pb.send('/api/kemet/pay', { method: 'POST', body })
export const whoIs = (q) => pb.send(`/api/kemet/topup/who?q=${encodeURIComponent(q)}`, { method: 'GET', requestKey: null })
// رقم الطلب اللي العضو والأدمن بيشوفوه
export const orderNo = (id) => '#' + String(id || '').slice(-6).toUpperCase()
export const adminTopups = () => pb.send('/api/kemet/topups', { method: 'GET' })
export const decideTopup = (id, ok, note = '') => pb.send('/api/kemet/topup/decide', { method: 'POST', body: { id, ok, note } })

// طلبات العضو (آخر ١٠) وبتتحدّث لوحدها لما الأدمن يوافق
export function useMyTopups(uid) {
  const [list, setList] = useState(null)
  useEffect(() => {
    if (!uid) return
    let dead = false
    const load = () => pb.collection('topups').getList(1, 10, { filter: `owner='${uid}'`, sort: '-created', skipTotal: true })
      .then((r) => { if (!dead) setList(r.items) }).catch(() => { if (!dead) setList([]) })
    load()
    const off = live('topups', '*', () => load())
    return () => { dead = true; off() }
  }, [uid])
  return list
}

// الأدمن: مكسب الشات
export const getEarnings = () => pb.send('/api/kemet/earnings', { method: 'GET' })
