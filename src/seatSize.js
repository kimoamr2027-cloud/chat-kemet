// 🎙️ مقاس صورة العضو على المايك (الأدمن بيختاره من لوحة الإطارات) — بيتحمّل مرة واحدة ويتشارك
// a: ٥ في الصف والصورة كبيرة (الإطار بيغطي طرفها) · b: ٥ في الصف والصورة أصغر · c: ٥ في الصف بالمقاس الأساسي (الافتراضي)
import { useSyncExternalStore } from 'react'
import { pb } from './pb/client.js'

export const SEAT_SIZES = [
  { id: 'a', name: 'صورة كبيرة — ٥ في الصف', note: 'الإطار بيغطي طرف الصورة شوية' },
  { id: 'b', name: 'صورة أصغر — ٥ في الصف', note: 'الإطار بيبان أكمل' },
  { id: 'c', name: '٥ في الصف — الصورة الأساسية', note: 'نفس المقاس القديم بس ٥ في الصف' },
]
let size = 'c'
let loading = null
const subs = new Set()
const set = (v) => { if (['a', 'b', 'c'].includes(v) && v !== size) { size = v; subs.forEach((f) => f()) } }
function load() {
  if (!loading) loading = pb.send('/api/kemet/seatsize', { requestKey: null }).then((r) => set(r?.size)).catch(() => { loading = null })
  return loading
}
export function useSeatSize() {
  return useSyncExternalStore((f) => { subs.add(f); load(); return () => subs.delete(f) }, () => size, () => size)
}
export const saveSeatSize = (v) => pb.send('/api/kemet/seatsize', { method: 'POST', body: { size: v } }).then((r) => { set(r?.size); return r })
