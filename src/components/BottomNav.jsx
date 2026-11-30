import { NavLink } from 'react-router-dom'
import { GoldIcon } from './SkinArt.jsx'
import { useOnlineCount } from '../presence.js'
import { useAuth } from '../auth.jsx'
import { useChats } from '../dm.js'
import { ar } from '../utils.js'

export default function BottomNav() {
  const cls = ({ isActive }) => `nav-item ${isActive ? 'nav-on' : ''}`
  const { user } = useAuth()
  const { chats } = useChats(user.uid)
  const online = useOnlineCount()
  const unread = (chats || []).reduce((n, c) => n + (c.unread?.[user.uid] || 0), 0)
  return (
    <nav className="bottom-nav">
      <NavLink to="/rooms" className={cls}><GoldIcon name="nav-home" size={26} />الغرف</NavLink>
      <NavLink to="/square" className={cls}><GoldIcon name="nav-square" size={26} />الميدان</NavLink>
      <NavLink to="/messages" className={cls}>
        <span className="nav-icon"><GoldIcon name="nav-messages" size={26} />{unread > 0 && <span className="nav-badge">{unread > 99 ? '٩٩+' : ar(unread)}</span>}</span>
        الرسائل
      </NavLink>
      <NavLink to="/online" className={cls}>
        <span className="nav-icon"><GoldIcon name="nav-online" size={26} />{online > 0 && <span className="nav-badge nav-badge-on">{online > 99 ? '٩٩+' : ar(online)}</span>}</span>
        المتصلين
      </NavLink>
      <NavLink to="/games" className={cls}><GoldIcon name="nav-games" size={26} />الألعاب</NavLink>
      <NavLink to="/me" className={cls}><GoldIcon name="nav-me" size={26} />أنا</NavLink>
    </nav>
  )
}
