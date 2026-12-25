// 🎵 صوت الهدية في اللوحة (زي الدخلات الخاصة): ارفع أغنية أو صوت، اختار الجزء اللي هيشتغل، والعلو
// بنقص الجزء ده بس على الجهاز (WAV صغير) بدل ما نرفع الأغنية كلها
import { useEffect, useMemo, useRef, useState } from 'react'
import { pb } from '../pb/client.js'

const MAX_SEC = 20
const fmt = (x) => `${Math.round(x * 10) / 10} ث`
async function cutGiftSong(file, from, len) {
  const AC = window.OfflineAudioContext || window.webkitOfflineAudioContext
  if (!AC) return null
  const buf = await new AC(1, 1, 44100).decodeAudioData(await file.arrayBuffer())
  const rate = 24000
  const a = Math.max(0, Math.min(from, buf.duration - 0.3)), b = Math.min(buf.duration, a + Math.max(0.3, Math.min(MAX_SEC, len)))
  // نحوّل لصوت واحد (mono) بمعدل أقل علشان الملف يبقى صغير
  const ctx = new AC(1, Math.ceil((b - a) * rate), rate)
  const src = ctx.createBufferSource(); src.buffer = buf; src.connect(ctx.destination); src.start(0, a, b - a)
  const out = await ctx.startRendering()
  const d = out.getChannelData(0), n = d.length, fade = Math.min(n, Math.floor(0.3 * rate))
  const v = new DataView(new ArrayBuffer(44 + n * 2))
  const str = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)) }
  str(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); str(8, 'WAVE'); str(12, 'fmt ')
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true)
  v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, n * 2, true)
  for (let i = 0, o = 44; i < n; i++, o += 2) { const g = i > n - fade ? (n - i) / fade : 1; const x = Math.max(-1, Math.min(1, d[i] * g)); v.setInt16(o, x < 0 ? x * 0x8000 : x * 0x7fff, true) }
  return new File([v.buffer], 'gift-sound.wav', { type: 'audio/wav' })
}

// يرجّع: { file: الملف الجاهز للرفع أو null، off: شيل الصوت الموجود }
export async function giftSoundForUpload(s) {
  if (!s?.raw) return { file: null, off: !!s?.off }
  let f = null
  try { f = await cutGiftSong(s.raw, s.from || 0, s.len || 8) } catch { f = null }
  if (!f) {
    if (s.raw.size > 4 * 1024 * 1024) throw new Error('ملف الصوت كبير (أكتر من ٤ ميجا)، اختار ملف أصغر')
    f = s.raw
  }
  return { file: f, off: false }
}

export default function GiftSound({ item, value, onChange, vol = 100, onVol, giftSec = 6, showToast }) {
  const inp = useRef(null)
  const au = useRef(null)
  const [dur, setDur] = useState(0)
  const raw = value?.raw || null
  const blob = useMemo(() => (raw ? URL.createObjectURL(raw) : ''), [raw])
  useEffect(() => () => { if (blob) URL.revokeObjectURL(blob) }, [blob])
  const saved = !value?.off && item?.song ? pb.files.getURL(item, item.song) : ''
  const src = blob || saved
  const from = value?.from || 0, len = value?.len || Math.min(MAX_SEC, Math.max(3, Math.round(giftSec)))
  const pick = (f) => {
    if (!f) return
    if (!/^audio\//.test(f.type) && !/\.(mp3|m4a|aac|ogg|oga|opus|wav|flac|amr|3gp|mp4)$/i.test(f.name)) return showToast?.('الملف لازم يكون صوت أو أغنية (MP3)')
    if (f.size > 30 * 1024 * 1024) return showToast?.('الملف كبير قوي (أكتر من ٣٠ ميجا)')
    onChange({ raw: f, from: 0, len })
  }
  const play = () => {
    const a = au.current
    if (!a) return
    a.volume = Math.max(0, Math.min(1, vol / 100))
    try { a.currentTime = raw ? from : 0 } catch { /* */ }
    a.play().catch(() => {})
    if (raw) { clearTimeout(a._t); a._t = setTimeout(() => a.pause(), len * 1000) }
  }
  return (
    <div className="gsnd">
      <span className="vgs-lbl">🎵 صوت الهدية (زي الدخلات الخاصة)</span>
      <input ref={inp} type="file" hidden accept="audio/*,.mp3,.m4a,.aac,.ogg,.opus,.wav,.flac,.amr,.3gp" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = '' }} />
      <div className="vgs-row">
        <button type="button" className="es-chip" onClick={() => inp.current?.click()}>{src ? '🔁 غيّر الصوت' : '➕ ضيف صوت'}</button>
        {src && <button type="button" className="es-chip" onClick={play}>▶️ اسمع</button>}
        {src && <button type="button" className="es-chip" onClick={() => { au.current?.pause(); onChange(item?.song ? { off: true } : null) }}>🗑️ شيل الصوت</button>}
      </div>
      {value?.off && <p className="vgs-info">الصوت هيتشال لما تحفظ.</p>}
      {src && <audio ref={au} src={src} preload="auto" onLoadedMetadata={(e) => setDur(isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 0)} />}
      {raw && dur > 0 && <>
        <label className="gsnd-sl">يبدأ من: <b>{fmt(from)}</b>
          <input type="range" min={0} max={Math.max(0, dur - 0.5)} step={0.1} value={from} onChange={(e) => onChange({ ...value, from: Number(e.target.value) })} /></label>
        <label className="gsnd-sl">المدة: <b>{fmt(len)}</b>
          <input type="range" min={1} max={Math.min(MAX_SEC, Math.max(1, dur - from))} step={0.5} value={Math.min(len, Math.max(1, dur - from))} onChange={(e) => onChange({ ...value, len: Number(e.target.value) })} /></label>
        <p className="vgs-info">الجزء ده بس اللي هيترفع ويشتغل مع الهدية (لحد {MAX_SEC} ثانية). الهدية بتتعرض {fmt(giftSec)}.</p>
      </>}
      {src && onVol && <label className="gsnd-sl">علو الصوت: <b>{vol}%</b>
        <input type="range" min={10} max={100} step={5} value={vol} onChange={(e) => onVol(Number(e.target.value))} /></label>}
      <p className="vgs-info">⚠️ استخدم صوت مسموح بيه (من غير حقوق). الصوت بيشتغل عند كل اللي في الغرفة.</p>
    </div>
  )
}
