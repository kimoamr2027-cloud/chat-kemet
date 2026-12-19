// 🎁 شريط صغير «مكافآتي» في صفحة الحفلات (بيظهر بس لو الأدمن مشغّل مكافأة)
import { Link } from 'react-router-dom'
import { useRewardsPublic } from '../../welcome.js'
import './welcome.css'

export default function RewardsPill() {
  const pub = useRewardsPublic()
  if (!pub || !(pub.streakOn || pub.levelsOn || pub.wheelOn)) return null
  return (
    <Link to="/rewards" className="rw-pill">
      <span aria-hidden="true">🎁</span>
      <b>مكافآتي</b>
      <small>{pub.wheelOn ? 'لفّة عجلة مجانية كل يوم 🎡' : 'أيام الدخول والمستوى'}</small>
      <i aria-hidden="true">‹</i>
    </Link>
  )
}
