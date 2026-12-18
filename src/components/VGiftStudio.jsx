// 🦁 استوديو هدايا الفيديو (لوحة الأدمن): ارفع MP4 بخلفية خضرا → السيستم يعرف لون الخلفية لوحده
// ويعمل صورة مصغّرة شفافة، وتعاين الهدية فوق غرفة قبل الاعتماد، وتظبط الحساسية والحجم والمكان
import { useEffect, useRef, useState } from 'react'
import { pb } from '../pb/client.js'
import { Sheet } from './ui.jsx'
import ChromaVideo from './ChromaVideo.jsx'
import { DEF_CFG, detectKey, posterOf } from '../chroma.js'
import { GIFT_TABS, loadVGifts } from '../gifts.js'
import { ar } from '../utils.js'

const ST = { published: ['منشورة', '#2ECC71'], hidden: ['مخفية', '#8A8F98'], draft: ['مسودة', '#E9B23A'] }
const BGS = [['room', 'غرفة'], ['chk', 'مربعات'], ['dark', 'غامق'], ['light', 'فاتح']]
const MAX_MB = 30
const fileUrl = (r, f) => (f ? pb.files.getURL({ id: r.id, collectionId: r.collectionId, collectionName: 'vgifts' }, f) : '')
const hex = (k) => `#${k.map((x) => Math.round(x).toString(16).padStart(2, '0')).join('')}`
const err = (e) => e?.response?.message || e?.message || 'حصلت مشكلة'

function Slider({ label, hint, v, min, max, step, onChange, fmt = (x) => x }) {
  return (
    <label className="vgs-sl">
      <span>{label} <b>{fmt(v)}</b>{hint && <small>{hint}</small>}</span>
      <input type="range" min={min} max={max} step={step} value={v} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  )
}

// المعاينة فوق غرفة شبه الحقيقية (مايكات + شات) علشان تشوف الحجم والمكان
function Stage({ src, cfg, bg, sound, force, onMode, replay }) {
  const [mode, setMode] = useState('')
  const c = { ...DEF_CFG, ...cfg }
  const ar0 = c.w && c.h ? c.w / c.h : 9 / 16
  const box = { height: `min(${c.size}%, ${(100 * 9) / 16 / ar0}%)`, aspectRatio: `${ar0}`, left: `${50 + c.x}%`, top: `${50 + c.y}%` }
  return (
    <div className={`vgs-stage vgs-bg-${bg}`}>
      {bg === 'room' && <div className="vgs-room" aria-hidden="true">
        <div className="vgs-seats">{Array.from({ length: 8 }, (_, i) => <i key={i}>{i === 2 ? '🎙️' : '+'}</i>)}</div>
        <div className="vgs-chat"><p><b>أحمد:</b> منورين يا جماعة</p><p><b>سارة:</b> 🔥🔥</p><p><b>كريم:</b> الأسد جامد</p></div>
      </div>}
      <div className="gc-box" style={box}>
        <ChromaVideo key={`${src}|${force}|${replay}`} src={src} cfg={c} sound={sound} loop force={force}
          onStart={(k) => { setMode(k); onMode?.(k) }} onFail={(w) => { setMode(`فشل: ${w}`); onMode?.('fail') }} />
      </div>
      {mode && <span className="vgs-mode">{mode === 'webgl' ? '⚡ WebGL' : mode === 'canvas' ? '🐢 Canvas (البديل)' : mode}</span>}
    </div>
  )
}

function Editor({ item, file, onClose, onSaved, showToast }) {
  const isNew = !item
  const src = useRef(file ? URL.createObjectURL(file) : fileUrl(item, item.video)).current
  const [cfg, setCfg] = useState(() => ({ ...DEF_CFG, ...(item?.cfg || {}) }))
  const [name, setName] = useState(item?.name || (file ? file.name.replace(/\.[^.]+$/, '').slice(0, 40) : ''))
  const [price, setPrice] = useState(item?.price || '')
  const [cat, setCat] = useState(item?.cat || 'star')
  const [bg, setBg] = useState('room')
  const [sound, setSound] = useState(false)
  const [force, setForce] = useState(undefined)
  const [replay, setReplay] = useState(0)
  const [busy, setBusy] = useState(false)
  const [info, setInfo] = useState(isNew ? 'بيحلّل الفيديو...' : '')
  const aRef = useRef(null) // فيديو التحليل (الأصل): لون الخلفية + الصورة المصغّرة + القطارة
  const set = (k, v) => setCfg((c) => ({ ...c, [k]: v }))
  useEffect(() => () => { if (file) URL.revokeObjectURL(src) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const auto = async () => {
    const v = aRef.current
    if (!v) return
    const k = await detectKey(v)
    if (k) { setCfg((c) => ({ ...c, key: k, auto: true })); setInfo(`✅ لون الخلفية اتعرف: ${hex(k)}`) } else setInfo('⚠️ مالقيناش خلفية خضرا/زرقا واضحة. اختار اللون بالقطارة من الصورة الأصلية')
  }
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
    const p = parseInt(price, 10) || 0
    if (!name.trim()) return showToast('اكتب اسم الهدية')
    if (status === 'published' && p < 1) return showToast('حط سعر للهدية الأول')
    setBusy(true)
    try {
      let poster = null
      try { poster = await posterOf(aRef.current, cfg) } catch { /* بنكمّل من غير صورة */ }
      let r
      if (isNew) {
        const fd = new FormData()
        fd.append('video', file); if (poster) fd.append('poster', poster, 'poster.webp')
        fd.append('name', name.trim()); fd.append('price', String(p)); fd.append('cat', cat); fd.append('cfg', JSON.stringify(cfg))
        r = await pb.send('/api/kemet/vgift/upload', { method: 'POST', body: fd })
        if (status === 'published') r = await pb.send('/api/kemet/vgift/update', { method: 'POST', body: { id: r.id, status } })
      } else {
        const fd = new FormData()
        fd.append('id', item.id); fd.append('name', name.trim()); fd.append('price', String(p)); fd.append('cat', cat); fd.append('cfg', JSON.stringify(cfg))
        if (poster) fd.append('poster', poster, 'poster.webp')
        if (status) fd.append('status', status)
        r = await pb.send('/api/kemet/vgift/update', { method: 'POST', body: fd })
      }
      await loadVGifts(true)
      showToast(status === 'published' ? '✅ الهدية اتعتمدت وظهرت في تاب «مميز»' : status === 'hidden' ? '🙈 الهدية اتخفت' : '💾 اتحفظت مسودة')
      onSaved(r)
    } catch (e) { showToast(err(e)) }
    setBusy(false)
  }
  const del = async () => {
    if (!window.confirm('تحذف المسودة دي؟')) return
    setBusy(true)
    try { await pb.send('/api/kemet/vgift/delete', { method: 'POST', body: { id: item.id } }); showToast('🗑️ اتحذفت'); onSaved(null) } catch (e) { showToast(err(e)) }
    setBusy(false)
  }
  return (
    <Sheet onClose={onClose}>
      <span className="grabber" aria-hidden="true" />
      <h2 className="sheet-title">{isNew ? '🦁 هدية فيديو جديدة' : name} {item && <small className="es-st" style={{ background: ST[item.status][1] }}>{ST[item.status][0]}</small>}</h2>
      <div className="vgs-ed">
        <div className="vgs-col">
          <Stage src={src} cfg={cfg} bg={bg} sound={sound} force={force} replay={replay} />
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
            <button type="button" className="es-chip" onClick={() => setCfg((c) => ({ ...DEF_CFG, key: c.key, w: c.w, h: c.h, dur: c.dur }))}>↩️ الافتراضي</button>
          </div>
          <Slider label="حساسية إزالة الخلفية" hint="أقل = بيشيل أكتر" v={cfg.cut} min={0.4} max={1.1} step={0.01} onChange={(x) => set('cut', x)} />
          <Slider label="نعومة الحواف والنور" hint="أكتر = النار والشعر أنعم" v={cfg.soft} min={0.1} max={1.6} step={0.01} onChange={(x) => set('soft', x)} />
          <Slider label="إزالة الانعكاس الأخضر" v={cfg.spill} min={0} max={1} step={0.05} onChange={(x) => set('spill', x)} fmt={(x) => `${Math.round(x * 100)}%`} />
          <Slider label="الحجم" v={cfg.size} min={30} max={130} step={1} onChange={(x) => set('size', x)} fmt={(x) => `${x}%`} />
          <Slider label="يمين / شمال" v={cfg.x} min={-40} max={40} step={1} onChange={(x) => set('x', x)} />
          <Slider label="فوق / تحت" v={cfg.y} min={-40} max={40} step={1} onChange={(x) => set('y', x)} />
          <label className="vgs-chk"><input type="checkbox" checked={cfg.sound !== false} onChange={(e) => set('sound', e.target.checked)} /> تشغيل صوت الهدية عند الأعضاء</label>
          <div className="vgs-fields">
            <label>الاسم<input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} /></label>
            <label>السعر (كوينز)<input inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value.replace(/\D/g, '').slice(0, 7))} placeholder="مثلاً 10000" /></label>
            <label>التاب<select value={cat} onChange={(e) => setCat(e.target.value)}>{GIFT_TABS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          </div>
          <div className="vgs-row vgs-actions">
            <button type="button" className="pill-btn pill-gold" disabled={busy} onClick={() => save(isNew ? undefined : item.status === 'published' ? undefined : 'draft')}>💾 حفظ {isNew || item.status !== 'published' ? 'مسودة' : 'التعديلات'}</button>
            {(isNew || item.status !== 'published') && <button type="button" className="btn-primary" disabled={busy} onClick={() => save('published')}>✅ اعتماد ونشر</button>}
            {item?.status === 'published' && <button type="button" className="pill-btn pill-danger" disabled={busy} onClick={() => save('hidden')}>🙈 إخفاء</button>}
            {item?.status === 'draft' && <button type="button" className="pill-btn pill-danger" disabled={busy} onClick={del}>🗑️ حذف</button>}
          </div>
          {busy && <p className="vgs-info">بيرفع ويحفظ...</p>}
        </div>
      </div>
    </Sheet>
  )
}

export default function VGiftStudio({ showToast }) {
  const [list, setList] = useState(null)
  const [open, setOpen] = useState(null) // { item } | { file }
  const inp = useRef(null)
  const reload = () => pb.send('/api/kemet/vgift/all', { method: 'GET', requestKey: null }).then(setList).catch((e) => { setList([]); showToast(err(e)) })
  useEffect(() => { reload() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const choose = (f) => {
    if (!f) return
    if (!/^video\/(mp4|webm|quicktime)$/.test(f.type)) return showToast('الملف لازم يكون فيديو MP4')
    if (f.size > MAX_MB * 1024 * 1024) return showToast(`الفيديو أكبر من ${MAX_MB} ميجا`)
    setOpen({ file: f })
  }
  return (
    <section className="vgs">
      <p className="sheet-sub">ارفع فيديو MP4 بخلفية خضرا (زي Google Flow). السيستم بيعرف لون الخلفية ويشيلها لوحده، وتقدر تعاين وتظبط قبل الاعتماد. السعر اللي بيتخصم هو اللي هنا.</p>
      <input ref={inp} type="file" accept="video/mp4,video/webm,video/quicktime" hidden onChange={(e) => { choose(e.target.files?.[0]); e.target.value = '' }} />
      <button type="button" className="btn-primary" onClick={() => inp.current?.click()}>⬆️ رفع فيديو هدية جديد</button>
      {list === null ? <p className="empty">بيحمّل...</p> : !list.length ? <p className="empty">لسه مفيش هدايا فيديو</p> : (
        <div className="vgs-list">
          {list.map((x) => (
            <button key={x.id} type="button" className="vgs-item" onClick={() => setOpen({ item: x })}>
              <span className="vgs-thumb">{x.poster ? <img src={fileUrl(x, x.poster)} alt="" /> : '🎬'}</span>
              <b>{x.name}</b>
              <small>🪙 {ar(x.price)}</small>
              <i className="es-st" style={{ background: ST[x.status][1] }}>{ST[x.status][0]}</i>
            </button>
          ))}
        </div>
      )}
      {open && <Editor key={open.item?.id || 'new'} item={open.item} file={open.file} showToast={showToast} onClose={() => setOpen(null)} onSaved={(r) => { reload(); setOpen(r ? { item: r } : null) }} />}
    </section>
  )
}
