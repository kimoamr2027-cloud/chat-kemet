// 🎵 أغنية البروفايل: ١٥ ثانية من أغنية العضو (من الثانية اللي هو اختارها)
import { useEffect, useRef, useState } from 'react'
import { pb } from '../pb/client.js'
import { ar } from '../utils.js'

const CLIP = 15
const fileUrl = (r) => (r?.file ? pb.files.getURL(r, r.file) : '')

export function usePSong(uid) {
  const [s, setS] = useState(undefined)
  const [k, setK] = useState(0)
  useEffect(() => {
    if (!uid) return
    pb.collection('psongs').getOne(uid, { requestKey: null }).then(setS).catch(() => setS(null))
  }, [uid, k])
  return [s, () => setK((x) => x + 1)]
}

// زرار التشغيل في البروفايل
export function SongButton({ uid, mine }) {
  const [s] = usePSong(uid)
  const a = useRef(null)
  const [on, setOn] = useState(false)
  const [t, setT] = useState(0)
  useEffect(() => () => a.current?.pause(), [])
  if (!s) return null
  const stop = () => { a.current?.pause(); setOn(false); setT(0) }
  const play = () => {
    if (on) return stop()
    const el = a.current || (a.current = new Audio())
    el.src = fileUrl(s)
    el.currentTime = s.start || 0
    el.ontimeupdate = () => { const d = el.currentTime - (s.start || 0); setT(d); if (d >= CLIP) stop() }
    el.onended = stop
    el.play().then(() => setOn(true)).catch(() => setOn(false))
  }
  return (
    <button type="button" className={`psong ${on ? 'on' : ''}`} onClick={play} aria-label={on ? 'وقّف الأغنية' : 'اسمع الأغنية'}>
      <i style={{ '--p': `${Math.min(100, (t / CLIP) * 100)}%` }}>{on ? '❚❚' : '▶'}</i>
      <span><small>{mine ? '🎵 أغنيتي' : '🎵 أغنيته'}</small><b>{s.title}</b></span>
    </button>
  )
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
    el.play().catch(() => {})
  }
  return (
    <div className="field psong-ed">
      <div className="row-line"><span>🎵 أغنية البروفايل</span><span className="row-time">اللي يزورك يسمع منها {ar(CLIP)} ثانية</span></div>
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
