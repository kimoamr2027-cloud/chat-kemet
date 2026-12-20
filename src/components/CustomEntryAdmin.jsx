// 🎬 الدخلات الخاصة (لوحة الأدمن): اكتب رقم العضو → ارفع فيديو بخلفية خضرا → عاين وظبّط → ادّيهاله
// الخلفية الخضرا بتتشال وقت العرض (نفس محرك هدايا الفيديو)، والدخلة بتروح حقيبة العضو وتشتغل لما يدخل أي غرفة
import { useEffect, useMemo, useRef, useState } from 'react'
import { pb, PB_URL } from '../pb/client.js'
import { Sheet } from './ui.jsx'
import { DEF_CFG, cropOf, detectCrop, detectKey, posterOf, showSec, trimOf } from '../chroma.js'
import { findMember } from '../perks.js'
import { ar } from '../utils.js'
import { Slider, Stage, POS, KEYS } from './VGiftStudio.jsx'
import { EntryVideo } from './Entries.jsx'

const MAX_MB = 40
const SONG_MB = 15
const ENT_CFG = { ...DEF_CFG, size: 100, x: 0, y: 0, inA: 'fade' }
const DAYS = [7, 30, 90, 365]
const hex = (k) => `#${k.map((x) => Math.round(x).toString(16).padStart(2, '0')).join('')}`
// لو السيرفر رجّع خطأ في خانة معيّنة نعرضه هو بدل الرسالة العامة
const err = (e) => { const d = e?.response?.data; const f = d && typeof d === 'object' && Object.values(d).find((x) => x?.message); return f?.message || e?.response?.message || e?.message || 'حصلت مشكلة' }
// 📶 الرفع اتقطع قبل ما يوصل للسيرفر (نت ضعيف أو الملف مااتقراش): رسالة مفهومة + السبب الأصلي
const mb = (n) => `${Math.round(n / 1048576 * 10) / 10} ميجا`
const upErr = (e, n) => (e?.status === 0 && !e?.isAbort ? `⚠️ الرفع اتقطع قبل ما يوصل (${String(e?.originalError?.message || e?.originalError || 'مفيش رد').slice(0, 80)})${n ? ` — الحجم ${mb(n)}` : ''} — جرّب تاني` : err(e))
// 📥 نسخة من الملف في الذاكرة — ولو الموبايل مقدرش يقرا الملف بنقول كده صراحة (بدل «Failed to fetch»)
async function readFile(f, label) {
  try { return new File([await f.arrayBuffer()], f.name || 'file', { type: f.type || 'application/octet-stream' }) } catch { throw new Error(`⚠️ الموبايل مقدرش يقرا ${label} — اختاره تاني من الاستوديو أو الملفات`) }
}
// 🧩 الرفع حتة حتة (٢٥٦ك): بعض الشبكات بتقطع الطلب الكبير، والحتت الصغيرة بتعدي — وكل حتة بتتجرب ٤ مرات
const PART = 256 * 1024
const upId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (x) => (x % 36).toString(36)).join('')
async function sendParts(file, onPart, kind = 'video') {
  const up = upId(), parts = Math.max(1, Math.ceil(file.size / PART))
  for (let i = 0; i < parts; i++) {
    for (let t = 0; ; t++) {
      try {
        const fd = new FormData()
        fd.append('up', up); fd.append('i', String(i)); fd.append('data', file.slice(i * PART, (i + 1) * PART), 'part')
        await pb.send('/api/kemet/centry/chunk', { method: 'POST', body: fd, requestKey: null })
        break
      } catch (e) {
        if (e?.status || t >= 3) throw e
        await new Promise((r) => setTimeout(r, 800 * (t + 1)))
      }
    }
    onPart?.(i + 1, parts)
  }
  const ext = (String(file.name || '').match(/\.([A-Za-z0-9]{1,5})$/) || [])[1] || (file.type.split('/')[1] || 'bin').slice(0, 5)
  return { up, parts, name: `${kind}.${ext.toLowerCase()}` }
}
// ✂️ بنقص الجزء اللي هيشتغل بس من الأغنية (WAV صغير) بدل ما نرفعها كلها
async function cutSong(file, from, to) {
  const AC = window.OfflineAudioContext || window.webkitOfflineAudioContext
  if (!AC) return null
  const rate = 32000
  const buf = await new AC(2, 1, rate).decodeAudioData(await file.arrayBuffer())
  const a = Math.max(0, Math.min(from, buf.duration - 0.5)), b = Math.min(buf.duration, Math.max(a + 0.5, to), a + 60)
  const n = Math.floor((b - a) * buf.sampleRate), ch = Math.min(2, buf.numberOfChannels), off = Math.floor(a * buf.sampleRate)
  const fade = Math.min(n, Math.floor(0.4 * buf.sampleRate))
  const out = new DataView(new ArrayBuffer(44 + n * ch * 2))
  const str = (o, t) => { for (let i = 0; i < t.length; i++) out.setUint8(o + i, t.charCodeAt(i)) }
  str(0, 'RIFF'); out.setUint32(4, 36 + n * ch * 2, true); str(8, 'WAVE'); str(12, 'fmt ')
  out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, ch, true); out.setUint32(24, buf.sampleRate, true)
  out.setUint32(28, buf.sampleRate * ch * 2, true); out.setUint16(32, ch * 2, true); out.setUint16(34, 16, true); str(36, 'data'); out.setUint32(40, n * ch * 2, true)
  const data = Array.from({ length: ch }, (_, c) => buf.getChannelData(c))
  let o = 44
  for (let i = 0; i < n; i++) {
    const g = i > n - fade ? (n - i) / fade : 1
    for (let c = 0; c < ch; c++) { const v = Math.max(-1, Math.min(1, data[c][off + i] * g)); out.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true); o += 2 }
  }
  return new File([out.buffer], 'song.wav', { type: 'audio/wav' })
}
// 🩺 لما الرفع يقع: بنجرّب خطوة خطوة علشان نعرف الوقعة فين (من غير ما نعمل أي دخلة: رقم العضو فاضي فالسيرفر بيرفض)
async function diagnose(files) {
  const step = async (label, build) => {
    try {
      const fd = build ? new FormData() : null
      if (fd) build(fd)
      if (!fd) { const r = await fetch(`${PB_URL}/api/health`, { cache: 'no-store' }); return `${label} ${r.ok ? '✅' : `❌${r.status}`}` }
      await pb.send('/api/kemet/centry/give', { method: 'POST', body: fd, requestKey: null })
      return `${label} ✅`
    } catch (e) { return `${label} ${e?.status ? `✅${e.status}` : '❌'}` }
  }
  const out = [await step('السيرفر'), await step('طلب صغير', (fd) => fd.append('to', ''))]
  out.push(await step('ملف ٥٠٠ك', (fd) => { fd.append('to', ''); fd.append('video', new File([new Uint8Array(512 * 1024)], 't.mp4', { type: 'video/mp4' })) }))
  for (const [k, f] of files) if (f) out.push(await step(`${k} ${mb(f.size)}`, (fd) => { fd.append('to', ''); fd.append(k === 'الفيديو' ? 'video' : 'song', f) }))
  return out.join(' · ')
}
const mmss = (t) => { const x = Math.max(0, Math.round(t || 0)); return `${Math.floor(x / 60)}:${String(x % 60).padStart(2, '0')}` }
const fileUrl = (r, f) => (f ? pb.files.getURL({ id: r.id, collectionId: r.collectionId, collectionName: 'centries' }, f) : '')
const pct = (x) => `${Math.round(x * 100)}%`
const left = (t) => (t > Date.now() ? `فاضل ${ar(Math.max(1, Math.ceil((t - Date.now()) / 86400000)))} يوم` : 'خلصت')

// 🔎 رقم العضو → اسمه (علشان الأدمن يتأكد قبل ما يدّي)
function useMember(num) {
  const [m, setM] = useState(null)
  useEffect(() => {
    setM(null)
    const n = String(num || '').trim()
    if (!/^[0-9]{1,9}$/.test(n)) return undefined
    let on = true
    const t = setTimeout(() => findMember(n).then((x) => on && setM(x)).catch(() => on && setM({ none: true })), 350)
    return () => { on = false; clearTimeout(t) }
  }, [num])
  return m
}

function Editor({ item, file, num0, onClose, onSaved, showToast }) {
  const isNew = !item
  const src = useRef(file ? URL.createObjectURL(file) : fileUrl(item, item.video)).current
  const [cfg, setCfg] = useState(() => ({ ...ENT_CFG, ...(item?.cfg || {}) }))
  const [num, setNum] = useState(num0 || '')
  const [name, setName] = useState(item?.name || '')
  const [days, setDays] = useState(30)
  const [sound, setSound] = useState(false)
  const [replay, setReplay] = useState(0)
  const [busy, setBusy] = useState(false)
  const [info, setInfo] = useState(isNew ? 'بيحلّل الفيديو...' : '')
  const aRef = useRef(null)
  // 🎵 الأغنية: ملف جديد، أو اللي متخزّنة، أو «اتشالت»
  const [songFile, setSongFile] = useState(null)
  const [noSong, setNoSong] = useState(false)
  const blobUrl = useMemo(() => (songFile ? URL.createObjectURL(songFile) : ''), [songFile])
  useEffect(() => () => { if (blobUrl) URL.revokeObjectURL(blobUrl) }, [blobUrl])
  const songUrl = blobUrl || (!noSong && item?.song ? fileUrl(item, item.song) : '')
  const sRef = useRef(null)
  const sInp = useRef(null)
  const pickSong = (f) => {
    if (!f) return
    if (!/^audio\//.test(f.type) && !/\.(mp3|m4a|aac|ogg|oga|opus|wav|flac|amr|3gp)$/i.test(f.name)) return showToast('الملف لازم يكون أغنية (MP3)')
    if (f.size > SONG_MB * 1024 * 1024) return showToast(`الأغنية أكبر من ${SONG_MB} ميجا`)
    setSongFile(f); setNoSong(false); setSongDur(0)
    setCfg((c) => ({ ...c, s0: 0, s1: 0 }))
    set('sound', false) // غالباً الأغنية بدل صوت الفيديو — وتقدر ترجّعه
    setInfo(`🎵 الأغنية اتضافت: ${f.name} — صوت الفيديو الأصلي اتقفل (تقدر ترجّعه)`)
  }
  const [songDur, setSongDur] = useState(0)
  const cfgRef = useRef(cfg)
  cfgRef.current = cfg
  // في المعاينة: الأغنية بتشتغل من «البداية» مع الفيديو لما الصوت مفتوح، وبتقف عند «النهاية»
  useEffect(() => {
    const a = sRef.current
    if (!a) return undefined
    const k = cfgRef.current, s0 = k.s0 || 0, s1 = k.s1 > s0 ? k.s1 : 0
    a.volume = (k.svol ?? 90) / 100
    const tick = () => { if (s1 && a.currentTime >= s1) a.pause() }
    a.addEventListener('timeupdate', tick)
    if (sound) { try { a.currentTime = s0 } catch { /* */ } a.play().catch(() => {}) } else a.pause()
    return () => { a.removeEventListener('timeupdate', tick); a.pause() }
  }, [sound, replay, songUrl])
  const member = useMember(isNew ? num : '')
  const set = (k, v) => setCfg((c) => ({ ...c, [k]: v }))
  useEffect(() => () => { if (file) URL.revokeObjectURL(src) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const auto = async () => {
    const v = aRef.current
    if (!v) return
    const k = await detectKey(v)
    if (!k) return setInfo('⚠️ مالقيناش خلفية خضرا/زرقا واضحة. دوس على الخلفية في الأصل علشان تختار اللون')
    const cr = await detectCrop(v, k).catch(() => null)
    setCfg((c) => ({ ...c, key: k, auto: true, ...(cr ? { crop: cr } : {}) }))
    setInfo(`✅ لون الخلفية اتعرف: ${hex(k)}`)
  }
  const onMeta = async () => {
    const v = aRef.current
    setCfg((c) => ({ ...c, w: v.videoWidth, h: v.videoHeight, dur: Math.round(v.duration * 10) / 10 }))
    try { v.currentTime = Math.min(v.duration * 0.5, 3) } catch { /* */ }
    if (isNew || !item?.cfg?.key) await auto()
  }
  // 💧 القطارة
  const pick = (e) => {
    const v = aRef.current
    if (!v?.videoWidth) return
    const r = e.currentTarget.getBoundingClientRect()
    const x = Math.floor((e.clientX - r.left) / r.width * v.videoWidth), y = Math.floor((e.clientY - r.top) / r.height * v.videoHeight)
    const cv = document.createElement('canvas'); cv.width = v.videoWidth; cv.height = v.videoHeight
    const ctx = cv.getContext('2d', { willReadFrequently: true }); ctx.drawImage(v, 0, 0)
    const d = ctx.getImageData(Math.max(0, x - 2), Math.max(0, y - 2), 5, 5).data
    let R = 0, G = 0, B = 0
    for (let i = 0; i < d.length; i += 4) { R += d[i]; G += d[i + 1]; B += d[i + 2] }
    const k = [R / 25, G / 25, B / 25].map(Math.round)
    setCfg((c) => ({ ...c, key: k, auto: false })); setInfo(`💧 اللون اتاخد بالقطارة: ${hex(k)}`)
  }
  const setCrop = (i, x) => setCfg((c) => { const cr = [...cropOf(c)]; cr[i] = x; return { ...c, crop: cr } })
  const give = async () => {
    if (!member?.id) return showToast('اكتب رقم عضو صح الأول')
    if (!window.confirm(`تدّي الدخلة دي لـ «${member.name}» (رقم ${member.num}) لمدة ${ar(days)} يوم؟`)) return
    setBusy(true)
    let up = 0, vf = null, sf = null
    try {
      const fd = new FormData()
      const sp = await songPart()
      vf = await readFile(file, 'الفيديو'); sf = sp.file
      up = vf.size + (sf?.size || 0)
      if (up > 60 * 1048576) throw new Error(`الفيديو والأغنية مع بعض ${mb(up)} — أقصى حجم ٦٠ ميجا. صغّر الفيديو`)
      let sent = 0
      const prog = (f) => (i, n) => setInfo(`📤 بيرفع ${f}... ${Math.round(((sent + Math.min(i * PART, (f === 'الفيديو' ? vf : sf).size)) / up) * 100)}% من ${mb(up)}`)
      const v = await sendParts(vf, prog('الفيديو')); sent += vf.size
      fd.append('videoUp', v.up); fd.append('videoParts', String(v.parts)); fd.append('videoName', v.name)
      if (sf) { const a = await sendParts(sf, prog('الأغنية'), 'song'); fd.append('songUp', a.up); fd.append('songParts', String(a.parts)); fd.append('songName', a.name) }
      fd.append('to', String(member.num)); fd.append('days', String(days))
      fd.append('name', name.trim()); fd.append('cfg', JSON.stringify({ ...cfg, ...sp.cfg }))
      try { const p = await posterOf(aRef.current, cfg); if (p) fd.append('poster', p, 'poster.webp') } catch { /* من غير صورة */ }
      setInfo('🧩 بيجمّع الملفات على السيرفر...')
      const r = await pb.send('/api/kemet/centry/give', { method: 'POST', body: fd })
      setInfo('')
      showToast(`🎉 الدخلة وصلت لـ ${member.name} وبقت شغالة`); onSaved(r)
    } catch (e) {
      setInfo(upErr(e, up)); showToast(upErr(e, up))
      if (e?.status === 0 && !e?.isAbort) { setInfo('🩺 بيفحص سبب الوقعة...'); const d = await diagnose([['الفيديو', vf], ['الأغنية', sf]]); setInfo(`🩺 ${d}`); showToast(`🩺 ${d}`) }
    }
    setBusy(false)
  }
  // 🎵 الأغنية اللي هتترفع: الجزء المختار بس، ولو القص فشل بنرفعها كاملة بالتوقيت
  const songPart = async () => {
    if (!songFile) return { file: null, cfg: {} }
    const s0 = cfg.s0 || 0, end = cfg.s1 > s0 ? cfg.s1 : s0 + showSec(cfg) + 0.5
    setInfo('✂️ بيقص الجزء المختار من الأغنية...')
    try { const f = await cutSong(songFile, s0, end); if (f) return { file: f, cfg: { s0: 0, s1: 0 } } } catch { /* بنرفعها كاملة */ }
    return { file: await readFile(songFile, 'الأغنية'), cfg: {} }
  }
  const save = async (extra = {}) => {
    setBusy(true)
    try {
      let body = { id: item.id, name: name.trim(), cfg, ...extra }
      if (songFile || noSong) {
        const sp = await songPart()
        body = { ...body, cfg: { ...cfg, ...sp.cfg } }
        const fd = new FormData()
        for (const [k, v] of Object.entries(body)) fd.append(k, typeof v === 'object' ? JSON.stringify(v) : String(v))
        if (sp.file) { const a = await sendParts(sp.file, (i, n) => setInfo(`📤 بيرفع الأغنية... ${Math.round(i / n * 100)}%`), 'song'); fd.append('songUp', a.up); fd.append('songParts', String(a.parts)); fd.append('songName', a.name) } else fd.append('noSong', 'true')
        body = fd
      }
      const r = await pb.send('/api/kemet/centry/update', { method: 'POST', body })
      showToast(extra.addDays ? `⏳ اتمدّت ${ar(extra.addDays)} يوم` : extra.wear ? '🎬 اتشغّلت للعضو' : '💾 اتحفظت'); onSaved(r)
    } catch (e) { showToast(upErr(e)) }
    setBusy(false)
  }
  const del = async () => {
    if (!window.confirm(`تمسح دخلة «${item.name}» وتتشال من حقيبة ${item.uname}؟`)) return
    setBusy(true)
    try { await pb.send('/api/kemet/centry/delete', { method: 'POST', body: { id: item.id } }); showToast('🗑️ اتمسحت'); onSaved(null) } catch (e) { showToast(err(e)) }
    setBusy(false)
  }
  return (
    <Sheet onClose={onClose}>
      <span className="grabber" aria-hidden="true" />
      <h2 className="sheet-title">{isNew ? '🎬 دخلة خاصة جديدة' : `🎬 ${item.name}`}</h2>
      <div className="vgs-ed">
        <div className="vgs-col">
          <Stage src={src} cfg={cfg} bg="room" sound={sound} replay={replay} onMove={(x, y) => setCfg((c) => ({ ...c, x, y }))} />
          <div className="vgs-row">
            <button type="button" className="es-chip" onClick={() => setReplay((x) => x + 1)}>🔁 من الأول</button>
            <button type="button" className={`es-chip ${sound ? 'on' : ''}`} onClick={() => { setSound((x) => !x); setReplay((x) => x + 1) }}>{sound ? '🔊 بالصوت' : '🔇 من غير صوت'}</button>
          </div>
        </div>
        <div className="vgs-col">
          <div className="vgs-fields">
            {isNew ? (
              <label>رقم العضو (ID)<input inputMode="numeric" value={num} placeholder="مثلاً 123456" onChange={(e) => setNum(e.target.value.replace(/\D/g, '').slice(0, 9))} /></label>
            ) : <p className="vgs-info">👤 {item.uname} — رقم {ar(item.num)} · {left(item.until)}{item.on ? ' · 🟢 شغالة' : ''}</p>}
            {isNew && num && <p className="vgs-info ce-who">{!member ? 'بيدوّر...' : member.none ? '⚠️ مفيش عضو بالرقم ده' : `👤 ${member.name}`}</p>}
            <label>اسم الدخلة (اختياري)<input value={name} maxLength={40} placeholder="مثلاً: دخلة البرق الأزرق" onChange={(e) => setName(e.target.value)} /></label>
          </div>
          <figure className="vgs-orig">
            <video ref={aRef} src={src} crossOrigin="anonymous" muted playsInline preload="auto" onLoadedMetadata={onMeta} onClick={pick} />
            <figcaption>الأصل — دوس على الخلفية لو عايز تختار اللون بإيدك 💧</figcaption>
          </figure>
          <p className="vgs-info">{info}</p>
          <div className="vgs-row">
            <span className="vgs-key" style={{ background: hex(cfg.key) }} title={hex(cfg.key)} />
            <button type="button" className="es-chip" onClick={auto}>🎯 اكتشاف تلقائي</button>
            {KEYS.map(([l, k]) => <button key={l} type="button" className="es-chip" onClick={() => { setCfg((c) => ({ ...c, key: k, auto: false })); setInfo(`🎨 لون الخلفية: ${l}`) }}>{l}</button>)}
          </div>
          <Slider label="حساسية إزالة الخلفية" hint="أقل = بيشيل أكتر" v={cfg.cut} min={0.4} max={1.1} step={0.01} onChange={(x) => set('cut', x)} />
          <Slider label="نعومة الحواف والنور" hint="أكتر = البرق والنور أنعم" v={cfg.soft} min={0.1} max={1.6} step={0.01} onChange={(x) => set('soft', x)} />
          <Slider label="إزالة الانعكاس الأخضر" v={cfg.spill} min={0} max={1} step={0.05} onChange={(x) => set('spill', x)} fmt={pct} />
          <Slider label="🧽 تنضيف الحواف" v={cfg.edge || 0} min={0} max={0.6} step={0.02} onChange={(x) => set('edge', x)} fmt={pct} />
          <span className="vgs-lbl">✂️ قص الأجناب</span>
          {[['شمال', 0], ['فوق', 1], ['يمين', 2], ['تحت', 3]].map(([l, i]) => <Slider key={l} label={`قص ${l}`} v={cropOf(cfg)[i]} min={0} max={0.45} step={0.005} onChange={(x) => setCrop(i, x)} fmt={pct} />)}
          {cfg.dur > 0 && <>
            <span className="vgs-lbl">✂️ قص الوقت</span>
            <Slider label="البداية" v={trimOf(cfg)[0]} min={0} max={Math.max(0, cfg.dur - 0.5)} step={0.1} onChange={(x) => { set('t0', x); setReplay((r) => r + 1) }} fmt={(x) => `${ar(Math.round(x * 10) / 10)} ث`} />
            <Slider label="النهاية" v={trimOf(cfg)[1]} min={0.5} max={cfg.dur} step={0.1} onChange={(x) => { set('t1', x >= cfg.dur - 0.05 ? 0 : x); setReplay((r) => r + 1) }} fmt={(x) => `${ar(Math.round(x * 10) / 10)} ث`} />
          </>}
          <Slider label="الحجم" v={cfg.size} min={30} max={130} step={1} onChange={(x) => set('size', x)} fmt={(x) => `${x}%`} />
          <div className="vgs-row">{POS.map(([l, v]) => <button key={l} type="button" className="es-chip" onClick={() => setCfg((c) => ({ ...c, ...v }))}>{l}</button>)}</div>
          <Slider label="تغميق الغرفة ورا الدخلة" v={cfg.dim ?? 0} min={0} max={70} step={5} onChange={(x) => set('dim', x)} fmt={(x) => `${x}%`} />
          <span className="vgs-lbl">🎵 الصوت والأغنية</span>
          <label className="vgs-chk"><input type="checkbox" checked={cfg.sound !== false} onChange={(e) => set('sound', e.target.checked)} /> 🔊 صوت الفيديو الأصلي (شيل العلامة علشان تسكّته)</label>
          <input ref={sInp} type="file" accept="audio/*,.mp3,.m4a,.aac,.ogg,.opus,.wav,.flac,.amr,.3gp" hidden onChange={(e) => { pickSong(e.target.files?.[0]); e.target.value = '' }} />
          {songUrl ? (
            <div className="ce-song">
              <audio ref={sRef} src={songUrl} controls preload="auto" onLoadedMetadata={(e) => setSongDur(isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 0)} />
              {songDur > 1 && <>
                <Slider label="▶️ الأغنية تبدأ من" v={Math.min(cfg.s0 || 0, songDur)} min={0} max={Math.max(0, Math.floor((songDur - 1) * 10) / 10)} step={0.1} fmt={mmss}
                  onChange={(x) => { setCfg((c) => ({ ...c, s0: x, s1: c.s1 && c.s1 < x + 0.5 ? 0 : c.s1 })); setReplay((r) => r + 1) }} />
                <Slider label="⏹️ وتقف عند" hint="آخر الشريط = لحد ما الدخلة تخلص" v={cfg.s1 || songDur} min={Math.min(songDur, (cfg.s0 || 0) + 0.5)} max={songDur} step={0.1} fmt={(x) => (x >= songDur - 0.05 ? 'آخر الدخلة' : mmss(x))}
                  onChange={(x) => { set('s1', x >= songDur - 0.05 ? 0 : x); setReplay((r) => r + 1) }} />
                <Slider label="🔊 صوت الأغنية" v={cfg.svol ?? 90} min={0} max={100} step={5} fmt={(x) => `${x}%`} onChange={(x) => { set('svol', x); if (sRef.current) sRef.current.volume = x / 100 }} />
                <div className="vgs-row">
                  <button type="button" className="es-chip" onClick={() => { const a = sRef.current; if (a) { set('s0', Math.round(a.currentTime * 10) / 10); setReplay((r) => r + 1) } }}>📍 ابدأ من اللحظة اللي واقف عندها</button>
                  <button type="button" className="es-chip" onClick={() => setCfg((c) => ({ ...c, s1: Math.min(songDur, Math.round(((c.s0 || 0) + showSec(c)) * 10) / 10) }))}>🎯 على قد الدخلة</button>
                </div>
                <p className="vgs-info">🎵 هتشتغل من {mmss(cfg.s0)} لحد {cfg.s1 ? mmss(cfg.s1) : `آخر الدخلة (${mmss((cfg.s0 || 0) + showSec(cfg))})`} — الأغنية كلها {mmss(songDur)}</p>
              </>}
              <div className="vgs-row">
                <button type="button" className="es-chip" onClick={() => sInp.current?.click()}>🔁 غيّر الأغنية</button>
                <button type="button" className="es-chip" onClick={() => { setSongFile(null); setNoSong(true); setInfo('🗑️ الأغنية اتشالت') }}>🗑️ شيل الأغنية</button>
              </div>
            </div>
          ) : <div className="vgs-row"><button type="button" className="es-chip" onClick={() => sInp.current?.click()}>🎵 ضيف أغنية للدخلة</button></div>}
          <small className="vgs-info">الأغنية بتبدأ مع الدخلة من التوقيت اللي تختاره، وبتقف لما الدخلة تخلص أو عند النهاية اللي تحددها. ارفع أغنية من حقك تستخدمها.</small>
          <p className="vgs-info">⏱️ مدة الدخلة: {ar(Math.round(showSec(cfg) * 10) / 10)} ثانية — واسم العضو بيظهر تحت</p>
          <span className="vgs-lbl">{isNew ? 'المدة' : 'تمديد'}</span>
          <div className="vgs-row">{DAYS.map((d) => <button key={d} type="button" className={`es-chip ${isNew && days === d ? 'on' : ''}`} disabled={busy} onClick={() => (isNew ? setDays(d) : save({ addDays: d }))}>{isNew ? '' : '+'}{ar(d)} يوم</button>)}</div>
          <div className="vgs-row vgs-actions">
            {isNew
              ? <button type="button" className="btn-primary" disabled={busy || !member?.id} onClick={give}>🎁 ادّي الدخلة للعضو</button>
              : <>
                <button type="button" className="pill-btn pill-gold" disabled={busy} onClick={() => save()}>💾 حفظ التعديلات</button>
                {!item.on && item.until > Date.now() && <button type="button" className="pill-btn" disabled={busy} onClick={() => save({ wear: true })}>🎬 شغّلها للعضو</button>}
                <button type="button" className="pill-btn pill-danger" disabled={busy} onClick={del}>🗑️ مسح</button>
              </>}
          </div>
          {busy && <p className="vgs-info">بيرفع ويحفظ...</p>}
        </div>
      </div>
    </Sheet>
  )
}

export default function CustomEntryAdmin({ showToast }) {
  const [list, setList] = useState(null)
  const [open, setOpen] = useState(null) // { item } | { file }
  const [num, setNum] = useState('')
  const [play, setPlay] = useState(null)
  const inp = useRef(null)
  const member = useMember(num)
  const reload = () => pb.send('/api/kemet/centry/all', { method: 'GET', requestKey: null }).then(setList).catch((e) => { setList([]); showToast(err(e)) })
  useEffect(() => { reload() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const choose = (f) => {
    if (!f) return
    if (!/^video\/(mp4|webm|quicktime)$/.test(f.type)) return showToast('الملف لازم يكون فيديو MP4')
    if (f.size > MAX_MB * 1024 * 1024) return showToast(`الفيديو أكبر من ${MAX_MB} ميجا`)
    setOpen({ file: f })
  }
  return (
    <section className="vgs ce-admin">
      <p className="sheet-sub">🎬 دخلة خاصة لعضو واحد: اكتب رقمه، وارفع فيديو بخلفية خضرا (زي فيديو البرق). الخلفية بتتشال لوحدها، واسمه بيظهر تحت، والدخلة بتشتغل قدام الغرفة كلها لما يدخل.</p>
      <div className="vgs-fields">
        <label>رقم العضو (ID)<input inputMode="numeric" value={num} placeholder="مثلاً 123456" onChange={(e) => setNum(e.target.value.replace(/\D/g, '').slice(0, 9))} /></label>
      </div>
      {num && <p className="vgs-info ce-who">{!member ? 'بيدوّر...' : member.none ? '⚠️ مفيش عضو بالرقم ده' : `👤 ${member.name}`}</p>}
      <input ref={inp} type="file" accept="video/mp4,video/webm,video/quicktime" hidden onChange={(e) => { choose(e.target.files?.[0]); e.target.value = '' }} />
      <button type="button" className="btn-primary" disabled={!member?.id} onClick={() => inp.current?.click()}>🎬 اعمل دخلة خاصة للعضو ده</button>
      {list === null ? <p className="empty">بيحمّل...</p> : !list.length ? <p className="empty">لسه مفيش دخلات خاصة</p> : (
        <div className="vgs-list">
          {list.map((x) => (
            <div key={x.id} className="vgs-cell">
              <button type="button" className="vgs-item" onClick={() => setOpen({ item: x })}>
                <span className="vgs-thumb">{x.poster ? <img src={fileUrl(x, x.poster)} alt="" /> : '🎬'}</span>
                <b>{x.name}</b>
                <small>👤 {x.uname} · {ar(x.num)}</small>
                <small>{left(x.until)}{x.on ? ' · 🟢' : ''}</small>
              </button>
              <span className="vgs-ord"><button type="button" aria-label="شوفها" onClick={() => setPlay(x)}>▶️</button></span>
            </div>
          ))}
        </div>
      )}
      {open && <Editor key={open.item?.id || 'new'} item={open.item} file={open.file} num0={num} showToast={showToast} onClose={() => setOpen(null)} onSaved={(r) => { reload(); setOpen(r ? { item: r } : null) }} />}
      {play && <EntryVideo id={`ce-${play.id}`} uid={play.uid} name={play.uname} onDone={() => setPlay(null)} />}
    </section>
  )
}
