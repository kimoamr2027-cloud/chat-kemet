// 🎬 الدخلات الخاصة (من لوحة الأدمن): فيديو لعضو واحد برقمه — في حقيبته بالاسم «ce-<id>»
// بنجيب الفيديو والإعدادات مرة واحدة لكل دخلة ونحفظها
import { useEffect, useState } from 'react'
import { pb } from './pb/client.js'

export const isCustomEntry = (id) => typeof id === 'string' && id.startsWith('ce-')
const cache = new Map()
const urlOf = (r, f) => (f ? pb.files.getURL({ id: r.id, collectionId: r.collectionId, collectionName: 'centries' }, f) : '')
export const centryOut = (r) => ({ id: r.id, name: r.name || 'دخلة خاصة', video: urlOf(r, r.video), poster: urlOf(r, r.poster), song: urlOf(r, r.song), cfg: r.cfg || {} })

export function loadCustomEntry(id) {
  if (!isCustomEntry(id)) return Promise.resolve(null)
  if (!cache.has(id)) {
    const p = pb.collection('centries').getOne(id.slice(3), { requestKey: null }).then(centryOut).catch(() => { cache.delete(id); return null })
    cache.set(id, p)
  }
  return cache.get(id)
}

export function useCustomEntry(id) {
  const [v, setV] = useState(null)
  const [done, setDone] = useState(false)
  useEffect(() => {
    let on = true
    setV(null); setDone(false)
    loadCustomEntry(id).then((x) => { if (on) { setV(x); setDone(true) } })
    return () => { on = false }
  }, [id])
  return [v, done]
}
