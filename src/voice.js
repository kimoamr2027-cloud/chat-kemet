// الغرفة الصوتية (الملوك القدماء): الكراسي من سيرفر PocketBase، والصوت نفسه من LiveKit
import { useEffect, useState } from 'react'
import { pb, live } from './pb/client.js'

export const VOICE_ROOM = 'kings'
export const REACTS = ['👏', '🔥', '😂', '❤️', '👑']
// ترمي ورد أو طماطم على حد في الغرفة الصوتية (ببلاش، ٣٠ في اليوم)
export const THROWS = { '🌹': 'ورد', '🍅': 'طماطم' }
export const THROWS_DAY = 30

const toVoice = (r) => ({
  id: r.id, num: r.num || 0, name: r.name, topic: r.topic || '', here: r.here || 0, owner: r.owner || '', ownerName: r.ownerName || '',
  seats: r.seats || { center: [null, null, null], ring: [], locked: [] },
  muted: r.muted || {}, hands: r.hands || {}, mods: Array.isArray(r.mods) ? r.mods : [], chatLock: !!r.chatLock, welcome: r.welcome || '', pinned: r.pinned || '', banned: Array.isArray(r.banned) ? r.banned : [],
  cover: r.cover ? pb.files.getURL(r, r.cover, { thumb: '160x160' }) : '', coverBy: String(r.coverBy || '').split(' · ')[0],
  look: r.roomLook || {},
  music: r.music && r.music.song ? r.music : null, locked: !!r.locked, bg: r.bg ? pb.files.getURL(r, r.bg) : '', bgBy: String(r.bgBy || '').split(' · ')[0],
})

export function useVoiceRoom(id, refreshMusic = false) {
  const [result, setResult] = useState(null)
  useEffect(() => {
    if (!id) { setResult(null); return }
    let active = true
    let revision = 0
    let reading = false
    const put = (room) => { if (active) setResult({ id, room }) }
    const off = live('voice', id, (ev) => {
      revision += 1
      put(ev.action === 'delete' ? null : toVoice(ev.record))
    })
    const read = async (initial = false) => {
      if (reading) return
      reading = true
      const startedAt = revision
      try {
        const room = await pb.collection('voice').getOne(id)
        if (revision === startedAt) put(toVoice(room))
      } catch (error) {
        if (revision === startedAt && (error?.status === 404 || (initial && !refreshMusic))) put(null)
      } finally {
        reading = false
      }
    }
    void read(true)
    const refresh = () => { if (!document.hidden && navigator.onLine) void read() }
    const timer = refreshMusic ? setInterval(refresh, 15000) : null
    if (refreshMusic) {
      window.addEventListener('online', refresh)
      document.addEventListener('visibilitychange', refresh)
    }
    return () => {
      active = false
      off()
      if (refreshMusic) {
        clearInterval(timer)
        window.removeEventListener('online', refresh)
        document.removeEventListener('visibilitychange', refresh)
      }
    }
  }, [id, refreshMusic])
  return result?.id === id ? result?.room : undefined
}

export const joinVoice = (room, pin) => pb.send('/api/kemet/voice/join', { method: 'POST', body: { room, pin: pin || '' } })
// 🔒 قفل الغرفة برقم سري (pin) أو فتحها (null)
export const lockVoice = (room, pin) => pb.send('/api/kemet/voice/lock', { method: 'POST', body: pin ? { room, pin } : { room, off: true } })
// 🎵 أغاني الغرفة
export const songUrl = (m) => (m ? pb.files.getURL({ id: m.song || m.id, collectionName: 'songs' }, m.file) : '')
export function useSongs(room, on = true) {
  const [list, setList] = useState(null)
  useEffect(() => {
    if (!room || !on) return
    let alive = true
    const load = () => pb.collection('songs').getFullList({ filter: pb.filter('room = {:r}', { r: room }), sort: 'created', requestKey: null })
      .then((r) => alive && setList(r)).catch(() => alive && setList([]))
    load()
    const off = live('songs', '*', load)
    return () => { alive = false; off?.() }
  }, [room, on])
  return list
}
const audioDur = (file) => new Promise((res) => {
  const a = new Audio(); const url = URL.createObjectURL(file)
  const done = (d) => { URL.revokeObjectURL(url); res(Number.isFinite(d) ? d : 0) }
  a.preload = 'metadata'; a.onloadedmetadata = () => done(a.duration); a.onerror = () => done(0)
  setTimeout(() => done(0), 5000); a.src = url
})
export const SONG_MAX_MB = 12
export async function uploadSong(room, file) {
  if (file.size > SONG_MAX_MB * 1024 * 1024) throw new Error('song too big')
  const fd = new FormData()
  fd.append('room', room); fd.append('title', file.name || 'أغنية'); fd.append('dur', String(Math.round(await audioDur(file))))
  fd.append('file', file)
  return pb.send('/api/kemet/voice/song', { method: 'POST', body: fd, requestKey: null })
}
export const deleteSong = (id) => pb.send('/api/kemet/voice/song/delete', { method: 'POST', body: { id } })
export const musicAct = (room, action, body = {}) => pb.send('/api/kemet/voice/music', { method: 'POST', body: { room, action, ...body }, requestKey: null })

// 🖼 خلفية الغرفة (المشرفين): صورة جديدة أو null تشيلها
async function sendRoomImage(kind, room, file, side) {
  const fd = new FormData()
  fd.append('room', room)
  if (file) {
    const { compressImage } = await import('./media.js')
    const img = await compressImage(file, side)
    const bin = Uint8Array.from(atob(img.base64), (c) => c.charCodeAt(0))
    fd.append(kind, new Blob([bin], { type: 'image/jpeg' }), `${kind}.jpg`)
  } else fd.append('remove', '1')
  return pb.send(`/api/kemet/voice/${kind}`, { method: 'POST', body: fd, requestKey: null })
}
export const setVoiceBg = (room, file) => sendRoomImage('bg', room, file, 1280)
// 🖼 غلاف الحفلة (بيظهر في كارت الحفلة)
export const setVoiceCover = (room, file) => sendRoomImage('cover', room, file, 480)
// 💬 شات الغرفة بيعدي على السيرفر (🛡 Kemet Guard) والسيرفر بيبعته للكل
export const voiceSay = (room, body) => pb.send('/api/kemet/voice/say', { method: 'POST', body: { room, ...body } })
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
