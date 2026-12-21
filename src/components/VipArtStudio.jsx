// 👑 قطع VIP (لوحة الأدمن): إطار / موجة مايك / فقاعة رسالة / شارة لكل مستوى من ١ لـ ٦
// ارفع فيديو بخلفية خضرا (أو صورة PNG/WebP/GIF) → اللوحة بتشيل الخلفية وبتحوّله لصورة متحركة خفيفة
// المنشورة بتحل مكان القطعة الأصلية لنفس المستوى، و«رجّع الأصلية» بيخفيها
import PublicEntryStudio from './PublicEntryStudio.jsx'
import { useEffect, useMemo, useRef, useState } from 'react'
import { pb } from '../pb/client.js'
import { Sheet } from './ui.jsx'
import AnimArt from './AnimArt.jsx'
import { DEF_CFG, detectCrop, detectKey, trimOf } from '../chroma.js'
import { buildSprite, findOpening, loadVipArt } from '../vipArt.js'
import { royalArt } from '../vipRoyalKits.js'
import { VIP_LEVELS } from '../vip.js'
import { ar } from '../utils.js'
import './vip-royal.css'

const PIECES = [['frame', '🖼️ الإطارات', 'إطار'], ['wave', '🌊 الموجات', 'موجة مايك'], ['bubble', '💬 الفقاعات', 'فقاعة رسالة'], ['badge', '🏅 الشارات', 'شارة']]
const ORIG = { frame: 'round_avatar', wave: 'mic_wave', bubble: 'message_bubble', badge: 'badge' }
const ST = { published: ['منشورة', '#2ECC71'], hidden: ['مخفية', '#8A8F98'], draft: ['مسودة', '#E9B23A'] }
const KEYS = [['🟩 أخضر', [0, 255, 0]], ['🟦 أزرق', [0, 71, 187]]]
const MAX_MB = 30
const err = (e) => e?.response?.message || e?.message || 'حصلت مشكلة'
const fileUrl = (r, f) => (f ? pb.files.getURL({ id: r.id, collectionId: r.collectionId, collectionName: 'vip_art' }, f) : '')
const kb = (b) => (b ? `${ar(Math.round(b.size / 1024))} ك.ب` : '')
const pct = (x) => `${Math.round(x * 100)}%`

function Slider({ label, hint, v, min, max, step, onChange, fmt = (x) => x }) {
  return (
    <label className="vgs-sl">
      <span>{label} <b>{fmt(v)}</b>{hint && <small>{hint}</small>}</span>
      <input type="range" min={min} max={max} step={step} value={v} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  )
}

// صورة العضو التجريبية جوه الإطار (نفس حسبة RoyalFrame)
function FramePreview({ art, size }) {
  const [ox, oy, ow, oh] = art.cfg.o || [0.25, 0.25, 0.5, 0.5]
  const w = (1 / ow) * 100, h = w * ((art.cfg.fh || 1) / (art.cfg.fw || 1))
  const style = { position: 'absolute', width: `${w}%`, height: `${h}%`, left: `${50 - (ox + ow / 2) * w}%`, top: `${50 - (oy + oh / 2) * h}%`, maxWidth: 'none' }
  return <span className="vas-av" style={{ width: size, height: size }}><i>👤</i><AnimArt art={art} style={style} /></span>
}

function Preview({ piece, art, level }) {
  if (!art) return null
  if (piece === 'frame') return <div className="vas-pv">{[44, 64, 96].map((s) => <FramePreview key={s} art={art} size={s} />)}<small>البروفايل · الشات · الكرسي</small></div>
  if (piece === 'wave') {
    const c = art.cfg
    return <div className="vas-pv"><span className="vas-seat"><AnimArt art={art} className="vas-wave" style={{ width: `${c.scale || 235}%`, transform: `translate(calc(-50% + ${c.dx || 0}%), calc(-50% + ${c.dy || 0}%))` }} /><i>👤</i></span><small>كرسي المايك والعضو بيتكلم</small></div>
  }
  if (piece === 'bubble') {
    const src = art.cfg.kind === 'sprite' ? art.poster : art.url
    const [x, y, w, h] = art.cfg.t || [0.3, 0.3, 0.57, 0.4], r = (art.cfg.fw || 3) / (art.cfg.fh || 1)
    return <div className="vas-pv vas-pv-col">{['أهلاً 👋', 'منورين يا جماعة والله الغرفة حلوة النهارده'].map((t) => (
      <span key={t} className="royal-msg" dir="rtl" style={{ borderImageSource: `url(${src})`, borderImageSlice: `0 ${((1 - x - w) * 100).toFixed(1)}% 0 ${(x * 100).toFixed(1)}% fill`, '--bl': (x * r).toFixed(3), '--br': ((1 - x - w) * r).toFixed(3), '--bt': y, '--bb': (1 - y - h).toFixed(3), '--bh': '44px' }}><span dir="auto">{t}</span></span>
    ))}<small>فقاعة الرسالة في الشات</small></div>
  }
  return <div className="vas-pv vas-pv-col"><span className="vas-name"><b>أحمد</b><img src={art.cfg.kind === 'sprite' ? art.poster : art.url} alt="" /></span><span className="vas-name vas-big"><img src={art.cfg.kind === 'sprite' ? art.poster : art.url} alt="" /></span><small>الشارة جنب الاسم وفي البروفايل (المستوى {ar(level)})</small></div>
}

function Editor({ piece, level, item, file, onClose, onSaved, showToast }) {
  const [replacement, setReplacement] = useState(null)
  file = replacement || file
  const isNew = !item
  const isVideo = !!file && /^video\//.test(file.type)
  const src = useMemo(() => (file ? URL.createObjectURL(file) : ''), [file])
  useEffect(() => () => { if (src) URL.revokeObjectURL(src) }, [src])
  const aRef = useRef(null)
  const [key, setKey] = useState({ ...DEF_CFG, edge: 0.1 })
  const [fps, setFps] = useState(10)
  const [size, setSize] = useState(piece === 'badge' ? 160 : piece === 'bubble' ? 360 : 256)
  const [still, setStill] = useState(0)
  // ⭐ مميز = قطعة أعضاء (مستوى 0) ليها سعر بالكوينز في المتجر
  // القسم: -1 = ⭐ مميز، 0 = 🎁 للأعضاء، ١–٦ = VIP — وتقدر تنقل القطعة من قسم لقسم من هنا
  const [sec, setSec] = useState(item ? (item.level === 0 && item.cfg?.shop?.price > 0 ? -1 : item.level) : level)
  const shopMode = sec === -1
  const lv = shopMode ? 0 : sec
  const moved = !!item && sec !== (item.level === 0 && item.cfg?.shop?.price > 0 ? -1 : item.level)
  const [shop, setShop] = useState({ price: item?.cfg?.shop?.price || '', days: item?.cfg?.shop?.days || 30 })
  const [name, setName] = useState(item?.name || '')
  const [out, setOut] = useState(() => (item ? { url: fileUrl(item, item.art), poster: fileUrl(item, item.poster), cfg: item.cfg } : null))
  const [blobs, setBlobs] = useState(null) // { blob, poster } لما يتجهّز جديد
  const [busy, setBusy] = useState(false)
  const [prog, setProg] = useState(0)
  const [info, setInfo] = useState(isVideo ? 'بيحلّل الفيديو...' : '')
  const setK = (k, v) => setKey((c) => ({ ...c, [k]: v }))
  const setC = (k, v) => setOut((o) => ({ ...o, cfg: { ...o.cfg, [k]: v } }))
  const setRect = (k, i, v) => setOut((o) => { const r = [...(o.cfg[k] || [0.25, 0.25, 0.5, 0.5])]; r[i] = v; return { ...o, cfg: { ...o.cfg, [k]: r } } })
  const urls = useRef([])
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), [])
  const obj = (b) => { const u = URL.createObjectURL(b); urls.current.push(u); return u }
  const staticOnly = piece === 'badge' || piece === 'bubble'

  // صورة جاهزة (PNG/WebP/GIF): مقاسها، ولو إطار نلاقي الفتحة
  useEffect(() => {
    if (!file || isVideo) return
    const img = new Image()
    img.onload = () => {
      const cv = document.createElement('canvas'); cv.width = img.naturalWidth; cv.height = img.naturalHeight
      cv.getContext('2d').drawImage(img, 0, 0)
      const o = piece === 'frame' ? findOpening(cv) : null
      setBlobs({ blob: file, poster: null })
      setOut({ url: src, poster: src, cfg: { kind: 'img', fw: img.naturalWidth, fh: img.naturalHeight, o: o || [0.25, 0.25, 0.5, 0.5], t: [0.3, 0.3, 0.57, 0.4], scale: 235, dx: 0, dy: 0 } })
      setInfo(piece === 'frame' ? (o ? '✅ فتحة الإطار اتعرفت' : '⚠️ مالقيناش فتحة الإطار، ظبطها من تحت') : '✅ الصورة جاهزة')
    }
    img.src = src
  }, [file]) // eslint-disable-line react-hooks/exhaustive-deps

  const onMeta = async () => {
    const v = aRef.current
    setKey((c) => ({ ...c, w: v.videoWidth, h: v.videoHeight, dur: Math.round(v.duration * 10) / 10 }))
    setStill(Math.round(v.duration * 5) / 10)
    const k = await detectKey(v)
    if (!k) return setInfo('⚠️ مالقيناش خلفية خضرا/زرقا واضحة. اختار اللون من الأزرار')
    const cr = await detectCrop(v, k).catch(() => null)
    setKey((c) => ({ ...c, key: k, ...(cr ? { crop: cr } : {}) }))
    setInfo('✅ لون الخلفية اتعرف — دوس «جهّز القطعة»')
  }
  const make = async () => {
    const v = aRef.current
    if (!v?.videoWidth) return
    setBusy(true); setProg(0); setInfo('بيجهّز القطعة...')
    try {
      const r = await buildSprite(v, key, { fps, size, still: staticOnly ? still : null, onProgress: setProg })
      setBlobs({ blob: r.blob, poster: r.poster })
      setOut((o) => ({ url: obj(r.blob), poster: obj(r.poster), cfg: { ...(o?.cfg || {}), scale: o?.cfg?.scale ?? 235, dx: o?.cfg?.dx ?? 0, dy: o?.cfg?.dy ?? 0, t: o?.cfg?.t || [0.3, 0.3, 0.57, 0.4], ...r.cfg } }))
      setInfo(`✅ جاهزة: ${ar(r.cfg.n)} فريم — الحجم ${kb(r.blob)}${r.blob.size > 3 * 1024 * 1024 ? ' ⚠️ كبيرة، قلّل الفريمات أو المقاس' : ''}`)
    } catch (e) { setInfo(`⚠️ ${err(e)}`) }
    setBusy(false)
  }
  const autoOpen = () => {
    const img = new Image(); img.crossOrigin = 'anonymous'
    img.onload = () => { const cv = document.createElement('canvas'); cv.width = img.naturalWidth; cv.height = img.naturalHeight; cv.getContext('2d').drawImage(img, 0, 0); const o = findOpening(cv); if (o) { setC('o', o); setInfo('✅ الفتحة اتعرفت') } else setInfo('⚠️ مالقيناش الفتحة') }
    img.src = out.poster || out.url
  }
  const save = async (status) => {
    if (!out || (file && !blobs)) return showToast('جهّز القطعة الأول')
    if (shopMode && !(Number(shop.price) > 0)) return showToast('اكتب السعر بالكوينز')
    setBusy(true)
    try {
      let r
      const fd = new FormData()
      if (blobs?.blob) {
        const ext = blobs.blob.type === 'image/png' ? 'png' : blobs.blob.type === 'image/gif' ? 'gif' : 'webp'
        fd.append('art', blobs.blob, `art.${ext}`)
        if (blobs.poster) fd.append('poster', blobs.poster, blobs.poster.type === 'image/png' ? 'poster.png' : 'poster.webp')
      }
      fd.append('name', name.trim()); const { shop: _old, ...base } = out.cfg || {}
      fd.append('cfg', JSON.stringify(shopMode ? { ...base, shop: { price: Number(shop.price), days: Number(shop.days) || 30 } } : base)); fd.append('level', String(lv))
      if (isNew) {
        fd.append('piece', piece)
        r = await pb.send('/api/kemet/vipart/upload', { method: 'POST', body: fd })
        // ⭐ لو السيرفر ماحفظش السعر: بنمسح القطعة اللي اترفعت علشان ماتروحش «للأعضاء» من غير سعر
        if (shopMode && !(r?.cfg?.shop?.price > 0)) {
          await pb.send('/api/kemet/vipart/delete', { method: 'POST', body: { id: r.id } }).catch(() => {})
          setBusy(false); return showToast('⚠️ السعر ماتحفظش، والقطعة ماتنشرتش. جرّب تاني بعد دقيقتين')
        }
        if (status) r = await pb.send('/api/kemet/vipart/update', { method: 'POST', body: { id: r.id, status } })
      } else {
        fd.append('id', item.id); if (status) fd.append('status', status)
        r = await pb.send('/api/kemet/vipart/update', { method: 'POST', body: fd })
        if (shopMode && !(r?.cfg?.shop?.price > 0)) { await loadVipArt(); onSaved(r); setBusy(false); return showToast('⚠️ السعر ماتحفظش — جرّب تاني') }
      }
      await loadVipArt()
      showToast(moved && !status ? `↔️ اتنقلت لـ ${shopMode ? '«⭐ مميز»' : lv === 0 ? '«🎁 للأعضاء»' : `VIP ${ar(lv)}`}` : status === 'published' ? (shopMode ? '✅ اتنشرت في «⭐ مميز» في المتجر' : lv === 0 ? '✅ اتنشرت للأعضاء — اختارها من «الترحيب والمكافآت»' : `✅ اتنشرت لـ VIP ${ar(lv)} وحلّت مكان الأصلية`) : status === 'hidden' ? (lv === 0 ? '🙈 اتخفت' : '🙈 اتخفت ورجعت الأصلية') : '💾 اتحفظت مسودة')
      onSaved(r)
    } catch (e) { showToast(err(e)) }
    setBusy(false)
  }
  const del = async () => {
    if (!window.confirm('تحذف القطعة دي نهائي؟ (لو كانت منشورة الأصلية هترجع)')) return
    setBusy(true)
    try { await pb.send('/api/kemet/vipart/delete', { method: 'POST', body: { id: item.id } }); await loadVipArt(); showToast('🗑️ اتحذفت'); onSaved(null) } catch (e) { showToast(err(e)) }
    setBusy(false)
  }
  const pLabel = PIECES.find((x) => x[0] === piece)[2]
  const c = out?.cfg || {}
  return (
    <Sheet onClose={onClose}>
      <span className="grabber" aria-hidden="true" />
      <h2 className="sheet-title">{isNew ? `👑 ${pLabel} جديدة` : (item.name || pLabel)} {item && <small className="es-st" style={{ background: ST[item.status][1] }}>{ST[item.status][0]}</small>}</h2>
      <div className="vgs-ed">
        <div className="vgs-col">
          {isVideo && <figure className="vgs-orig"><video ref={aRef} src={src} muted playsInline preload="auto" onLoadedMetadata={onMeta} /><figcaption>الأصل</figcaption></figure>}
          <div className={`vas-stage ${piece === 'bubble' || piece === 'badge' ? 'vas-light' : ''}`}>{out ? <Preview piece={piece} art={out} level={lv} /> : <p className="empty">المعاينة هتظهر هنا بعد «جهّز القطعة»</p>}</div>
          {busy && prog > 0 && prog < 1 && <span className="uc-dl"><i className="uc-bar" style={{ width: pct(prog) }} /></span>}
          <p className="vgs-info">{info}</p>
        </div>
        <div className="vgs-col">
          {isVideo && <>
            <div className="vgs-row">{KEYS.map(([l, k]) => <button key={l} type="button" className="es-chip" onClick={() => setK('key', k)}>{l}</button>)}</div>
            <Slider label="حساسية إزالة الخلفية" hint="أقل = بيشيل أكتر" v={key.cut} min={0.4} max={1.1} step={0.01} onChange={(x) => setK('cut', x)} />
            <Slider label="نعومة الحواف والنور" v={key.soft} min={0.1} max={1.6} step={0.01} onChange={(x) => setK('soft', x)} />
            <Slider label="🧽 تنضيف الحواف" v={key.edge || 0} min={0} max={0.6} step={0.02} onChange={(x) => setK('edge', x)} fmt={pct} />
            {key.dur > 0 && (staticOnly
              ? <Slider label="اللقطة (ثانية)" hint="الشارة والفقاعة صورة ثابتة" v={still} min={0} max={Math.max(0, key.dur - 0.1)} step={0.1} onChange={setStill} fmt={(x) => `${ar(x)} ث`} />
              : <>
                <Slider label="✂️ البداية" v={trimOf(key)[0]} min={0} max={Math.max(0, key.dur - 0.5)} step={0.1} onChange={(x) => setK('t0', x)} fmt={(x) => `${ar(Math.round(x * 10) / 10)} ث`} />
                <Slider label="✂️ النهاية" v={trimOf(key)[1]} min={0.5} max={key.dur} step={0.1} onChange={(x) => setK('t1', x >= key.dur - 0.05 ? 0 : x)} fmt={(x) => `${ar(Math.round(x * 10) / 10)} ث`} />
                <span className="vgs-lbl">نعومة الحركة (فريم في الثانية) — أكتر = أنعم بس أتقل</span>
                <div className="vgs-row">{[8, 10, 12, 15].map((n) => <button key={n} type="button" className={`es-chip ${fps === n ? 'on' : ''}`} onClick={() => setFps(n)}>{ar(n)}</button>)}</div>
              </>)}
            <span className="vgs-lbl">المقاس</span>
            <div className="vgs-row">{(staticOnly ? [120, 160, 240, 360] : [192, 256, 320]).map((n) => <button key={n} type="button" className={`es-chip ${size === n ? 'on' : ''}`} onClick={() => setSize(n)}>{ar(n)}</button>)}</div>
            <button type="button" className="btn-primary" disabled={busy || !key.dur} onClick={make}>⚙️ جهّز القطعة</button>
          </>}
          {out && piece === 'frame' && <>
            <span className="vgs-lbl">⭕ مكان صورة العضو جوه الإطار</span>
            <div className="vgs-row"><button type="button" className="es-chip" onClick={autoOpen}>🎯 اكتشاف الفتحة</button></div>
            <Slider label="الحجم" v={c.o?.[2] || 0.5} min={0.15} max={0.95} step={0.005} onChange={(x) => setOut((o) => { const r = [...o.cfg.o]; const cx = r[0] + r[2] / 2, cy = r[1] + r[3] / 2, k = x / r[2]; r[2] = x; r[3] = r[3] * k; r[0] = cx - r[2] / 2; r[1] = cy - r[3] / 2; return { ...o, cfg: { ...o.cfg, o: r } } })} fmt={pct} />
            <Slider label="يمين / شمال" v={c.o?.[0] || 0.25} min={0} max={0.8} step={0.005} onChange={(x) => setRect('o', 0, x)} fmt={pct} />
            <Slider label="فوق / تحت" v={c.o?.[1] || 0.25} min={0} max={0.8} step={0.005} onChange={(x) => setRect('o', 1, x)} fmt={pct} />
          </>}
          {out && piece === 'wave' && <>
            <Slider label="حجم الموجة" v={c.scale || 235} min={80} max={400} step={5} onChange={(x) => setC('scale', x)} fmt={(x) => `${x}%`} />
            <Slider label="يمين / شمال" v={c.dx || 0} min={-40} max={40} step={1} onChange={(x) => setC('dx', x)} />
            <Slider label="فوق / تحت" v={c.dy || 0} min={-40} max={40} step={1} onChange={(x) => setC('dy', x)} />
          </>}
          {out && piece === 'bubble' && <>
            <span className="vgs-lbl">💬 مكان الكلام جوه الفقاعة</span>
            {[['من الشمال', 0], ['من فوق', 1], ['العرض', 2], ['الطول', 3]].map(([l, i]) => <Slider key={l} label={l} v={c.t?.[i] ?? 0.3} min={0} max={1} step={0.005} onChange={(x) => setRect('t', i, x)} fmt={pct} />)}
          </>}
          <div className="vgs-fields">
            <label>{lv === 0 ? 'الاسم (الأعضاء بيشوفوه)' : 'الاسم (للوحة بس)'}<input value={name} maxLength={40} placeholder="مثلاً: تنين النار" onChange={(e) => setName(e.target.value)} /></label>
            <label>القسم (تقدر تنقلها من هنا)<select value={sec} onChange={(e) => setSec(Number(e.target.value))}>{piece !== 'badge' && <><option value={-1}>⭐ مميز (بالكوينز)</option><option value={0}>🎁 للأعضاء (هدايا)</option></>}{VIP_LEVELS.map((v) => <option key={v.level} value={v.level}>VIP {v.level} — {v.name}</option>)}</select></label>
            {shopMode && <>
              <label>السعر (كوينز)<input type="number" inputMode="numeric" min={1} max={10000000} value={shop.price} placeholder="مثلاً: 5000" onChange={(e) => setShop((x) => ({ ...x, price: e.target.value }))} /></label>
              <label>المدة (أيام)<input type="number" inputMode="numeric" min={1} max={365} value={shop.days} onChange={(e) => setShop((x) => ({ ...x, days: e.target.value }))} /></label>
            </>}
          </div>
          <div className="vgs-row vgs-actions">
            <button type="button" className="pill-btn pill-gold" disabled={busy || !out} onClick={() => save()}>💾 حفظ</button>
            {(isNew || item.status !== 'published') && <button type="button" className="btn-primary" disabled={busy || !out} onClick={() => save('published')}>✅ نشر</button>}
            {item?.status === 'published' && <button type="button" className="pill-btn pill-danger" disabled={busy} onClick={() => save('hidden')}>{lv === 0 ? '🙈 إخفاء' : '🙈 إخفاء (رجّع الأصلية)'}</button>}
            {item && <button type="button" className="pill-btn pill-danger" disabled={busy} onClick={del}>🗑️ حذف</button>}
          </div>
          {item && <label>استبدال ملف القطعة<input type="file" accept="video/mp4,video/webm,video/quicktime,image/png,image/webp,image/gif" disabled={busy} onChange={(event) => {
            const next = event.target.files[0]
            event.target.value = ''
            if (!next) return
            if (!/^(video\/(mp4|webm|quicktime)|image\/(png|webp|gif))$/.test(next.type) || next.size > MAX_MB * 1024 * 1024) return showToast('راجع نوع الملف وحجمه')
            setBlobs(null)
            setReplacement(next)
          }} /></label>}
        </div>
      </div>
    </Sheet>
  )
}

export default function VipArtStudio({ showToast }) {
  const [storeEntries, setStoreEntries] = useState(false)
  const [piece, setPiece] = useState('frame')
  const [level, setLevel] = useState(6)
  const [list, setList] = useState(null)
  const [open, setOpen] = useState(null) // { item } | { file }
  const inp = useRef(null)
  const reload = () => pb.send('/api/kemet/vipart/all', { method: 'GET', requestKey: null }).then(setList).catch((e) => { setList([]); showToast(err(e)) })
  useEffect(() => { reload() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const isShop = (x) => x.level === 0 && x.cfg?.shop?.price > 0
  const inLevel = (x, l) => (l === -1 ? isShop(x) : l === 0 ? x.level === 0 && !isShop(x) : x.level === l)
  const mine = (list || []).filter((x) => x.piece === piece && inLevel(x, level))
  const pub = mine.find((x) => x.status === 'published')
  const choose = (f) => {
    if (!f) return
    if (!/^(video\/(mp4|webm|quicktime)|image\/(png|webp|gif))$/.test(f.type)) return showToast('ارفع فيديو MP4 أو صورة PNG/WebP/GIF')
    if (f.size > MAX_MB * 1024 * 1024) return showToast(`الملف أكبر من ${MAX_MB} ميجا`)
    setOpen({ file: f })
  }
  const restore = async () => {
    if (!pub || !window.confirm('ترجّع القطعة الأصلية؟ (اللي منشورة هتتخفي ومش هتتمسح)')) return
    try { await pb.send('/api/kemet/vipart/update', { method: 'POST', body: { id: pub.id, status: 'hidden' } }); await loadVipArt(); showToast('↩️ الأصلية رجعت'); reload() } catch (e) { showToast(err(e)) }
  }
  const origSrc = `${import.meta.env.BASE_URL}vip/royal/${level}/${ORIG[piece]}.webp`
  const count = (p, l) => (list || []).some((x) => x.piece === p && inLevel(x, l) && x.status === 'published')
  return (
    <section className="vgs vas">
      <p className="sheet-sub">ارفع فيديو بخلفية خضرا أو صورة شفافة، واللوحة بتحوّلها لقطعة خفيفة بتشتغل على كل الموبايلات (من غير فيديو). القطعة المنشورة بتحل مكان الأصلية للمستوى ده بس، ومفيش أي تغيير في أسعار VIP.</p>
      <div className="vgs-row">{PIECES.filter(([k]) => !(level <= 0 && k === 'badge')).map(([k, l]) => <button key={k} type="button" className={`es-chip ${!storeEntries && piece === k ? 'on' : ''}`} onClick={() => { setStoreEntries(false); setPiece(k) }}>{l}</button>)}<button type="button" className={`es-chip ${storeEntries ? 'on' : ''}`} onClick={() => setStoreEntries(true)}>🎬 الدخلات</button></div>
      {storeEntries ? <PublicEntryStudio showToast={showToast} /> : <>
      <div className="vgs-row vas-lv"><button type="button" className={`es-chip vas-members ${level === 0 ? 'on' : ''}`} onClick={() => { setLevel(0); if (piece === 'badge') setPiece('frame') }}>🎁 للأعضاء{count(piece, 0) ? ' ✨' : ''}</button><button type="button" className={`es-chip vas-members ${level === -1 ? 'on' : ''}`} onClick={() => { setLevel(-1); if (piece === 'badge') setPiece('frame') }}>⭐ مميز{count(piece, -1) ? ' ✨' : ''}</button>{VIP_LEVELS.map((v) => <button key={v.level} type="button" className={`es-chip ${level === v.level ? 'on' : ''}`} onClick={() => setLevel(v.level)}>VIP {ar(v.level)}{count(piece, v.level) ? ' ✨' : ''}</button>)}</div>
      {level === -1 ? (
        <div className="vas-cur vas-cur-members">
          <span className="vas-thumb">⭐</span>
          <div>
            <b>مميز — قطع بتتباع بالكوينز</b>
            <small>كل قطعة تنشرها هنا بتظهر للأعضاء في المتجر في تبويب «⭐ مميز» بالسعر والمدة اللي تحددهم، والعضو بيشتريها وتتلبس على طول وتروح الحقيبة. السعر بيحدده اللي معاه صلاحية المحتوى (زي أسعار الدخلات).</small>
            <small>الدخلات المميزة: من «🎬 الدخلات» فوق، حط سعرها واعمل لها قسم اسمه «مميز».</small>
            <small>منشور دلوقتي: {ar(mine.filter((x) => x.status === 'published').length)} قطعة</small>
          </div>
        </div>
      ) : level === 0 ? (
        <div className="vas-cur vas-cur-members">
          <span className="vas-thumb">🎁</span>
          <div>
            <b>قطع للأعضاء العاديين (هدايا بس)</b>
            <small>كل قطعة تنشرها هنا بتظهر في خانة «🎁 الترحيب والمكافآت» وتقدر تحطها في صندوق الترحيب، أو عجلة الحظ، أو أيام الدخول، أو مكافآت المستوى. مش بتتباع ومفيش كوينز.</small>
            <small>منشور دلوقتي: {ar(mine.filter((x) => x.status === 'published').length)} قطعة</small>
          </div>
        </div>
      ) : (
      <div className="vas-cur">
        <span className="vas-thumb">{pub ? <img src={fileUrl(pub, pub.poster || pub.art)} alt="" /> : <img src={piece === 'badge' ? royalArt(level, 'badge') : origSrc} alt="" onError={(e) => { e.currentTarget.style.visibility = 'hidden' }} />}</span>
        <div>
          <b>VIP {ar(level)} — {VIP_LEVELS[level - 1]?.name}</b>
          <small>{pub ? `✨ شغالة دلوقتي: ${pub.name || 'قطعة من اللوحة'}` : 'شغالة دلوقتي: القطعة الأصلية'}</small>
          {pub && <button type="button" className="es-chip" onClick={restore}>↩️ رجّع الأصلية</button>}
        </div>
      </div>
      )}
      <input ref={inp} type="file" accept="video/mp4,video/webm,video/quicktime,image/png,image/webp,image/gif" hidden onChange={(e) => { choose(e.target.files?.[0]); e.target.value = '' }} />
      <button type="button" className="btn-primary" onClick={() => inp.current?.click()}>⬆️ رفع {PIECES.find((x) => x[0] === piece)[2]} {level === -1 ? 'لـ ⭐ مميز' : level === 0 ? 'للأعضاء' : `لـ VIP ${ar(level)}`}</button>
      {list === null ? <p className="empty">بيحمّل...</p> : !mine.length ? <p className="empty">{level === -1 ? 'لسه مفيش قطع مميزة — ارفع أول واحدة وحط سعرها' : level === 0 ? 'لسه مفيش قطع للأعضاء — ارفع أول واحدة' : 'لسه مفيش قطع مرفوعة للمستوى ده'}</p> : (
        <div className="vgs-list">
          {mine.map((x) => (
            <button key={x.id} type="button" className="vgs-item" onClick={() => setOpen({ item: x })}>
              <span className="vgs-thumb">{x.poster || x.art ? <img src={fileUrl(x, x.poster || x.art)} alt="" /> : '🖼️'}</span>
              <b>{x.name || 'من غير اسم'}</b>
              <i className="es-st" style={{ background: ST[x.status][1] }}>{ST[x.status][0]}</i>
            </button>
          ))}
        </div>
      )}
      {open && <Editor key={open.item?.id || 'new'} piece={piece} level={level} item={open.item} file={open.file} showToast={showToast} onClose={() => setOpen(null)} onSaved={() => { reload(); setOpen(null) }} />}
      </>}
    </section>
  )
}
