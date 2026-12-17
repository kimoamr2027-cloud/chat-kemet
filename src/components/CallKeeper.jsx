import { lazyScreen } from '../lazyScreen.js'
// 📞 بيسمع المكالمات الجاية في أي شاشة (اشتراك واحد خفيف)، وشاشة المكالمة نفسها بتتحمّل بس لما يبقى فيه مكالمة
import { Suspense, useEffect, useState } from 'react'
import { useAuth } from '../auth.jsx'
import { useCall, setCall, getCall, watchCalls, ringingFor, registerFcm, reminders, dropReminder, dial } from '../calls.js'
import { nativeFcmToken, onNative } from '../native.js'
import './call-remind.css'

const CallScreen = lazyScreen(() => import('./CallScreen.jsx'))
const RING_MS = 45000
const createdAt = (r) => { const t = new Date(String(r.created || '').replace(' ', 'T')).getTime(); return isNaN(t) ? Date.now() : t }

// «رد» من إشعار الموبايل: التطبيق بيفتح على ...?callans=<رقم المكالمة> فبنرد على طول
const wantsAnswer = (id) => typeof location !== 'undefined' && location.hash.includes(`callans=${id}`)

function incoming(r) {
  if (getCall() || Date.now() - createdAt(r) > RING_MS) return
  setCall({ id: r.id, dir: 'in', other: r.caller, otherName: r.callerName, status: 'ringing', created: createdAt(r), ringMs: RING_MS, autoAnswer: wantsAnswer(r.id) })
}

// ⏰ التذكير اللي اتطلب من شاشة المكالمة: شريط صغير فوق فيه «اتصل»
function Reminder({ busy }) {
  const [due, setDue] = useState(null)
  useEffect(() => {
    const check = () => setDue(reminders().find((r) => r.at <= Date.now()) || null)
    check()
    const t = setInterval(check, 15000)
    return () => clearInterval(t)
  }, [])
  if (!due || busy) return null
  const close = () => { dropReminder(due.uid); setDue(null) }
  return (
    <div className="cs-remind" role="status">
      <span>⏰ فكّرتك: كلّم {due.name || 'العضو'}</span>
      <button type="button" className="cs-remind-call" onClick={() => { close(); dial(due.uid, due.name).catch(() => {}) }}>اتصل</button>
      <button type="button" className="cs-remind-x" aria-label="إخفاء" onClick={close}>✕</button>
    </div>
  )
}

export default function CallKeeper() {
  const { user, profile } = useAuth()
  const me = user && profile ? user.uid : null
  const c = useCall()
  useEffect(() => {
    if (!me) return undefined
    let alive = true
    ringingFor(me).then((r) => { if (alive && r) incoming(r) })
    const off = watchCalls((r) => {
      if (r.callee === me && r.status === 'ringing') return incoming(r)
      const cur = getCall()
      if (!cur || cur.id !== r.id || cur.status === r.status) return
      if (r.status === 'accepted') {
        // المتصل: التاني رد
        if (cur.dir === 'out') setCall({ ...cur, status: 'accepted', answeredAt: Date.now() })
        return
      }
      if (['ended', 'declined', 'missed'].includes(cur.status) || cur.status === 'canceled' || cur.status === 'failed') return
      // المتصل قفل وهي بترن عند التاني = «اتلغت»
      const st = cur.dir === 'in' && r.status === 'missed' ? 'canceled' : r.status
      setCall({ ...cur, status: st })
    })
    return () => { alive = false; off() }
  }, [me])
  useEffect(() => { if (!me && getCall()) setCall(null) }, [me])
  // التطبيق اتفتح من «رد» والمكالمة ظاهرة أصلاً
  useEffect(() => {
    const onHash = () => { const x = getCall(); if (x && x.dir === 'in' && x.status === 'ringing' && wantsAnswer(x.id)) setCall({ ...x, autoAnswer: true }) }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  // 🔔 تطبيق أندرويد: نسجّل رقم الجهاز علشان الرنّة توصل والتطبيق مقفول
  useEffect(() => {
    if (!me) return undefined
    const t = nativeFcmToken()
    if (t) registerFcm(t)
    return onNative(({ action, state }) => { if (action === 'fcm' && state) registerFcm(state) })
  }, [me])
  return (
    <>
      {me && <Reminder busy={!!c} />}
      {c && <Suspense fallback={null}><CallScreen /></Suspense>}
    </>
  )
}
