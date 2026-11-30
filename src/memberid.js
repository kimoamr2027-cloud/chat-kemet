// 🆔 رقم العضو (ID) والأرقام المميزة (الأسعار الحقيقية على السيرفر: server/pb_hooks/idlib.js)
import { pb } from './pb/client.js'

export const findById = (n) => pb.send(`/api/kemet/id/find?n=${encodeURIComponent(n)}`, { requestKey: null })
export const checkId = (n) => pb.send(`/api/kemet/id/check?n=${encodeURIComponent(n)}`, { requestKey: null })
export const buyId = (n) => pb.send('/api/kemet/id/buy', { method: 'POST', body: { n } })
// أمثلة للأرقام المميزة وأسعارها (للعرض بس)
export const ID_TIERS = [
  { ex: '777', name: '٣ أرقام', price: 100000 },
  { ex: '2025', name: '٤ أرقام', price: 50000 },
  { ex: '55555', name: '٥ أرقام', price: 25000 },
  { ex: '123456', name: '٦ أرقام', price: 12000 },
  { ex: '7777777', name: 'نفس الرقم ×٧', price: 20000 },
  { ex: '1234567', name: 'أرقام ورا بعض', price: 15000 },
  { ex: '5000000', name: 'رقم مدوّر', price: 10000 },
  { ex: '1234321', name: 'رقم مرايه', price: 6000 },
]
