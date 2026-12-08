// 🔔 رسايل الخاص جوه الغرفة الصوتية: إشعار صغير + رد سريع من غير ما تخرج من الغرفة
// بيستخدم نظام الخاص الموجود زي ما هو: useChats (الاستقبال اللحظي) و sendDM (السيرفر بيتأكد من الحظر والخصوصية)
// الاتصال الصوتي في voiceSession على مستوى التطبيق، فالإشعار والرد مالهمش أي علاقة بالمايك أو الصوت
// الإشعار بيوصل للمستلم بس (قاعدة السيرفر: كل واحد بيشوف محادثاته هو بس)
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useChats, useUser, sendDM, otherOf } from '../dm.js'
import { useAuth } from '../auth.jsx'
import { Avatar } from './ui.jsx'
import { colorIndex } from '../rooms.js'

const BELL = `${import.meta.env.BASE_URL}dm/bell.webp`
const SHOW_MS = 8000

export default function RoomDMNotice({ showToast }) {
  const { user, privacy } = useAuth()
  const me = user.uid
  const { chats } = useChats(me)
  const navigate = useNavigate()
  const [q, setQ] = useState([]) // [{ chat, other, text, key }]
  const [reply, setReply] = useState(null)
  const seen = useRef(null) // آخر رسالة شفناها في كل محادثة (علشان القديم مايظهرش أول ما تدخل)
  const off = privacy?.notif?.dms === false

  useEffect(() => {
    if (!chats) return
    const first = !seen.current
    if (first) seen.current = new Map()
    const fresh = []
    for (const c of chats) {
      const id = c.last?.id || ''
      const prev = seen.current.get(c.id)
      seen.current.set(c.id, id)
      if (first || !id || prev === id) continue
      if (c.last.uid === me || !(c.unread?.[me] > 0)) continue
      fresh.push({ chat: c.id, other: otherOf(c, me), text: c.last.text || '…', key: id, req: c.req?.status === 'pending' && c.req.from !== me })
    }
    if (!fresh.length || off) return
    // نفس الشخص بعت كذا رسالة ورا بعض: كارت واحد بآخر رسالة
    setQ((cur) => { let n = cur; for (const f of fresh) n = [...n.filter((x) => x.chat !== f.chat), f]; return n.slice(-4) })
  }, [chats, me, off])

  const cur = q[0] || null
  // بيختفي لوحده (إلا لو بترد)
  useEffect(() => {
    if (!cur || reply) return
    const t = setTimeout(() => setQ((x) => x.slice(1)), SHOW_MS)
    return () => clearTimeout(t)
  }, [cur?.key, reply]) // eslint-disable-line react-hooks/exhaustive-deps

  const dismiss = () => setQ((x) => x.slice(1))
  const openReply = () => { setReply(cur); dismiss() }

  return (
    <>
      {cur && !reply && <Notice n={cur} onReply={openReply} onDismiss={dismiss} />}
      {reply && <QuickReply n={reply} me={me} onClose={() => setReply(null)} showToast={showToast} onOpen={() => { setReply(null); navigate(`/dm/${reply.other}`) }} />}
    </>
  )
}

function useWho({ uid, size }) {
  const u = useUser(uid)
  const name = u?.name || 'عضو'
  return { name, face: <Avatar text={name.charAt(0)} c={colorIndex(uid)} size={size} round src={u?.avatar} /> }
}

function Notice({ n, onReply, onDismiss }) {
  const { name, face } = useWho({ uid: n.other, size: 40 })
  return (
    <div className="rdm" role="status" aria-live="polite" key={n.key}>
      <img className="rdm-bell" src={BELL} alt="" aria-hidden="true" />
      <span className="rdm-face">{face}</span>
      <span className="rdm-body">
        <b>{name}<small>{n.req ? ' · طلب رسايل' : ' · رسالة خاصة'}</small></b>
        <span className="rdm-text">{n.text}</span>
        <span className="rdm-btns">
          <button type="button" className="rdm-go" onClick={onReply}>↩ رد سريع</button>
          <button type="button" className="rdm-no" onClick={onDismiss}>تجاهل</button>
        </span>
      </span>
    </div>
  )
}

function QuickReply({ n, me, onClose, onOpen, showToast }) {
  const { name, face } = useWho({ uid: n.other, size: 34 })
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const inp = useRef(null)
  useEffect(() => { inp.current?.focus() }, [])
  const send = async (e) => {
    e.preventDefault()
    const t = text.trim()
    if (!t || busy) return
    setBusy(true)
    try {
      await sendDM({ me, other: n.other, kind: 'text', text: t })
      showToast?.(`اتبعت لـ ${name} ✓`)
      onClose()
    } catch (er) {
      showToast?.(er?.code === 'permission-denied' ? 'العضو ده مش بيستقبل رسايل خاصة منك' : er?.response?.message || 'الرسالة ماتبعتتش، جرّب تاني')
      setBusy(false)
    }
  }
  return (
    <>
      <button type="button" className="rdm-scrim" aria-label="إغلاق" onClick={onClose} />
      <form className="rdm-reply" onSubmit={send}>
        <div className="rdm-reply-h">
          {face}
          <b>{name}</b>
          <button type="button" className="rdm-open" onClick={onOpen}>افتح المحادثة ›</button>
          <button type="button" className="rdm-x" aria-label="إغلاق" onClick={onClose}>✕</button>
        </div>
        <p className="rdm-quote">{n.text}</p>
        <div className="rdm-row">
          <input ref={inp} value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} placeholder={`رد على ${name}...`} />
          <button type="submit" className="rdm-send" disabled={!text.trim() || busy}>{busy ? '...' : 'ابعت'}</button>
        </div>
        <small className="rdm-note">🔒 الرد بيروح له بس — محدش في الغرفة بيشوفه، والمايك والصوت شغالين عادي</small>
      </form>
    </>
  )
}
