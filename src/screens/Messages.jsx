import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import BottomNav from '../components/BottomNav.jsx'
import { Avatar, SearchBox, Tabs, UserName } from '../components/ui.jsx'
import { useAuth } from '../auth.jsx'
import { isAdminUid } from '../roles.js'
import { useUserOnline, useOnlineCount } from '../presence.js'
import { OnlinePanel, useFriendReqs } from './Online.jsx'
import { useChats, useUser, otherOf } from '../dm.js'
import { fmtWhen, colorIndex } from '../rooms.js'
import { ar } from '../utils.js'

function ChatRow({ chat, me, q, roles }) {
  const other = otherOf(chat, me)
  const u = useUser(other)
  const online = useUserOnline(other)
  const name = u?.name || '...'
  if (q && !name.includes(q)) return null
  const unread = chat.unread?.[me] || 0
  const mine = chat.last?.uid === me
  return (
    <Link to={`/dm/${other}`} className="card row-card">
      <div className="avatar-wrap">
        <Avatar text={name.charAt(0)} c={colorIndex(other)} size={54} round src={u?.avatar} uid={other} />
        {online && <span className="online-dot" aria-label="متصل" />}
      </div>
      <div className="row-body">
        <div className="row-line">
          <span className="row-title"><UserName name={name} role={isAdminUid(roles, other) ? 'admin' : null} uid={other} /></span>
          <span className="row-time">{fmtWhen(chat.at)}</span>
        </div>
        <div className="row-line">
          <span className={`row-sub ${unread ? 'row-sub-strong' : ''}`}>{chat.req?.status === 'pending' && chat.req.from !== me ? '📩 طلب رسالة · ' : ''}{mine ? 'أنت: ' : ''}{chat.last?.text}</span>
          {unread > 0 && <span className="badge badge-sm">{ar(unread)}</span>}
        </div>
      </div>
    </Link>
  )
}

// الرسايل: ٣ تابات — محادثاتي، المتصلين دلوقتي، أصحابي
const TABS = ['chats', 'online', 'friends']
export default function Messages() {
  const { user, roles } = useAuth()
  const [q, setQ] = useState('')
  const { chats, error } = useChats(user.uid)
  const [sp, setSp] = useSearchParams()
  const tab = TABS.includes(sp.get('t')) ? sp.get('t') : 'chats'
  const setTab = (t) => { setQ(''); setSp(t === 'chats' ? {} : { t }, { replace: true }) }
  const online = useOnlineCount()
  const reqs = useFriendReqs(user.uid)

  return (
    <main className="screen">
      <header className="head head-col">
        <h1 className="h-big">الرسائل</h1>
        <Tabs tabs={[['chats', 'محادثاتي'], ['online', online > 0 ? `المتصلين (${ar(online)})` : 'المتصلين'], ['friends', reqs ? `أصحابي (${ar(reqs)})` : 'أصحابي']]} value={tab} onChange={setTab} />
        {tab !== 'friends' && <SearchBox value={q} onChange={setQ} placeholder={tab === 'online' ? 'ابحث عن عضو بالاسم أو بالـ ID' : 'ابحث عن عضو'} />}
      </header>

      {tab === 'chats' ? (
        <div className="kemet-bg list list-tight">
          {error && <p className="empty">مقدرناش نجيب رسايلك. اتأكد من النت وجرب تاني.</p>}
          {!error && chats === null && <p className="empty">بيحمّل...</p>}
          {chats?.map((c) => <ChatRow key={c.id} chat={c} me={user.uid} q={q.trim()} roles={roles} />)}
          {chats?.length === 0 && (
            <p className="empty">مفيش محادثات لسه.<br />شوف مين متصل دلوقتي من تاب «المتصلين» وكلمه خاص.</p>
          )}
        </div>
      ) : <OnlinePanel tab={tab} q={q} />}

      <BottomNav />
    </main>
  )
}
