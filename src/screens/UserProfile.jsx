// 👤 بروفايل أي عضو (/u/:uid) — من الشات، الخاص، المتابعين، البحث، الهدايا، الداعمين، الإشعارات...
// نفس البروفايل الملكي الموحّد. /u/<أنا>?as=public = «بروفايلي زي ما الناس شايفاه» (من الإعدادات)
import { useLocation, useParams } from 'react-router-dom'
import BottomNav from '../components/BottomNav.jsx'
import { useToast } from '../components/ui.jsx'
import UnifiedProfile from '../components/profile/UnifiedProfile.jsx'

export default function UserProfile() {
  const { uid } = useParams()
  const { search } = useLocation()
  const [toast, showToast] = useToast()
  return (
    <main className="screen up-screen">
      <div className="scroll">
        <UnifiedProfile key={uid} uid={uid} publicView={new URLSearchParams(search).get('as') === 'public'} showToast={showToast} />
      </div>
      {toast}
      <BottomNav />
    </main>
  )
}
