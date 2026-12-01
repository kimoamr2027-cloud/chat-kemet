// 🗿 KEMET EMOJI STUDIO (لوحة الأدمن): رفع وقص وشيل خلفية، قبل/بعد، حركة وسرعة ومؤثرات، تصنيف، نشر/إخفاء، استبدال واسترجاع، متشابهات
import { useMemo, useRef, useState } from 'react'
import { pb } from '../pb/client.js'
import { Sheet } from './ui.jsx'
import { useEmojis, reloadEmojis, CATEGORIES, PACKS, SIMILAR } from '../emojis.jsx'
import { AnimSticker, RIGS, FX } from '../stickerAnim.jsx'
import { processFile } from '../emojiProc.js'
import { ar } from '../utils.js'

const ST = { published: ['منشور', '#2ECC71'], hidden: ['مخفي', '#8A8F98'], draft: ['مسودة', '#E9B23A'] }
const DEMOS = [[400, 'فرعون بيرمش ويبتسم'], [108, 'ملكة بتبعت بوسة'], [313, 'قطة بتحرك راسها وديلها'], [743, 'قلب دهب بينبض'], [303, 'طاير بيرفرف'], [100, 'بيضحك'], [163, 'بيعيط بدموع'], [166, 'بيرقص من الفرحة'], [143, 'تاج بانعكاسات دهب'], [324, 'بيحتفل']]

function Editor({ e, onClose, showToast }) {
  const [cats, setCats] = useState(e.cats)
  const [fx, setFx] = useState(e.anim?.fx || [])
  const [speed, setSpeed] = useState(e.anim?.speed || 1)
  const [off, setOff] = useState(!!e.anim?.off)
  const [busy, setBusy] = useState(false)
  const fileRef = useRef(null)
  const anim = { fx, speed, off }
  const call = async (path, body, ok) => {
    setBusy(true)
    try { await pb.send(`/api/kemet/emoji/${path}`, { method: 'POST', body }); reloadEmojis(); showToast(ok) } catch (er) { showToast(er?.response?.message || 'حصلت مشكلة') }
    setBusy(false)
  }
  const replace = async (f) => {
    if (!f) return
    const [x] = await processFile(f, { sheet: false })
    if (!x) return showToast('مقدرناش نقرا الصورة')
    const fd = new FormData(); fd.append('sid', String(e.sid)); fd.append('file', x.blob, `${e.sid}.webp`)
    call('replace', fd, '🔁 الصورة اتغيّرت')
  }
  return (
    <Sheet onClose={onClose}>
      <span className="grabber" aria-hidden="true" />
      <h2 className="sheet-title">إيموشن #{e.sid} <small className="es-st" style={{ background: ST[e.status][1] }}>{ST[e.status][0]}</small></h2>
      <div className="es-ba">
        <figure><img src={e.orig} alt="" /><figcaption>الأصل</figcaption></figure>
        <figure><AnimSticker sid={e.sid} src={e.src} size={132} anim={anim} replaced={e.replaced} /><figcaption>{RIGS[e.sid] ? '🎬 حركة مخصّصة' : 'المعاينة'}</figcaption></figure>
      </div>
      <p className="rename-lbl">الحالة</p>
      <div className="es-row">
        {Object.entries(ST).map(([k, [t]]) => <button key={k} type="button" disabled={busy} className={`pill-btn ${e.status === k ? 'pill-gold' : ''}`} onClick={() => call('update', { sid: e.sid, status: k }, `✅ ${t}`)}>{k === 'published' ? '✅ نشر' : k === 'hidden' ? '🙈 إخفاء' : '📝 مسودة'}</button>)}
      </div>
      <p className="rename-lbl">التصنيفات</p>
      <div className="es-row es-wrap">
        {CATEGORIES.map(([k, t, ic]) => <button key={k} type="button" className={`es-chip ${cats.includes(k) ? 'on' : ''}`} onClick={() => setCats((c) => (c.includes(k) ? c.filter((x) => x !== k) : [...c, k].slice(0, 6)))}>{ic} {t}</button>)}
      </div>
      <p className="rename-lbl">الحركة والمؤثرات</p>
      <label className="gs-anon"><input type="checkbox" checked={off} onChange={(ev) => setOff(ev.target.checked)} /> ⏸ من غير حركة</label>
      <div className="es-row es-wrap">
        {FX.map(([k, t]) => <button key={k} type="button" className={`es-chip ${fx.includes(k) ? 'on' : ''}`} onClick={() => setFx((f) => (f.includes(k) ? f.filter((x) => x !== k) : [...f, k]))}>{t}</button>)}
      </div>
      <label className="psong-start"><span>السرعة ×{speed}</span><input type="range" min="0.5" max="2" step="0.1" value={speed} onChange={(ev) => setSpeed(Number(ev.target.value))} /></label>
      <div className="es-row">
        <button type="button" className="btn-primary" disabled={busy} onClick={() => call('update', { sid: e.sid, cats, anim }, '💾 اتحفظ')}>💾 حفظ</button>
      </div>
      <p className="rename-lbl">الصورة</p>
      <div className="es-row">
        <button type="button" className="pill-btn" disabled={busy} onClick={() => fileRef.current?.click()}>🔁 استبدال (بيتشال الخلفية لوحده)</button>
        {e.builtin && e.replaced && <button type="button" className="pill-btn" disabled={busy} onClick={() => call('restore', { sid: e.sid }, '↩️ رجع للأصل')}>↩️ رجوع للأصل</button>}
      </div>
      <input ref={fileRef} type="file" accept="image/*" hidden onChange={(ev) => { const f = ev.target.files?.[0]; ev.target.value = ''; replace(f) }} />
      <small className="v-bgby">الرقم (#{e.sid}) مش بيتغيّر أبدًا علشان الرسايل القديمة تفضل تظهر.</small>
    </Sheet>
  )
}

function Upload({ onClose, showToast }) {
  const [items, setItems] = useState([])
  const [sheet, setSheet] = useState(true)
  const [tol, setTol] = useState(34)
  const [cats, setCats] = useState([])
  const [busy, setBusy] = useState('')
  const files = useRef([])
  const run = async (fl) => {
    files.current = fl
    setBusy('بيقص ويشيل الخلفية...'); setItems([])
    const all = []
    for (const f of fl) { try { all.push(...(await processFile(f, { sheet, tol }))) } catch { /* صورة بايظة */ } }
    setItems(all.map((x, i) => ({ ...x, k: i, on: true }))); setBusy('')
  }
  const send = async () => {
    const pick = items.filter((x) => x.on)
    if (!pick.length) return
    setBusy('بيترفع...')
    try {
      for (let i = 0; i < pick.length; i += 40) {
        const fd = new FormData(); pick.slice(i, i + 40).forEach((x, k) => fd.append('files', x.blob, `e${i + k}.webp`)); fd.append('cats', JSON.stringify(cats))
        await pb.send('/api/kemet/emoji/upload', { method: 'POST', body: fd })
      }
      reloadEmojis(); showToast(`📥 اترفع ${ar(pick.length)} إيموشن كمسودات — راجعهم وانشرهم`); onClose()
    } catch (er) { showToast(er?.response?.message || 'حصلت مشكلة'); setBusy('') }
  }
  return (
    <Sheet onClose={onClose}>
      <span className="grabber" aria-hidden="true" />
      <h2 className="sheet-title">📥 رفع إيموشنات</h2>
      <p className="sheet-sub">صورة واحدة أو مجموعة (حتى ١٢٠). الخلفية بتتشال والقص بيحصل هنا على الجهاز — من غير أي خدمة برّه.</p>
      <label className="gs-anon"><input type="checkbox" checked={sheet} onChange={(e) => setSheet(e.target.checked)} /> 🧩 الصورة شيت فيه كذا إيموشن (قسّمها)</label>
      <label className="psong-start"><span>حساسية شيل الخلفية: {ar(tol)}</span><input type="range" min="12" max="70" value={tol} onChange={(e) => setTol(Number(e.target.value))} onPointerUp={() => files.current.length && run(files.current)} /></label>
      <label className="photo-add psong-add">{busy || '＋ اختار الصور'}<input type="file" accept="image/*" multiple className="file-hidden" disabled={!!busy} onChange={(e) => { const f = [...(e.target.files || [])].slice(0, 120); e.target.value = ''; if (f.length) run(f) }} /></label>
      {items.length > 0 && (
        <>
          <p className="rename-lbl">طلع {ar(items.length)} — دوس على أي واحد تشيله</p>
          <div className="es-grid">{items.map((x) => <button key={x.k} type="button" className={`es-cell ${x.on ? '' : 'off'}`} onClick={() => setItems((l) => l.map((y) => (y.k === x.k ? { ...y, on: !y.on } : y)))}><img src={x.url} alt="" /></button>)}</div>
          <p className="rename-lbl">تصنيف للكل (اختياري)</p>
          <div className="es-row es-wrap">{CATEGORIES.map(([k, t, ic]) => <button key={k} type="button" className={`es-chip ${cats.includes(k) ? 'on' : ''}`} onClick={() => setCats((c) => (c.includes(k) ? c.filter((y) => y !== k) : [...c, k]))}>{ic} {t}</button>)}</div>
          <button type="button" className="btn-primary" disabled={!!busy} onClick={send}>{busy || `📥 ارفع ${ar(items.filter((x) => x.on).length)} كمسودات`}</button>
        </>
      )}
    </Sheet>
  )
}

export default function EmojiStudio({ showToast }) {
  const cat = useEmojis()
  const [tab, setTab] = useState('all')
  const [pack, setPack] = useState(0)
  const [cf, setCf] = useState('')
  const [q, setQ] = useState('')
  const [edit, setEdit] = useState(null)
  const [up, setUp] = useState(false)
  const list = useMemo(() => {
    let l = [...cat.values()]
    if (tab === 'drafts') l = l.filter((e) => e.status !== 'published')
    if (tab === 'weak') l = l.filter((e) => e.weak)
    if (pack) l = l.filter((e) => (pack === 1000 ? e.sid >= 1000 : e.pack === pack))
    if (cf) l = l.filter((e) => e.cats.includes(cf))
    if (q.trim()) { const n = Number(q.trim()); l = l.filter((e) => (n ? String(e.sid).includes(q.trim()) : (e.name || '').includes(q.trim()))) }
    return l
  }, [cat, tab, pack, cf, q])
  const cur = edit && cat.get(edit)
  return (
    <div className="es">
      <div className="es-head">
        <b>🗿 KEMET EMOJI STUDIO</b><small>{ar(cat.size)} إيموشن</small>
        <button type="button" className="pill-btn pill-gold" onClick={() => setUp(true)}>📥 رفع</button>
      </div>
      <div className="sec-bar es-tabs">
        {[['all', 'الكل'], ['demos', '🎬 نماذج الحركة'], ['similar', '👯 متشابهات'], ['drafts', '📝 مسودات/مخفي'], ['weak', '⚠️ محتاج مراجعة']].map(([k, t]) => <button key={k} type="button" className={`sec-btn ${tab === k ? 'on' : ''}`} onClick={() => setTab(k)}>{t}</button>)}
      </div>
      {tab === 'demos' ? (
        <div className="es-demos">
          {DEMOS.map(([sid, t], i) => { const e = cat.get(sid); return e && <button key={sid} type="button" className="es-demo" onClick={() => setEdit(sid)}><AnimSticker sid={sid} src={e.src} size={110} anim={e.anim} replaced={e.replaced} /><b>{ar(i + 1)}. {t}</b><small>#{sid}</small></button> })}
        </div>
      ) : tab === 'similar' ? (
        <div className="es-sim">
          <small className="v-bgby">مقارنة بالشكل والألوان (مش بالاسم). الأقرب فوق. مفيش حاجة بتتحذف من هنا — افتح أي واحد وقرر.</small>
          {SIMILAR.slice(0, 60).map(([a, b, s]) => cat.get(a) && cat.get(b) && (
            <div key={`${a}-${b}`} className="es-pair">
              <button type="button" onClick={() => setEdit(a)}><img src={cat.get(a).src} alt="" /><small>#{a}</small></button>
              <em>{ar(Math.max(0, Math.round((1 - s) * 100)))}٪</em>
              <button type="button" onClick={() => setEdit(b)}><img src={cat.get(b).src} alt="" /><small>#{b}</small></button>
            </div>
          ))}
        </div>
      ) : (
        <>
          <div className="es-filters">
            <input className="input" placeholder="🔎 رقم الإيموشن" value={q} onChange={(e) => setQ(e.target.value)} inputMode="numeric" />
            <select className="input" value={pack} onChange={(e) => setPack(Number(e.target.value))}>
              <option value={0}>كل الباقات</option>{PACKS.map((p) => <option key={p.p} value={p.p}>{p.icon} {p.name}</option>)}<option value={1000}>🆕 جديدة</option>
            </select>
          </div>
          <div className="es-row es-wrap es-cats">
            <button type="button" className={`es-chip ${!cf ? 'on' : ''}`} onClick={() => setCf('')}>الكل</button>
            {CATEGORIES.map(([k, t, ic]) => <button key={k} type="button" className={`es-chip ${cf === k ? 'on' : ''}`} onClick={() => setCf(k)}>{ic} {t}</button>)}
          </div>
          <div className="es-grid">
            {list.map((e) => (
              <button key={e.sid} type="button" className={`es-cell st-${e.status}`} onClick={() => setEdit(e.sid)}>
                <img src={e.src} alt="" loading="lazy" />
                <small>#{e.sid}</small>
                {(RIGS[e.sid] || e.anim?.fx?.length) && <i className="es-anim">🎬</i>}
                {e.status !== 'published' && <i className="es-flag" style={{ background: ST[e.status][1] }}>{ST[e.status][0]}</i>}
              </button>
            ))}
          </div>
        </>
      )}
      {cur && <Editor key={`${cur.sid}${cur.status}${cur.src}`} e={cur} onClose={() => setEdit(null)} showToast={showToast} />}
      {up && <Upload onClose={() => setUp(false)} showToast={showToast} />}
    </div>
  )
}
