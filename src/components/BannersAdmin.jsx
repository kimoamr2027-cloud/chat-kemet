// 🎉 الأدمن: بانرات المناسبات والأحداث اللي بتلف فوق صفحة الغرف
import './events.css'
import { useState } from 'react'
import { useBanners, saveBanners, BANNER_COLORS } from '../party.js'
import { evState, whenText } from '../events.js'

const HOURS = [[1, 'ساعة'], [2, 'ساعتين'], [3, '3 ساعات'], [6, '6 ساعات'], [12, '12 ساعة'], [24, 'يوم'], [72, '3 أيام'], [168, 'أسبوع'], [720, 'شهر']]
const STATE = { upcoming: '⏳ لسه', live: '🔴 شغال', done: '✅ خلص' }

const LINKS = [['', 'من غير لينك'], ['/arena', 'الميدان'], ['/agencies', 'الوكالات'], ['/events', '📅 صفحة الأحداث'], ['/honor', '🏆 لوحة الشرف'], ['/square', '🏛 حالاتي'], ['/live', '🔴 اللايف'], ['/voice/kings', '👑 الغرفة الصوتية'], ['/games', '🎲 الألعاب والمحفظة'], ['/tribes', '🏺 القبائل']]
const TYPES = [['general', 'عام'], ['agency', 'الوكالات'], ['room-gifts', 'هدايا الغرف'], ['couples', 'الكابل']]
const EMPTY = { title: '', sub: '', category: 'general', rules: '', prizes: '', goal: '', e: '🎉', color: 'gold', link: '', days: 7, start: '', hours: 2 }

export default function BannersAdmin({ showToast }) {
  const { list, setList } = useBanners(true)
  const [f, setF] = useState(EMPTY)
  const [busy, setBusy] = useState(false)
  const [win, setWin] = useState({})
  const [edit, setEdit] = useState(null)
  const save = (next, ok) => {
    setBusy(true)
    saveBanners(next).then((r) => { setList(r); showToast(ok) }).catch((e) => showToast(e?.response?.message || 'حصلت مشكلة')).finally(() => setBusy(false))
  }
  const add = () => {
    if (!f.title.trim()) return showToast('اكتب العنوان')
    if (!f.start) return showToast('حدد ميعاد الحدث')
    const b = { id: String(Date.now()), title: f.title, sub: f.sub, e: f.e, color: f.color, link: f.link, category: f.category, rules: f.rules, prizes: f.prizes, goal: Number(f.goal || 0), until: f.days ? Date.now() + f.days * 86400000 : 0 }
    if (f.start) {
      const at = new Date(f.start).getTime()
      if (!at || at < Date.now() - 60000) return showToast('ميعاد الحدث لازم يكون جاي')
      Object.assign(b, { at, end: at + f.hours * 3600000, until: 0 })
    }
    save([b, ...(list || [])], '✅ الحدث نزل فوق الحفلات')
    setF(EMPTY)
  }
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  return (
    <>
      <div className="card admin-card bn-form">
        <b>🎉 حدث جديد</b>
        <small className="row-sub">بيظهر لكل الناس فوق صفحة الحفلات ويقلب لوحده لو فيه أكتر من حدث. لو مفيش أحداث بيختفي عن الأعضاء.</small>
        <div className={`bnr bnr-${f.color}`}><span className="bnr-e">{f.e || '🎉'}</span><span className="bnr-t"><b>{f.title || 'العنوان'}</b><small>{f.sub || 'الكلام اللي تحت العنوان'}</small></span>{f.link && <span className="bnr-go">›</span>}</div>
        <div className="bn-row"><input className="input bn-e" maxLength={8} value={f.e} onChange={set('e')} aria-label="إيموجي" /><input className="input" maxLength={40} placeholder="العنوان (مثلًا: 🎉 مهرجان الشتا)" value={f.title} onChange={set('title')} /></div>
        <input className="input" maxLength={90} placeholder="تحت العنوان (مثلًا: أكتر 3 يبعتوا هدايا ياخدوا VIP)" value={f.sub} onChange={set('sub')} />
        <div className="bn-row">
          <select className="input" value={f.color} onChange={set('color')}>{Object.entries(BANNER_COLORS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          <select className="input" value={f.link} onChange={set('link')}>{LINKS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        </div>
        <label>نوع الحدث<select className="input" value={f.category} onChange={set('category')}>{TYPES.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
        <label>قواعد المشاركة<textarea className="input" maxLength={600} value={f.rules} onChange={set('rules')} /></label>
        <label>الجوائز المعتمدة<textarea className="input" maxLength={420} value={f.prizes} onChange={set('prizes')} /></label>
        {f.category === 'room-gifts' && <label>هدف الغرفة بالكوينز<input className="input" type="number" min={1} max={1000000000} value={f.goal} onChange={set('goal')} /></label>}
        <div className="bn-when">
          <label>📅 ميعاد الحدث<input className="input" type="datetime-local" value={f.start} onChange={set('start')} /></label>
          <label>⏱ مدته<select className="input" value={f.hours} onChange={(e) => setF({ ...f, hours: Number(e.target.value) })}>{HOURS.map(([h, l]) => <option key={h} value={h}>{l}</option>)}</select></label>
        </div>
        <small className="row-sub">البانر بيظهر من دلوقتي بعدّاد و«فكّرني»، ولما الحدث يبدأ يقلب «شغال»، ويفضل يوم بعد ما يخلص علشان تكتب الفايز.</small>
        <button type="button" className="btn-primary" disabled={busy} onClick={add}>نزّل الحدث</button>
      </div>
      {list === null && <p className="empty">بيحمّل...</p>}
      {list?.length === 0 && <p className="empty">مفيش أحداث لسه. البانر مخفي عن الأعضاء لحد ما تعمل حدث.</p>}
      {list?.map((b) => (
        <div key={b.id} className="card admin-card">
          <div className={`bnr bnr-${b.color}`}><span className="bnr-e">{b.e || '🎉'}</span><span className="bnr-t"><b>{b.title}</b>{b.sub && <small>{b.sub}</small>}</span></div>
          <div className="mod-tools">
            <span className="row-sub">{b.at ? `${STATE[evState(b, Date.now())]} · ${whenText(b.at)}` : b.until ? (b.until > Date.now() ? `لحد ${new Date(b.until).toLocaleDateString('ar-EG-u-nu-latn')}` : '⏰ خلص') : 'على طول'}{b.link ? ` · ${b.link}` : ''}</span>
            <button type="button" className="pill-btn pill-danger" disabled={busy} onClick={() => save(list.filter((x) => x.id !== b.id), 'اتشال البانر')}>شيله</button>
          </div>
          {b.at && <button type="button" className="pill-btn" onClick={() => setEdit({ id: b.id, category: b.category || 'general', rules: b.rules || '', prizes: b.prizes || '', goal: b.goal || '' })}>تعديل القواعد والجوائز</button>}
          {edit?.id === b.id && <div className="bn-form">
            <label>نوع الحدث<select className="input" value={edit.category} onChange={(e) => setEdit({ ...edit, category: e.target.value })}>{TYPES.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
            <label>قواعد المشاركة<textarea className="input" maxLength={600} value={edit.rules} onChange={(e) => setEdit({ ...edit, rules: e.target.value })} /></label>
            <label>الجوائز المعتمدة<textarea className="input" maxLength={420} value={edit.prizes} onChange={(e) => setEdit({ ...edit, prizes: e.target.value })} /></label>
            {edit.category === 'room-gifts' && <label>هدف الغرفة بالكوينز<input className="input" type="number" min={1} max={1000000000} value={edit.goal} onChange={(e) => setEdit({ ...edit, goal: e.target.value })} /></label>}
            <button type="button" className="pill-btn" disabled={busy} onClick={() => { save(list.map((item) => item.id === b.id ? { ...item, ...edit } : item), 'تفاصيل الحدث اتحفظت'); setEdit(null) }}>حفظ التفاصيل</button>
          </div>}
          {b.at && evState(b, Date.now()) !== 'upcoming' && (
            <div className="bn-win">
              <input className="input" maxLength={40} placeholder={b.winner ? `الفايز: ${b.winner}` : '🏆 اكتب اسم الفايز'} value={win[b.id] ?? ''} onChange={(e) => setWin({ ...win, [b.id]: e.target.value })} />
              <button type="button" className="pill-btn pill-gold" disabled={busy || !(win[b.id] || '').trim()} onClick={() => { save(list.map((x) => (x.id === b.id ? { ...x, winner: win[b.id].trim() } : x)), '🏆 الفايز ظهر في البانر'); setWin({ ...win, [b.id]: '' }) }}>حفظ</button>
            </div>
          )}
        </div>
      ))}
    </>
  )
}
