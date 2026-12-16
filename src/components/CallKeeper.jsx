// 📞 بيسمع المكالمات الجاية في أي شاشة (اشتراك واحد خفيف)، وشاشة المكالمة نفسها بتتحمّل بس لما يبقى فيه مكالمة
import { Suspense, lazy, useEffect } from 'react'
import { useAuth } from '../auth.jsx'
import { useCall, setCall, getCall, watchCalls, ringingFor, registerFcm, takeNativeCall, setAutoAnswer, nativeCallDone, nativeCallShown } from '../calls.js'
import { onNative } from '../native.js'

const CallScreen = lazy(() => import('./CallScreen.jsx'))
const RING_MS = 45000
const createdAt = (r) => { const t = new Date(String(r.created || '').replace(' ', 'T')).getTime(); return isNaN(t) ? Date.now() : t }

function incoming(r) {
  if (getCall() || Date.now() - createdAt(r) > RING_MS) return
  setCall({ id: r.id, dir: 'in', other: r.caller, otherName: r.callerName, status: 'ringing', created: createdAt(r), ringMs: RING_MS })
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

  // 📞 تطبيق أندرويد: نسجّل الموبايل علشان يرن والتطبيق مقفول، وناخد المكالمة اللي اتفتحت من الإشعار
  useEffect(() => {
    if (!me) return undefined
    registerFcm(me)
    const fromNotification = () => {
      const n = takeNativeCall()
      if (!n || !n.id) return
      if (n.act === 'answer') setAutoAnswer(n.id)
      const cur = getCall()
      if (cur && cur.id === n.id) { if (n.act === 'answer') setCall({ ...cur }); return }
      // الصفحة لسه فاتحة أو الاتصال اللحظي كان واقف: نجيب المكالمة من السيرفر
      ringingFor(me).then((r) => { if (r && r.id === n.id) incoming(r) })
    }
    fromNotification()
    const off = onNative((d) => {
      if (d.action === 'fcm') registerFcm(me, d.state)
      else if (d.action === 'call') fromNotification()
    })
    return off
  }, [me])
  // المكالمة خلصت: شاشة القفل ترجع زي ما كانت
  useEffect(() => { if (!c) nativeCallDone() }, [c])
  // شاشة المكالمة الجاية ظهرت والتطبيق قدامك: الموقع هو اللي يرن، ورنة الإشعار تقف
  const ringingIn = c && c.dir === 'in' && c.status === 'ringing' ? c.id : ''
  useEffect(() => {
    if (!ringingIn) return undefined
    const stop = () => { if (!document.hidden) nativeCallShown(ringingIn) }
    stop()
    document.addEventListener('visibilitychange', stop)
    return () => document.removeEventListener('visibilitychange', stop)
  }, [ringingIn])
  if (!c) return null
  return <Suspense fallback={null}><CallScreen /></Suspense>
}
