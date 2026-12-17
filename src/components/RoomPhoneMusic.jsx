// 🎵 أيقونة «وضع الموسيقى» (التحكم نفسه في شاشة «الصوت» وفي «تحكم سريع»)
import './room-phone-music.css'

// أيقونة موبايل عليه نوتة — بنفس لون أيقونات إعدادات الغرفة
export function PhoneMusicIcon() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="6" y="2.5" width="12" height="19" rx="2.6" />
      <path d="M10.5 18.5h3" />
      <path d="M13.6 6.6v6.2" />
      <path d="M13.6 6.6l2.2.8" />
      <circle cx="12" cy="13" r="1.7" fill="currentColor" stroke="none" />
    </svg>
  )
}
