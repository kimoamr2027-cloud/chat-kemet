// 🎉 «فيه تحديث جديد للتطبيق»: لأصحاب تطبيق الأندرويد القديم (أو نسخة أقدم من الجديد)
// بيظهر مرة في اليوم، والزرار بينزّل النسخة الجديدة وأندرويد بيثبتها كتحديث فوق القديمة
import { useState } from 'react'
import { isAndroid, isApk, APK_URL } from '../browser.js'
import { nativeApp } from '../native.js'
import { Sheet } from './ui.jsx'
import { useAndroidRelease } from '../androidRelease.js'

const KEY = 'kemet-update-seen'

function needsUpdate(latest) {
  if (!isAndroid()) return false
  if (nativeApp()) {
    // التطبيق الجديد: "android:<رقم النسخة>:<apk|play>" — نسخة جوجل بلاي بتتحدّث من المتجر
    const [, code, store] = String(window.KemetAndroid.platform?.() || '').split(':')
    return store === 'apk' && Number(code) > 0 && Number(code) < latest
  }
  // التطبيق القديم (بيفتح الشات جوه Chrome بـ ?source=apk)
  try { if (localStorage.getItem('kemet-store') === 'play') return false } catch { /* مش مهم */ }
  return isApk()
}

function seenToday(key) {
  try { return localStorage.getItem(KEY) === key } catch { return false }
}

export default function AppUpdate() {
  const release = useAndroidRelease(isAndroid() && (nativeApp() || isApk()))
  const [dismissed, setDismissed] = useState('')
  const key = release ? `${release.versionCode}:${new Date().toDateString()}` : ''
  if (!release || !needsUpdate(release.versionCode) || dismissed === key || seenToday(key)) return null
  const later = () => {
    try { localStorage.setItem(KEY, key) } catch { /* ignore unavailable storage */ }
    setDismissed(key)
  }

  return (
    <Sheet onClose={later}>
      <span className="grabber" aria-hidden="true" />
      <h2 className="sheet-title">🎉 فيه تحديث جديد للتطبيق</h2>
      <p className="sheet-sub">الإصدار المتاح <bdi>v{release.version}</bdi>{release.publishedAt && <> · {new Date(release.publishedAt).toLocaleDateString('ar-EG-u-nu-latn')}</>}</p>
      <a className="btn-primary" href={APK_URL} onClick={later}>حدّث دلوقتي</a>
      <p className="sheet-sub">بعد التحميل افتح الملف ودوس «تحديث» — حسابك وكوينزك زي ما هم</p>
      <button type="button" className="pill-btn" onClick={later}>بعدين</button>
    </Sheet>
  )
}
