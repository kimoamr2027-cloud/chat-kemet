// 🐧 شريط صغير جوه الروم: «فلان دعاك لمعركة الجليد» (من غير ما يحمّل اللعبة نفسها)
// بيتابع config/icelb_<room> لحظياً، وبيظهر بس لو أنا في قايمة المدعوين
import { useEffect, useState } from 'react'
import { pb } from '../pb/client.js'

export default function IceInvite({ room, onOpen }) {
  const [lb, setLb] = useState(null)
  const [hide, setHide] = useState('')
  useEffect(() => {
    if (!room) return
    let on = true, unsub = null
    pb.collection('config').getOne('icelb_' + room, { requestKey: null }).then((r) => { if (on) setLb(r.data) }).catch(() => {})
    pb.collection('config').subscribe('icelb_' + room, (e) => { if (on) setLb(e.record?.data || null) }).then((u) => { unsub = u }).catch(() => {})
    return () => { on = false; try { unsub?.() } catch (_) { /* */ } }
  }, [room])
  const me = pb.authStore.record?.id
  if (!lb || lb.status !== 'lobby' || !(lb.inv || []).includes(me) || hide === lb.id) return null
  if (Date.now() - (lb.created || 0) > 15 * 60000) return null
  const decline = () => { setHide(lb.id); pb.send('/api/kemet/ice/lobby', { method: 'POST', body: { action: 'decline', room, id: lb.id }, requestKey: null }).catch(() => {}) }
  return (
    <div className="gc-invite" role="status">
      <span>🐧 <b>{lb.hostName}</b> دعاك لمعركة الجليد</span>
      <button type="button" onClick={() => { setHide(lb.id); onOpen() }}>العب</button>
      <button type="button" className="no" onClick={decline} aria-label="رفض">✕</button>
    </div>
  )
}
