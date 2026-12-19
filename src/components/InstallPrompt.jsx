import { useState } from 'react'
import { isAndroid, isIOS, isApk, isStandalone } from '../browser.js'
import { nativeApp } from '../native.js'
import { useAndroidRelease } from '../androidRelease.js'
import UpdateCard from './UpdateCard.jsx'

// "نزّل الشات كتطبيق" — سطر صغير في الإعدادات (للآيفون والأندرويد بس)

const ShareIcon = () => (
  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#007AFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 15V3M8 7l4-4 4 4" /><path d="M6 11H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-1" />
  </svg>
)
const AddIcon = () => (
  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <rect x="3" y="3" width="18" height="18" rx="4" /><path d="M12 8v8M8 12h8" />
  </svg>
)
export const DownloadIcon = ({ size = 20 }) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 3v12M7 10l5 5 5-5" /><path d="M5 21h14" />
  </svg>
)

export default function InstallRow() {
  const [open, setOpen] = useState(false)
  const ios = isIOS()
  const android = isAndroid()
  // أندرويد: بنوجّه لتطبيقنا (APK) بس، مش «تثبيت الموقع» من كروم — علشان مايبقاش فيه أيقونتين بنفس الاسم
  const release = useAndroidRelease(android && !nativeApp())
  if ((!ios && !android) || isStandalone() || isApk() || nativeApp()) return null
  if (ios) {
    return (
      <>
        <button type="button" className="set-row set-btn install-row" onClick={() => setOpen(true)}>
          <span className="install-ic"><DownloadIcon size={18} /></span>
          <span className="set-label">نزّل الشات كتطبيق<small>على الآيفون</small></span>
        </button>
        {open && <IosGuide onClose={() => setOpen(false)} />}
      </>
    )
  }
  return (
    <>
      <button type="button" className="set-row set-btn install-row" onClick={() => setOpen(true)}>
        <span className="install-ic"><DownloadIcon size={18} /></span>
        <span className="set-label">حمّل تطبيق كيمت لايف<small>على الأندرويد</small></span>
      </button>
      {open && <UpdateCard release={release} mode="download" onClose={() => setOpen(false)} />}
    </>
  )
}

// ===== الآيفون: كارت في صفحة الغرف + شرح بالصور لإضافة الشات للشاشة الرئيسية =====
const IOS_KEY = 'kemet-ios-install-later'
export function IosInstallCard() {
  const [open, setOpen] = useState(false)
  const [hidden, setHidden] = useState(() => { try { return Date.now() < Number(localStorage.getItem(IOS_KEY) || 0) } catch { return false } })
  if (!isIOS() || isStandalone() || hidden) return null
  const later = () => { try { localStorage.setItem(IOS_KEY, String(Date.now() + 3 * 86400000)) } catch {} setHidden(true) }
  return (
    <>
      <div className="push-card ios-card">
        <img className="ios-card-ic" src={`${import.meta.env.BASE_URL}icon-192.png`} alt="" />
        <div className="push-b">
          <b>حط شات كيمت على شاشة موبايلك 📲</b>
          <small>يفتح زي التطبيق بالظبط، وتوصلك الإشعارات</small>
        </div>
        <button type="button" className="pill-btn pill-gold" onClick={() => setOpen(true)}>وريني</button>
        <button type="button" className="push-x" aria-label="بعدين" onClick={later}>✕</button>
      </div>
      {open && <IosGuide onClose={() => setOpen(false)} />}
    </>
  )
}

export function IosGuide({ onClose }) {
  const notSafari = /CriOS|FxiOS|EdgiOS|OPiOS|GSA\//i.test(navigator.userAgent)
  const [copied, setCopied] = useState(false)
  const link = window.location.origin + window.location.pathname
  const copy = async () => { try { await navigator.clipboard.writeText(link); setCopied(true) } catch { setCopied(false) } }
  return (
    <div className="ios-guide" role="dialog" aria-label="إزاي تحط الشات على الشاشة الرئيسية" onClick={onClose}>
      <div className="ios-guide-card" onClick={(e) => e.stopPropagation()}>
        <h2>📲 حط شات كيمت على شاشتك</h2>
        {notSafari ? (
          <>
            <p className="ios-note">الخطوة دي بتشتغل من <b>Safari</b> بس 🧭<br />انسخ اللينك وافتحه في Safari:</p>
            <button type="button" className="btn-primary ios-copy" onClick={copy}>{copied ? 'اتنسخ ✓ افتح Safari والزقه' : `انسخ اللينك`}</button>
            <span className="ios-link" dir="ltr">{link}</span>
          </>
        ) : (
          <ol className="ios-steps">
            <li>
              <span className="step-n">1</span>
              <span className="ios-step-tx">دوس زرار <b>المشاركة</b> اللي تحت</span>
              <span className="ios-mock ios-mock-bar"><i>‹</i><i>›</i><b className="ios-hi"><ShareIcon /></b><i>▢</i><i>⧉</i></span>
            </li>
            <li>
              <span className="step-n">2</span>
              <span className="ios-step-tx">انزل في القايمة واختار <b>«إضافة إلى الشاشة الرئيسية»</b></span>
              <span className="ios-mock ios-mock-row"><span>إضافة إلى الشاشة الرئيسية</span><AddIcon /></span>
            </li>
            <li>
              <span className="step-n">3</span>
              <span className="ios-step-tx">دوس <b>«إضافة»</b> فوق، وافتح الشات من الأيقونة الجديدة</span>
              <span className="ios-mock ios-mock-top"><span>إلغاء</span><b>إضافة</b></span>
            </li>
          </ol>
        )}
        <button type="button" className="install-later" onClick={onClose}>تمام</button>
      </div>
      {!notSafari && <div className="ios-arrow" aria-hidden="true">⬇</div>}
    </div>
  )
}
