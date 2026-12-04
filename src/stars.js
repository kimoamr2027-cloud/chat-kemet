// ⭐ المشاهير: اللي الأدمن اختارهم + اللي فاتحين لايف دلوقتي (بيتجابوا من السيرفر كل دقيقتين)
import { useEffect, useState } from 'react'
import { pb } from './pb/client.js'

let cache = null
let at = 0
let wait = null
const subs = new Set()
function load(force) {
  if (!force && cache && Date.now() - at < 120000) return Promise.resolve(cache)
  if (wait) return wait
  wait = pb.send('/api/kemet/stars', { method: 'GET', requestKey: null })
    .then((r) => { cache = { list: r?.list || [], live: r?.live || [] }; at = Date.now(); subs.forEach((f) => f(cache)); return cache })
    .catch(() => cache || { list: [], live: [] })
    .finally(() => { wait = null })
  return wait
}

export function useStars() {
  const [s, setS] = useState(cache || { list: [], live: [] })
  useEffect(() => { subs.add(setS); load(); return () => { subs.delete(setS) } }, [])
  const ids = new Set([...s.list.map((x) => x.uid), ...s.live])
  return { list: s.list, isStar: (uid) => !!uid && ids.has(uid), reload: () => load(true) }
}

// الأدمن: ضيف/شيل مشهور برقم العضو (ID)
export const setStar = (body) => pb.send('/api/kemet/stars', { method: 'POST', body }).then((r) => { load(true); return r })
