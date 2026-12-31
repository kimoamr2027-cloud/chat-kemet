import { useLocation } from 'react-router-dom'
import { useAuth } from '../auth.jsx'
import { useEffect } from 'react'
import { usePresenceHeartbeat } from '../presence.js'
import { markNewbie } from './welcome/NewbieTasks.jsx'

// بيحدّث "متصل الآن" والغرفة اللي انت فيها
export default function PresenceKeeper() {
  const { user, profile, privacy } = useAuth()
  const { pathname } = useLocation()
  const room = (/^\/(?:rooms|voice)\/([^/]+)$/.exec(pathname) || [])[1] || ''
  // 🌱 مهام العضو الجديد: دخل غرفة صوتية / بعت هدية
  const uid = user?.uid
  useEffect(() => { if (/^\/voice\/[^/]+$/.test(pathname)) markNewbie(uid, 'room') }, [pathname, uid])
  useEffect(() => {
    const f = () => markNewbie(uid, 'gift')
    window.addEventListener('kemet-gift-sent', f)
    return () => window.removeEventListener('kemet-gift-sent', f)
  }, [uid])
  usePresenceHeartbeat(user && profile ? user.uid : null, room, privacy.showOnline !== false, profile?.name)
  return null
}
