// 🎙 المايك مش شغال: نعرف السبب (الإذن مرفوض / مفيش مايك / تطبيق تاني ماسكه) ونقول للعضو يعمل إيه بالظبط حسب متصفحه
// كروم بيرفض الإذن لو العضو قفل الرسالة أو دوس «منع» — والحل من القفل 🔒 جنب اللينك، مش من إعدادات الموبايل
import { useState } from 'react'
import { Sheet } from './ui.jsx'

export function micErrKind(e) {
  const n = String(e?.name || '') + ' ' + String(e?.message || '')
  if (/NotAllowed|Permission|denied/i.test(n)) return 'denied'
  if (/NotFound|DevicesNotFound|Requested device not found/i.test(n)) return 'nomic'
  if (/NotReadable|TrackStart|AbortError|Could not start/i.test(n)) return 'busy'
  return 'other'
}
// حالة إذن المايك من المتصفح: granted | prompt | denied | unknown
export async function micPerm() {
  try { return (await navigator.permissions.query({ name: 'microphone' })).state } catch { return 'unknown' }
}

const ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''
const IOS = /iPhone|iPad|iPod/i.test(ua)
const SAMSUNG = /SamsungBrowser/i.test(ua)
const ANDROID = /Android/i.test(ua)
const CHROME = /Chrome|CriOS/i.test(ua) && !/EdgA?|OPR|SamsungBrowser/i.test(ua)
// متصفح تاني غير Safari على الآيفون (كروم وفايرفوكس وإيدج وجوجل): لو الصوت مقفول فيه، Safari على نفس الموبايل غالبًا شغال
export const IOS_OTHER = /CriOS|FxiOS|EdgiOS|OPiOS|GSA\//i.test(ua)
// يفتح نفس الصفحة في Safari على طول (iOS 17 وفوق)، ولو ماشتغلش العضو ينسخ اللينك
export const safariHref = () => 'x-safari-' + location.href
export function SafariBtns({ small }) {
  const [copied, setCopied] = useState(false)
  const copy = () => { try { navigator.clipboard?.writeText(location.href).then(() => setCopied(true)).catch(() => {}) } catch { /* مش مهم */ } }
  return (
    <div className={`safari-btns ${small ? 'safari-sm' : ''}`}>
      <a className="pill-btn pill-gold" href={safariHref()}>🧭 افتح في Safari</a>
      <button type="button" className="pill-btn" onClick={copy}>{copied ? '✓ اتنسخ — الزقه في Safari' : '📋 انسخ اللينك'}</button>
    </div>
  )
}
// جوه التطبيق اللي متسطب (من جوجل بلاي أو «إضافة للشاشة الرئيسية»)
const APP = typeof window !== 'undefined' && (!!window.KemetAndroid || window.matchMedia?.('(display-mode: standalone)').matches || document.referrer.startsWith('android-app://'))

function steps(kind) {
  // 📵 المتصفح قافل الاتصال الصوتي نفسه (WebRTC)
  if (kind === 'nortc') {
    if (IOS_OTHER) return ['المتصفح ده على الآيفون مش بيدعم المكالمات الصوتية، لكن Safari على نفس الموبايل شغال: دوس «افتح في Safari» فوق.', 'لو ماتفتحش: دوس «انسخ اللينك»، وافتح Safari والزق اللينك فوق.', 'وعلشان كروم يشتغل بعد كده: حدّث كروم من الـ App Store، واتأكد إن «وضع القفل» مقفول (الإعدادات ← الخصوصية والأمان).']
    if (IOS) return ['لو «وضع القفل» شغال: الإعدادات ← الخصوصية والأمان ← وضع القفل (Lockdown Mode) ← اقفله. (أو من «aA» جنب اللينك ← إعدادات الموقع ← اقفل وضع القفل للموقع ده بس).', 'لو عندك VPN أو مانع إعلانات: اقفله وجرب.', 'جرب تفتح الشات من Safari.', 'لو لسه: حدّث الآيفون (الإعدادات ← عام ← تحديث البرنامج).']
    if (SAMSUNG || ANDROID) return ['حدّث المتصفح من جوجل بلاي.', 'لو عندك VPN أو مانع إعلانات: اقفله وجرب.', 'أو افتح الشات من Chrome.']
    return ['حدّث المتصفح لآخر نسخة.', 'اقفل أي إضافة (Extension) بتمنع WebRTC أو أي VPN.', 'أو جرب من Chrome أو Safari.']
  }
  if (kind === 'nomic') return ['الموبايل مش لاقي مايك. لو موصّل سماعة بلوتوث افصلها ووصّلها تاني.', 'وبعدين دوس «جرّب تاني».']
  if (kind === 'busy') return ['فيه تطبيق تاني ماسك المايك دلوقتي (مكالمة واتساب، تسجيل صوت، ماسنجر...).', 'اقفل المكالمة أو التطبيق ده، وبعدين دوس «جرّب تاني».']
  if (IOS) return ['افتح «الإعدادات» في الآيفون ← Safari (أو Chrome) ← الميكروفون ← «سماح».', 'أو دوس «aA» جنب اللينك فوق ← إعدادات الموقع ← الميكروفون ← سماح.', 'ارجع هنا ودوس «جرّب تاني».']
  if (APP && ANDROID) return ['افتح «الإعدادات» في الموبايل ← التطبيقات ← شات كيمت (أو Chrome) ← الأذونات ← الميكروفون ← «السماح».', 'ارجع هنا ودوس «جرّب تاني».']
  if (SAMSUNG) return ['دوس على القفل 🔒 جنب اللينك فوق ← الأذونات ← الميكروفون ← «سماح».', 'لو مالقيتهاش: إعدادات الموبايل ← التطبيقات ← Samsung Internet ← الأذونات ← الميكروفون ← سماح.', 'ارجع هنا ودوس «جرّب تاني».']
  if (CHROME && ANDROID) return ['دوس على القفل 🔒 (أو ⚙) اللي جنب اللينك فوق خالص.', 'اختار «الأذونات» ← «الميكروفون» ← «سماح».', 'لو مالقيتهاش: إعدادات الموبايل ← التطبيقات ← Chrome ← الأذونات ← الميكروفون ← «السماح أثناء استخدام التطبيق».', 'ارجع هنا ودوس «جرّب تاني» (أو حدّث الصفحة).']
  if (CHROME) return ['دوس على القفل 🔒 اللي جنب اللينك فوق ← «الميكروفون» ← «سماح».', 'حدّث الصفحة، أو دوس «جرّب تاني».']
  return ['اسمح للموقع يستخدم الميكروفون من القفل 🔒 جنب اللينك أو من إعدادات المتصفح.', 'ارجع هنا ودوس «جرّب تاني».']
}

const TITLES = { nortc: '📵 متصفحك قافل الصوت', denied: '🎙 المتصفح مانع المايك', nomic: '🎙 مفيش مايك', busy: '🎙 المايك مشغول', other: '🎙 المايك مش راضي يشتغل' }

export default function MicFix({ kind, onRetry, onClose }) {
  return (
    <Sheet onClose={onClose} className="micfix">
      <h3>{TITLES[kind] || TITLES.other}</h3>
      {kind === 'nortc' && <p className="micfix-why">المتصفح ده قافل خاصية المكالمات الصوتية (WebRTC)، فمش هتقدر تتكلم ولا تسمع في الغرف الصوتية منه. المشكلة مش في النت ولا في المايك. الحل:</p>}
      {kind === 'nortc' && IOS_OTHER && <SafariBtns />}
      {kind === 'denied' && <p className="micfix-why">المتصفح مش مدّي الشات إذن يستخدم المايك، فصوتك مش بيوصل. ده بيتصلّح في ثانية:</p>}
      <ol className="micfix-steps">{steps(kind).map((s, i) => <li key={i}>{s}</li>)}</ol>
      <div className="micfix-act">
        {kind !== 'nortc' && <button type="button" className="pill-btn pill-gold" onClick={onRetry}>🎙 جرّب تاني</button>}
        <button type="button" className="pill-btn" onClick={() => location.reload()}>🔄 حدّث الصفحة</button>
      </div>
    </Sheet>
  )
}
