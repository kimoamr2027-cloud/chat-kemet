// 👤 «صفحتي»: البروفايل الملكي الموحّد بتاعي (نفس شكل بروفايل أي عضو) — التعديل والإعدادات من ⚙
import BottomNav from '../components/BottomNav.jsx'
import { useToast } from '../components/ui.jsx'
import { useAuth } from '../auth.jsx'
import UnifiedProfile from '../components/profile/UnifiedProfile.jsx'

export default function Me() {
  const { user } = useAuth()
  const [toast, showToast] = useToast()
  return (
    <main className="screen up-screen">
      <div className="scroll">
        <UnifiedProfile uid={user.uid} showToast={showToast} />
      </div>
      {toast}
      <BottomNav />
    </main>
  )
}
