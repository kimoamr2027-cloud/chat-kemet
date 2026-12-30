// 🎙 الحفلات + 🎉 الغرف الحية + 🏆 لوحة الشرف + البانرات + 📺 الأعلى في اللايفات
import { useCallback, useEffect, useState } from 'react'
import { pb, live, useMem } from './pb/client.js'

// مين موجود في كل غرفة كتابة دلوقتي (بيتحدّث كل ٣٠ ثانية)
export function useRoomsLive() {
  const [m, setM] = useMem('rooms-live', {})
  useEffect(() => {
    let alive = true
    const load = () => pb.send('/api/kemet/rooms/live', { requestKey: null }).then((r) => alive && setM(r || {})).catch(() => {})
    load()
    const iv = setInterval(() => { if (!document.hidden) load() }, 30000)
    return () => { alive = false; clearInterval(iv) }
  }, [])
  return m
}

const toParty = (r) => ({
  id: r.id, num: r.num || 0, name: r.name, owner: r.owner || '', ownerName: r.ownerName || '', here: r.here || 0, topic: r.topic || '',
  seated: [...(r.seats?.center || []), ...(r.seats?.ring || [])].filter(Boolean),
  muted: r.muted || {}, locked: !!r.locked,
  cover: r.cover ? pb.files.getURL(r, r.cover, { thumb: '160x160' }) : '',
})

// الحفلات المفتوحة (لحظيًا)
export function useParties() {
  const [list, setList] = useMem('parties', null)
  useEffect(() => {
    let alive = true
    pb.collection('voice').getFullList({ filter: "owner != ''", requestKey: null }).then((r) => alive && setList(r.map(toParty))).catch(() => alive && setList([]))
    const off = live('voice', '*', (ev) => {
      if (!ev.record?.owner) return
      setList((l) => {
        const rest = (l || []).filter((x) => x.id !== ev.record.id)
        return ev.action === 'delete' ? rest : [...rest, toParty(ev.record)]
      })
    })
    return () => { alive = false; off?.() }
  }, [])
  return list
}

// 📌 الغرف اللي الإدارة مثبتاها فوق (لحد ٣)
export function usePinnedRooms() {
  const [ids, setIds] = useMem('pinned-rooms', [])
  useEffect(() => { pb.send('/api/kemet/rooms/pinned', { requestKey: null }).then((r) => setIds(r.ids || [])).catch(() => {}) }, [])
  return ids
}

export const openParty = (name) => pb.send('/api/kemet/party/open', { method: 'POST', body: { name } })
export const renameParty = (id, name) => pb.send('/api/kemet/party/rename', { method: 'POST', body: { id, name } })
export const closeParty = (id) => pb.send('/api/kemet/party/close', { method: 'POST', body: { id } })

export function useHonor(p) {
  const [d, setD] = useState(null)
  useEffect(() => {
    setD(null)
    pb.send(`/api/kemet/honor?p=${p}`, { requestKey: null }).then(setD).catch(() => setD({ givers: [], takers: [], rooms: [], voice: [] }))
  }, [p])
  return d
}

export const BANNER_COLORS = { gold: '🟡 دهبي', purple: '🟣 بنفسجي', blue: '🔵 أزرق', green: '🟢 أخضر', red: '🔴 أحمر', night: '⚫ ليلي' }
export function useBanners(all, refreshEvery = 0) {
  const [list, setList] = useState(null)
  const load = useCallback(() => pb.send(`/api/kemet/banners${all ? '?all=1' : ''}`, { requestKey: null }).then(setList).catch(() => setList((previous) => previous ?? [])), [all])
  useEffect(() => {
    load()
    if (!refreshEvery) return
    const refresh = () => { if (document.visibilityState === 'visible') load() }
    const timer = setInterval(refresh, refreshEvery)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [load, refreshEvery])
  return { list, setList, reload: load }
}
// 🖼 صورة البانر: بتتحمّل مرة واحدة بالمفتاح
const bannerImgs = new Map()
export function useBannerImage(b) {
  const key = b.imgNew ? '' : b.img || ''
  const [got, setGot] = useState({})
  useEffect(() => {
    if (!key || bannerImgs.has(key)) return
    let alive = true
    pb.send(`/api/kemet/banners/img/${key}`, { requestKey: null }).then((r) => { bannerImgs.set(key, r.img); if (alive) setGot({ [key]: r.img }) }).catch(() => {})
    return () => { alive = false }
  }, [key])
  return b.imgNew || bannerImgs.get(key) || got[key] || ''
}
export const saveBanners = (list) => pb.send('/api/kemet/banners', { method: 'POST', body: { list } })

export function useLiveTop() {
  const [m, setM] = useState({})
  useEffect(() => { pb.send('/api/kemet/live/top', { requestKey: null }).then(setM).catch(() => {}) }, [])
  return m
}
