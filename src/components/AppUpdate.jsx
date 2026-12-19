// 🎉 «فيه تحديث جديد للتطبيق»: لأصحاب تطبيق الأندرويد القديم (أو نسخة أقدم من الجديد)
// بيظهر مرة في اليوم، والزرار بينزّل النسخة الجديدة وأندرويد بيثبتها كتحديث فوق القديمة
import { useState } from 'react'
import { isAndroid, isApk } from '../browser.js'
import { nativeApp } from '../native.js'
import UpdateCard from './UpdateCard.jsx'
import { useAndroidRelease } from '../androidRelease.js'

const KEY = 'kemet-update-seen'

export function needsUpdate(latest) {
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

  return <UpdateCard release={release} mode="update" onClose={later} />
}
