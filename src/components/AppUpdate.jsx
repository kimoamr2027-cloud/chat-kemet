// 🎉 «فيه تحديث جديد للتطبيق»: لأصحاب تطبيق الأندرويد القديم (أو نسخة أقدم من الجديد)
// بيظهر مرة في اليوم، والزرار بينزّل النسخة الجديدة وأندرويد بيثبتها كتحديث فوق القديمة
import { useState } from 'react'
import { isAndroid, isApk, APK_URL } from '../browser.js'
import { nativeApp } from '../native.js'
import { Sheet } from './ui.jsx'

// رقم آخر نسخة APK (versionCode) — بنزوّده لما ننزّل نسخة جديدة فيها حاجة مهمة
export const LATEST_APP = 280
const KEY = 'kemet-update-seen'

function needsUpdate() {
  if (!isAndroid()) return false
  if (nativeApp()) {
    // التطبيق الجديد: "android:<رقم النسخة>:<apk|play>" — نسخة جوجل بلاي بتتحدّث من المتجر
    const [, code, store] = String(window.KemetAndroid.platform?.() || '').split(':')
    return store === 'apk' && Number(code) > 0 && Number(code) < LATEST_APP
  }
  // التطبيق القديم (بيفتح الشات جوه Chrome بـ ?source=apk)
  try { if (localStorage.getItem('kemet-store') === 'play') return false } catch { /* مش مهم */ }
  return isApk()
}

function seenToday() {
  try { return localStorage.getItem(KEY) === new Date().toDateString() } catch { return false }
}

export default function AppUpdate() {
  const [open, setOpen] = useState(() => needsUpdate() && !seenToday())
  if (!open) return null
  const later = () => {
    try { localStorage.setItem(KEY, new Date().toDateString()) } catch { /* مش مهم */ }
    setOpen(false)
  }
  return (
    <Sheet onClose={later}>
      <span className="grabber" aria-hidden="true" />
      <h2 className="sheet-title">🎉 فيه تحديث جديد للتطبيق</h2>
      <ul className="install-steps">
        <li>🎙️ الصوت بيفضل شغّال وانت في واتساب أو الشاشة مقفولة</li>
        <li>🎵 أغاني أي تطبيق (ساوند كلاود وغيره) بتوصل للغرفة من غير صدى</li>
        <li>📞 المايك بيتقفل لوحده وقت المكالمات</li>
      </ul>
      <a className="btn-primary" href={APK_URL} onClick={later}>حدّث دلوقتي</a>
      <p className="sheet-sub">بعد التحميل افتح الملف ودوس «تحديث» — حسابك وكوينزك زي ما هم</p>
      <button type="button" className="pill-btn" onClick={later}>بعدين</button>
    </Sheet>
  )
}
