// 🚀 كارت تحميل/تحديث التطبيق: بيظهر من زرار «حمّل التطبيق» ومن تنبيه التحديث
import { createPortal } from 'react-dom'
import { APK_URL } from '../browser.js'
import { notesFor } from '../whatsNew.js'

const date = (d) => (d ? new Date(d).toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'long' }) : '')

function Rocket() {
  return (
    <svg className="uc-rocket" viewBox="0 0 120 140" aria-hidden="true">
      <defs>
        <linearGradient id="ucB" x1="0" x2="1"><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#d9c8ff" /></linearGradient>
        <linearGradient id="ucF" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffd27a" /><stop offset=".5" stopColor="#ff7a59" /><stop offset="1" stopColor="#e0409c" stopOpacity="0" /></linearGradient>
      </defs>
      <path className="uc-flame" d="M48 90h24c0 18-6 30-12 40-6-10-12-22-12-40z" fill="url(#ucF)" />
      <path d="M60 8c22 16 30 44 26 70H34C30 52 38 24 60 8z" fill="url(#ucB)" />
      <circle cx="60" cy="44" r="11" fill="#3a1670" stroke="#b44cf0" strokeWidth="4" />
      <path d="M34 62 18 86l18-4zM86 62l16 24-18-4z" fill="#e0409c" />
      <path d="M42 80h36l-6 10H48z" fill="#b44cf0" />
      <text x="60" y="73" textAnchor="middle" fontSize="13" fontWeight="900" fill="#b44cf0">K</text>
    </svg>
  )
}

// mode: update (عنده نسخة أقدم) · force (لازم يحدّث، مفيش قفل) · latest (عنده أحدث نسخة)
//       new (لسه محدّث: الجديد في النسخة دي) · download (لسه ماعندوش التطبيق)
const TITLES = { update: 'فيه إصدار جديد 🎉', force: 'لازم تحدّث التطبيق 🚀', latest: 'عندك أحدث إصدار ✅', new: 'اتحدّث لأحدث إصدار 🎉', download: 'حمّل تطبيق كيمت لايف 📲' }
export default function UpdateCard({ release, mode = 'download', onClose }) {
  const v = release?.version
  const title = TITLES[mode] || TITLES.download
  const force = mode === 'force'
  const done = mode === 'latest' || mode === 'new'
  return createPortal(
    <div className={`uc-back${force ? ' uc-force' : ''}`} role="presentation" onClick={force ? undefined : onClose}>
      <section className="uc" role="dialog" aria-modal="true" aria-label={title} dir="rtl" onClick={(e) => e.stopPropagation()}>
        {!force && <button type="button" className="uc-x" aria-label="إغلاق" onClick={onClose}>✕</button>}
        <Rocket />
        <h2>{title}</h2>
        {v && <span className="uc-v"><bdi>v{v}</bdi>{release.publishedAt && <> · {date(release.publishedAt)}</>}</span>}
        <ul>{notesFor(v).map((n) => <li key={n}>{n}</li>)}</ul>
        {force && <p className="uc-why">النسخة اللي عندك قديمة ومش هتشتغل كويس. حدّث علشان تكمّل</p>}
        {!done && <a className="uc-btn" href={APK_URL} onClick={force ? undefined : onClose}>{mode === 'download' ? 'حمّل التطبيق' : 'حدّث دلوقتي'}</a>}
        {done && <button type="button" className="uc-btn" onClick={onClose}>{mode === 'new' ? 'يلا نبدأ' : 'تمام'}</button>}
        {mode === 'update' || mode === 'download' ? <button type="button" className="uc-later" onClick={onClose}>بعدين</button> : null}
        {!done && <p className="uc-s">{mode === 'download' ? 'للأندرويد · بعد التحميل افتح الملف ودوس «تثبيت»' : 'بعد التحميل افتح الملف ودوس «تحديث» — حسابك وكوينزك زي ما هم'}</p>}
      </section>
    </div>,
    document.body,
  )
}
