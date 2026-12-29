// 🛠 مركز إدارة VIP (اللوحة): كل قطع VIP1–VIP10 من قاعدة البيانات
// إضافة / استبدال الصور والفيديوهات والأصوات / حذف وأرشفة / السعر بالكوينز / مجاني أو مدفوع أو مع العضوية / المدة / الخصومات
// المقاسات والمواضع وأماكن الظهور والسرعة والصوت / أكتر من قطعة لنفس التصنيف / الافتراضية / معاينة قبل النشر / شيل الأخضر تلقائي / الإصدارات
// مفيش أي تعديل على الأرباح أو الأرصدة أو الشحن والسحب أو مشتريات الأعضاء القديمة
import { useEffect, useMemo, useRef, useState } from 'react'
import { pb } from '../pb/client.js'
import { ar } from '../utils.js'
import { fmtC } from '../cu.js'
import CoinInput from './CoinInput.jsx'
import { Slider } from './VGiftStudio.jsx'
import { VIP_CATS, VIP_CAT_NAME, VIP_PLACES, DECOR_CATS, mediaUrl, priceNow, loadVipItems } from '../vipItems.js'
import { RoyalFrame, RoyalBanner, RoyalBubble, RoyalMicWave, RoyalEntrance, RoyalUpgrade, VipDecor } from './VipRoyal.jsx'
import { detectKey, DEF_CFG, posterOf } from '../chroma.js'
import { buildApng } from '../vipArt.js'
import './vip-manage.css'

const LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
const EVENT = ['entrance', 'upgrade']
const LOOPS = ['frame', 'badge', 'banner', 'wave', 'crown', 'mic', 'headphones', 'emblem', 'card', 'cover', 'info_frame', 'seat', 'bubble']
const STATUS = { published: '🟢 منشورة', draft: '📝 مسودة', archived: '🗄 مؤرشفة' }
const ACCESS = [['included', 'مع العضوية'], ['free', 'مجانية لأي عضو'], ['paid', 'مدفوعة بالكوينز']]
const SLOTS = [
  ['still', 'صورة ثابتة (احتياطي)', 'image/*'], ['anim', 'صورة متحركة (webp/png متحركة)', 'image/*'],
  ['video', 'فيديو شفاف webm (أندرويد/كروم)', 'video/webm'], ['packed', 'فيديو mp4 مزدوج (آيفون)', 'video/mp4'],
  ['green', 'فيديو بخلفية خضرا (بيتشال وقت العرض)', 'video/*'], ['sound', 'الصوت (ogg)', 'audio/*'], ['sound2', 'صوت بديل (mp3 للآيفون)', 'audio/*'],
  ['bar', 'شريط الاسم في الدخلة', 'image/*'], ['thumb', 'صورة مصغّرة للقايمة', 'image/*'],
]
const DAY = 86400000
const send = (path, body) => pb.send(path, { method: 'POST', body, requestKey: null })
const err = (e) => e?.response?.message || e?.message || 'حصلت مشكلة'
const day = (ms) => (ms ? new Date(ms).toISOString().slice(0, 10) : '')
const fromDay = (s, end) => (s ? new Date(s + (end ? 'T23:59:59' : 'T00:00:00')).getTime() : 0)

async function upload(file, kind, item) {
  const fd = new FormData()
  fd.append('file', file); fd.append('kind', kind); if (item) fd.append('item', item)
  return pb.send('/api/kemet/vipc/admin/upload', { method: 'POST', body: fd, requestKey: null })
}
const videoOf = (file) => new Promise((res, rej) => {
  const v = document.createElement('video')
  v.muted = true; v.playsInline = true; v.preload = 'auto'; v.crossOrigin = 'anonymous'
  v.onloadeddata = () => res(v); v.onerror = () => rej(new Error('الفيديو مش بيفتح'))
  v.src = URL.createObjectURL(file)
})

export default function VipManage({ showToast }) {
  const [list, setList] = useState(null)
  const [level, setLevel] = useState(1)
  const [cat, setCat] = useState('')
  const [filter, setFilter] = useState('live')
  const [edit, setEdit] = useState(null)
  const [busy, setBusy] = useState('')
  const load = () => pb.send('/api/kemet/vipc/admin/all', { requestKey: null }).then(setList).catch((e) => { setList([]); showToast?.(err(e)) })
  useEffect(() => { load() }, [])
  const rows = useMemo(() => (list || []).filter((x) => x.level === level && (!cat || x.cat === cat) && (filter === 'all' || (filter === 'live' ? x.status !== 'archived' : x.status === filter))), [list, level, cat, filter])
  const count = (c) => (list || []).filter((x) => x.level === level && x.cat === c && x.status !== 'archived').length
  async function act(it, path, body, okMsg) {
    setBusy(it.id)
    try { await send(path, body); showToast?.(okMsg); await load(); loadVipItems() } catch (e) { showToast?.(err(e)) }
    setBusy('')
  }
  if (edit) return <Editor item={edit} onClose={() => setEdit(null)} onSaved={(x) => { load(); loadVipItems(); setEdit(x) }} showToast={showToast} />
  return <div className="vm" dir="rtl">
    <p className="sheet-sub">كل قطع VIP من هنا: ضيف، استبدل، سعّر، فعّل أو وقّف، من غير ما حد يعدّل في الكود. أي تعديل بيتحفظ قبله إصدار تقدر ترجع له.</p>
    <div className="vgs-row">{LEVELS.map((l) => <button key={l} type="button" className={`es-chip ${level === l ? 'on' : ''}`} onClick={() => setLevel(l)}>VIP {ar(l)}</button>)}</div>
    <div className="vgs-row vm-cats">
      <button type="button" className={`es-chip ${!cat ? 'on' : ''}`} onClick={() => setCat('')}>كل التصنيفات</button>
      {VIP_CATS.map(([c, n]) => <button key={c} type="button" className={`es-chip ${cat === c ? 'on' : ''}`} onClick={() => setCat(c)}>{n} <small>{ar(count(c))}</small></button>)}
    </div>
    <div className="vgs-row">
      {[['live', 'الشغالة'], ['published', 'المنشورة'], ['draft', 'المسودات'], ['archived', 'الأرشيف'], ['all', 'الكل']].map(([k, n]) => <button key={k} type="button" className={`es-chip ${filter === k ? 'on' : ''}`} onClick={() => setFilter(k)}>{n}</button>)}
      <button type="button" className="s-btn vm-add" onClick={() => setEdit({ level, cat: cat || 'frame', name: '', status: 'draft', access: 'included', price: 0, days: 0, offer: {}, media: {}, cfg: { places: [] }, isDefault: false, sort: 0 })}>＋ قطعة جديدة</button>
    </div>
    {list === null ? <p className="empty">بيحمّل...</p> : !rows.length ? <p className="empty">{list.some((x) => x.level === level) ? 'مفيش قطع هنا' : `VIP ${ar(level)} لسه مالوش قطع في مركز الإدارة، وبيتعرض بشكله الحالي زي ما هو. ضيف أول قطعة علشان تبدأ تديره من هنا.`}</p> : (
      <ul className="vm-list">{rows.map((it) => <li key={it.id} className={`vm-card vm-${it.status}`} data-item={it.id}>
        <img src={mediaUrl(it.media.thumb || it.media.still || it.media.anim)} alt="" loading="lazy" />
        <div className="vm-card-info">
          <b>{it.isDefault && <span title="الافتراضية">⭐ </span>}{it.name || 'من غير اسم'}</b>
          <small>{VIP_CAT_NAME[it.cat]} · {STATUS[it.status]} · {it.access === 'paid' ? <>{priceNow(it) < it.price && <s>{fmtC(it.price)}</s>} {fmtC(priceNow(it))} كوينز{it.days ? ` / ${ar(it.days)} يوم` : ''}</> : ACCESS.find((a) => a[0] === it.access)?.[1]}{it.owners ? ` · ${ar(it.owners)} شاري` : ''}</small>
        </div>
        <div className="vm-card-btns">
          <button type="button" className="s-btn" onClick={() => setEdit(it)}>✏️ تعديل</button>
          {it.status !== 'published' ? <button type="button" className="s-btn" disabled={busy === it.id} onClick={() => act(it, '/api/kemet/vipc/admin/save', { id: it.id, status: 'published', why: 'نشر' }, 'اتنشرت')}>نشر</button>
            : <button type="button" className="s-btn ghost" disabled={busy === it.id} onClick={() => act(it, '/api/kemet/vipc/admin/save', { id: it.id, status: 'draft', why: 'إيقاف' }, 'اتوقفت (بقت مسودة)')}>إيقاف</button>}
          {!it.isDefault && <button type="button" className="s-btn ghost" disabled={busy === it.id} onClick={() => act(it, '/api/kemet/vipc/admin/save', { id: it.id, isDefault: true, why: 'افتراضية' }, 'بقت الافتراضية')}>⭐ افتراضية</button>}
          <button type="button" className="s-btn ghost" disabled={busy === it.id} onClick={() => { const l = parseInt(prompt('تنسخها لأنهي مستوى VIP (١–١٠)؟', String(it.level)) || '', 10); if (l >= 1 && l <= 10) act(it, '/api/kemet/vipc/admin/clone', { id: it.id, level: l }, 'اتنسخت كمسودة') }}>نسخ</button>
          {it.status !== 'archived' ? <button type="button" className="s-btn ghost" disabled={busy === it.id} onClick={() => act(it, '/api/kemet/vipc/admin/save', { id: it.id, status: 'archived', why: 'أرشفة' }, 'اتأرشفت')}>أرشفة</button>
            : <button type="button" className="s-btn danger" disabled={busy === it.id} onClick={() => { if (confirm(`تمسح «${it.name}» نهائي؟ (ملفاتها بتفضل محفوظة)`)) act(it, '/api/kemet/vipc/admin/delete', { id: it.id }, 'اتمسحت') }}>🗑 حذف</button>}
        </div>
      </li>)}</ul>
    )}
  </div>
}

// ── تعديل قطعة ──
function Editor({ item, onClose, onSaved, showToast }) {
  const [d, setD] = useState(() => JSON.parse(JSON.stringify(item)))
  const [busy, setBusy] = useState('')
  const [tab, setTab] = useState('files')
  const [versions, setVersions] = useState(null)
  const [play, setPlay] = useState(0)
  const set = (k, v) => setD((x) => ({ ...x, [k]: v }))
  const setCfg = (k, v) => setD((x) => ({ ...x, cfg: { ...x.cfg, [k]: v } }))
  const setPos = (place, k, v) => setD((x) => ({ ...x, cfg: { ...x.cfg, pos: { ...(x.cfg.pos || {}), [place]: { ...(x.cfg.pos?.[place] || {}), [k]: v } } } }))
  const setMedia = (k, v) => setD((x) => { const m = { ...x.media }; if (v) m[k] = v; else delete m[k]; return { ...x, media: m } })
  const c = d.cfg || {}
  const isEvent = EVENT.includes(d.cat), isDecor = DECOR_CATS.includes(d.cat)
  async function save(status) {
    setBusy('save')
    try {
      const body = { id: d.id, level: d.level, cat: d.cat, name: d.name, sort: d.sort, access: d.access, price: d.price, days: d.days, offer: d.offer, media: d.media, cfg: d.cfg, isDefault: d.isDefault, note: d.note || '', why: status === 'published' ? 'حفظ ونشر' : 'حفظ' }
      if (status) body.status = status
      const r = await send('/api/kemet/vipc/admin/save', body)
      showToast?.(status === 'published' ? 'اتحفظت واتنشرت' : 'اتحفظت'); setD(r); onSaved?.(r)
    } catch (e) { showToast?.(err(e)) }
    setBusy('')
  }
  async function slot(k, file) {
    if (!file) return
    setBusy(k)
    try { const r = await upload(file, k, d.id); setMedia(k, r.ref) } catch (e) { showToast?.(err(e)) }
    setBusy('')
  }
  // 🟩 فيديو بخلفية خضرا: الخلفية بتتشال أوتوماتيك
  // القطع اللي بتلف (إطار/شارة/تاج...) بتتحول لصورة متحركة شفافة، والدخلات والترقية بيفضل الفيديو والخلفية بتتشال وقت العرض
  async function green(file) {
    if (!file) return
    setBusy('green')
    try {
      const v = await videoOf(file)
      const key = await detectKey(v)
      if (!key) throw new Error('مالقيناش خلفية خضرا أو زرقا واضحة في الفيديو')
      const ck = { ...DEF_CFG, key, auto: true }
      const media = { ...d.media }, cfg = { ...d.cfg, chroma: { key, cut: ck.cut, soft: ck.soft, spill: ck.spill } }
      if (isEvent) {
        media.green = (await upload(file, 'green', d.id)).ref
        const poster = await posterOf(v, ck, 0.8)
        if (poster) media.still = (await upload(new File([poster], 'still.webp', { type: 'image/webp' }), 'still', d.id)).ref
        cfg.aspect = [v.videoWidth, v.videoHeight]
        if (!cfg.ms) cfg.ms = Math.round(Math.min(12, v.duration || 4) * 1000)
      } else {
        showToast?.('بنشيل الخلفية ونعمل الصورة المتحركة... استنى شوية')
        const out = await buildApng(v, ck, { fps: 12, size: d.cat === 'frame' ? 320 : 256, loop: 'fade' })
        media.anim = (await upload(new File([out.blob], 'anim.png', { type: 'image/png' }), 'anim', d.id)).ref
        media.still = (await upload(new File([out.poster], 'still.webp', { type: 'image/webp' }), 'still', d.id)).ref
        if (d.cat === 'frame' && !cfg.geo) cfg.geo = { w: out.cfg.fw, h: out.cfg.fh, o: [0.25, 0.25, 0.5, 0.5] }
      }
      setD((x) => ({ ...x, media, cfg }))
      URL.revokeObjectURL(v.src)
      showToast?.('اتشالت الخلفية الخضرا ✓ — شوف المعاينة وبعدين احفظ')
    } catch (e) { showToast?.(err(e)) }
    setBusy('')
  }
  async function loadVersions() {
    if (!d.id) return
    try { setVersions(await pb.send('/api/kemet/vipc/admin/versions', { query: { id: d.id }, requestKey: null })) } catch (e) { showToast?.(err(e)) }
  }
  useEffect(() => { if (tab === 'versions') loadVersions() }, [tab])
  async function restore(v) {
    if (!confirm(`ترجع للإصدار رقم ${ar(v.rev)}؟ (الحالي هيتحفظ كإصدار برضه)`)) return
    setBusy('restore')
    try { const r = await send('/api/kemet/vipc/admin/restore', { id: d.id, version: v.id }); setD(r); onSaved?.(r); showToast?.('اترجعت للإصدار ده'); loadVersions() } catch (e) { showToast?.(err(e)) }
    setBusy('')
  }
  const places = Array.isArray(c.places) ? c.places : []
  const draft = { ...d, id: d.id || 'draft' }
  return <div className="vm vm-editor" dir="rtl">
    <div className="vm-head">
      <button type="button" className="s-btn ghost" onClick={onClose}>→ رجوع</button>
      <h3>{d.id ? 'تعديل' : 'قطعة جديدة'}: {d.name || VIP_CAT_NAME[d.cat]}</h3>
      <small>{STATUS[d.status] || ''}{d.rev ? ` · إصدار ${ar(d.rev)}` : ''}</small>
    </div>
    <Preview d={draft} play={play} onEnd={() => setPlay(0)} />
    <div className="vgs-row">
      {isEvent && <button type="button" className="s-btn" onClick={() => setPlay(Date.now())}>▶ شغّل المعاينة</button>}
    </div>
    <div className="vgs-row vm-tabs">{[['files', '📁 الملفات'], ['place', '📐 المقاس والمكان'], ['price', '💰 السعر والإتاحة'], ['info', '📝 البيانات'], ...(d.id ? [['versions', '🕘 الإصدارات']] : [])].map(([k, n]) => <button key={k} type="button" className={`es-chip ${tab === k ? 'on' : ''}`} onClick={() => setTab(k)}>{n}</button>)}</div>

    {tab === 'info' && <div className="vm-form">
      <label>الاسم<input className="field" value={d.name || ''} maxLength={60} onChange={(e) => set('name', e.target.value)} /></label>
      <label>المستوى<select className="field" value={d.level} onChange={(e) => set('level', Number(e.target.value))}>{LEVELS.map((l) => <option key={l} value={l}>VIP {ar(l)}</option>)}</select></label>
      <label>التصنيف<select className="field" value={d.cat} onChange={(e) => set('cat', e.target.value)}>{VIP_CATS.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
      <label>الترتيب<input className="field" type="number" value={d.sort || 0} onChange={(e) => set('sort', Number(e.target.value))} /></label>
      <label className="vm-check"><input type="checkbox" checked={!!d.isDefault} onChange={(e) => set('isDefault', e.target.checked)} /> القطعة الافتراضية للتصنيف ده (اللي بتظهر لو العضو مااختارش)</label>
      <label>ملاحظة<input className="field" value={d.note || ''} maxLength={300} onChange={(e) => set('note', e.target.value)} /></label>
    </div>}

    {tab === 'files' && <div className="vm-form">
      <div className="vm-green">
        <b>🟩 رفع فيديو بخلفية خضرا</b>
        <small>{isEvent ? 'الفيديو بيترفع زي ما هو والخلفية بتتشال وقت العرض على كل الأجهزة (آيفون وأندرويد والويب)، وبنعمل منه صورة ثابتة احتياطي.' : 'بنشيل الخلفية ونعمل منه صورة متحركة شفافة بتشتغل على كل الأجهزة + صورة ثابتة.'}</small>
        <input type="file" accept="video/*" disabled={!!busy} onChange={(e) => green(e.target.files?.[0])} />
        {busy === 'green' && <small>⏳ بنشتغل على الفيديو...</small>}
      </div>
      {SLOTS.filter(([k]) => isEvent || !['video', 'packed', 'green', 'bar', 'sound', 'sound2'].includes(k) || d.media[k]).map(([k, label, accept]) => <div key={k} className="vm-slot">
        <span>{label}</span>
        {d.media[k] ? <a href={mediaUrl(d.media[k])} target="_blank" rel="noreferrer">{d.media[k].startsWith('b:') ? 'ملف الحزمة' : 'ملف مرفوع'}</a> : <small>فاضي</small>}
        <label className="s-btn ghost">{d.media[k] ? 'استبدال' : 'رفع'}<input type="file" hidden accept={accept} disabled={!!busy} onChange={(e) => slot(k, e.target.files?.[0])} /></label>
        {d.media[k] && <button type="button" className="s-btn ghost" onClick={() => setMedia(k, '')}>شيل</button>}
        {busy === k && <small>⏳</small>}
      </div>)}
      {isEvent && <p className="vm-hint">الترتيب على الجهاز: webm شفاف ← mp4 مزدوج ← فيديو أخضر ← الصورة الثابتة (لو كله فشل بس).</p>}
    </div>}

    {tab === 'place' && <div className="vm-form">
      <fieldset><legend>أماكن الظهور</legend>{VIP_PLACES.map(([k, n]) => <label key={k} className="vm-check"><input type="checkbox" checked={places.includes(k)} onChange={(e) => setCfg('places', e.target.checked ? [...places, k] : places.filter((p) => p !== k))} /> {n}</label>)}<small>لو مفيش ولا مكان متعلّم = بتظهر في كل مكان تخصّها</small></fieldset>
      {isDecor && places.filter((p) => ['seat', 'profile', 'card', 'chat'].includes(p)).map((p) => <fieldset key={p}><legend>{VIP_PLACES.find((x) => x[0] === p)[1]}</legend>
        {p === 'chat' ? <Slider label="الحجم (بالنسبة للكلام)" v={c.pos?.chat?.size ?? 1.5} min={0.8} max={3} step={0.1} onChange={(v) => setPos('chat', 'size', v)} />
          : <>
            <Slider label="الحجم ٪ من الصورة" v={c.pos?.[p]?.size ?? 40} min={10} max={160} step={1} onChange={(v) => setPos(p, 'size', v)} />
            <Slider label="يمين/شمال" v={c.pos?.[p]?.x ?? 0} min={-90} max={90} step={1} onChange={(v) => setPos(p, 'x', v)} />
            <Slider label="فوق/تحت" v={c.pos?.[p]?.y ?? 0} min={-120} max={120} step={1} onChange={(v) => setPos(p, 'y', v)} />
            <label>بتظهر<select className="field" value={c.pos?.[p]?.show || 'always'} onChange={(e) => setPos(p, 'show', e.target.value)}><option value="always">على طول</option><option value="speaking">وهو بيتكلم بس</option><option value="silent">وهو ساكت بس</option></select></label>
          </>}
      </fieldset>)}
      {['frame', 'wave'].includes(d.cat) && <fieldset><legend>المقاس</legend>
        <Slider label={d.cat === 'wave' ? 'حجم الهالة ٪' : 'تكبير الإطار ٪'} v={c.size ?? (d.cat === 'wave' ? 255 : 100)} min={d.cat === 'wave' ? 100 : 50} max={d.cat === 'wave' ? 400 : 160} step={1} onChange={(v) => setCfg('size', v)} />
        <Slider label="يمين/شمال" v={c.x || 0} min={-30} max={30} step={1} onChange={(v) => setCfg('x', v)} />
        <Slider label="فوق/تحت" v={c.y || 0} min={-30} max={30} step={1} onChange={(v) => setCfg('y', v)} />
      </fieldset>}
      {d.cat === 'frame' && <fieldset><legend>فتحة الصورة (نسبة من الإطار)</legend>
        {['يسار', 'فوق', 'العرض', 'الطول'].map((n, i) => <Slider key={i} label={n} v={(c.geo?.o || [0.25, 0.25, 0.5, 0.5])[i]} min={0} max={1} step={0.005} onChange={(v) => { const o = [...(c.geo?.o || [0.25, 0.25, 0.5, 0.5])]; o[i] = v; setCfg('geo', { w: c.geo?.w || 1, h: c.geo?.h || 1, ...c.geo, o }) }} />)}
        <label>نسبة الإطار (عرض × طول)<span className="vgs-row"><input className="field" type="number" value={c.geo?.w || ''} onChange={(e) => setCfg('geo', { ...c.geo, w: Number(e.target.value) })} /><input className="field" type="number" value={c.geo?.h || ''} onChange={(e) => setCfg('geo', { ...c.geo, h: Number(e.target.value) })} /></span></label>
        <label className="vm-check"><input type="checkbox" checked={!!c.tall} onChange={(e) => setCfg('tall', e.target.checked)} /> إطار طويل (البروفايل بيصغّره سنة علشان مايغطيش الاسم)</label>
      </fieldset>}
      {d.cat === 'banner' && <fieldset><legend>مكان الاسم جوه البانر</legend>
        {['يسار', 'فوق', 'العرض', 'الطول'].map((n, i) => <Slider key={i} label={n} v={(c.geo?.t || [0.1, 0.3, 0.8, 0.4])[i]} min={0} max={1} step={0.005} onChange={(v) => { const t = [...(c.geo?.t || [0.1, 0.3, 0.8, 0.4])]; t[i] = v; setCfg('geo', { w: 480, h: 192, ...c.geo, t }) }} />)}
      </fieldset>}
      {d.cat === 'bubble' && <fieldset><legend>الفقاعة (الأجزاء الثابتة والنص)</legend>
        {['الجزء الثابت فوق', 'يمين', 'تحت', 'شمال'].map((n, i) => <Slider key={i} label={n} v={(c.bubble?.slice || [0.3, 0.3, 0.3, 0.3])[i]} min={0.02} max={0.8} step={0.01} onChange={(v) => { const sl = [...(c.bubble?.slice || [0.3, 0.3, 0.3, 0.3])]; sl[i] = v; setCfg('bubble', { w: 640, h: 240, text: { cy: 0.5, l: 0.1, r: 0.1 }, ...c.bubble, slice: sl }) }} />)}
        <Slider label="أقل طول (بالسطر)" v={c.bubble?.hEm || 3} min={1} max={8} step={0.5} onChange={(v) => setCfg('bubble', { w: 640, h: 240, slice: [0.3, 0.3, 0.3, 0.3], ...c.bubble, hEm: v })} />
      </fieldset>}
      {isEvent && <fieldset><legend>الأنيميشن والصوت</legend>
        <Slider label="الحجم ٪" v={c.size ?? 100} min={30} max={130} step={1} onChange={(v) => setCfg('size', v)} />
        {d.cat === 'entrance' && <Slider label="المكان فوق/تحت" v={c.y || 0} min={-8} max={50} step={1} onChange={(v) => setCfg('y', v)} />}
        <Slider label="المدة (ثانية)" v={(c.ms || 3600) / 1000} min={1.5} max={15} step={0.1} onChange={(v) => setCfg('ms', Math.round(v * 1000))} />
        <Slider label="سرعة الأنيميشن" v={c.speed || 1} min={0.25} max={3} step={0.05} fmt={(x) => `×${x}`} onChange={(v) => setCfg('speed', v)} />
        <Slider label="علو الصوت ٪" v={c.volume ?? 60} min={0} max={100} step={1} onChange={(v) => setCfg('volume', v)} />
        <label className="vm-check"><input type="checkbox" checked={!!c.mute} onChange={(e) => setCfg('mute', e.target.checked)} /> من غير صوت</label>
      </fieldset>}
    </div>}

    {tab === 'price' && <div className="vm-form">
      <label>الإتاحة<select className="field" value={d.access} onChange={(e) => set('access', e.target.value)}>{ACCESS.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
      {d.access === 'included' && <small>بتيجي مع عضوية VIP {ar(d.level)} وأعلى، من غير سعر.</small>}
      {d.access === 'paid' && <>
        <label>السعر (كوينز)<CoinInput className="field" value={d.price || 0} min={0} onChange={(v) => set('price', v)} /></label>
        <label>مدة الصلاحية بعد الشراء (يوم — صفر = على طول)<input className="field" type="number" min={0} max={3650} value={d.days || 0} onChange={(e) => set('days', Number(e.target.value))} /></label>
        <label className="vm-check"><input type="checkbox" checked={c.needVip !== false} onChange={(e) => setCfg('needVip', e.target.checked)} /> لازم يكون معاه VIP {ar(d.level)} أو أعلى علشان يشتريها</label>
        <fieldset><legend>خصم / عرض</legend>
          <Slider label="نسبة الخصم ٪" v={d.offer?.pct || 0} min={0} max={90} step={1} onChange={(v) => set('offer', { ...d.offer, pct: v })} />
          <label>من يوم<input className="field" type="date" value={day(d.offer?.from)} onChange={(e) => set('offer', { ...d.offer, from: fromDay(e.target.value) })} /></label>
          <label>لحد يوم<input className="field" type="date" value={day(d.offer?.to)} onChange={(e) => set('offer', { ...d.offer, to: fromDay(e.target.value, true) })} /></label>
          <label>اسم العرض<input className="field" maxLength={40} value={d.offer?.label || ''} onChange={(e) => set('offer', { ...d.offer, label: e.target.value })} /></label>
          {d.offer?.pct > 0 && d.price > 0 && <small>السعر بعد الخصم: {fmtC(priceNow({ ...d, offer: d.offer }))} كوينز (لو العرض شغال دلوقتي)</small>}
        </fieldset>
      </>}
    </div>}

    {tab === 'versions' && <div className="vm-form">
      {versions === null ? <p className="empty">بيحمّل...</p> : !versions.length ? <p className="empty">لسه مفيش إصدارات قديمة</p> : <ul className="vm-versions">{versions.map((v) => <li key={v.id}>
        <img src={mediaUrl(v.snap.media?.thumb || v.snap.media?.still)} alt="" />
        <span>إصدار {ar(v.rev)} · {v.why} · {String(v.created).slice(0, 16)}<br /><small>{v.snap.name} · {STATUS[v.snap.status]} · {v.snap.access === 'paid' ? `${fmtC(v.snap.price)} كوينز` : ACCESS.find((a) => a[0] === v.snap.access)?.[1]}</small></span>
        <button type="button" className="s-btn ghost" disabled={!!busy} onClick={() => restore(v)}>استرجاع</button>
      </li>)}</ul>}
    </div>}

    <div className="vgs-row vm-save">
      <button type="button" className="s-btn" disabled={!!busy} onClick={() => save()}>💾 حفظ كمسودة</button>
      <button type="button" className="s-btn" disabled={!!busy} onClick={() => save('published')}>🟢 حفظ ونشر</button>
      {busy === 'save' && <small>⏳</small>}
    </div>
  </div>
}

// ── المعاينة قبل النشر: صورة العضو والإطار والزخارف، الاسم، الفقاعة، والدخلة/الترقية ──
function Preview({ d, play, onEnd }) {
  const level = d.level
  const one = (cat) => (d.cat === cat ? d : undefined)
  const decor = DECOR_CATS.includes(d.cat) ? { [d.cat]: d } : undefined
  const ref = useRef(null)
  const [talk, setTalk] = useState(false)
  useEffect(() => { const t = setInterval(() => setTalk((x) => !x), 1600); return () => clearInterval(t) }, [])
  return <div className="vm-preview" ref={ref}>
    <span className="vm-tag">معاينة — مش منشورة</span>
    <div className="vm-pv-row">
      <div className="vm-pv-seat">
        <span className="vm-pv-face">
          {(d.cat === 'wave' || talk) && <RoyalMicWave level={level} item={one('wave')} />}
          <span className="vm-pv-photo">ك</span>
          <RoyalFrame level={level} item={one('frame')} photo={0.77} />
          <VipDecor level={level} place={d.cat === 'crown' ? 'profile' : 'seat'} speaking={talk} items={decor} />
        </span>
        <small>{talk ? '🎙 بيتكلم' : '🎧 ساكت'}</small>
      </div>
      <div className="vm-pv-side">
        <RoyalBanner level={level} item={one('banner')}><b>اسم العضو</b></RoyalBanner>
        <div className="vm-pv-msg"><RoyalBubble level={level} item={one('bubble')}>أهلاً بيكم في الغرفة 🌹</RoyalBubble></div>
        {['badge', 'emblem', 'seat', 'card', 'cover', 'info_frame'].includes(d.cat) && <img className={`vm-pv-art vm-pv-${d.cat}`} src={mediaUrl(d.media.anim || d.media.still)} alt="" />}
      </div>
    </div>
    {play > 0 && d.cat === 'entrance' && <RoyalEntrance key={play} level={level} name="اسم العضو" item={d} onDone={onEnd} />}
    {play > 0 && d.cat === 'upgrade' && <RoyalUpgrade key={play} level={level} item={d} onDone={onEnd} />}
  </div>
}
