// 🐧💣 شريط صغير جوه الروم: «فلان دعاك لـ…» (من غير ما يحمّل اللعبة نفسها)
// بيتابع config/<prefix><room> لحظياً، وبيظهر بس لو أنا في قايمة المدعوين
// الافتراضي: معركة الجليد. والقنبلة المجنونة بتبعت prefix/api/label بتوعها
import { useEffect, useState } from 'react'
import { pb } from '../pb/client.js'

export default function IceInvite({ room, onOpen, prefix = 'icelb_', api = 'ice', emoji = '🐧', label = 'لمعركة الجليد' }) {
  const [lb, setLb] = useState(null)
  const [hide, setHide] = useState('')
  useEffect(() => {
    if (!room) return
    let on = true, unsub = null
    pb.collection('config').getOne(prefix + room, { requestKey: null }).then((r) => { if (on) setLb(r.data) }).catch(() => {})
    pb.collection('config').subscribe(prefix + room, (e) => { if (on) setLb(e.record?.data || null) }).then((u) => { unsub = u }).catch(() => {})
    return () => { on = false; try { unsub?.() } catch (_) { /* */ } }
  }, [room, prefix])
  const me = pb.authStore.record?.id
  if (!lb || lb.status !== 'lobby' || !(lb.inv || []).includes(me) || hide === lb.id) return null
  if (Date.now() - (lb.created || 0) > 15 * 60000) return null
  const decline = () => { setHide(lb.id); pb.send('/api/kemet/' + api + '/lobby', { method: 'POST', body: { action: 'decline', room, id: lb.id }, requestKey: null }).catch(() => {}) }
  return (
    <div className="gc-invite" role="status">
      <span>{emoji} <b>{lb.hostName}</b> دعاك {label}</span>
      <button type="button" onClick={() => { setHide(lb.id); onOpen() }}>العب</button>
      <button type="button" className="no" onClick={decline} aria-label="رفض">✕</button>
    </div>
  )
}
