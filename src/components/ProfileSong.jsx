// 🎵 أغنية البروفايل: ١٥ ثانية من أغنية العضو (من الثانية اللي هو اختارها)
import { useEffect, useRef, useState } from 'react'
import { pb } from '../pb/client.js'
import { ar } from '../utils.js'
import { useVoiceSession } from '../voiceSession.jsx'

const CLIP = 15
const fileUrl = (r) => (r?.file ? pb.files.getURL(r, r.file) : '')

export function usePSong(uid) {
  const [s, setS] = useState(undefined)
  const [k, setK] = useState(0)
  useEffect(() => {
    if (!uid) return
    let current = true
    pb.collection('psongs').getOne(uid, { requestKey: null })
      .then((record) => { if (current) setS(record) })
      .catch(() => { if (current) setS(null) })
    return () => { current = false }
  }, [uid, k])
  return [s?.id && s.id !== uid ? undefined : s, () => setK((x) => x + 1)]
}

// الجلسة مرتبطة بالبروفايل، علشان فتح قائمة التحكم ما يعيدش تشغيل المقطع.
export function useProfileSong(uid, autoPlay) {
  const [s] = usePSong(uid)
  const voice = useVoiceSession()
  const a = useRef(null)
  const canAutoplay = useRef(false)
  canAutoplay.current = autoPlay && !voice?.roomId
  const [on, setOn] = useState(false)
  const src = fileUrl(s)
  const start = s?.start || 0

  useEffect(() => {
    setOn(false)
    if (!src) return
    const el = new Audio(src)
    a.current = el
    el.volume = 0.35
    let clipStart = Math.max(0, start)
    el.currentTime = clipStart
    el.onloadedmetadata = () => {
      if (clipStart >= el.duration) {
        clipStart = 0
        el.currentTime = 0
      }
    }
    const stop = () => {
      el.pause()
      el.currentTime = clipStart
      setOn(false)
    }
    const whenHidden = () => { if (document.hidden) stop() }
    el.onplaying = () => setOn(true)
    el.onpause = () => setOn(false)
    el.ontimeupdate = () => {
      if (!el.paused && el.currentTime - clipStart >= CLIP) el.currentTime = clipStart
    }
    el.onended = () => {
      if (document.hidden || !el.ended) return
      el.currentTime = clipStart
      el.play().catch(() => setOn(false))
    }
    document.addEventListener('visibilitychange', whenHidden)
    if (canAutoplay.current && !document.hidden) el.play().catch(() => {})
    return () => {
      document.removeEventListener('visibilitychange', whenHidden)
      el.onloadedmetadata = el.onplaying = el.onpause = el.ontimeupdate = el.onended = null
      el.pause()
      el.removeAttribute('src')
      el.load()
      a.current = null
    }
  }, [src, start])

  if (!src) return null
  const toggle = () => {
    const el = a.current
    if (!el) return
    if (!el.paused) el.pause()
    else el.play().catch(() => {})
  }
  return { on, toggle }
}

// تعديل الأغنية (في صفحة تعديل البيانات)
export function SongEditor({ uid, showToast }) {
  const [s, reload] = usePSong(uid)
  const [busy, setBusy] = useState(false)
  const [start, setStart] = useState(0)
  const [dur, setDur] = useState(0)
  const prev = useRef(null)
  useEffect(() => { if (s) setStart(s.start || 0) }, [s])
  useEffect(() => {
    if (!s?.file) return
    const el = new Audio(fileUrl(s)); el.preload = 'metadata'
    el.onloadedmetadata = () => setDur(Math.floor(el.duration || 0))
  }, [s])
  useEffect(() => () => prev.current?.pause(), [])
  const upload = async (f) => {
    if (!f) return
    if (f.size > 4 * 1024 * 1024) return showToast('الأغنية كبيرة — أقصى حاجة ٤ ميجا')
    setBusy(true)
    const fd = new FormData(); fd.append('file', f); fd.append('title', f.name); fd.append('start', '0')
    try { await pb.send('/api/kemet/profile/song', { method: 'POST', body: fd }); showToast('🎵 أغنية البروفايل اتحفظت'); reload() } catch (e) { showToast(e?.response?.message || 'مقدرناش نرفع الأغنية') }
    setBusy(false)
  }
  const saveStart = async () => {
    setBusy(true)
    const fd = new FormData(); fd.append('start', String(start))
    try { await pb.send('/api/kemet/profile/song', { method: 'POST', body: fd }); showToast('✅ اتحفظ'); reload() } catch (e) { showToast(e?.response?.message || 'حصلت مشكلة') }
    setBusy(false)
  }
  const remove = async () => {
    if (!window.confirm('تشيل أغنية البروفايل؟')) return
    await pb.send('/api/kemet/profile/song/delete', { method: 'POST' }).catch(() => {})
    prev.current?.pause(); reload(); showToast('اتشالت')
  }
  const preview = () => {
    const el = prev.current || (prev.current = new Audio())
    if (!el.paused) return el.pause()
    el.src = fileUrl(s); el.currentTime = start
    el.ontimeupdate = () => { if (el.currentTime - start >= CLIP) el.pause() }
    el.play().catch(() => showToast?.('مقدرناش نشغّل الملف، جرّب أغنية تانية'))
  }
  return (
    <div className="field psong-ed">
      <div className="row-line"><span>🎵 أغنية البروفايل</span><span className="row-time">مقطع {ar(CLIP)} ثانية بيتكرر في البروفايل</span></div>
      {s === undefined ? <small className="pw-hint">بيحمّل...</small> : s ? (
        <>
          <div className="psong-row"><b>🎵 {s.title}</b><button type="button" className="pill-btn" onClick={preview}>▶ اسمع</button><button type="button" className="pill-btn" onClick={remove}>شيل</button></div>
          {dur > CLIP && (
            <label className="psong-start">
              <span>تبدأ من الثانية {ar(start)}</span>
              <input type="range" min="0" max={Math.max(0, dur - CLIP)} value={start} onChange={(e) => setStart(Number(e.target.value))} />
              {start !== (s.start || 0) && <button type="button" className="pill-btn pill-gold" disabled={busy} onClick={saveStart}>حفظ البداية</button>}
            </label>
          )}
          <label className="pill-btn psong-change">{busy ? 'بتترفع...' : '🔁 غيّر الأغنية'}<input type="file" accept="audio/*" className="file-hidden" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; upload(f) }} /></label>
        </>
      ) : (
        <label className="photo-add psong-add">{busy ? 'بتترفع...' : '＋ اختار أغنية (أقصى حاجة ٤ ميجا)'}<input type="file" accept="audio/*" className="file-hidden" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; upload(f) }} /></label>
      )}
    </div>
  )
}
