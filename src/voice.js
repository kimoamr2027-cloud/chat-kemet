// الغرفة الصوتية (الملوك القدماء): الكراسي من سيرفر PocketBase، والصوت نفسه من LiveKit
import { useEffect, useState } from 'react'
import { pb, live } from './pb/client.js'

export const VOICE_ROOM = 'kings'
export const REACTS = ['👏', '🔥', '😂', '❤️', '👑']
// ترمي ورد أو طماطم على حد في الغرفة الصوتية (ببلاش، ٣٠ في اليوم)
export const THROWS = { '🌹': 'ورد', '🍅': 'طماطم' }
export const THROWS_DAY = 30

const toVoice = (r) => ({
  id: r.id, name: r.name, topic: r.topic || '', here: r.here || 0, owner: r.owner || '', ownerName: r.ownerName || '',
  seats: r.seats || { center: [null, null, null], ring: [], locked: [] },
  muted: r.muted || {}, hands: r.hands || {}, mods: Array.isArray(r.mods) ? r.mods : [],
  locked: !!r.locked, bg: r.bg ? pb.files.getURL(r, r.bg) : '', bgBy: String(r.bgBy || '').split(' · ')[0],
})

export function useVoiceRoom(id) {
  const [v, setV] = useState(undefined)
  useEffect(() => {
    if (!id) return
    pb.collection('voice').getOne(id).then((r) => setV(toVoice(r))).catch(() => setV(null))
    return live('voice', id, (ev) => setV(ev.action === 'delete' ? null : toVoice(ev.record)))
  }, [id])
  return v
}

export const joinVoice = (room, pin) => pb.send('/api/kemet/voice/join', { method: 'POST', body: { room, pin: pin || '' } })
// 🔒 قفل الغرفة برقم سري (pin) أو فتحها (null)
export const lockVoice = (room, pin) => pb.send('/api/kemet/voice/lock', { method: 'POST', body: pin ? { room, pin } : { room, off: true } })
// 🖼 خلفية الغرفة (المشرفين): صورة جديدة أو null تشيلها
export async function setVoiceBg(room, file) {
  const fd = new FormData()
  fd.append('room', room)
  if (file) {
    const { compressImage } = await import('./media.js')
    const img = await compressImage(file, 1280)
    const bin = Uint8Array.from(atob(img.base64), (c) => c.charCodeAt(0))
    fd.append('bg', new Blob([bin], { type: 'image/jpeg' }), 'bg.jpg')
  } else fd.append('remove', '1')
  return pb.send('/api/kemet/voice/bg', { method: 'POST', body: fd, requestKey: null })
}
export const voiceAct = (room, action, body = {}) => pb.send('/api/kemet/voice/act', { method: 'POST', body: { room, action, ...body } })

// الكرسي اللي العضو قاعد عليه
export function seatOf(v, uid) {
  if (!v) return null
  for (const side of ['center', 'ring']) {
    const i = (v.seats[side] || []).findIndex((s) => s && s.uid === uid)
    if (i >= 0) return { side, i }
  }
  return null
}
export const seatedCount = (v) => (v ? [...(v.seats.center || []), ...(v.seats.ring || [])].filter(Boolean).length : 0)
