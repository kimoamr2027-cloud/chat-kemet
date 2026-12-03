// 🎙 موجات الصوت و🏛 خلفيات الحفلات (رسم CSS متحرك) — الأسعار هنا للعرض بس، اللي بيتحسب في server/pb_hooks/perkslib.js
export const WAVES = [
  { id: 'gold', name: 'هالة الدهب', price: 6000, days: 30 },
  { id: 'nile', name: 'موج النيل', price: 7000, days: 30 },
  { id: 'stars', name: 'نجوم الليل', price: 8000, days: 30 },
  { id: 'lotus', name: 'لوتس وردي', price: 9000, days: 30 },
  { id: 'fire', name: 'نار رع', price: 12000, days: 30 },
]
export const THEMES = [
  { id: 'nile', name: 'ليل النيل', price: 15000, days: 30 },
  { id: 'ra', name: 'شمس رع', price: 18000, days: 30 },
  { id: 'lotus', name: 'حديقة اللوتس', price: 18000, days: 30 },
  { id: 'giza', name: 'أهرامات الجيزة', price: 22000, days: 30 },
]
export const waveInfo = (id) => WAVES.find((x) => x.id === id) || null
export const themeInfo = (id) => THEMES.find((x) => x.id === id) || null
