// 🌱 «عضو جديد» (أول كام يوم) و🎂 ذكرى التسجيل — بيتحسبوا من تاريخ التسجيل، مفيش أي بيانات زيادة
import { anniversaryOf, isNewbie, useRewardsPublic } from '../../welcome.js'
import './welcome.css'

export default function MemberChips({ person }) {
  const pub = useRewardsPublic()
  const days = pub?.newBadgeDays ?? 7
  const nb = days > 0 && isNewbie(person, days)
  const an = !nb && anniversaryOf(person)
  if (!nb && !an) return null
  return <div className="mb-chips">{nb && <span className="mb-chip">🌱 عضو جديد</span>}{an && <span className="mb-chip mb-anniv">🎂 {an}</span>}</div>
}
