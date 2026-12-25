import { useEffect, useMemo, useRef, useState } from 'react'
import { pb } from '../pb/client.js'
import { DEF_CFG, detectSolidKey, posterOf } from '../chroma.js'
import { Sheet } from './ui.jsx'
import { Slider, Stage } from './VGiftStudio.jsx'
import { cvS, inC, fmtC } from '../cu.js'

const route = '/api/kemet/public-entry/'
const stages = { draft: 'مسودة', published: 'منشورة', hidden: 'مخفية' }
const message = (error) => error?.response?.message || error?.message || 'حصلت مشكلة'
const colorHex = (rgb) => '#' + rgb.map((value) => value.toString(16).padStart(2, '0')).join('')

function EntryEditor({ item, sections, close, saved, showToast }) {
  const [file, setFile] = useState(null)
  const [name, setName] = useState(item?.name ?? '')
  const [price, setPrice] = useState(cvS(item?.price ?? '')) // بوحدة العرض (cu.js)
  const [days, setDays] = useState(item?.days ?? 30)
  const [category, setCategory] = useState(item?.category || '')
  const [rank, setRank] = useState(item?.rank ?? 0)
  const [cfg, setCfg] = useState({ ...DEF_CFG, fit: 'contain', size: 100, dim: 0, cut: 0.1, soft: 0.12, ...item?.cfg, keyMode: 'distance' })
  const [keyReady, setKeyReady] = useState(Boolean(item))
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [analyzing, setAnalyzing] = useState(false)
  const [info, setInfo] = useState('')
  const video = useRef(null)
  const src = useMemo(() => file ? URL.createObjectURL(file) : item ? pb.files.getURL(item, item.video) : '', [file, item])
  useEffect(() => () => { if (file) URL.revokeObjectURL(src) }, [file, src])
  const change = (patch) => setCfg((previous) => ({ ...previous, ...patch }))

  async function analyze() {
    if (!video.current?.videoWidth) return
    setAnalyzing(true)
    try {
      const key = await detectSolidKey(video.current)
      if (key) { change({ key }); setKeyReady(true) }
      setInfo(key ? 'اتعرف لون الخلفية. راجع الشفافية في المعاينة.' : 'لون الخلفية مش واضح. اختاره من الفيديو الأصلي أو من خانة اللون.')
    } catch {
      setInfo('تعذّر اكتشاف اللون. اختاره يدويًا.')
    } finally {
      setAnalyzing(false)
    }
  }

  function loaded(event) {
    const { videoWidth, videoHeight, duration } = event.currentTarget
    if (!Number.isFinite(duration) || duration < 0.5 || duration > 15) {
      setInfo('اختار فيديو مدته من نص ثانية لـ١٥ ثانية.')
      return
    }
    change({ w: videoWidth, h: videoHeight, dur: duration })
    setReady(true)
    if (file) analyze()
  }

  function selectFile(event) {
    const next = event.target.files[0]
    event.target.value = ''
    if (!next) return
    if (!/^video\/(mp4|webm|quicktime)$/.test(next.type) || next.size > 30 * 1024 * 1024 || !next.size) {
      return showToast('اختار MP4 أو WebM أو MOV لحد ٣٠ ميجا.')
    }
    setFile(next); setReady(false); setKeyReady(false); setInfo('بيحلّل الفيديو…')
  }

  function pick(event) {
    const source = video.current
    if (!ready || !source) return
    const rect = event.currentTarget.getBoundingClientRect()
    const x = Math.max(0, Math.min(source.videoWidth - 1, Math.floor((event.clientX - rect.left) / rect.width * source.videoWidth)))
    const y = Math.max(0, Math.min(source.videoHeight - 1, Math.floor((event.clientY - rect.top) / rect.height * source.videoHeight)))
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 1
    const context = canvas.getContext('2d', { willReadFrequently: true })
    try {
      context.drawImage(source, x, y, 1, 1, 0, 0, 1, 1)
      change({ key: [...context.getImageData(0, 0, 1, 1).data].slice(0, 3) })
      setKeyReady(true)
    } catch { showToast('اختار اللون من خانة اللون.') }
  }

  async function save(status) {
    if (!name.trim() || !(inC(price) >= 1) || !Number.isInteger(Number(days)) || days < 1 || days > 365) {
      return showToast('راجع الاسم والسعر ومدة الاستخدام.')
    }
    setBusy(true)
    try {
      const body = new FormData()
      for (const [key, value] of Object.entries({ name: name.trim(), price: inC(price), days, rank, category, cfg: JSON.stringify(cfg), status })) body.append(key, value)
      if (item) body.append('id', item.id)
      if (file) body.append('video', file)
      if (ready) {
        const poster = await posterOf(video.current, cfg).catch(() => null)
        if (poster) body.append('poster', poster, poster.type === 'image/png' ? 'poster.png' : 'poster.webp')
      }
      await pb.send(route + 'save', { method: 'POST', body })
      showToast(status === 'published' ? 'الدخلة اتنشرت في المتجر العام' : status === 'hidden' ? 'الدخلة اتخفت من المتجر' : 'المسودة اتحفظت')
      saved()
    } catch (error) { showToast(message(error)) }
    finally { setBusy(false) }
  }

  async function remove() {
    if (!window.confirm(item.acquired ? 'تشيل الدخلة من المتجر وتسيبها للي اشتراها؟' : 'تحذف الدخلة دي؟')) return
    setBusy(true)
    try {
      const result = await pb.send(route + 'remove', { method: 'POST', body: { id: item.id } })
      showToast(result.archived ? 'اتشالت من المتجر وفضلت في حقائب اللي اشتروها' : 'الدخلة اتحذفت')
      saved()
    } catch (error) { showToast(message(error)) }
    finally { setBusy(false) }
  }

  const blocked = busy || analyzing
  return <Sheet onClose={blocked ? () => {} : close}>
    <h2 className="sheet-title">{item ? 'تعديل الدخلة' : 'دخلة جديدة للمتجر'}</h2>
    <div className="vgs-ed">
      <div className="vgs-col">
        {src && ready && keyReady && <Stage src={src} cfg={cfg} bg="room" sound={false} onMove={(x, y) => change({ x, y })} />}
        {src && <figure className="vgs-orig">
          <video key={src} ref={video} src={src} crossOrigin="anonymous" muted playsInline preload="auto"
            onLoadedData={loaded} onError={() => { setReady(false); setInfo('الفيديو مش قابل للتشغيل. جرّب MP4.') }} onClick={blocked ? undefined : pick} />
          <figcaption>اضغط على لون الخلفية في الفيديو الأصلي لو محتاج تختاره يدويًا.</figcaption>
        </figure>}
        {info && <p role="status">{info}</p>}
      </div>
      <fieldset className="vgs-col" disabled={blocked}>
        <label>{item ? 'استبدال الفيديو' : 'رفع الفيديو'}<input type="file" accept="video/mp4,video/webm,video/quicktime" onChange={selectFile} /></label>
        <div className="vgs-fields">
          <label>اسم الدخلة<input value={name} maxLength={40} onChange={(event) => setName(event.target.value)} /></label>
          <label>السعر بالكوينز<input type="number" min={1} max={300000000} value={price} onChange={(event) => setPrice(event.target.value)} /></label>
          <label>مدة الاستخدام بالأيام<input type="number" min={1} max={365} value={days} onChange={(event) => setDays(event.target.value)} /></label>
          <label>قسم المتجر<select value={category} onChange={(event) => setCategory(event.target.value)}>
            <option value="">الدخلات العامة</option>
            {sections.map((section) => <option key={section.id} value={section.id}>{section.label}</option>)}
          </select></label>
          <label>الترتيب (الأصغر يظهر الأول)<input type="number" min={0} max={10000} value={rank} onChange={(event) => setRank(event.target.value)} /></label>
        </div>
        <div className="vgs-row">
          <button type="button" className="es-chip" disabled={!ready} onClick={analyze}>اكتشف لون الخلفية</button>
          <label>لون الخلفية <input type="color" value={colorHex(cfg.key)} onChange={(event) => {
            change({ key: event.target.value.slice(1).match(/../g).map((hex) => parseInt(hex, 16)) })
            setKeyReady(true)
          }} /></label>
        </div>
        <Slider label="قوة إزالة اللون" v={cfg.cut} min={0.025} max={0.5} step={0.005} onChange={(cut) => change({ cut })} fmt={(value) => `${Math.round(value * 100)}%`} />
        <Slider label="نعومة الحواف" v={cfg.soft} min={0.02} max={0.5} step={0.01} onChange={(soft) => change({ soft })} fmt={(value) => `${Math.round(value * 100)}%`} />
        <Slider label="قوة شيل الأخضر" v={cfg.spill ?? 1} min={0} max={1} step={0.05} onChange={(spill) => change({ spill })} fmt={(value) => `${Math.round(value * 100)}%`} />
        <Slider label="تنضيف الحواف" v={cfg.edge || 0} min={0} max={0.6} step={0.02} onChange={(edge) => change({ edge })} fmt={(value) => `${Math.round(value * 100)}%`} />
        <Slider label="الحجم" v={cfg.size} min={20} max={140} step={1} onChange={(size) => change({ size })} fmt={(value) => `${value}%`} />
        <label><input type="checkbox" checked={cfg.sound} onChange={(event) => change({ sound: event.target.checked })} /> شغّل صوت الفيديو وقت الدخلة</label>
        <div className="vgs-row">
          <button type="button" className="btn-primary" disabled={!ready || !keyReady} onClick={() => save('published')}>{item?.status === 'published' ? 'احفظ التعديلات' : 'انشر في المتجر'}</button>
          {!item && <button type="button" className="pill-btn" disabled={!ready || !keyReady} onClick={() => save('draft')}>احفظ مسودة</button>}
          {item?.status === 'draft' && <button type="button" className="pill-btn" disabled={!ready || !keyReady} onClick={() => save('draft')}>احفظ المسودة</button>}
          {item?.status === 'published' && <button type="button" className="pill-btn" disabled={Boolean(file) || !ready} onClick={() => save('hidden')}>إخفاء</button>}
          {item && <button type="button" className="pill-btn pill-danger" onClick={remove}>{item.acquired ? 'شيلها من المتجر' : 'حذف'}</button>}
        </div>
      </fieldset>
    </div>
  </Sheet>
}

const emptySection = { id: '', label: '', rank: 0 }

export default function PublicEntryStudio({ showToast }) {
  const [items, setItems] = useState(null)
  const [sections, setSections] = useState([])
  const [sectionEdit, setSectionEdit] = useState(null)
  const [editor, setEditor] = useState(null)
  const [preview, setPreview] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const runLock = useRef(false)

  async function refresh() {
    try {
      const [rows, categories] = await Promise.all([
        pb.send(route + 'admin', { method: 'GET', requestKey: null }),
        pb.send(route + 'sections', { method: 'GET', requestKey: null }),
      ])
      setItems(rows)
      setSections(categories)
      setError('')
    } catch (error) { setError(message(error)) }
  }
  useEffect(() => { refresh() }, [])

  async function mutate(action, body, done) {
    if (runLock.current) return
    runLock.current = true
    setBusy(true)
    try {
      const result = await pb.send(route + action, { method: 'POST', body })
      done?.(result)
      await refresh()
    } catch (error) { showToast(message(error)) }
    finally { runLock.current = false; setBusy(false) }
  }

  function remove(item) {
    const prompt = item.acquired ? 'تشيل الدخلة من المتجر وتسيبها في حقائب اللي اشتروها؟' : 'تحذف الدخلة دي نهائيًا؟'
    if (!window.confirm(prompt)) return
    mutate('remove', { id: item.id }, (result) => showToast(result.archived ? 'اتشالت من المتجر وفضلت في حقائب اللي اشتروها' : 'الدخلة اتحذفت'))
  }

  return <>
    <p className="sheet-sub">أقسام متجر الدخلات</p>
    <div className="vgs-row">
      <button type="button" className="es-chip" disabled={busy} onClick={() => setSectionEdit(emptySection)}>＋ قسم جديد</button>
      {sections.map((section) => <button key={section.id} type="button" className="es-chip" disabled={busy} onClick={() => setSectionEdit(section)}>{section.label}</button>)}
    </div>
    {sectionEdit && <form className="vgs-fields" onSubmit={(event) => {
      event.preventDefault()
      mutate('sections', sectionEdit, () => { setSectionEdit(null); showToast('القسم اتحفظ') })
    }}>
      <label>اسم القسم<input required maxLength={28} value={sectionEdit.label} disabled={busy} onChange={(event) => setSectionEdit({ ...sectionEdit, label: event.target.value })} /></label>
      <label>ترتيب القسم<input required type="number" min={0} max={10000} value={sectionEdit.rank} disabled={busy} onChange={(event) => setSectionEdit({ ...sectionEdit, rank: event.target.value })} /></label>
      <button className="pill-btn" disabled={busy}>حفظ القسم</button>
      <button type="button" className="pill-btn" disabled={busy} onClick={() => setSectionEdit(null)}>إلغاء</button>
      {sectionEdit.id && <button type="button" className="pill-btn pill-danger" disabled={busy} onClick={() => {
        if (window.confirm('تحذف القسم وتنقل دخلاته للدخلات العامة؟')) {
          mutate('sections', { id: sectionEdit.id, remove: true }, () => { setSectionEdit(null); showToast('القسم اتحذف ودخلاته بقت في الدخلات العامة') })
        }
      }}>حذف القسم</button>}
    </form>}
    <button type="button" className="btn-primary" disabled={busy || items === null} onClick={() => setEditor({})}>＋ دخلة جديدة</button>
    {error ? <p role="alert">{error} <button type="button" className="pill-btn" onClick={refresh}>جرّب تاني</button></p> : items === null ? <p>بيحمّل…</p> : !items.length ? <p>لسه مفيش دخلات مرفوعة.</p> :
      <div className="vgs-list" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))" }}>{items.map((item) => <article key={item.id} className="vgs-item">
        <span className="vgs-thumb">{item.poster ? <img src={pb.files.getURL(item, item.poster)} alt="" /> : '🎬'}</span>
        <b>{item.name}</b><small>{fmtC(item.price)} كوين · {item.days} يوم · {stages[item.status]}</small>
        <label>القسم<select value={item.category || ''} disabled={busy} onChange={(event) => mutate('manage', { id: item.id, category: event.target.value })}>
          <option value="">الدخلات العامة</option>
          {sections.map((section) => <option key={section.id} value={section.id}>{section.label}</option>)}
        </select></label>
        <div className="vgs-row">
          <button type="button" className="es-chip" onClick={() => setPreview(item)}>معاينة</button>
          <button type="button" className="es-chip" disabled={busy} onClick={() => setEditor({ item })}>تعديل</button>
          {item.status !== 'draft' && <button type="button" className="es-chip" disabled={busy} onClick={() => mutate('manage', { id: item.id, status: item.status === 'published' ? 'hidden' : 'published' })}>{item.status === 'published' ? 'إخفاء' : 'إرجاع للمتجر'}</button>}
          <button type="button" className="es-chip" disabled={busy} onClick={() => remove(item)}>{item.acquired ? 'إزالة من المتجر' : 'حذف'}</button>
        </div>
      </article>)}</div>}
    {editor && <EntryEditor item={editor.item} sections={sections} close={() => setEditor(null)} saved={() => { setEditor(null); refresh() }} showToast={showToast} />}
    {preview && <Sheet onClose={() => setPreview(null)}>
      <h2 className="sheet-title">{preview.name}</h2>
      <Stage src={pb.files.getURL(preview, preview.video)} cfg={preview.cfg} bg="room" sound={false} />
      <button type="button" className="pill-btn" onClick={() => setPreview(null)}>اقفل المعاينة</button>
    </Sheet>}
  </>
}
