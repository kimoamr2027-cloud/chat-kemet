// 🎉 «فيه تحديث جديد للتطبيق»: لأصحاب تطبيق الأندرويد القديم (أو نسخة أقدم من الجديد)
// بيظهر مرة في اليوم، والزرار بينزّل النسخة الجديدة وأندرويد بيثبتها كتحديث فوق القديمة
import { useEffect, useState } from 'react'
import { isAndroid, isApk } from '../browser.js'
import { nativeApp } from '../native.js'
import UpdateCard from './UpdateCard.jsx'
import { useAndroidRelease } from '../androidRelease.js'

const KEY = 'kemet-update-seen'

export function needsUpdate(latest) {
  if (!isAndroid()) return false
  if (nativeApp()) {
    // التطبيق الجديد: "android:<رقم النسخة>:<apk|play|market>" — نسخة جوجل بلاي والمتاجر التانية بتتحدّث من المتجر
    const [, code, store] = String(window.KemetAndroid.platform?.() || '').split(':')
    return store === 'apk' && Number(code) > 0 && Number(code) < latest
  }
  // التطبيق القديم (بيفتح الشات جوه Chrome بـ ?source=apk)
  try { if (['play', 'market'].includes(localStorage.getItem('kemet-store'))) return false } catch { /* مش مهم */ }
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

// رقم نسخة تطبيق الأندرويد اللي فاتح دلوقتي (0 لو مش التطبيق الجديد)
export function appVersionCode() {
  if (!nativeApp()) return 0
  return Number(String(window.KemetAndroid.platform?.() || '').split(':')[1]) || 0
}

// 🚀 التحديث الإجباري: لما المالك يشغّل المفتاح من مركز القيادة، اللي عنده نسخة أقدم من آخر إصدار
// بيشوف الكارت من غير قفل ولا «بعدين». لو معرفناش نجيب آخر إصدار (مفيش نت لجيت هاب مثلاً) مابنقفلش حاجة
export function ForceUpdate() {
  const release = useAndroidRelease(isAndroid() && (nativeApp() || isApk()))
  if (!release || !needsUpdate(release.versionCode)) return null
  return <UpdateCard release={release} mode="force" onClose={() => {}} />
}

// 🆕 «الجديد في النسخة دي»: أول مرة التطبيق يفتح بعد ما اتحدّث (مرة واحدة لكل نسخة)
const VER_KEY = 'kemet-app-ver'
export function AfterUpdate() {
  const [show, setShow] = useState(0)
  useEffect(() => {
    const code = appVersionCode()
    if (!code) return
    let prev = 0
    try { prev = Number(localStorage.getItem(VER_KEY)) || 0; localStorage.setItem(VER_KEY, String(code)) } catch { return }
    // أول مرة خالص (تثبيت جديد) مابنعرضش حاجة، بنحفظ الرقم بس
    if (prev && code > prev) setShow(code)
  }, [])
  if (!show) return null
  return <UpdateCard release={{ version: String(Math.floor(show / 10)) }} mode="new" onClose={() => setShow(0)} />
}
