import { useSyncExternalStore } from 'react'
// 🎨 صور الثيمات: الصورة الكبيرة بتاعة كل ثيم، والأيقونات الدهبي
const BASE = import.meta.env.BASE_URL
const ARTS = { kimt: 'kimt', sand: 'sand', white: 'white', pink: 'pink', blue: 'blue', purple: 'purple', green: 'green', black: 'black' }
// مكان الوش في كل صورة (علشان البانر العريض يقص صح)
const FOCUS = { kimt: '50% 60%', sand: '30% 22%', white: '55% 30%', pink: '55% 30%', blue: '45% 24%', purple: '55% 28%', green: '45% 20%', black: '45% 22%' }
export const currentSkin = () => (typeof document !== 'undefined' && document.documentElement.dataset.skin) || 'sand'
// الثيم الحالي (وبيتحدّث لما العضو يغيّر الثيم)
function subSkin(cb) {
  if (typeof MutationObserver === 'undefined') return () => {}
  const o = new MutationObserver(cb)
  o.observe(document.documentElement, { attributes: true, attributeFilter: ['data-skin'] })
  return () => o.disconnect()
}
export const useSkin = () => useSyncExternalStore(subSkin, currentSkin, () => 'sand')
// الثيمات اللي ليها أيقونات خاصة بيها (والباقي بياخد الدهبي العادي)
const SKIN_ICONS = new Set(['sand', 'white', 'pink', 'blue', 'purple', 'green', 'black'])
const SKIN_NAV = new Set(['sand', 'white', 'pink', 'purple', 'green', 'black'])
const iconSkin = (skin) => (skin === 'kimt' ? 'purple' : skin) // كيمت لايف بياخد أيقونات البنفسجي
const hasSet = (name, skin) => (name.startsWith('nav-') ? SKIN_NAV : SKIN_ICONS).has(skin)
export const goldIcon = (name, skin) => `${BASE}icons/${hasSet(name, iconSkin(skin)) ? `${iconSkin(skin)}-` : ''}${name}.webp`

export function GoldIcon({ name, size = 30, className = '' }) {
  const skin = useSkin()
  return <img className={`gold-ic ${className}`} src={goldIcon(name, skin)} alt="" aria-hidden="true" width={size} height={size} loading="lazy" decoding="async" />
}

// البانر اللي فوق: صورة الثيم واسم الشات
export function SkinHero({ title = 'شات كيمت', sub = 'Chat Kemet', height = 150, children }) {
  const k = useSkin()
  const art = ARTS[k]
  if (!art) return null
  return (
    <div className={`skin-hero skin-hero-${k}`} style={{ height }}>
      <img src={`${BASE}skins/${art}.webp`} alt="" aria-hidden="true" style={{ objectPosition: FOCUS[k] }} />
      <span className="skin-hero-t"><b>{title}</b><small>{sub}</small></span>
      {children}
    </div>
  )
}
