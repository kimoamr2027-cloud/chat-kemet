// 🌱 جنب سطر «فلان دخل القاعة»: لو العضو جديد بتظهر علامة علشان الناس ترحّب بيه
import { useUser } from '../../dm.js'
import { isNewbie, useRewardsPublic } from '../../welcome.js'
import './welcome.css'

export default function NewbieTag({ uid }) {
  const u = useUser(uid)
  const pub = useRewardsPublic()
  const days = pub?.newBadgeDays ?? 7
  if (!u || !days || !isNewbie(u, days)) return null
  return <span className="mb-chip mb-new v-newbie">🌱 عضو جديد نوّر</span>
}
