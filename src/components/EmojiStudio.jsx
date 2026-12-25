// 🗿 KEMET EMOJI STUDIO PRO (لوحة الأدمن)
// - باقات بأسامي وأيقونات وترتيب، وأسامي/اختصار/كلمات بحث لكل إيموشن، وبحث بالاسم والكلمة والرقم
// - تحديد كذا إيموشن: نشر / إخفاء / نقل لباقة / تصنيف / 🗑 حذف — وسلة محذوفات فيها استرجاع وحذف نهائي
// - ترتيب بالسحب جوه الباقة، وترتيب بالأكتر استخدام/الأحدث/الرقم
// - فحص جودة وقت الرفع، ومعاينة على خلفية فاتحة/غامقة وجوه فقاعة شات بالمقاسات الحقيقية
// - 🎞 متحرك / 🔊 بصوت / 🎬 فيديو ستيكر: فحص المدة والحجم، قص، ومستوى صوت موحّد
// - 📊 إحصائيات الاستخدام (رقم بس من غير مين)
import { useEffect, useMemo, useRef, useState } from 'react'
import { pb } from '../pb/client.js'
import { Sheet } from './ui.jsx'
import { useEmojis, usePacks, reloadEmojis, adminMode, emojiCfg, CATEGORIES, KINDS, SIMILAR, matches, byOrder } from '../emojis.jsx'
import { AnimSticker, RIGS, FX } from '../stickerAnim.jsx'
import EmoSticker from './EmoSticker.jsx'
import { processFile, colorOf, colorDist, squareWebp, videoPoster } from '../emojiProc.js'
import { detectKey, posterOf, DEF_CFG } from '../chroma.js'
import { ar } from '../utils.js'

const ST = { published: ['منشور', '#2ECC71'], hidden: ['مخفي', '#8A8F98'], draft: ['مسودة', '#E9B23A'], trash: ['في السلة', '#E2475B'] }
const DEMOS = [[400, 'فرعون بيرمش ويبتسم'], [108, 'ملكة بتبعت بوسة'], [313, 'قطة بتحرك راسها وديلها'], [743, 'قلب دهب بينبض'], [303, 'طاير بيرفرف'], [100, 'بيضحك'], [163, 'بيعيط بدموع'], [166, 'بيرقص من الفرحة'], [143, 'تاج بانعكاسات دهب'], [324, 'بيحتفل']]
const MAXDUR = { anim: 3, sound: 3, video: 5 }
const errMsg = (er) => er?.response?.message || er?.message || 'حصلت مشكلة'
const api = (path, body) => pb.send(`/api/kemet/emoji/${path}`, body ? { method: 'POST', body } : {})

// 👁 معاينة احترافية: كبير على فاتح وغامق + جوه فقاعة شات بالمقاسات الحقيقية
function Preview({ e }) {
  return (
    <div className="es-prev">
      <div className="es-prev-bg">
        <div className="light"><EmoSticker e={e} size={120} /></div>
        <div className="dark"><EmoSticker e={e} size={120} /></div>
      </div>
      <div className="es-prev-chat">
        <div className="bub them"><span>تمام؟</span></div>
        <div className="bub me">{[32, 48, 96].map((s) => <span key={s} className="es-sz"><EmoSticker e={e} size={s} still={e.kind === 'video'} /><small>{s}px</small></span>)}</div>
      </div>
    </div>
  )
}

function Editor({ e, onClose, showToast, packs }) {
  const [cats, setCats] = useState(e.cats)
  const [fx, setFx] = useState(e.anim?.fx || [])
  const [speed, setSpeed] = useState(e.anim?.speed || 1)
  const [off, setOff] = useState(!!e.anim?.off)
  const [name, setName] = useState(e.name || '')
  const [nameEn, setNameEn] = useState(e.nameEn || '')
  const [short, setShort] = useState(e.short || '')
  const [kw, setKw] = useState((e.kw || []).join('، '))
  const [pk, setPk] = useState(e.pk || '')
  const [gain, setGain] = useState(e.anim?.gain || 1)
  const [busy, setBusy] = useState(false)
  const [ask, setAsk] = useState(false)
  const fileRef = useRef(null)
  const audRef = useRef(null)
  const media = e.kind && e.kind !== 'static'
  const anim = media ? { ...(e.anim || {}), gain } : { fx, speed, off }
  const call = async (path, body, ok, close) => {
    setBusy(true)
    try { await api(path, body); await reloadEmojis(); showToast(ok); if (close) onClose() } catch (er) { showToast(errMsg(er)) }
    setBusy(false)
  }
  const replace = async (f) => {
    if (!f) return
    const [x] = await processFile(f, { sheet: false })
    if (!x) return showToast('مقدرناش نقرا الصورة')
    const fd = new FormData(); fd.append('sid', String(e.sid)); fd.append('file', x.blob, `${e.sid}.webp`)
    call('replace', fd, '🔁 الصورة اتغيّرت')
  }
  const replaceAudio = async (f) => {
    if (!f) return
    const info = await audioInfo(f).catch(() => null)
    if (!info) return showToast('مقدرناش نقرا الصوت')
    if (info.dur > MAXDUR.sound + 0.25) return showToast(`الصوت أطول من ${MAXDUR.sound} ثواني`)
    const fd = new FormData(); fd.append('sid', String(e.sid)); fd.append('kind', 'sound'); fd.append('audio', f); fd.append('dur', String(info.dur)); fd.append('anim', JSON.stringify({ ...(e.anim || {}), gain: info.gain, t0: 0, t1: 0 }))
    call('media', fd, '🔁 الصوت اتغيّر')
  }
  const save = () => call('update', { sid: e.sid, cats, anim, name, nameEn, short, kw, pk }, '💾 اتحفظ')
  return (
    <Sheet onClose={onClose}>
      <span className="grabber" aria-hidden="true" />
      <h2 className="sheet-title">إيموشن #{e.sid} <small className="es-st" style={{ background: ST[e.status]?.[1] }}>{ST[e.status]?.[0]}</small> {media && <small className="es-st es-kind">{KINDS[e.kind][1]} {KINDS[e.kind][0]}</small>}</h2>
      <Preview e={{ ...e, anim }} />
      {!media && (
        <div className="es-ba">
          <figure><img src={e.orig} alt="" /><figcaption>الأصل</figcaption></figure>
          <figure><AnimSticker sid={e.sid} src={e.src} size={132} anim={anim} replaced={e.replaced} /><figcaption>{RIGS[e.sid] ? '🎬 حركة مخصّصة' : 'بالحركة'}</figcaption></figure>
        </div>
      )}
      {e.status === 'trash' ? (
        <div className="es-row">
          <button type="button" className="pill-btn pill-gold" disabled={busy} onClick={() => call('trash', { sids: [e.sid], restore: true }, '↩️ رجع من السلة')}>↩️ استرجاع</button>
          {e.sid >= 1000 && <button type="button" className="pill-btn es-danger" disabled={busy} onClick={() => setAsk(true)}>❌ حذف نهائي</button>}
        </div>
      ) : (
        <>
          <p className="rename-lbl">الحالة</p>
          <div className="es-row">
            {['published', 'hidden', 'draft'].map((k) => <button key={k} type="button" disabled={busy} className={`pill-btn ${e.status === k ? 'pill-gold' : ''}`} onClick={() => call('update', { sid: e.sid, status: k }, `✅ ${ST[k][0]}`)}>{k === 'published' ? '✅ نشر' : k === 'hidden' ? '🙈 إخفاء' : '📝 مسودة'}</button>)}
            <button type="button" className="pill-btn es-danger" disabled={busy} onClick={() => call('trash', { sids: [e.sid] }, '🗑 اتنقل للسلة — تقدر ترجّعه من تاب السلة', true)}>🗑 حذف</button>
          </div>
        </>
      )}
      <p className="rename-lbl">الاسم والبحث</p>
      <div className="es-form">
        <label><span>الاسم بالعربي</span><input className="input" value={name} maxLength={60} onChange={(ev) => setName(ev.target.value)} placeholder="فرعون بيحب" /></label>
        <label><span>الاسم بالإنجليزي</span><input className="input" dir="ltr" value={nameEn} maxLength={60} onChange={(ev) => setNameEn(ev.target.value)} placeholder="Pharaoh love" /></label>
        <label><span>الاختصار</span><input className="input" value={short} maxLength={40} onChange={(ev) => setShort(ev.target.value)} placeholder=":فرعون_بيحب:" /></label>
        <label><span>الباقة</span><select className="input" value={pk} onChange={(ev) => setPk(ev.target.value)}><option value="">—</option>{packs.map((p) => <option key={p.k} value={p.k}>{p.emo || '📦'} {p.name}</option>)}</select></label>
        <label className="wide"><span>كلمات البحث (عربي / إنجليزي / فرانكو — افصل بفاصلة)</span><textarea className="input" rows={2} value={kw} onChange={(ev) => setKw(ev.target.value)} placeholder="بحبك، love، ba7ebak" /></label>
      </div>
      <p className="rename-lbl">التصنيفات</p>
      <div className="es-row es-wrap">
        {CATEGORIES.map(([k, t, ic]) => <button key={k} type="button" className={`es-chip ${cats.includes(k) ? 'on' : ''}`} onClick={() => setCats((c) => (c.includes(k) ? c.filter((x) => x !== k) : [...c, k].slice(0, 6)))}>{ic} {t}</button>)}
      </div>
      {media ? (
        (e.kind === 'sound' || (e.kind === 'video' && !e.anim?.mute)) && (
          <label className="psong-start"><span>🔊 مستوى الصوت ×{gain.toFixed(2)} (اتظبط لوحده وقت الرفع)</span><input type="range" min="0.1" max="1" step="0.05" value={gain} onChange={(ev) => setGain(Number(ev.target.value))} /></label>
        )
      ) : (
        <>
          <p className="rename-lbl">الحركة والمؤثرات</p>
          <label className="gs-anon"><input type="checkbox" checked={off} onChange={(ev) => setOff(ev.target.checked)} /> ⏸ من غير حركة</label>
          <div className="es-row es-wrap">
            {FX.map(([k, t]) => <button key={k} type="button" className={`es-chip ${fx.includes(k) ? 'on' : ''}`} onClick={() => setFx((f) => (f.includes(k) ? f.filter((x) => x !== k) : [...f, k]))}>{t}</button>)}
          </div>
          <label className="psong-start"><span>السرعة ×{speed}</span><input type="range" min="0.5" max="2" step="0.1" value={speed} onChange={(ev) => setSpeed(Number(ev.target.value))} /></label>
        </>
      )}
      <div className="es-row es-save">
        <button type="button" className="btn-primary" disabled={busy} onClick={save}>💾 حفظ</button>
      </div>
      <p className="rename-lbl">الملفات</p>
      <div className="es-row es-wrap">
        <button type="button" className="pill-btn" disabled={busy} onClick={() => fileRef.current?.click()}>🔁 {media ? 'استبدال صورة الغلاف' : 'استبدال الصورة (بيتشال الخلفية لوحده)'}</button>
        {e.kind === 'sound' && <button type="button" className="pill-btn" disabled={busy} onClick={() => audRef.current?.click()}>🔁 استبدال الصوت</button>}
        {e.builtin && e.replaced && <button type="button" className="pill-btn" disabled={busy} onClick={() => call('restore', { sid: e.sid }, '↩️ رجع للأصل')}>↩️ رجوع للأصل</button>}
      </div>
      <input ref={fileRef} type="file" accept="image/*" hidden onChange={(ev) => { const f = ev.target.files?.[0]; ev.target.value = ''; replace(f) }} />
      <input ref={audRef} type="file" accept="audio/*" hidden onChange={(ev) => { const f = ev.target.files?.[0]; ev.target.value = ''; replaceAudio(f) }} />
      <small className="v-bgby">الرقم (#{e.sid}) مش بيتغيّر أبدًا علشان الرسايل القديمة تفضل تظهر.</small>
      {ask && <Confirm text={`حذف نهائي لـ #${e.sid}؟ الملف هيتمسح ومش هيرجع، والرسايل القديمة اللي فيها الإيموشن ده هتظهر فاضية.`} yes="❌ احذف نهائي" onNo={() => setAsk(false)} onYes={() => { setAsk(false); call('purge', { sids: [e.sid] }, '❌ اتحذف نهائي', true) }} />}
    </Sheet>
  )
}

function Confirm({ text, yes, onYes, onNo }) {
  return (
    <div className="es-confirm" role="alertdialog" aria-modal="true">
      <div className="es-confirm-box">
        <p>{text}</p>
        <div className="es-row"><button type="button" className="pill-btn es-danger" onClick={onYes}>{yes}</button><button type="button" className="pill-btn" onClick={onNo}>إلغاء</button></div>
      </div>
    </div>
  )
}

function PackPick({ packs, value, onChange, allowNone = true }) {
  return (
    <select className="input" value={value} onChange={(ev) => onChange(ev.target.value)}>
      {allowNone && <option value="">بدون باقة (جديد)</option>}
      {packs.map((p) => <option key={p.k} value={p.k}>{p.emo || '📦'} {p.name}</option>)}
    </select>
  )
}

// 📥 رفع صور (واحدة أو شيت) + فحص جودة + مقارنة بستايل الباقة
function Upload({ onClose, showToast, packs, cat }) {
  const [items, setItems] = useState([])
  const [sheet, setSheet] = useState(true)
  const [tol, setTol] = useState(34)
  const [cats, setCats] = useState([])
  const [pk, setPk] = useState('')
  const [busy, setBusy] = useState('')
  const [packRgb, setPackRgb] = useState(null)
  const files = useRef([])
  useEffect(() => {
    setPackRgb(null)
    const src = [...cat.values()].filter((e) => e.pk === pk && e.status === 'published').slice(0, 18)
    if (!pk || src.length < 4) return
    let live = true
    Promise.all(src.map((e) => colorOf(e.src).catch(() => null))).then((l) => {
      const ok = l.filter(Boolean); if (!live || !ok.length) return
      setPackRgb([0, 1, 2].map((i) => ok.reduce((s, c) => s + c[i], 0) / ok.length))
    })
    return () => { live = false }
  }, [pk, cat])
  const run = async (fl) => {
    files.current = fl
    setBusy('بيقص ويشيل الخلفية ويفحص الجودة...'); setItems([])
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
        const fd = new FormData(); pick.slice(i, i + 40).forEach((x, k) => fd.append('files', x.blob, `e${i + k}.webp`)); fd.append('cats', JSON.stringify(cats)); fd.append('pk', pk)
        await api('upload', fd)
      }
      await reloadEmojis(); showToast(`📥 اترفع ${ar(pick.length)} إيموشن كمسودات — راجعهم وانشرهم`); onClose()
    } catch (er) { showToast(errMsg(er)); setBusy('') }
  }
  const warnsOf = (x) => [...x.qc.warn, ...(packRgb && colorDist(packRgb, x.qc.rgb) > 95 ? ['ألوانه بعيدة عن ستايل الباقة'] : [])]
  const bad = items.filter((x) => x.on && warnsOf(x).length).length
  return (
    <Sheet onClose={onClose}>
      <span className="grabber" aria-hidden="true" />
      <h2 className="sheet-title">📥 رفع صور إيموشنات</h2>
      <p className="sheet-sub">صورة واحدة أو مجموعة (حتى 120). الخلفية بتتشال والقص والتحويل لـ WebP بيحصل هنا على الجهاز — من غير أي خدمة برّه.</p>
      <label className="gs-anon"><input type="checkbox" checked={sheet} onChange={(e) => setSheet(e.target.checked)} /> 🧩 الصورة شيت فيه كذا إيموشن (قسّمها)</label>
      <label className="psong-start"><span>حساسية شيل الخلفية: {ar(tol)}</span><input type="range" min="12" max="70" value={tol} onChange={(e) => setTol(Number(e.target.value))} onPointerUp={() => files.current.length && run(files.current)} /></label>
      <label className="es-lbl">الباقة <PackPick packs={packs} value={pk} onChange={setPk} /></label>
      <label className="photo-add psong-add">{busy || '＋ اختار الصور'}<input type="file" accept="image/*" multiple className="file-hidden" disabled={!!busy} onChange={(e) => { const f = [...(e.target.files || [])].slice(0, 120); e.target.value = ''; if (f.length) run(f) }} /></label>
      {items.length > 0 && (
        <>
          <p className="rename-lbl">طلع {ar(items.length)} — دوس على أي واحد تشيله {bad > 0 && <b className="es-warn-n">⚠️ {ar(bad)} محتاجين نظرة</b>}</p>
          <div className="es-grid">{items.map((x) => { const w = warnsOf(x); return (
            <button key={x.k} type="button" className={`es-cell ${x.on ? '' : 'off'} ${w.length ? 'qc-warn' : 'qc-ok'}`} title={w.join('\n') || 'تمام'} onClick={() => setItems((l) => l.map((y) => (y.k === x.k ? { ...y, on: !y.on } : y)))}>
              <img src={x.url} alt="" /><i className="es-qc">{w.length ? '⚠️' : '✅'}</i>{w.length > 0 && <small className="es-qc-t">{w[0]}</small>}
            </button>) })}</div>
          <p className="rename-lbl">تصنيف للكل (اختياري)</p>
          <div className="es-row es-wrap">{CATEGORIES.map(([k, t, ic]) => <button key={k} type="button" className={`es-chip ${cats.includes(k) ? 'on' : ''}`} onClick={() => setCats((c) => (c.includes(k) ? c.filter((y) => y !== k) : [...c, k]))}>{ic} {t}</button>)}</div>
          <button type="button" className="btn-primary" disabled={!!busy} onClick={send}>{busy || `📥 ارفع ${ar(items.filter((x) => x.on).length)} كمسودات`}</button>
        </>
      )}
    </Sheet>
  )
}

// 🔊 قراءة الصوت: المدة + مستوى الصوت (RMS) → معامل يخلي كل الإيموشنات بنفس العلو تقريبًا
async function audioInfo(file, t0 = 0, t1 = 0) {
  const Ctx = window.AudioContext || window.webkitAudioContext
  const ctx = new Ctx()
  try {
    const buf = await ctx.decodeAudioData(await file.arrayBuffer())
    const ch = buf.getChannelData(0), sr = buf.sampleRate
    const a = Math.floor(t0 * sr), b = t1 > t0 ? Math.min(ch.length, Math.floor(t1 * sr)) : ch.length
    let sum = 0, peak = 0
    for (let i = a; i < b; i++) { sum += ch[i] * ch[i]; peak = Math.max(peak, Math.abs(ch[i])) }
    const rms = Math.sqrt(sum / Math.max(1, b - a))
    // الهدف ~ -20dB RMS، من غير ما الذروة تقطع
    const gain = rms > 0 ? Math.min(1, 0.1 / rms, 0.98 / Math.max(peak, 0.01)) : 1
    return { dur: buf.duration, gain: Math.round(Math.max(0.1, gain) * 100) / 100, wave: wave(ch, 60) }
  } finally { ctx.close?.() }
}
function wave(ch, n) { const s = Math.floor(ch.length / n), out = []; for (let i = 0; i < n; i++) { let m = 0; for (let j = i * s; j < (i + 1) * s; j += 32) m = Math.max(m, Math.abs(ch[j] || 0)); out.push(m) } return out }

// 🎞🔊🎬 رفع إيموشن متحرك / بصوت / فيديو
function MediaUpload({ onClose, showToast, packs }) {
  const [kind, setKind] = useState('sound')
  const [img, setImg] = useState(null) // { blob, url }
  const [med, setMed] = useState(null) // { file, url, dur, type }
  const [aud, setAud] = useState(null) // { file, url, dur, gain, wave }
  const [t0, setT0] = useState(0)
  const [t1, setT1] = useState(0)
  const [chroma, setChroma] = useState(false)
  const [key, setKey] = useState(null)
  const [mute, setMute] = useState(false)
  const [name, setName] = useState('')
  const [pk, setPk] = useState('')
  const [busy, setBusy] = useState('')
  const vRef = useRef(null)
  const reset = (k) => { setKind(k); setMed(null); setAud(null); setT0(0); setT1(0); setChroma(false); setKey(null) }
  const dur = kind === 'sound' ? aud?.dur || 0 : med?.dur || 0
  const len = (t1 > t0 ? t1 : dur) - t0
  const tooLong = dur > 0 && len > MAXDUR[kind] + 0.25
  const pickImg = async (f) => { setBusy('بيجهّز الصورة...'); try { const [x] = await processFile(f, { sheet: false }); setImg(x || null); if (!x) showToast('مقدرناش نقرا الصورة') } catch { showToast('مقدرناش نقرا الصورة') } setBusy('') }
  const pickAud = async (f) => {
    if (f.size > 1024 * 1024) return showToast('الصوت أكبر من 1 ميجا')
    setBusy('بيقرا الصوت...')
    try { const i = await audioInfo(f); setAud({ file: f, url: URL.createObjectURL(f), ...i }); setT0(0); setT1(i.dur > MAXDUR.sound ? MAXDUR.sound : 0) } catch { showToast('مقدرناش نقرا الصوت') }
    setBusy('')
  }
  const pickMed = async (f) => {
    const limit = 3 * 1024 * 1024
    if (f.size > limit) return showToast('الملف أكبر من 3 ميجا — صغّره الأول')
    const url = URL.createObjectURL(f)
    if (/^image\//.test(f.type)) { setMed({ file: f, url, dur: 0, type: 'img' }); if (!img) { const [x] = await processFile(f, { sheet: false }).catch(() => []); if (x) setImg(x) } return }
    setBusy('بيقرا الفيديو...')
    const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url
    try {
      await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = no; setTimeout(no, 15000) })
      const d = v.duration || 0
      const k = await detectKey(v).catch(() => null)
      setMed({ file: f, url, dur: d, type: 'video', w: v.videoWidth, h: v.videoHeight })
      setT0(0); setT1(d > MAXDUR[kind] ? MAXDUR[kind] : 0)
      setChroma(!!k); setKey(k)
      // صورة الغلاف من الفيديو نفسه
      let blob = null
      if (k) blob = await posterOf(v, { ...DEF_CFG, key: k }, 0.4).catch(() => null)
      else { const c = await videoPoster(v, d * 0.4).catch(() => null); if (c) blob = await squareWebp(c) }
      if (blob) setImg({ blob, url: URL.createObjectURL(blob) })
    } catch { showToast('مقدرناش نقرا الفيديو — جرّب MP4 أو WebM') }
    setBusy('')
  }
  const send = async () => {
    if (!img) return showToast('ناقص صورة الغلاف')
    if (kind === 'sound' && !aud) return showToast('ناقص الصوت')
    if (kind !== 'sound' && !med) return showToast('ناقص ملف الحركة/الفيديو')
    if (tooLong) return showToast(`قصّه لـ ${MAXDUR[kind]} ثواني أو أقل`)
    setBusy('بيترفع...')
    try {
      let gain = 1
      if (kind === 'sound') gain = (await audioInfo(aud.file, t0, t1).catch(() => aud)).gain
      const anim = { t0, t1: t1 > t0 ? t1 : 0, gain, ...(kind === 'video' ? { chroma, ...(key ? { key, auto: true } : {}), mute } : {}) }
      const fd = new FormData()
      fd.append('kind', kind); fd.append('file', img.blob, 'poster.webp'); fd.append('dur', String(Math.max(0, len) || dur))
      if (med) fd.append('media', med.file); if (aud) fd.append('audio', aud.file)
      fd.append('anim', JSON.stringify(anim)); fd.append('name', name); fd.append('pk', pk)
      const r = await api('media', fd)
      await reloadEmojis(); showToast(`📥 اترفع #${r.sid} كمسودة — افتحه وانشره`); onClose()
    } catch (er) { showToast(errMsg(er)); setBusy('') }
  }
  // معاينة الفيديو/الصوت بالقص
  useEffect(() => {
    const v = vRef.current; if (!v) return
    const f = () => { if (t1 > t0 && v.currentTime >= t1) v.currentTime = t0 }
    v.addEventListener('timeupdate', f); try { v.currentTime = t0 } catch { /* */ }
    return () => v.removeEventListener('timeupdate', f)
  }, [t0, t1, med, aud])
  const fake = img && { sid: 0, kind, src: img.url, media: med?.url || '', audio: aud?.url || '', anim: { t0, t1, gain: aud?.gain || 1, chroma, key, mute }, cats: [] }
  return (
    <Sheet onClose={onClose}>
      <span className="grabber" aria-hidden="true" />
      <h2 className="sheet-title">🎬 رفع إيموشن متحرك / بصوت / فيديو</h2>
      <div className="sec-bar es-tabs">
        {['sound', 'anim', 'video'].map((k) => <button key={k} type="button" className={`sec-btn ${kind === k ? 'on' : ''}`} onClick={() => reset(k)}>{KINDS[k][1]} {KINDS[k][0]}</button>)}
      </div>
      <p className="sheet-sub">
        {kind === 'sound' && 'صورة (أو صورة متحركة) + صوت قصير لحد 3 ثواني. الصوت بيتظبط لوحده على مستوى موحّد. MP3 / WAV / M4A / OGG حتى 1 ميجا.'}
        {kind === 'anim' && 'حركة لحد 3 ثواني بتلف من غير صوت: WebP أو GIF متحرك، أو WebM شفاف، حتى 3 ميجا.'}
        {kind === 'video' && 'فيديو لحد 5 ثواني: MP4 بخلفية خضرا ساده (بتتشال لوحدها) أو WebM شفاف، بصوت أو من غير، حتى 3 ميجا.'}
        {' '}لازم الملفات تكون بتاعتك أو من حقك تستخدمها.
      </p>
      <div className="es-up-row">
        {kind === 'sound' && <label className="photo-add psong-add">{aud ? `🔊 ${aud.file.name}` : '＋ ملف الصوت'}<input type="file" accept="audio/*" className="file-hidden" disabled={!!busy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) pickAud(f) }} /></label>}
        {kind !== 'sound' && <label className="photo-add psong-add">{med ? `🎞 ${med.file.name}` : kind === 'video' ? '＋ ملف الفيديو' : '＋ ملف الحركة'}<input type="file" accept={kind === 'video' ? 'video/mp4,video/webm' : 'image/webp,image/gif,video/webm'} className="file-hidden" disabled={!!busy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) pickMed(f) }} /></label>}
        <label className="photo-add psong-add">{img ? '🖼 غيّر صورة الغلاف' : '＋ صورة الغلاف'}<input type="file" accept="image/*" className="file-hidden" disabled={!!busy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) pickImg(f) }} /></label>
      </div>
      {busy && <p className="rename-lbl">{busy}</p>}
      {dur > 0 && (
        <div className="es-trim">
          <p className="rename-lbl">✂️ القص: من {t0.toFixed(1)} لـ {(t1 > t0 ? t1 : dur).toFixed(1)} ثانية ({len.toFixed(1)} من {MAXDUR[kind]}) {tooLong && <b className="es-warn-n">أطول من المسموح</b>}</p>
          {aud?.wave && kind === 'sound' && <div className="es-wave">{aud.wave.map((h, i) => { const at = (i / aud.wave.length) * dur; return <i key={i} className={at >= t0 && at <= (t1 > t0 ? t1 : dur) ? 'on' : ''} style={{ height: `${Math.max(6, h * 100)}%` }} /> })}</div>}
          <label className="psong-start"><span>البداية</span><input type="range" min="0" max={Math.max(0, dur - 0.3)} step="0.05" value={t0} onChange={(e) => { const v = Number(e.target.value); setT0(v); if (t1 && t1 < v + 0.3) setT1(Math.min(dur, v + 0.3)) }} /></label>
          <label className="psong-start"><span>النهاية</span><input type="range" min={t0 + 0.3} max={dur} step="0.05" value={t1 > t0 ? t1 : dur} onChange={(e) => setT1(Number(e.target.value) >= dur - 0.02 ? 0 : Number(e.target.value))} /></label>
          {kind === 'sound' && aud && <audio ref={vRef} src={aud.url} controls className="es-audio" />}
          {kind !== 'sound' && med?.type === 'video' && !chroma && <video ref={vRef} src={med.url} controls muted={mute} playsInline className="es-vprev" />}
        </div>
      )}
      {kind === 'video' && med?.type === 'video' && (
        <div className="es-row es-wrap">
          <label className="gs-anon"><input type="checkbox" checked={chroma} onChange={(e) => setChroma(e.target.checked)} /> 🟩 شيل الخلفية الخضرا {key ? '(اتلقت لوحدها)' : ''}</label>
          <label className="gs-anon"><input type="checkbox" checked={mute} onChange={(e) => setMute(e.target.checked)} /> 🔇 من غير صوت</label>
        </div>
      )}
      <div className="es-form">
        <label><span>الاسم</span><input className="input" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="ضحكة فرعون" /></label>
        <label><span>الباقة</span><PackPick packs={packs} value={pk} onChange={setPk} /></label>
      </div>
      {fake && <><p className="rename-lbl">👁 المعاينة (دوس عليه يشتغل)</p><Preview e={fake} /></>}
      <button type="button" className="btn-primary" disabled={!!busy || !img || tooLong} onClick={send}>{busy || '📥 ارفع كمسودة'}</button>
    </Sheet>
  )
}

// 🗂 الباقات: اسم + إنجليزي + أيقونة (رقم إيموشن أو إيموشن عادي) + ترتيب + إخفاء + باقة جديدة
function Packs({ onClose, showToast, packs, cat }) {
  const [list, setList] = useState(() => packs.map((p) => ({ k: p.k, name: p.name, nameEn: p.nameEn || '', icon: p.icon || 0, emo: p.emo || '', off: !!p.off })))
  const [cd, setCd] = useState(emojiCfg().soundCd ?? 0)
  const [busy, setBusy] = useState(false)
  const count = (k) => [...cat.values()].filter((e) => e.pk === k && e.status !== 'trash').length
  const set = (i, o) => setList((l) => l.map((p, j) => (j === i ? { ...p, ...o } : p)))
  const move = (i, d) => setList((l) => { const n = [...l]; const j = i + d; if (j < 0 || j >= n.length) return l; [n[i], n[j]] = [n[j], n[i]]; return n })
  const add = () => setList((l) => [...l, { k: `pk${Date.now().toString(36)}`, name: 'باقة جديدة', nameEn: '', icon: 0, emo: '📦', off: false, fresh: true }])
  const save = async () => {
    setBusy(true)
    try { await api('cfg', { packs: list, soundCd: cd }); await reloadEmojis(); showToast('💾 الباقات اتحفظت'); onClose() } catch (er) { showToast(errMsg(er)) }
    setBusy(false)
  }
  return (
    <Sheet onClose={onClose}>
      <span className="grabber" aria-hidden="true" />
      <h2 className="sheet-title">🗂 الباقات</h2>
      <p className="sheet-sub">كل باقة بتظهر كتاب في لوحة الإيموشنات عند الأعضاء بنفس الترتيب ده. الباقة المخفية مابتظهرش (والإيموشنات اللي فيها بتفضل موجودة).</p>
      <div className="es-packs">
        {list.map((p, i) => (
          <div key={p.k} className={`es-pack ${p.off ? 'off' : ''}`}>
            <span className="es-pack-ic">{p.icon && cat.get(p.icon) ? <img src={cat.get(p.icon).src} alt="" /> : p.emo || '📦'}</span>
            <input className="input" value={p.name} maxLength={24} onChange={(e) => set(i, { name: e.target.value })} aria-label="اسم الباقة" />
            <input className="input" dir="ltr" value={p.nameEn} maxLength={24} placeholder="English" onChange={(e) => set(i, { nameEn: e.target.value })} aria-label="الاسم بالإنجليزي" />
            <input className="input es-pack-num" inputMode="numeric" value={p.icon || ''} placeholder="# أيقونة" onChange={(e) => set(i, { icon: parseInt(e.target.value, 10) || 0 })} aria-label="رقم الإيموشن اللي يبقى أيقونة" />
            <input className="input es-pack-num" value={p.emo} maxLength={4} placeholder="😀" onChange={(e) => set(i, { emo: e.target.value })} aria-label="أيقونة إيموجي" />
            <small>{ar(count(p.k))}</small>
            <button type="button" className="pill-btn" onClick={() => move(i, -1)} aria-label="لفوق">▲</button>
            <button type="button" className="pill-btn" onClick={() => move(i, 1)} aria-label="لتحت">▼</button>
            <button type="button" className={`pill-btn ${p.off ? '' : 'pill-gold'}`} onClick={() => set(i, { off: !p.off })}>{p.off ? '🙈 مخفية' : '👁 ظاهرة'}</button>
            {p.fresh && <button type="button" className="pill-btn es-danger" onClick={() => setList((l) => l.filter((_, j) => j !== i))}>✕</button>}
          </div>
        ))}
      </div>
      <button type="button" className="pill-btn" onClick={add}>＋ باقة جديدة</button>
      <label className="psong-start"><span>⏳ أقل مدة بين كل إيموشن صوتي والتاني للعضو في الغرفة: {cd ? `${ar(cd)} ثانية` : 'من غير انتظار'}</span><input type="range" min="0" max="60" value={cd} onChange={(e) => setCd(Number(e.target.value))} /></label>
      <button type="button" className="btn-primary" disabled={busy} onClick={save}>💾 حفظ الباقات</button>
    </Sheet>
  )
}

// 📊 الإحصائيات: الأكتر استخدام النهارده/الأسبوع + المنشور اللي محدش استخدمه ٣٠ يوم
function Stats({ cat, stats, onOpen, onSelect }) {
  if (!stats) return <p className="empty">بيحمّل...</p>
  const pub = [...cat.values()].filter((e) => e.status === 'published')
  const top = (i) => pub.filter((e) => stats[e.sid]?.[i] > 0).sort((a, b) => stats[b.sid][i] - stats[a.sid][i]).slice(0, 12)
  const unused = pub.filter((e) => !(stats[e.sid]?.[2] > 0))
  const total = (i) => Object.values(stats).reduce((s, x) => s + (x[i] || 0), 0)
  const Row = ({ list, i }) => (
    <div className="es-top">{list.map((e, n) => <button key={e.sid} type="button" onClick={() => onOpen(e.sid)}><b>{ar(n + 1)}</b><img src={e.src} alt="" /><small>{ar(stats[e.sid][i])}×</small></button>)}{!list.length && <p className="empty">لسه مفيش</p>}</div>
  )
  return (
    <div className="es-stats">
      <div className="es-kpis">
        <div><b>{ar(total(0))}</b><small>استخدام النهارده</small></div>
        <div><b>{ar(total(1))}</b><small>آخر ٧ أيام</small></div>
        <div><b>{ar(total(2))}</b><small>آخر ٣٠ يوم</small></div>
        <div><b>{ar(unused.length)}</b><small>منشور ومحدش استخدمه ٣٠ يوم</small></div>
      </div>
      <h3>🔥 الأكتر النهارده</h3><Row list={top(0)} i={0} />
      <h3>📈 الأكتر في الأسبوع</h3><Row list={top(1)} i={1} />
      <h3>💤 محدش استخدمها آخر ٣٠ يوم ({ar(unused.length)})</h3>
      <small className="v-bgby">العدّ بدأ من يوم ما الميزة نزلت. الأحسن تخفيها مش تحذفها — دوس «حدد الكل» وبعدين «إخفاء».</small>
      {unused.length > 0 && <button type="button" className="pill-btn" onClick={() => onSelect(unused.map((e) => e.sid))}>☑️ حدد الكل ({ar(unused.length)})</button>}
      <div className="es-grid">{unused.slice(0, 120).map((e) => <button key={e.sid} type="button" className="es-cell" onClick={() => onOpen(e.sid)}><img src={e.src} alt="" loading="lazy" /><small>#{e.sid}</small></button>)}</div>
    </div>
  )
}

export default function EmojiStudio({ showToast }) {
  const cat = useEmojis()
  const packs = usePacks()
  const [tab, setTab] = useState('all')
  const [pk, setPk] = useState('')
  const [kind, setKind] = useState('')
  const [cf, setCf] = useState('')
  const [q, setQ] = useState('')
  const [sort, setSort] = useState('sid')
  const [edit, setEdit] = useState(null)
  const [up, setUp] = useState('')
  const [sel, setSel] = useState(() => new Set())
  const [selMode, setSelMode] = useState(false)
  const [stats, setStats] = useState(null)
  const [ask, setAsk] = useState(null)
  const [busy, setBusy] = useState(false)
  const [order, setOrder] = useState(null) // ترتيب مؤقت وقت السحب
  const drag = useRef(null)
  useEffect(() => { adminMode(true); return () => adminMode(false) }, [])
  const loadStats = () => api('stats').then((j) => setStats(j.stats)).catch(() => setStats({}))
  useEffect(() => { loadStats() }, [])
  const used = (e) => stats?.[e.sid]?.[2] || 0
  const list = useMemo(() => {
    let l = [...cat.values()]
    l = tab === 'trash' ? l.filter((e) => e.status === 'trash') : l.filter((e) => e.status !== 'trash')
    if (tab === 'drafts') l = l.filter((e) => e.status !== 'published')
    if (tab === 'weak') l = l.filter((e) => e.weak)
    if (pk) l = l.filter((e) => e.pk === pk)
    if (kind) l = l.filter((e) => (e.kind || 'static') === kind)
    if (cf) l = l.filter((e) => e.cats.includes(cf))
    if (q.trim()) l = l.filter((e) => matches(e, q))
    if (sort === 'ord') l.sort(byOrder)
    else if (sort === 'new') l.sort((a, b) => b.sid - a.sid)
    else if (sort === 'used') l.sort((a, b) => used(b) - used(a) || a.sid - b.sid)
    else l.sort((a, b) => a.sid - b.sid)
    return l
  }, [cat, tab, pk, kind, cf, q, sort, stats]) // eslint-disable-line react-hooks/exhaustive-deps
  const shown = order ? order.map((s) => cat.get(s)).filter(Boolean) : list
  const cur = edit && cat.get(edit)
  const canDrag = !!pk && sort === 'ord' && !q.trim() && !cf && !kind && tab === 'all' && !selMode
  const toggle = (sid) => setSel((s) => { const n = new Set(s); if (n.has(sid)) n.delete(sid); else n.add(sid); return n })
  const clear = () => { setSel(new Set()); setSelMode(false) }
  const bulk = async (path, body, ok) => {
    const sids = [...sel]; if (!sids.length) return
    setBusy(true)
    try { const r = await api(path, { sids, ...body }); await reloadEmojis(); showToast(`${ok} (${ar(r?.n ?? sids.length)})`); clear() } catch (er) { showToast(errMsg(er)) }
    setBusy(false)
  }
  const onDrop = async () => {
    const o = order; drag.current = null
    if (!o) return
    try { await api('order', { sids: o }); await reloadEmojis(); showToast('↕️ الترتيب اتحفظ') } catch (er) { showToast(errMsg(er)) }
    setOrder(null)
  }
  const dragOver = (sid) => {
    const from = drag.current; if (!from || from === sid) return
    const base = order || list.map((e) => e.sid)
    const n = base.filter((x) => x !== from); n.splice(n.indexOf(sid), 0, from); setOrder(n)
  }
  const selSids = [...sel]
  const selHasNew = selSids.some((s) => s >= 1000)
  const trashN = [...cat.values()].filter((e) => e.status === 'trash').length
  const cell = (e) => (
    <button key={e.sid} type="button" className={`es-cell st-${e.status} ${sel.has(e.sid) ? 'sel' : ''} ${canDrag ? 'drag' : ''}`}
      draggable={canDrag} onDragStart={() => { drag.current = e.sid }} onDragOver={(ev) => { if (canDrag) { ev.preventDefault(); dragOver(e.sid) } }} onDrop={(ev) => { ev.preventDefault(); onDrop() }} onDragEnd={() => { if (drag.current) onDrop() }}
      onClick={() => (selMode ? toggle(e.sid) : setEdit(e.sid))}
      onContextMenu={(ev) => { ev.preventDefault(); setSelMode(true); toggle(e.sid) }}>
      <img src={e.src} alt="" loading="lazy" draggable="false" />
      <small>#{e.sid}{e.name ? ` · ${e.name}` : ''}</small>
      {e.kind && e.kind !== 'static' ? <i className="es-anim">{KINDS[e.kind][1]}</i> : (RIGS[e.sid] || e.anim?.fx?.length) && <i className="es-anim">🎬</i>}
      {e.status !== 'published' && <i className="es-flag" style={{ background: ST[e.status]?.[1] }}>{ST[e.status]?.[0]}</i>}
      {sort === 'used' && stats && <i className="es-uses">{ar(used(e))}×</i>}
      {selMode && <i className="es-check">{sel.has(e.sid) ? '☑' : '☐'}</i>}
    </button>
  )
  return (
    <div className="es">
      <div className="es-head">
        <b>🗿 KEMET EMOJI STUDIO</b><small>{ar(cat.size - trashN)} إيموشن</small>
        <span className="es-head-btns">
          <button type="button" className="pill-btn" onClick={() => setUp('packs')}>🗂 الباقات</button>
          <button type="button" className="pill-btn" onClick={() => setUp('media')}>🎬 متحرك / صوت / فيديو</button>
          <button type="button" className="pill-btn pill-gold" onClick={() => setUp('img')}>📥 رفع صور</button>
        </span>
      </div>
      <div className="sec-bar es-tabs">
        {[['all', 'الكل'], ['stats', '📊 إحصائيات'], ['demos', '🎬 نماذج الحركة'], ['similar', '👯 متشابهات'], ['drafts', '📝 مسودات/مخفي'], ['weak', '⚠️ محتاج مراجعة'], ['trash', `🗑 السلة${trashN ? ` (${ar(trashN)})` : ''}`]].map(([k, t]) => <button key={k} type="button" className={`sec-btn ${tab === k ? 'on' : ''}`} onClick={() => { setTab(k); clear(); if (k === 'stats') loadStats() }}>{t}</button>)}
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
      ) : tab === 'stats' ? (
        <Stats cat={cat} stats={stats} onOpen={setEdit} onSelect={(sids) => { setTab('all'); setSel(new Set(sids)); setSelMode(true) }} />
      ) : (
        <>
          <div className="es-filters">
            <input className="input" placeholder="🔎 اسم، كلمة، اختصار، أو رقم" value={q} onChange={(e) => setQ(e.target.value)} />
            <select className="input" value={pk} onChange={(e) => { setPk(e.target.value); setOrder(null) }} aria-label="الباقة">
              <option value="">كل الباقات</option>{packs.map((p) => <option key={p.k} value={p.k}>{p.emo || '📦'} {p.name}{p.off ? ' (مخفية)' : ''}</option>)}
            </select>
            <select className="input" value={kind} onChange={(e) => setKind(e.target.value)} aria-label="النوع">
              <option value="">كل الأنواع</option>{Object.entries(KINDS).map(([k, [t, ic]]) => <option key={k} value={k}>{ic} {t}</option>)}
            </select>
            <select className="input" value={sort} onChange={(e) => { setSort(e.target.value); setOrder(null) }} aria-label="الترتيب">
              <option value="sid">بالرقم</option><option value="ord">↕️ ترتيب الباقة (بالسحب)</option><option value="new">🆕 الأحدث</option><option value="used">🔥 الأكتر استخدام</option>
            </select>
          </div>
          <div className="es-row es-wrap es-cats">
            <button type="button" className={`es-chip ${!cf ? 'on' : ''}`} onClick={() => setCf('')}>الكل</button>
            {CATEGORIES.map(([k, t, ic]) => <button key={k} type="button" className={`es-chip ${cf === k ? 'on' : ''}`} onClick={() => setCf(k)}>{ic} {t}</button>)}
          </div>
          <div className="es-selbar">
            <button type="button" className={`pill-btn ${selMode ? 'pill-gold' : ''}`} onClick={() => (selMode ? clear() : setSelMode(true))}>{selMode ? '✕ إلغاء التحديد' : '☑️ تحديد'}</button>
            {selMode && <button type="button" className="pill-btn" onClick={() => setSel(new Set(shown.map((e) => e.sid)))}>حدد الكل ({ar(shown.length)})</button>}
            {sort === 'ord' && !pk && <small className="v-bgby">اختار باقة علشان ترتّبها بالسحب</small>}
            {canDrag && <small className="v-bgby">↕️ اسحب أي إيموشن وحطه في مكانه الجديد</small>}
            {tab === 'trash' && !selMode && <small className="v-bgby">المحذوف بيختفي من عند الأعضاء على طول. «استرجاع» بيرجّعه، و«حذف نهائي» للإيموشنات الجديدة بس (المدمج بيفضل هنا علشان ملفه جوه الموقع).</small>}
          </div>
          <div className="es-grid">{shown.map(cell)}</div>
          {!shown.length && <p className="empty">{tab === 'trash' ? 'السلة فاضية' : 'مفيش إيموشنات بالفلتر ده'}</p>}
          {selMode && sel.size > 0 && (
            <div className="es-bulk" role="toolbar" aria-label="أوامر للمحدد">
              <b>{ar(sel.size)} محدد</b>
              {tab === 'trash' ? (
                <>
                  <button type="button" className="pill-btn pill-gold" disabled={busy} onClick={() => bulk('trash', { restore: true }, '↩️ رجعوا من السلة')}>↩️ استرجاع</button>
                  {selHasNew && <button type="button" className="pill-btn es-danger" disabled={busy} onClick={() => setAsk('purge')}>❌ حذف نهائي</button>}
                </>
              ) : (
                <>
                  <button type="button" className="pill-btn" disabled={busy} onClick={() => bulk('update', { status: 'published' }, '✅ اتنشروا')}>✅ نشر</button>
                  <button type="button" className="pill-btn" disabled={busy} onClick={() => bulk('update', { status: 'hidden' }, '🙈 اتخفوا')}>🙈 إخفاء</button>
                  <select className="input es-bulk-sel" value="" disabled={busy} onChange={(e) => e.target.value && bulk('update', { pk: e.target.value === '-' ? '' : e.target.value }, '📦 اتنقلوا')} aria-label="نقل لباقة">
                    <option value="">📦 نقل لباقة…</option>{packs.map((p) => <option key={p.k} value={p.k}>{p.emo || '📦'} {p.name}</option>)}
                  </select>
                  <select className="input es-bulk-sel" value="" disabled={busy} onChange={(e) => e.target.value && bulk('update', { addCats: [e.target.value] }, '🏷 اتصنفوا')} aria-label="إضافة تصنيف">
                    <option value="">🏷 إضافة تصنيف…</option>{CATEGORIES.map(([k, t, ic]) => <option key={k} value={k}>{ic} {t}</option>)}
                  </select>
                  <button type="button" className="pill-btn es-danger" disabled={busy} onClick={() => setAsk('trash')}>🗑 حذف ({ar(sel.size)})</button>
                </>
              )}
            </div>
          )}
        </>
      )}
      {ask === 'trash' && <Confirm text={`حذف ${ar(sel.size)} إيموشن؟ هيختفوا من عند الأعضاء على طول ويروحوا السلة، وتقدر ترجّعهم في أي وقت.`} yes={`🗑 احذف ${ar(sel.size)}`} onNo={() => setAsk(null)} onYes={() => { setAsk(null); bulk('trash', {}, '🗑 اتنقلوا للسلة') }} />}
      {ask === 'purge' && <Confirm text={`حذف نهائي لـ ${ar(selSids.filter((s) => s >= 1000).length)} إيموشن جديد؟ الملفات هتتمسح ومش هترجع، والرسايل القديمة اللي فيها هتظهر فاضية. (المدمج المحدد هيفضل في السلة)`} yes="❌ احذف نهائي" onNo={() => setAsk(null)} onYes={() => { setAsk(null); bulk('purge', {}, '❌ اتحذفوا نهائي') }} />}
      {cur && <Editor key={`${cur.sid}${cur.status}${cur.src}${cur.audio}`} e={cur} packs={packs} onClose={() => setEdit(null)} showToast={showToast} />}
      {up === 'img' && <Upload onClose={() => setUp('')} showToast={showToast} packs={packs} cat={cat} />}
      {up === 'media' && <MediaUpload onClose={() => setUp('')} showToast={showToast} packs={packs} />}
      {up === 'packs' && <Packs onClose={() => setUp('')} showToast={showToast} packs={packs} cat={cat} />}
    </div>
  )
}
