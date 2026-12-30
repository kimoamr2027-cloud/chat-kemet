// 🎉 الأدمن: بانرات المناسبات والأحداث اللي بتلف فوق صفحة الغرف
import './events.css'
import { useEffect, useState } from 'react'
import { pb } from '../pb/client.js'
import { findById } from '../memberid.js'
import { useBanners, useBannerImage, saveBanners, BANNER_COLORS } from '../party.js'
import { compressImage } from '../media.js'
import { evState, whenText } from '../events.js'
import { cvS, inC } from '../cu.js'

const HOURS = [[0, '📌 ثابت على طول'], [1, 'ساعة'], [2, 'ساعتين'], [3, '3 ساعات'], [6, '6 ساعات'], [12, '12 ساعة'], [24, 'يوم'], [72, '3 أيام'], [168, 'أسبوع'], [720, 'شهر']]
const STATE = { upcoming: '⏳ لسه', live: '🔴 شغال', done: '✅ خلص' }

const LINKS = [['', 'من غير لينك'], ['/arena', 'الميدان'], ['/agencies', 'الوكالات'], ['/events', '📅 صفحة الأحداث'], ['/honor', '🏆 لوحة الشرف'], ['/square', '🏛 حالاتي'], ['/live', '🔴 اللايف'], ['/voice/kings', '👑 الغرفة الصوتية'], ['/games', '🎲 الألعاب والمحفظة'], ['?', '🆔 غرفة بالـ ID']]
// اللينك لغرفة معينة: '?' = لسه مااختارش الغرفة
const isRoomLink = (l) => l === '?' || (/^\/voice\//.test(l || '') && l !== '/voice/kings')
const TYPES = [['general', 'عام'], ['agency', 'الوكالات'], ['room-gifts', 'هدايا الغرف'], ['couples', 'الكابل']]
const EMPTY = { title: '', sub: '', category: 'general', rules: '', prizes: '', goal: '', e: '🎉', color: 'gold', link: '', start: '', hours: 2, imgNew: '', imgOnly: false }

// 🖼 اختيار صورة البانر (بتتصغّر على الموبايل قبل الرفع)
function ImagePick({ label, disabled, onPick, showToast, className = 'pill-btn' }) {
  const [busy, setBusy] = useState(false)
  const pick = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setBusy(true)
    try { onPick((await compressImage(file, 1080, 180000)).dataUrl) } catch { showToast('الصورة دي مش نافعة، جرب صورة تانية') } finally { setBusy(false) }
  }
  return <label className={`${className} bn-pick`}>{busy ? 'بتتجهّز...' : label}<input type="file" accept="image/*" className="file-hidden" disabled={disabled || busy} onChange={pick} /></label>
}

// نفس شكل البانر اللي الأعضاء بيشوفوه
function Preview({ b }) {
  const img = useBannerImage(b)
  const bare = img && (b.imgOnly || !(b.title || b.sub))
  return (
    <div className={`bnr bnr-${b.color}${img ? ' has-img' : ''}${bare ? ' img-only' : ''}`}>
      {img ? <img className="evb-img" src={img} alt="صورة البانر" /> : <span className="bnr-e">{b.e || '🎉'}</span>}
      {!bare && <span className="bnr-t">{b.title && <b>{b.title}</b>}{b.sub && <small>{b.sub}</small>}</span>}
      {!bare && b.go && <span className="bnr-go">›</span>}
    </div>
  )
}

function LinkSelect({ value, onChange, disabled }) {
  return <select className="input" aria-label="اللينك" value={isRoomLink(value) ? '?' : value || ''} disabled={disabled} onChange={(e) => onChange(e.target.value)}>{LINKS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
}
// 🆔 اختيار الغرفة برقمها (أو اسمها)
function RoomPick({ value, onPick, disabled }) {
  const [q, setQ] = useState('')
  const [res, setRes] = useState(null)
  const [name, setName] = useState('')
  const id = value === '?' ? '' : value.slice('/voice/'.length)
  useEffect(() => {
    if (!id) { setName(''); return }
    let alive = true
    pb.collection('voice').getOne(id, { requestKey: null }).then((v) => alive && setName(`${v.name}${v.num ? ` · ID ${v.num}` : ''}`)).catch(() => alive && setName('⚠️ الغرفة دي مابقتش موجودة'))
    return () => { alive = false }
  }, [id])
  useEffect(() => {
    const t = q.trim()
    setRes(null)
    if (!t) return
    let alive = true
    const h = setTimeout(() => {
      pb.send('/api/kemet/rooms/find', { method: 'GET', query: { q: t }, requestKey: null }).then((r) => alive && setRes((r || []).filter((x) => x.kind === 'voice').slice(0, 5))).catch(() => alive && setRes([]))
    }, 300)
    return () => { alive = false; clearTimeout(h) }
  }, [q])
  return (
    <div className="bn-room">
      {id && <span className="bn-room-on">✅ بيفتح: <bdi>{name || '...'}</bdi></span>}
      <input className="input" inputMode="search" maxLength={30} disabled={disabled} value={q} onChange={(e) => setQ(e.target.value)} placeholder={id ? 'غيّر الغرفة: اكتب رقمها (ID)' : 'اكتب رقم الغرفة (ID) أو اسمها'} aria-label="رقم الغرفة" />
      {res?.length === 0 && <small className="row-sub">مفيش غرفة بالرقم أو الاسم ده</small>}
      {res?.map((x) => <button key={x.id} type="button" className="bn-room-row" disabled={disabled} onClick={() => { onPick(`/voice/${x.id}`); setQ('') }}><bdi>{x.name}</bdi><i dir="ltr">ID {x.num}</i></button>)}
    </div>
  )
}
// تغيير لينك بانر نازل: بيتحفظ لما تختار (والغرفة لما تحددها)
function LinkEdit({ b, busy, onSave }) {
  const [room, setRoom] = useState(false)
  const link = room && !isRoomLink(b.link) ? '?' : b.link || ''
  return (
    <>
      <label className="bn-link">لما العضو يدوس عليه<LinkSelect value={link} disabled={busy} onChange={(v) => { setRoom(v === '?'); if (v !== '?') onSave(v) }} /></label>
      {isRoomLink(link) && <RoomPick value={link} disabled={busy} onPick={onSave} />}
    </>
  )
}

// 📢 إعلانات وسط الغرف (بعد أول ٤ غرف)
const AD_TIMES = [[1, 'ساعة'], [6, '6 ساعات'], [12, '12 ساعة'], [24, 'يوم'], [72, '3 أيام'], [168, 'أسبوع'], [336, 'أسبوعين'], [720, 'شهر'], [0, '📌 ثابت على طول']]
const AD_SECS = [[0, 'بسحب الإيد بس'], [3, 'كل 3 ثواني'], [5, 'كل 5 ثواني'], [8, 'كل 8 ثواني'], [10, 'كل 10 ثواني'], [15, 'كل 15 ثانية']]
const adUntil = (hours) => (hours ? Date.now() + hours * 3600000 : 0)
const options = (rows) => rows.map(([v, l]) => <option key={v} value={v}>{l}</option>)
const leftText = (until) => {
  if (!until) return '📌 ثابت على طول'
  const h = Math.ceil((until - Date.now()) / 3600000)
  return h <= 0 ? '⏰ وقته خلص (مش ظاهر للأعضاء)' : h < 48 ? `⏳ باقي ${h} ساعة` : `⏳ باقي ${Math.ceil(h / 24)} يوم`
}
function AdPicture({ b }) {
  const img = useBannerImage(b)
  return <div className="bn-ad">{img ? <img src={img} alt="صورة الإعلان" /> : <span className="row-sub">صورة الإعلان هتظهر هنا</span>}</div>
}
function AdsAdmin({ ads, busy, onAdd, onChange, onRemove, showToast }) {
  const EMPTY_AD = { imgNew: '', hours: 168, secs: 0, link: '' }
  const [f, setF] = useState(EMPTY_AD)
  const add = () => {
    if (!f.imgNew) return showToast('اختار صورة الإعلان')
    if (f.link === '?') return showToast('اكتب رقم الغرفة واختارها')
    onAdd({ id: String(Date.now()), place: 'rooms', imgNew: f.imgNew, secs: f.secs, link: f.link, until: adUntil(f.hours) }, () => setF(EMPTY_AD))
  }
  return (
    <>
      <div className="card admin-card bn-form bn-photo">
        <b>📢 إعلان وسط الغرف</b>
        <small className="row-sub">بيظهر بعد أول 4 غرف، والأعضاء بيقلبوه بإيدهم. أحسن مقاس 1080×360 بالعرض.</small>
        <AdPicture b={f} />
        <ImagePick className={f.imgNew ? 'pill-btn' : 'photo-add'} label={f.imgNew ? '🔁 غيّر الصورة' : '＋ اختار صورة'} disabled={busy} showToast={showToast} onPick={(imgNew) => setF((x) => ({ ...x, imgNew }))} />
        <div className="bn-when">
          <label>⏱ يفضل ظاهر<select className="input" value={f.hours} onChange={(e) => setF({ ...f, hours: Number(e.target.value) })}>{options(AD_TIMES)}</select></label>
          <label>🔄 بيقلب<select className="input" value={f.secs} onChange={(e) => setF({ ...f, secs: Number(e.target.value) })}>{options(AD_SECS)}</select></label>
        </div>
        <label>لما العضو يدوس عليه<LinkSelect value={f.link} onChange={(link) => setF({ ...f, link })} /></label>
        {isRoomLink(f.link) && <RoomPick value={f.link} disabled={busy} onPick={(link) => setF((x) => ({ ...x, link }))} />}
        <button type="button" className="btn-primary" disabled={busy} onClick={add}>نزّل الإعلان</button>
      </div>
      {ads.map((b) => (
        <div key={b.id} className="card admin-card bn-form">
          <AdPicture b={b} />
          <span className="row-sub">📢 إعلان وسط الغرف · {leftText(b.until)}</span>
          <div className="bn-when">
            <label>⏱ غيّر وقته من دلوقتي<select className="input" value="" disabled={busy} onChange={(e) => onChange(b.id, { until: adUntil(Number(e.target.value)) }, '⏱ وقت الإعلان اتغير')}><option value="" disabled>اختار</option>{options(AD_TIMES)}</select></label>
            <label>🔄 بيقلب<select className="input" value={b.secs || 0} disabled={busy} onChange={(e) => onChange(b.id, { secs: Number(e.target.value) }, 'اتحفظ')}>{options(AD_SECS)}</select></label>
          </div>
          <LinkEdit b={b} busy={busy} onSave={(link) => onChange(b.id, { link }, '🔗 اللينك اتغير')} />
          <div className="bn-tools">
            <ImagePick label="🖼 غيّر الصورة" disabled={busy} showToast={showToast} onPick={(imgNew) => onChange(b.id, { imgNew }, '🖼 صورة الإعلان اتغيرت')} />
            <button type="button" className="pill-btn pill-danger" disabled={busy} onClick={() => onRemove(b.id)}>شيل الإعلان</button>
          </div>
        </div>
      ))}
    </>
  )
}

export default function BannersAdmin({ showToast }) {
  const { list, setList } = useBanners(true)
  const [f, setF] = useState(EMPTY)
  const [busy, setBusy] = useState(false)
  const [win, setWin] = useState({})
  const [winnerNumber, setWinnerNumber] = useState({})
  const [edit, setEdit] = useState(null)
  const save = (next, ok, done) => {
    setBusy(true)
    saveBanners(next).then((r) => { setList(r); showToast(ok); done?.() }).catch((e) => showToast(e?.response?.message || 'حصلت مشكلة')).finally(() => setBusy(false))
  }
  const saveWinner = async (event) => {
    const name = (win[event.id] || '').trim()
    const number = (winnerNumber[event.id] || '').trim()
    if (!name && !number) return
    if (number && !/^\d+$/.test(number)) return showToast('اكتب رقم العضو صحيح')
    setBusy(true)
    try {
      const member = number ? await findById(number) : null
      const updated = list.map((item) => item.id === event.id
        ? { ...item, winner: member?.name || name, winnerUid: member?.id || '' } : item)
      setList(await saveBanners(updated))
      setWin((values) => ({ ...values, [event.id]: '' }))
      setWinnerNumber((values) => ({ ...values, [event.id]: '' }))
      showToast('🏆 نتيجة الحدث اتحفظت')
    } catch (error) { showToast(error?.response?.message || 'تعذّر حفظ الفائز') }
    finally { setBusy(false) }
  }
  const add = () => {
    if (!f.title.trim() && !f.sub.trim() && !f.imgNew) return showToast('حط صورة أو اكتب عنوان')
    if (f.link === '?') return showToast('اكتب رقم الغرفة واختارها')
    const fixed = !f.hours // 📌 بانر ثابت: من غير ميعاد، بيفضل لحد ما الأدمن يشيله
    const b = { id: String(Date.now()), title: f.title, sub: f.sub, e: f.e, color: f.color, link: f.link, category: f.category, rules: f.rules, prizes: f.prizes, goal: inC(f.goal) /* بوحدة العرض ← داخلي (cu.js) */, imgNew: f.imgNew, imgOnly: f.imgOnly, until: 0 }
    if (!fixed) {
      const at = f.start ? new Date(f.start).getTime() : Date.now() // من غير ميعاد: بيبدأ دلوقتي
      if (!at || at < Date.now() - 60000) return showToast('ميعاد الحدث لازم يكون جاي')
      Object.assign(b, { at, end: at + f.hours * 3600000, until: 0 })
    }
    save([b, ...(list || [])], fixed ? '✅ البانر الثابت نزل فوق الحفلات' : '✅ الحدث نزل فوق الحفلات', () => setF(EMPTY))
  }
  const events = (list || []).filter((b) => b.place !== 'rooms')
  const ads = (list || []).filter((b) => b.place === 'rooms')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  return (
    <>
      <div className="card admin-card bn-form">
        <b>🎉 حدث جديد</b>
        <small className="row-sub">بيظهر لكل الناس فوق صفحة الحفلات ويقلب لوحده لو فيه أكتر من حدث. لو مفيش أحداث بيختفي عن الأعضاء.</small>
        <Preview b={{ ...f, title: f.title || (f.imgNew ? '' : 'العنوان'), sub: f.sub || (f.imgNew ? '' : 'الكلام اللي تحت العنوان'), go: f.link }} />
        <div className="bn-photo">
          <b>🖼 صورة البانر</b>
          <small className="row-sub">كل الخانات اختيارية: كفاية صورة أو عنوان. أحسن مقاس 1080×300 بالعرض، وخلي المهم في النص علشان الأطراف ممكن تتقص.</small>
          <div className="bn-row">
            <ImagePick className={f.imgNew ? 'pill-btn' : 'photo-add'} label={f.imgNew ? '🔁 غيّر الصورة' : '＋ اختار صورة'} disabled={busy} showToast={showToast} onPick={(imgNew) => setF((x) => ({ ...x, imgNew }))} />
            {f.imgNew && <button type="button" className="pill-btn pill-danger" onClick={() => setF({ ...f, imgNew: '', imgOnly: false })}>شيل الصورة</button>}
          </div>
          {f.imgNew && <label className="bn-check"><input type="checkbox" checked={f.imgOnly} onChange={(e) => setF({ ...f, imgOnly: e.target.checked })} />الصورة عليها الكلام (ماتكتبش العنوان فوقها)</label>}
        </div>
        <div className="bn-row"><input className="input bn-e" maxLength={8} value={f.e} onChange={set('e')} aria-label="إيموجي" /><input className="input" maxLength={40} placeholder="العنوان (مثلًا: 🎉 مهرجان الشتا)" value={f.title} onChange={set('title')} /></div>
        <input className="input" maxLength={90} placeholder="تحت العنوان (مثلًا: أكتر 3 يبعتوا هدايا ياخدوا VIP)" value={f.sub} onChange={set('sub')} />
        <div className="bn-row">
          <select className="input" value={f.color} onChange={set('color')}>{Object.entries(BANNER_COLORS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          <LinkSelect value={f.link} onChange={(link) => setF({ ...f, link })} />
        </div>
        {isRoomLink(f.link) && <RoomPick value={f.link} disabled={busy} onPick={(link) => setF((x) => ({ ...x, link }))} />}
        {f.hours > 0 && <>
        <label>نوع الحدث<select className="input" value={f.category} onChange={set('category')}>{TYPES.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
        <label>قواعد المشاركة<textarea className="input" maxLength={600} value={f.rules} onChange={set('rules')} /></label>
        <label>الجوائز المعتمدة<textarea className="input" maxLength={420} value={f.prizes} onChange={set('prizes')} /></label>
        {f.category === 'room-gifts' && <label>هدف الغرفة بالكوينز<input className="input" type="number" min={1} max={30000000000} value={f.goal} onChange={set('goal')} /></label>}
        </>}
        <div className="bn-when">
          {f.hours > 0 && <label>📅 ميعاد الحدث<input className="input" type="datetime-local" value={f.start} onChange={set('start')} /></label>}
          <label>⏱ مدته<select className="input" value={f.hours} onChange={(e) => setF({ ...f, hours: Number(e.target.value) })}>{HOURS.map(([h, l]) => <option key={h} value={h}>{l}</option>)}</select></label>
        </div>
        <small className="row-sub bn-hint">{f.hours > 0 ? 'لو سبت الميعاد فاضي الحدث بيبدأ دلوقتي. البانر بيظهر من دلوقتي بعدّاد و«فكّرني»، ولما الحدث يبدأ يقلب «شغال»، ويفضل يوم بعد ما يخلص علشان تكتب الفايز.' : 'البانر هيفضل ظاهر على طول من غير عدّاد، لحد ما تشيله بنفسك.'}</small>
        <button type="button" className="btn-primary" disabled={busy} onClick={add}>{f.hours > 0 ? 'نزّل الحدث' : 'نزّل البانر'}</button>
      </div>
      {list === null && <p className="empty">بيحمّل...</p>}
      {list && !events.length && <p className="empty">مفيش أحداث لسه. البانر مخفي عن الأعضاء لحد ما تعمل حدث.</p>}
      {events.map((b) => (
        <div key={b.id} className="card admin-card">
          <Preview b={b} />
          <div className="mod-tools">
            <span className="row-sub">{b.at ? `${STATE[evState(b, Date.now())]} · ${whenText(b.at)}` : b.until ? (b.until > Date.now() ? `لحد ${new Date(b.until).toLocaleDateString('ar-EG-u-nu-latn')}` : '⏰ خلص') : 'على طول'}</span>
            <button type="button" className="pill-btn pill-danger" disabled={busy} onClick={() => save(list.filter((x) => x.id !== b.id), 'اتشال البانر')}>شيله</button>
          </div>
          <LinkEdit b={b} busy={busy} onSave={(link) => save(list.map((x) => (x.id === b.id ? { ...x, link } : x)), '🔗 اللينك اتغير')} />
          <div className="bn-tools">
            <ImagePick label={b.img ? '🖼 غيّر الصورة' : '🖼 ضيف صورة'} disabled={busy} showToast={showToast} onPick={(imgNew) => save(list.map((x) => (x.id === b.id ? { ...x, imgNew } : x)), '🖼 الصورة ظهرت في البانر')} />
            {b.img && <button type="button" className="pill-btn" disabled={busy} onClick={() => save(list.map((x) => (x.id === b.id ? { ...x, imgOnly: !x.imgOnly } : x)), b.imgOnly ? 'الكلام رجع فوق الصورة' : 'الكلام اتشال من فوق الصورة')}>{b.imgOnly ? 'اكتب العنوان فوقها' : 'صورة من غير كلام'}</button>}
            {b.img && <button type="button" className="pill-btn pill-danger" disabled={busy} onClick={() => save(list.map((x) => (x.id === b.id ? { ...x, img: '', imgOnly: false } : x)), 'الصورة اتشالت')}>شيل الصورة</button>}
          </div>
          {b.at && <button type="button" className="pill-btn" onClick={() => setEdit({ id: b.id, category: b.category || 'general', rules: b.rules || '', prizes: b.prizes || '', goal: cvS(b.goal || '') })}>تعديل القواعد والجوائز</button>}
          {edit?.id === b.id && <div className="bn-form">
            <label>نوع الحدث<select className="input" value={edit.category} onChange={(e) => setEdit({ ...edit, category: e.target.value })}>{TYPES.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
            <label>قواعد المشاركة<textarea className="input" maxLength={600} value={edit.rules} onChange={(e) => setEdit({ ...edit, rules: e.target.value })} /></label>
            <label>الجوائز المعتمدة<textarea className="input" maxLength={420} value={edit.prizes} onChange={(e) => setEdit({ ...edit, prizes: e.target.value })} /></label>
            {edit.category === 'room-gifts' && <label>هدف الغرفة بالكوينز<input className="input" type="number" min={1} max={30000000000} value={edit.goal} onChange={(e) => setEdit({ ...edit, goal: e.target.value })} /></label>}
            <button type="button" className="pill-btn" disabled={busy} onClick={() => { save(list.map((item) => item.id === b.id ? { ...item, ...edit, goal: inC(edit.goal) } : item), 'تفاصيل الحدث اتحفظت'); setEdit(null) }}>حفظ التفاصيل</button>
          </div>}
          {b.at && evState(b, Date.now()) !== 'upcoming' && (
            <div className="bn-win">
              <input className="input" maxLength={40} placeholder={b.winner ? `الفايز: ${b.winner}` : '🏆 اكتب اسم الفايز'} value={win[b.id] ?? ''} onChange={(e) => setWin({ ...win, [b.id]: e.target.value })} />
              <input className="input" inputMode="numeric" maxLength={12} aria-label="رقم العضو الفائز" placeholder="رقم العضو لإظهار صورته"
                value={winnerNumber[b.id] || ''} onChange={(e) => setWinnerNumber({ ...winnerNumber, [b.id]: e.target.value })} />
              <button type="button" className="pill-btn pill-gold"
                disabled={busy || (!(win[b.id] || '').trim() && !/^\d+$/.test((winnerNumber[b.id] || '').trim()))}
                onClick={() => saveWinner(b)}>حفظ الفائز</button>
            </div>
          )}
        </div>
      ))}
      {list && <AdsAdmin ads={ads} busy={busy} showToast={showToast}
        onAdd={(ad, done) => save([...list, ad], '✅ الإعلان نزل وسط الغرف', done)}
        onChange={(id, patch, ok) => save(list.map((x) => (x.id === id ? { ...x, ...patch } : x)), ok)}
        onRemove={(id) => save(list.filter((x) => x.id !== id), 'الإعلان اتشال')} />}
    </>
  )
}
