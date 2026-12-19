// 📸 الحالات: صورة أو كلام، بتعيش ٢٤ ساعة (على سيرفر PocketBase)
import { useCallback, useEffect } from 'react'
import { pb, useMem } from './pb/client.js'
import { compressImage } from './media.js'

// خلفيات الحالة الكلام (لازم تطابق BGS في server/pb_hooks/storylib.js)
export const STORY_BGS = {
  gold: 'linear-gradient(160deg, #f4d58d, #b8862f 55%, #6b4614)',
  nile: 'linear-gradient(160deg, #3fb5c9, #13607e 55%, #0b2c45)',
  night: 'linear-gradient(160deg, #3a2f5c, #1b1533 60%, #0b0816)',
  rose: 'linear-gradient(160deg, #f19bb4, #b8456e 55%, #5e1a36)',
  papyrus: 'linear-gradient(160deg, #efe2bf, #c9ae75 60%, #8a6c37)',
  emerald: 'linear-gradient(160deg, #6fd3a2, #1f7f5a 55%, #0d3b2b)',
}
export const storyImg = (s) => (s.image ? pb.files.getURL({ id: s.id, collectionId: s.collectionId, collectionName: 'stories' }, s.image) : '')

export function useStories() {
  const [groups, setGroups] = useMem('stories', null)
  const load = useCallback(() => pb.send('/api/kemet/stories', { requestKey: null }).then((r) => setGroups(r.groups || [])).catch(() => setGroups((g) => g || [])), [])
  useEffect(() => {
    load()
    const t = setInterval(load, 60000)
    return () => clearInterval(t)
  }, [load])
  // علّم حالة اتشافت من غير ما نستنى السيرفر
  const markSeen = (id) => setGroups((gs) => gs && gs.map((g) => {
    if (!g.items.some((x) => x.id === id)) return g
    const items = g.items.map((x) => (x.id === id ? { ...x, seen: true } : x))
    return { ...g, items, unseen: items.some((x) => !x.seen) }
  }))
  return { groups, reload: load, markSeen }
}

export async function createStory({ text, bg, file }) {
  const fd = new FormData()
  fd.append('text', text || '')
  fd.append('bg', bg || 'gold')
  if (file) {
    const img = await compressImage(file, 1280)
    const bin = Uint8Array.from(atob(img.base64), (c) => c.charCodeAt(0))
    fd.append('image', new Blob([bin], { type: 'image/jpeg' }), 'story.jpg')
    fd.append('w', String(img.w)); fd.append('h', String(img.h))
  }
  return pb.collection('stories').create(fd, { requestKey: null })
}

export const viewStory = (id, like) => pb.send('/api/kemet/stories/view', { method: 'POST', body: like === undefined ? { id } : { id, like }, requestKey: null })
export const storyViewers = (id) => pb.send(`/api/kemet/stories/viewers?id=${encodeURIComponent(id)}`, { requestKey: null })
export const deleteStory = (id) => pb.send('/api/kemet/stories/delete', { method: 'POST', body: { id } })
export const reportStory = (id) => pb.send('/api/kemet/stories/report', { method: 'POST', body: { id } })
