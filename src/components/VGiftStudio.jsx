// 🦁 استوديو هدايا الفيديو (لوحة الأدمن): ارفع MP4 بخلفية خضرا → السيستم يعرف لون الخلفية لوحده
// ويعمل صورة مصغّرة شفافة، وتعاين الهدية فوق غرفة قبل الاعتماد، وتظبط الحساسية والحجم والمكان
import { useEffect, useRef, useState } from 'react'
import GiftSound, { giftSoundForUpload } from './GiftSound.jsx'
import { pb } from '../pb/client.js'
import { Sheet } from './ui.jsx'
import { ChromaScene } from './ChromaVideo.jsx'
import { DEF_CFG, cropOf, detectCrop, detectKey, inWindow, posterOf, showSec, trimOf } from '../chroma.js'
import { BUILTIN_GIFTS, GIFT_TABS, giftOf, loadVGifts, useVGifts } from '../gifts.js'
import { ar } from '../utils.js'
import { cvS, inC, fmtC } from '../cu.js'

const ST = { published: ['منشورة', '#2ECC71'], hidden: ['مخفية', '#8A8F98'], draft: ['مسودة', '#E9B23A'] }
const BGS = [['room', 'غرفة'], ['chk', 'مربعات'], ['dark', 'غامق'], ['light', 'فاتح']]
const MAX_MB = 30
// 📱 مقاسات المعاينة (عرض المعاينة، ونسبة الشاشة)
const PHONES = [['sm', '📱 صغير', 280, 320 / 568], ['md', '📱 متوسط', 340, 390 / 844], ['lg', '📱 كبير', 380, 430 / 932]]
// 🗓️ datetime-local ↔ مللي ثانية
const toLocal = (ms) => (ms ? new Date(ms - new Date(ms).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '')
const fromLocal = (v) => (v ? new Date(v).getTime() || 0 : 0)
const fmtDate = (ms) => new Date(ms).toLocaleString('ar-EG', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
const fileUrl = (r, f) => (f ? pb.files.getURL({ id: r.id, collectionId: r.collectionId, collectionName: 'vgifts' }, f) : '')
const hex = (k) => `#${k.map((x) => Math.round(x).toString(16).padStart(2, '0')).join('')}`
const err = (e) => e?.response?.message || e?.message || 'حصلت مشكلة'

export function Slider({ label, hint, v, min, max, step, onChange, fmt = (x) => x }) {
  return (
    <label className="vgs-sl">
      <span>{label} <b>{fmt(v)}</b>{hint && <small>{hint}</small>}</span>
      <input type="range" min={min} max={max} step={step} value={v} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  )
}

// المعاينة فوق غرفة شبه الحقيقية (مايكات + شات) علشان تشوف الحجم والمكان
// ✋ اسحب بصباعك جوه المعاينة علشان تحرّك الهدية (فوق/تحت/يمين/شمال)
export function Stage({ src, cfg, bg, sound, force, onMode, replay, onMove, phone = 'md' }) {
  const ph = PHONES.find((x) => x[0] === phone) || PHONES[1]
  const [mode, setMode] = useState('')
  const drag = useRef(null)
  const move = (e) => {
    if (!drag.current) return
    const r = drag.current.getBoundingClientRect()
    const x = Math.round(((e.clientX - r.left) / r.width) * 100 - 50), y = Math.round(((e.clientY - r.top) / r.height) * 100 - 50)
    onMove?.(Math.max(-70, Math.min(70, x)), Math.max(-70, Math.min(70, y)))
  }
  return (
    <div className={`vgs-stage vgs-bg-${bg}`} ref={drag} style={{ touchAction: onMove ? 'none' : undefined, maxWidth: ph[2], aspectRatio: `${ph[3]}` }}
      onPointerDown={onMove && ((e) => { drag.current = e.currentTarget; e.currentTarget.setPointerCapture?.(e.pointerId); e.currentTarget.dataset.drag = '1'; move(e) })}
      onPointerMove={(e) => { if (e.currentTarget.dataset.drag === '1') move(e) }}
      onPointerUp={(e) => { e.currentTarget.dataset.drag = '' }} onPointerCancel={(e) => { e.currentTarget.dataset.drag = '' }}>
      {bg === 'room' && <div className="vgs-room" aria-hidden="true">
        <div className="vgs-seats">{Array.from({ length: 8 }, (_, i) => <i key={i}>{i === 2 ? '🎙️' : '+'}</i>)}</div>
        <div className="vgs-chat"><p><b>أحمد:</b> منورين يا جماعة</p><p><b>سارة:</b> 🔥🔥</p><p><b>كريم:</b> الهدية جامدة</p></div>
      </div>}
      <ChromaScene key={`${src}|${force}|${replay}`} src={src} cfg={cfg} sound={sound} loop force={force} inStage
        onStart={(k) => { setMode(k); onMode?.(k) }} onFail={(w) => { setMode(`فشل: ${w}`); onMode?.('fail') }} />
      {mode && <span className="vgs-mode">{mode === 'webgl' ? '⚡ WebGL' : mode === 'canvas' ? '🐢 Canvas (البديل)' : mode}</span>}
      {onMove && <span className="vgs-hint">✋ اسحب لتحريك الهدية</span>}
    </div>
  )
}

export const POS = [['⬆️ فوق', { y: -22 }], ['⏺️ النص', { y: 0, x: 0 }], ['⬇️ تحت', { y: 22 }], ['📱 ملء الشاشة', { size: 100, x: 0, y: 0 }]]
// 🎨 ألوان الخلفية الجاهزة (لو الاكتشاف التلقائي ماجابش اللون الصح)
export const KEYS = [['🟩 أخضر', [0, 255, 0]], ['🟦 أزرق', [0, 71, 187]]]
const CROPS = [['شمال', 0], ['فوق', 1], ['يمين', 2], ['تحت', 3]]
const pct = (x) => `${Math.round(x * 100)}%`
const INS = [['fade', 'ظهور هادي'], ['zoom', 'تكبير'], ['up', 'طالعة من تحت'], ['none', 'من غير حركة']]

const SCREEN_SIZE = { fit: 'contain', size: 100, x: 0, y: 0 }

function DisplaySize({ cfg, onChange }) {
  return <>
    <div className="vgs-row">
      <button type="button" className={`es-chip ${cfg.fit === 'contain' ? 'on' : ''}`} aria-pressed={cfg.fit === 'contain'} onClick={() => onChange(SCREEN_SIZE)}>مناسب للشاشة</button>
      <button type="button" className={`es-chip ${cfg.fit === 'cover' ? 'on' : ''}`} aria-pressed={cfg.fit === 'cover'} onClick={() => onChange({ ...SCREEN_SIZE, fit: 'cover' })}>ملء الشاشة</button>
    </div>
    <Slider label="حجم العرض" v={cfg.size} min={20} max={140} step={1} onChange={(size) => onChange({ size, fit: cfg.fit || 'contain' })} fmt={(x) => `${x}%`} />
    <small>الأجزاء اللي بتخرج برّه المعاينة هتتقص وقت العرض.</small>
  </>
}

function BatchPreview({ file, cfg }) {
  const [preview, setPreview] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    const src = URL.createObjectURL(file)
    let active = true
    prepareGiftVideo(file, {}, false).then(({ cfg }) => {
      if (active) setPreview({ src, cfg })
    }).catch((error) => {
      if (active) setError(err(error))
    })
    return () => { active = false; URL.revokeObjectURL(src) }
  }, [file])
  if (error) return <p role="alert">{error}</p>
  if (!preview) return <p role="status">المعاينة بتتحمّل…</p>
  return <Stage src={preview.src} cfg={{ ...preview.cfg, ...cfg }} bg="room" sound={false} />
}

function Editor({ item, file, onClose, onSaved, showToast }) {
  const isNew = !item
  const src = useRef(file ? URL.createObjectURL(file) : fileUrl(item, item.video)).current
  const [cfg, setCfg] = useState(() => ({ ...DEF_CFG, ...(isNew ? SCREEN_SIZE : item?.cfg || {}) }))
  const [name, setName] = useState(item?.name || '')
  const [price, setPrice] = useState(item?.price ? cvS(item.price) : '') // بوحدة العرض (cu.js)
  const [cat, setCat] = useState(item?.cat || 'star')
  const [bg, setBg] = useState('room')
  const [sound, setSound] = useState(false)
  const [force, setForce] = useState(undefined)
  const [replay, setReplay] = useState(0)
  const [phone, setPhone] = useState('md')
  const [busy, setBusy] = useState(false)
  const [snd, setSnd] = useState(null) // 🎵 صوت الهدية: { raw, from, len } أو { off: true }
  const [info, setInfo] = useState(isNew ? 'بيحلّل الفيديو...' : '')
  const aRef = useRef(null) // فيديو التحليل (الأصل): لون الخلفية + الصورة المصغّرة + القطارة
  const set = (k, v) => setCfg((c) => ({ ...c, [k]: v }))
  useEffect(() => () => { if (file) URL.revokeObjectURL(src) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const auto = async () => {
    const v = aRef.current
    if (!v) return
    const k = await detectKey(v)
    if (!k) return setInfo('⚠️ مالقيناش خلفية خضرا/زرقا واضحة. اختار اللون بالقطارة من الصورة الأصلية')
    const cr = await detectCrop(v, k).catch(() => null)
    setCfg((c) => ({ ...c, key: k, auto: true, ...(cr ? { crop: cr } : {}) }))
    setInfo(`✅ لون الخلفية اتعرف: ${hex(k)}${cr && cr.some((x) => x > 0) ? ' — و✂️ الأجناب اللي برا الشاشة الخضرا اتقصت' : ''}`)
  }
  // ✂️ قص أوتوماتيك لوحده (بعد ما تغيّر اللون مثلاً)
  const autoCrop = async () => {
    const v = aRef.current
    if (!v) return
    const cr = await detectCrop(v, cfg.key).catch(() => null)
    if (cr) { set('crop', cr); setInfo(cr.some((x) => x > 0) ? '✂️ الأجناب اتقصت' : '✅ مفيش أجناب محتاجة قص') } else setInfo('⚠️ مالقيناش الشاشة الخضرا علشان نقص حواليها. قص بإيدك من تحت')
  }
  const setCrop = (i, x) => setCfg((c) => { const cr = [...cropOf(c)]; cr[i] = x; return { ...c, crop: cr } })
  const onMeta = async () => {
    const v = aRef.current
    setCfg((c) => ({ ...c, w: v.videoWidth, h: v.videoHeight, dur: Math.round(v.duration * 10) / 10 }))
    try { v.currentTime = Math.min(v.duration * 0.5, 3) } catch { /* */ }
    if (isNew || !item?.cfg?.key) await auto()
  }
  // 💧 القطارة: دوس على مكان في الصورة الأصلية ياخد لونه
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
  const save = async (status) => {
    const p = inC(price)
    if (!name.trim()) return showToast('اكتب اسم الهدية')
    if (status === 'published' && p < 1) return showToast('حط سعر للهدية الأول')
    setBusy(true)
    try {
      let poster = null
      try { poster = await posterOf(aRef.current, cfg) } catch { /* بنكمّل من غير صورة */ }
      const song = await giftSoundForUpload(snd)
      let r
      if (isNew) {
        const fd = new FormData()
        fd.append('video', file); if (poster) fd.append('poster', poster, 'poster.webp')
        if (song.file) fd.append('song', song.file)
        fd.append('name', name.trim()); fd.append('price', String(p)); fd.append('cat', cat); fd.append('cfg', JSON.stringify(cfg))
        r = await pb.send('/api/kemet/vgift/upload', { method: 'POST', body: fd })
        if (status === 'published') r = await pb.send('/api/kemet/vgift/update', { method: 'POST', body: { id: r.id, status } })
      } else {
        const fd = new FormData()
        fd.append('id', item.id); fd.append('name', name.trim()); fd.append('price', String(p)); fd.append('cat', cat); fd.append('cfg', JSON.stringify(cfg))
        if (poster) fd.append('poster', poster, 'poster.webp')
        if (song.file) fd.append('song', song.file); else if (song.off) fd.append('noSong', 'true')
        if (status) fd.append('status', status)
        r = await pb.send('/api/kemet/vgift/update', { method: 'POST', body: fd })
      }
      setSnd(null)
      await loadVGifts(true)
      showToast(status === 'published' ? '✅ الهدية اتعتمدت وظهرت في تاب «مميز»' : status === 'hidden' ? '🙈 الهدية اتخفت' : '💾 اتحفظت مسودة')
      onSaved(r)
    } catch (e) { showToast(err(e)) }
    setBusy(false)
  }
  // 📄 نسخة: نفس الفيديو والإعدادات كمسودة جديدة (تغيّر الاسم والسعر بس)
  const dup = async () => {
    setBusy(true)
    try {
      const vb = await (await fetch(src)).blob()
      const fd = new FormData()
      fd.append('video', new File([vb], 'video.mp4', { type: vb.type || 'video/mp4' }))
      try { const pst = await posterOf(aRef.current, cfg); if (pst) fd.append('poster', pst, 'poster.webp') } catch { /* */ }
      fd.append('name', `${name.trim() || 'هدية'} (نسخة)`.slice(0, 40)); fd.append('price', String(inC(price))); fd.append('cat', cat); fd.append('cfg', JSON.stringify(cfg))
      const r = await pb.send('/api/kemet/vgift/upload', { method: 'POST', body: fd })
      showToast('📄 اتعملت نسخة (مسودة)'); onSaved(r)
    } catch (e) { showToast(err(e)) }
    setBusy(false)
  }
  const del = async () => {
    if (!window.confirm(`تحذف «${item.name}» نهائي؟\nلو حد بعتها قبل كده هتفضل في حائط هدايا اللي وصلته بس، ومحدش هيقدر يبعتها تاني.`)) return
    setBusy(true)
    try {
      const r = await pb.send('/api/kemet/vgift/delete', { method: 'POST', body: { id: item.id } })
      await loadVGifts(true)
      showToast(r?.archived ? '🗑️ اتشالت (وفاضلة في حائط اللي وصلتهم)' : '🗑️ اتحذفت'); onSaved(null)
    } catch (e) { showToast(err(e)) }
    setBusy(false)
  }
  return (
    <Sheet onClose={onClose}>
      <span className="grabber" aria-hidden="true" />
      <h2 className="sheet-title">{isNew ? '🦁 هدية فيديو جديدة' : name} {item && <small className="es-st" style={{ background: ST[item.status][1] }}>{ST[item.status][0]}</small>}</h2>
      <div className="vgs-ed">
        <div className="vgs-col">
          <Stage src={src} cfg={cfg} bg={bg} sound={sound} force={force} replay={replay} phone={phone} onMove={(x, y) => setCfg((c) => ({ ...c, x, y }))} />
          <div className="vgs-row">
            {PHONES.map(([k, l]) => <button key={k} type="button" className={`es-chip ${phone === k ? 'on' : ''}`} onClick={() => setPhone(k)}>{l}</button>)}
          </div>
          <div className="vgs-row">
            {BGS.map(([k, l]) => <button key={k} type="button" className={`es-chip ${bg === k ? 'on' : ''}`} onClick={() => setBg(k)}>{l}</button>)}
          </div>
          <div className="vgs-row">
            <button type="button" className="es-chip" onClick={() => setReplay((x) => x + 1)}>🔁 من الأول</button>
            <button type="button" className={`es-chip ${sound ? 'on' : ''}`} onClick={() => { setSound((x) => !x); setReplay((x) => x + 1) }}>{sound ? '🔊 بالصوت' : '🔇 من غير صوت'}</button>
            <button type="button" className={`es-chip ${force ? 'on' : ''}`} onClick={() => setForce((x) => (x ? undefined : 'canvas'))}>📱 جرّب البديل (أجهزة ضعيفة)</button>
          </div>
        </div>
        <div className="vgs-col">
          <figure className="vgs-orig">
            <video ref={aRef} src={src} crossOrigin="anonymous" muted playsInline preload="auto" onLoadedMetadata={onMeta} onClick={pick} />
            <figcaption>الأصل — دوس على الخلفية لو عايز تختار اللون بإيدك 💧</figcaption>
          </figure>
          <p className="vgs-info">{info}</p>
          <div className="vgs-row">
            <span className="vgs-key" style={{ background: hex(cfg.key) }} title={hex(cfg.key)} />
            <button type="button" className="es-chip" onClick={auto}>🎯 اكتشاف تلقائي</button>
            <button type="button" className="es-chip" onClick={() => setCfg((c) => ({ ...DEF_CFG, key: c.key, crop: c.crop, w: c.w, h: c.h, dur: c.dur }))}>↩️ الافتراضي</button>
          </div>
          <div className="vgs-row">{KEYS.map(([l, k]) => <button key={l} type="button" className="es-chip" onClick={() => { setCfg((c) => ({ ...c, key: k, auto: false })); setInfo(`🎨 لون الخلفية: ${l}`) }}>{l}</button>)}</div>
          <span className="vgs-lbl">✂️ قص الأجناب (الأبيض أو الأسود اللي برا الشاشة الخضرا)</span>
          <div className="vgs-row">
            <button type="button" className="es-chip" onClick={autoCrop}>✂️ قص أوتوماتيك</button>
            <button type="button" className="es-chip" onClick={() => set('crop', [0, 0, 0, 0])}>↩️ من غير قص</button>
          </div>
          {CROPS.map(([l, i]) => <Slider key={l} label={`قص ${l}`} v={cropOf(cfg)[i]} min={0} max={0.45} step={0.005} onChange={(x) => setCrop(i, x)} fmt={pct} />)}
          <Slider label="حساسية إزالة الخلفية" hint="أقل = بيشيل أكتر" v={cfg.cut} min={0.4} max={1.1} step={0.01} onChange={(x) => set('cut', x)} />
          <Slider label="نعومة الحواف والنور" hint="أكتر = النار والشعر أنعم" v={cfg.soft} min={0.1} max={1.6} step={0.01} onChange={(x) => set('soft', x)} />
          <Slider label="إزالة الانعكاس الأخضر" v={cfg.spill} min={0} max={1} step={0.05} onChange={(x) => set('spill', x)} fmt={(x) => `${Math.round(x * 100)}%`} />
          <Slider label="🧽 تنضيف الحواف" hint="بيشيل الخط المنوّر حوالين الشخصية" v={cfg.edge || 0} min={0} max={0.6} step={0.02} onChange={(x) => set('edge', x)} fmt={(x) => `${Math.round(x * 100)}%`} />
          {cfg.dur > 0 && <>
            <span className="vgs-lbl">✂️ قص الوقت (الجزء اللي بيتعرض من الفيديو)</span>
            <Slider label="البداية" v={trimOf(cfg)[0]} min={0} max={Math.max(0, cfg.dur - 0.5)} step={0.1} onChange={(x) => { set('t0', x); setReplay((r) => r + 1) }} fmt={(x) => `${ar(Math.round(x * 10) / 10)} ث`} />
            <Slider label="النهاية" v={trimOf(cfg)[1]} min={0.5} max={cfg.dur} step={0.1} onChange={(x) => { set('t1', x >= cfg.dur - 0.05 ? 0 : x); setReplay((r) => r + 1) }} fmt={(x) => `${ar(Math.round(x * 10) / 10)} ث`} />
          </>}
          <DisplaySize cfg={cfg} onChange={(patch) => setCfg((current) => ({ ...current, ...patch }))} />
          <div className="vgs-row">{POS.slice(0, 3).map(([l, v]) => <button key={l} type="button" className="es-chip" onClick={() => setCfg((c) => ({ ...c, ...v }))}>{l}</button>)}</div>
          <Slider label="فوق / تحت" hint="سالب = فوق" v={cfg.y} min={-70} max={70} step={1} onChange={(x) => set('y', x)} />
          <Slider label="يمين / شمال" v={cfg.x} min={-70} max={70} step={1} onChange={(x) => set('x', x)} />
          <span className="vgs-lbl">حركة الدخول</span>
          <div className="vgs-row">{INS.map(([k, l]) => <button key={k} type="button" className={`es-chip ${(cfg.inA || 'fade') === k ? 'on' : ''}`} onClick={() => { set('inA', k); setReplay((x) => x + 1) }}>{l}</button>)}</div>
          <Slider label="السرعة" v={cfg.rate ?? 1} min={0.5} max={2} step={0.05} onChange={(x) => set('rate', x)} fmt={(x) => `${x}×`} />
          <span className="vgs-lbl">عدد مرات التشغيل</span>
          <div className="vgs-row">{[1, 2, 3].map((n) => <button key={n} type="button" className={`es-chip ${(cfg.loops || 1) === n ? 'on' : ''}`} onClick={() => set('loops', n)}>{n === 1 ? 'مرة' : n === 2 ? 'مرتين' : '٣ مرات'}</button>)}</div>
          <Slider label="تغميق الغرفة ورا الهدية" v={cfg.dim ?? 0} min={0} max={70} step={5} onChange={(x) => set('dim', x)} fmt={(x) => `${x}%`} />
          <Slider label="شفافية الهدية" v={cfg.op ?? 100} min={20} max={100} step={5} onChange={(x) => set('op', x)} fmt={(x) => `${x}%`} />
          <label className="vgs-chk"><input type="checkbox" checked={!!cfg.flip} onChange={(e) => set('flip', e.target.checked)} /> اعكس الفيديو (يمين ↔ شمال)</label>
          <p className="vgs-info">⏱️ مدة العرض: {ar(Math.round(showSec(cfg) * 10) / 10)} ثانية</p>
          <label className="vgs-chk"><input type="checkbox" checked={cfg.sound !== false} onChange={(e) => set('sound', e.target.checked)} /> تشغيل صوت الفيديو الأصلي عند الأعضاء</label>
          <GiftSound item={item} value={snd} giftSec={showSec(cfg)} vol={cfg.vol ?? 100} onVol={(x) => set('vol', x)} showToast={showToast}
            onChange={(v) => { setSnd(v); if (v?.raw && !snd?.raw && !item?.song) set('sound', false) }} />
          <span className="vgs-lbl">🗓️ مواعيد الظهور (للمناسبات) — فاضي = على طول</span>
          <div className="vgs-fields vgs-when">
            <label>من<input type="datetime-local" value={toLocal(cfg.from)} onChange={(e) => set('from', fromLocal(e.target.value))} /></label>
            <label>لحد<input type="datetime-local" value={toLocal(cfg.to)} onChange={(e) => set('to', fromLocal(e.target.value))} /></label>
          </div>
          {(cfg.from || cfg.to) ? <p className="vgs-info">{inWindow(cfg) ? '🟢 ظاهرة دلوقتي' : '⏳ مش ظاهرة دلوقتي'}{cfg.to ? ` — بتختفي ${fmtDate(cfg.to)}` : ''} <button type="button" className="es-chip" onClick={() => setCfg((c) => ({ ...c, from: 0, to: 0 }))}>مسح المواعيد</button></p> : null}
          <div className="vgs-fields">
            <label>اسم الهدية (بيظهر في خانة الهدية بس)<input value={name} maxLength={40} placeholder="مثلاً: الأسد الذهبي" onChange={(e) => setName(e.target.value)} /></label>
            <label>السعر (كوينز)<input inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value.replace(/\D/g, '').slice(0, 9))} placeholder="مثلاً 300000" /></label>
            <label>التاب<select value={cat} onChange={(e) => setCat(e.target.value)}>{GIFT_TABS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          </div>
          <div className="vgs-row vgs-actions">
            <button type="button" className="pill-btn pill-gold" disabled={busy} onClick={() => save(isNew ? undefined : item.status === 'published' ? undefined : 'draft')}>💾 حفظ {isNew || item.status !== 'published' ? 'مسودة' : 'التعديلات'}</button>
            {(isNew || item.status !== 'published') && <button type="button" className="btn-primary" disabled={busy} onClick={() => save('published')}>✅ اعتماد ونشر</button>}
            {item?.status === 'published' && <button type="button" className="pill-btn pill-danger" disabled={busy} onClick={() => save('hidden')}>🙈 إخفاء</button>}
            {item && <button type="button" className="pill-btn" disabled={busy} onClick={dup}>📄 نسخة</button>}
            {item && <button type="button" className="pill-btn pill-danger" disabled={busy} onClick={del}>🗑️ حذف</button>}
          </div>
          {busy && <p className="vgs-info">بيرفع ويحفظ...</p>}
        </div>
      </div>
    </Sheet>
  )
}

function GiftSection({ value, onChange, disabled = false }) {
  return <select aria-label="قسم الهدية" value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)}>
    {GIFT_TABS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
  </select>
}

function ImageGiftEditor({ item, onClose, onSaved, showToast }) {
  const [name, setName] = useState(item?.name || '')
  const [price, setPrice] = useState(cvS(item?.price ?? '')) // بوحدة العرض (cu.js)
  const [cat, setCat] = useState(item?.cat || 'pop')
  const [file, setFile] = useState(null)
  const [busy, setBusy] = useState(false)
  const [snd, setSnd] = useState(null)
  const [vol, setVol] = useState(item?.cfg?.vol ?? 100)
  async function save(status) {
    if (busy || !name.trim() || !(inC(price) >= (status === 'published' ? 1 : 0) && inC(price) <= 1000000) || (!item && !file)) return
    setBusy(true)
    try {
      const body = new FormData()
      body.append('name', name.trim())
      body.append('price', String(inC(price)))
      body.append('cat', cat)
      if (file) body.append('poster', file)
      const song = await giftSoundForUpload(snd)
      if (song.file) body.append('song', song.file); else if (song.off && item) body.append('noSong', 'true')
      body.append('cfg', JSON.stringify({ ...(item?.cfg || {}), vol }))
      if (item) {
        body.append('id', item.id)
        body.append('status', status)
        await pb.send('/api/kemet/vgift/update', { method: 'POST', body })
      } else {
        const draft = await pb.send('/api/kemet/vgift/upload', { method: 'POST', body })
        try {
          if (status === 'published') await pb.send('/api/kemet/vgift/update', { method: 'POST', body: { id: draft.id, status } })
        } catch (error) {
          onSaved()
          throw error
        }
      }
      await loadVGifts(true)
      onSaved()
      showToast(status === 'published' ? 'اتنشرت الهدية' : status === 'hidden' ? 'اتخفت الهدية' : 'اتحفظت المسودة')
    } catch (error) { showToast(err(error)) }
    finally { setBusy(false) }
  }
  return <Sheet onClose={busy ? () => {} : onClose}>
    <h2 className="sheet-title">{item ? 'تعديل هدية صورة' : 'إضافة هدية صورة'}</h2>
    {item?.poster && <img src={fileUrl(item, item.poster)} width="72" height="72" alt="" style={{ objectFit: 'contain' }} />}
    <form className="new-room" onSubmit={(event) => { event.preventDefault(); save('published') }}>
      <label>اسم الهدية<input className="input" required maxLength={40} value={name} disabled={busy} onChange={(event) => setName(event.target.value)} /></label>
      <label>السعر<input className="input" required type="number" min={1} max={30000000} step={1} value={price} disabled={busy} onChange={(event) => setPrice(event.target.value)} /></label>
      <label>القسم<GiftSection value={cat} onChange={setCat} disabled={busy} /></label>
      <label>صورة الهدية<input type="file" required={!item} accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={(event) => {
        const next = event.target.files?.[0]
        if (next && (!['image/png','image/jpeg','image/webp'].includes(next.type) || next.size > 2 * 1024 * 1024)) {
          event.target.value = ''
          setFile(null)
          showToast('اختار صورة PNG أو JPEG أو WebP بحد أقصى ٢ ميجا')
        } else setFile(next || null)
      }} /></label>
      <GiftSound item={item} value={snd} onChange={setSnd} giftSec={4} vol={vol} onVol={setVol} showToast={showToast} />
      <button type="submit" className="btn-primary" disabled={busy}>نشر الهدية</button>
      {(!item || item.status === 'draft') && <button type="button" disabled={busy} onClick={() => save('draft')}>حفظ مسودة</button>}
      {item?.status === 'published' && <button type="button" disabled={busy} onClick={() => save('hidden')}>إخفاء</button>}
    </form>
  </Sheet>
}

async function prepareGiftVideo(file, shared, makePoster = true) {
  const video = document.createElement('video')
  const url = URL.createObjectURL(file)
  video.preload = 'auto'
  video.muted = true
  video.playsInline = true
  let timeout
  try {
    await new Promise((resolve, reject) => {
      video.onloadeddata = resolve
      video.onerror = () => reject(new Error('الفيديو مش قابل للمعاينة على الجهاز'))
      timeout = setTimeout(() => reject(new Error('مهلة قراءة الفيديو انتهت')), 10000)
      video.src = url
    })
    const cfg = { ...DEF_CFG, ...shared, w: video.videoWidth, h: video.videoHeight, dur: Math.round(video.duration * 10) / 10 }
    const key = await detectKey(video).catch(() => null)
    if (key) {
      cfg.key = key
      const crop = await detectCrop(video, key).catch(() => null)
      if (crop) cfg.crop = crop
    }
    const poster = makePoster ? await posterOf(video, cfg).catch(() => null) : null
    return { cfg, poster }
  } finally {
    clearTimeout(timeout)
    video.onloadeddata = null
    video.onerror = null
    video.removeAttribute('src')
    video.load()
    URL.revokeObjectURL(url)
  }
}

function BatchVideoEditor({ files, onClose, onSaved, showToast }) {
  const [rows, setRows] = useState(() => files.map((file, index) => ({
    file, name: file.name.replace(/\.[^.]+$/, '').trim().slice(0, 40) || `هدية ${index + 1}`,
    price: '', cat: 'star', display: SCREEN_SIZE, state: 'ready', note: '',
  })))
  const [commonPrice, setCommonPrice] = useState('')
  const [commonCat, setCommonCat] = useState('star')
  const [display, setDisplay] = useState(SCREEN_SIZE)
  const [previewIndex, setPreviewIndex] = useState(null)
  const [sound, setSound] = useState(DEF_CFG.sound)
  const started = useRef(false)
  const [busy, setBusy] = useState(false)
  const [finished, setFinished] = useState(false)
  const [error, setError] = useState('')
  const edit = (index, patch) => setRows((current) => current.map((row, i) => i === index ? { ...row, ...patch } : row))

  async function run(publish) {
    if (started.current) return
    const invalid = rows.findIndex(({ name, price }) => !name.trim() || !(inC(price) >= (publish ? 1 : 0) && inC(price) <= 1000000))
    if (invalid !== -1) {
      setError(`راجع اسم وسعر الهدية رقم ${invalid + 1}`)
      return
    }
    started.current = true
    setBusy(true)
    setPreviewIndex(null)
    setError('')
    let saved = 0
    let needsReview = 0
    for (const [index, row] of rows.entries()) {
      edit(index, { state: 'busy', note: 'بيجهّز ويرفع…' })
      let draft
      try {
        const { cfg, poster } = await prepareGiftVideo(row.file, { ...row.display, sound })
        const body = new FormData()
        body.append('video', row.file)
        if (poster) body.append('poster', poster, 'poster.webp')
        body.append('name', row.name.trim())
        body.append('price', String(inC(row.price)))
        body.append('cat', row.cat)
        body.append('cfg', JSON.stringify(cfg))
        draft = await pb.send('/api/kemet/vgift/upload', { method: 'POST', body, requestKey: null })
        if (publish) await pb.send('/api/kemet/vgift/update', { method: 'POST', body: { id: draft.id, status: 'published' }, requestKey: null })
        saved += 1
        edit(index, { state: 'done', note: publish ? 'اتنشرت' : 'اتحفظت مسودة' })
      } catch (err0) {
        needsReview += 1
        const note = err0?.status === 0
          ? 'الاتصال انقطع. راجع القائمة قبل رفعه تاني.'
          : draft ? `المسودة اتحفظت لكن النشر ما تمّش: ${err(err0)}` : err(err0)
        edit(index, { state: 'error', note })
      }
    }
    await Promise.all([loadVGifts(true), onSaved()])
    setBusy(false)
    setFinished(true)
    showToast(`اكتملت ${saved} هدية${needsReview ? ` · ${needsReview} محتاجة مراجعة` : ''}`)
  }

  return <Sheet onClose={busy ? () => {} : onClose}>
    <h2 className="sheet-title">إضافة {rows.length} هدايا فيديو</h2>
    <div className="new-room">
      <fieldset disabled={busy || finished}>
        <legend>إعدادات الدفعة</legend>
        <label>سعر الكل<input className="input" type="number" min={1} max={30000000} step={1} value={commonPrice} onChange={(event) => setCommonPrice(event.target.value)} /></label>
        <label>قسم الكل<GiftSection value={commonCat} onChange={setCommonCat} /></label>
        <button type="button" className="pill-btn" onClick={() => setRows((current) => current.map((row) => ({ ...row, cat: commonCat, price: commonPrice || row.price })))}>طبّق على الكل</button>
        <DisplaySize cfg={display} onChange={(patch) => setDisplay((current) => ({ ...current, ...patch }))} />
        <button type="button" className="pill-btn" onClick={() => setRows((current) => current.map((row) => ({ ...row, display })))}>طبّق الحجم على الكل</button>
        <label><input type="checkbox" checked={sound} onChange={(event) => setSound(event.target.checked)} /> تشغيل صوت الهدايا</label>
      </fieldset>
      {rows.map((row, index) => <fieldset key={index} disabled={busy || finished}>
        <legend><bdi>{row.file.name}</bdi></legend>
        <label>اسم الهدية<input className="input" maxLength={40} value={row.name} onChange={(event) => edit(index, { name: event.target.value })} /></label>
        <label>السعر<input className="input" type="number" min={0} max={30000000} step={1} value={row.price} onChange={(event) => edit(index, { price: event.target.value })} /></label>
        <label>القسم<GiftSection value={row.cat} onChange={(cat) => edit(index, { cat })} /></label>
        <DisplaySize cfg={row.display} onChange={(patch) => edit(index, { display: { ...row.display, ...patch } })} />
        <button type="button" className="pill-btn" aria-expanded={previewIndex === index} onClick={() => setPreviewIndex(previewIndex === index ? null : index)}>{previewIndex === index ? 'اقفل المعاينة' : 'عاين الفيديو'}</button>
        {previewIndex === index && <BatchPreview file={row.file} cfg={row.display} />}
        {row.note && <p role={row.state === 'error' ? 'alert' : 'status'}>{row.note}</p>}
      </fieldset>)}
      {error && <p role="alert">{error}</p>}
      {!finished && <>
        <button type="button" className="btn-primary" disabled={busy} onClick={() => run(true)}>ارفع وانشر الكل</button>
        <button type="button" className="pill-btn" disabled={busy} onClick={() => run(false)}>ارفع الكل كمسودات</button>
      </>}
      {finished && <button type="button" className="btn-primary" onClick={onClose}>تم</button>}
    </div>
  </Sheet>
}

export default function VGiftStudio({ showToast }) {
  const [list, setList] = useState(null)
  const [stats, setStats] = useState({})
  const [open, setOpen] = useState(null) // { item } | { file }
  const inp = useRef(null)
  const [categoryBusy, setCategoryBusy] = useState(false)
  const [sectionName, setSectionName] = useState('')
  const [sectionBusy, setSectionBusy] = useState(false)
  async function addSection(event) {
    event.preventDefault()
    const label = sectionName.trim()
    if (!label || sectionBusy) return
    setSectionBusy(true)
    try {
      await pb.send('/api/kemet/vgift/sections', { method: 'POST', body: { label } })
      await loadVGifts(true)
      setSectionName('')
      showToast('اتضاف قسم الهدايا')
    } catch (error) { showToast(err(error)) }
    finally { setSectionBusy(false) }
  }
  useVGifts()
  async function changeSection(gift, cat, builtin = false) {
    if (categoryBusy) return
    setCategoryBusy(true)
    try {
      await pb.send(builtin ? '/api/kemet/vgift/categories' : '/api/kemet/vgift/update', {
        method: 'POST', body: builtin ? { gift: gift.id, cat } : { id: gift.id, cat },
      })
      await loadVGifts(true)
      await reload()
      showToast('اتنقلت الهدية للقسم')
    } catch (error) { showToast(err(error)) }
    finally { setCategoryBusy(false) }
  }
  const reload = () => pb.send('/api/kemet/vgift/all', { method: 'GET', requestKey: null }).then(setList).catch((e) => { setList([]); showToast(err(e)) })
  useEffect(() => { reload(); pb.send('/api/kemet/vgift/stats', { method: 'GET', requestKey: null }).then(setStats).catch(() => {}) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // ↕️ الترتيب في تاب الهدايا
  const move = async (i, d) => {
    const a = [...list], j = i + d
    if (j < 0 || j >= a.length) return
    ;[a[i], a[j]] = [a[j], a[i]]
    setList(a)
    try {
      await Promise.all(a.map((x, k) => (x.sort === (k + 1) * 10 ? null : pb.send('/api/kemet/vgift/update', { method: 'POST', body: { id: x.id, sort: (k + 1) * 10 } }))).filter(Boolean))
      await loadVGifts(true); reload()
    } catch (e) { showToast(err(e)); reload() }
  }
  // 👁️ إخفاء/إظهار هدية أساسية (الهدايا اللي جاية مع الشات مابتتحذفش، بتستخبى بس)
  async function toggleBuiltin(gift) {
    if (categoryBusy) return
    const off = !giftOf(gift.id)?.off
    if (off && !window.confirm(`تخفي «${gift.name}»؟ مش هتظهر في لوحة الهدايا ومحدش هيقدر يبعتها لحد ما تظهرها تاني.`)) return
    setCategoryBusy(true)
    try {
      await pb.send('/api/kemet/vgift/categories', { method: 'POST', body: { gift: gift.id, off } })
      await loadVGifts(true)
      showToast(off ? '🙈 الهدية اتخفت' : '👁️ الهدية ظهرت')
    } catch (error) { showToast(err(error)) }
    finally { setCategoryBusy(false) }
  }
  // 🗑️ حذف من القايمة على طول (نفس قواعد الحذف من شاشة التعديل: اللي اتبعتت قبل كده بتتشال بس وتفضل في حائط اللي وصلتهم)
  const [delBusy, setDelBusy] = useState('')
  const delGift = async (x) => {
    const sent = stats[x.gid]?.n || 0
    if (!window.confirm(`تحذف «${x.name}» نهائي؟${sent ? `\nاتبعتت ${sent} مرة قبل كده: هتفضل في حائط هدايا اللي وصلتهم بس، ومحدش هيقدر يبعتها تاني.` : ''}`)) return
    setDelBusy(x.id)
    try {
      const r = await pb.send('/api/kemet/vgift/delete', { method: 'POST', body: { id: x.id } })
      showToast(r?.archived ? '🗑️ اتشالت (وفاضلة في حائط اللي وصلتهم)' : '🗑️ اتحذفت'); reload()
    } catch (e) { showToast(e?.response?.message || e?.message || 'حصل خطأ') }
    setDelBusy('')
  }
  const choose = (files) => {
    const videos = Array.from(files)
    const valid = videos.filter((file) => /^video\/(mp4|webm|quicktime)$/.test(file.type) && file.size > 0 && file.size <= MAX_MB * 1024 * 1024)
    if (valid.length !== videos.length) showToast(`تم استبعاد ${videos.length - valid.length} ملف. المسموح فيديو MP4 أو WebM أو MOV لحد ${MAX_MB} ميجا للملف.`)
    if (valid.length === 1) setOpen({ file: valid[0] })
    if (valid.length > 1) setOpen({ batch: valid })
  }
  return (
    <section className="vgs">
      <p className="sheet-sub">ارفع فيديو MP4 بخلفية خضرا (زي Google Flow). السيستم بيعرف لون الخلفية ويشيلها لوحده، وتقدر تعاين وتظبط قبل الاعتماد. السعر اللي بيتخصم هو اللي هنا.</p>
      <input ref={inp} type="file" accept="video/mp4,video/webm,video/quicktime" multiple hidden onChange={(e) => { choose(e.target.files || []); e.target.value = '' }} />
      <button type="button" className="btn-primary" onClick={() => inp.current?.click()}>⬆️ رفع فيديو أو دفعة هدايا</button>
      <button type="button" className="pill-btn" onClick={() => setOpen({ image: true })}>＋ إضافة هدية صورة</button>
      <details>
        <summary>أقسام الهدايا</summary>
        <form className="admin-row" onSubmit={addSection}>
          <input className="input" aria-label="اسم القسم الجديد" placeholder="اسم القسم الجديد" maxLength={28} required value={sectionName}
            onChange={(event) => setSectionName(event.target.value)} disabled={sectionBusy} />
          <button type="submit" className="pill-btn pill-gold" disabled={sectionBusy || !sectionName.trim()}>＋ قسم جديد</button>
        </form>
        <p className="sheet-sub">القسم بيظهر للأعضاء بعد نشر أول هدية فيه.</p>
      </details>
      {list === null ? <p className="empty">بيحمّل...</p> : (
        <div className="vgs-list">
          {list.map((x, i) => (
            <div key={x.id} className="vgs-cell">
              <button type="button" className="vgs-item" onClick={() => setOpen({ item: x, image: !x.video })}>
                <span className="vgs-thumb">{x.poster ? <img src={fileUrl(x, x.poster)} alt="" /> : '🎬'}</span>
                <b>{x.name}</b>
                <small>🪙 {fmtC(x.price)}</small>
                <small className="vgs-stat">📊 {ar(stats[x.gid]?.n || 0)} مرة · 🪙 {fmtC(stats[x.gid]?.coins || 0)}</small>
                {(x.cfg?.from || x.cfg?.to) ? <small>{inWindow(x.cfg) ? '🗓️ ظاهرة' : '⏳ مستنية معادها'}</small> : null}
                <i className="es-st" style={{ background: ST[x.status][1] }}>{ST[x.status][0]}</i>
              </button>
              <GiftSection value={x.cat || 'star'} disabled={categoryBusy} onChange={(cat) => changeSection(x, cat)} />
              <span className="vgs-ord">
                <button type="button" aria-label="قدّم" disabled={!i} onClick={() => move(i, -1)}>▲</button>
                <button type="button" aria-label="أخّر" disabled={i === list.length - 1} onClick={() => move(i, 1)}>▼</button>
                <button type="button" className="vgs-del" aria-label={`حذف ${x.name}`} disabled={delBusy === x.id} onClick={() => delGift(x)}>🗑️</button>
              </span>
            </div>
          ))}
          {BUILTIN_GIFTS.map((gift) => {
            const now = giftOf(gift.id) || gift
            return (
              <div key={gift.id} className={`vgs-cell vgs-builtin${now.off ? ' off' : ''}`}>
                <div className="vgs-item">
                  <span className="vgs-thumb">{gift.img ? <img src={gift.img} alt="" /> : <span className="vgs-emo">{gift.e}</span>}</span>
                  <b>{gift.name}</b>
                  <small>🪙 {fmtC(gift.price)}</small>
                  <small className="vgs-stat">📊 {ar(stats[gift.id]?.n || 0)} مرة · 🪙 {fmtC(stats[gift.id]?.coins || 0)}</small>
                  <i className="es-st" style={{ background: now.off ? ST.hidden[1] : ST.published[1] }}>{now.off ? ST.hidden[0] : ST.published[0]}</i>
                </div>
                <GiftSection value={now.cat || gift.cat} disabled={categoryBusy} onChange={(cat) => changeSection(gift, cat, true)} />
                <span className="vgs-ord">
                  <button type="button" className="vgs-eye" disabled={categoryBusy} onClick={() => toggleBuiltin(gift)}>{now.off ? '👁️ إظهار' : '🙈 إخفاء'}</button>
                </span>
              </div>
            )
          })}
        </div>
      )}
      {open?.image && <ImageGiftEditor key={open.item?.id || 'new-image'} item={open.item} onClose={() => setOpen(null)} showToast={showToast} onSaved={() => { setOpen(null); reload() }} />}
      {open?.batch && <BatchVideoEditor files={open.batch} onClose={() => setOpen(null)} onSaved={reload} showToast={showToast} />}
      {open && !open.image && !open.batch && <Editor key={open.item?.id || 'new'} item={open.item} file={open.file} showToast={showToast} onClose={() => setOpen(null)} onSaved={(r) => { reload(); setOpen(r ? { item: r } : null) }} />}
    </section>
  )
}
