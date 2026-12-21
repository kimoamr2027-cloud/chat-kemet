// تخزين على الجهاز لحد ما نربط Firebase
import { useEffect, useState } from 'react'

function read(key, fallback) {
  try {
    const v = localStorage.getItem(key)
    return v ? { ...fallback, ...JSON.parse(v) } : fallback
  } catch {
    return fallback
  }
}
function write(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true } catch { return false }
}

const SETTINGS_KEY = 'kemet-settings'

// صورة البروفايل وصوري بيتحفظوا على الجهاز لحد ما نعمل رفع الصور
export const loadLocalPhotos = (uid) => read('kemet-photos-' + uid, { avatar: '', photos: [] })
export const saveLocalPhotos = (uid, v) => write('kemet-photos-' + uid, v)

// 🎨 الثيمات: كل ثيم بيغيّر ألوان الشات كله (الغامقين بيشتغلوا فوق الوضع الليلي)
export const SKINS = [
  // ✨ اللؤلؤي: ألوان «الأبيض الملكي» بخلفية لؤلؤي ودهبي، وده الأساسي لأي حد ماختارش لون
  { id: 'pearl', name: 'اللؤلؤي الدهبي', dark: false, css: 'white', sw: ['#FBF8F1', '#C9A04A'], meta: '#FFFFFF' },
  { id: 'kimt', name: 'كيمت لايف', dark: true, sw: ['#3A1466', '#E0409C'], meta: '#1A0B30' },
  { id: 'sand', name: 'الرملي الحجري', dark: false, sw: ['#F1E6D3', '#8A5A1C'], meta: '#FFFFFF' },
  { id: 'white', name: 'الأبيض الملكي', dark: false, sw: ['#FFFFFF', '#D4A23C'], meta: '#FFFFFF' },
  { id: 'pink', name: 'الوردي الفرعوني', dark: false, sw: ['#FFE3EC', '#D6457E'], meta: '#FFE7EF' },
  { id: 'blue', name: 'الأزرق الملكي', dark: true, sw: ['#13234B', '#D9A54A'], meta: '#0A1530' },
  { id: 'purple', name: 'البنفسجي الملكي', dark: true, sw: ['#34195E', '#D9A54A'], meta: '#170B2B' },
  { id: 'green', name: 'الأخضر الفرعوني', dark: true, sw: ['#0F3A2C', '#D9A54A'], meta: '#061C15' },
  { id: 'black', name: 'الأسود الذهبي الأحمر', dark: true, sw: ['#181513', '#D7261E'], meta: '#0A0908' },
  { id: 'night', name: 'الليلي', dark: true, sw: ['#221D17', '#D9A54A'], meta: '#221D17' },
]
export const skinOf = (s) => SKINS.find((k) => k.id === (s.skin || (s.dark ? 'night' : 'pearl'))) || SKINS[0]

export const defaultSettings = {
  dark: false,
  lang: 'ar',
  on: { dms: true, mentions: true, rooms: false, sound: true, joins: true },
}

export function applyTheme(s) {
  const k = skinOf(s)
  document.documentElement.dataset.theme = k.dark ? 'dark' : 'light'
  document.documentElement.dataset.skin = k.css || k.id
  document.documentElement.dataset.art = k.id
  // 🖼 صورة الثيم كخلفية للشات كله (الرملي والليلي من غير صورة)
  const art = ['pearl', 'kimt', 'sand', 'white', 'pink', 'blue', 'purple', 'green', 'black'].includes(k.id) ? k.id : ''
  document.documentElement.style.setProperty('--skin-img', art ? `url("${import.meta.env.BASE_URL}skins/${art}.webp")` : 'none')
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', k.meta)
}

export function useSettings() {
  const [s, setS] = useState(() => read(SETTINGS_KEY, defaultSettings))
  useEffect(() => { write(SETTINGS_KEY, s); applyTheme(s) }, [s])
  return [s, (patch) => setS((prev) => ({ ...prev, ...patch }))]
}
