// 🗿 ستيكرات كيمت: الأرقام من ١٠٠ وطالع (٠–٥ هي الستيكرات القديمة، بتفضل تظهر في الرسايل القديمة بس)
const BASE = import.meta.env.BASE_URL
export const STICKER_PACKS = [
  { name: 'فراعنة', icon: '🗿', from: 100, to: 171 },
  { name: 'وشوش', icon: '😄', from: 200, to: 249 },
  { name: 'حكايات', icon: '🐊', from: 300, to: 335 },
  { name: 'كيمت', icon: '🐪', from: 400, to: 459 },
  { name: 'كلام', icon: '💬', from: 500, to: 532 },
  { name: 'رموز', icon: '👍', from: 600, to: 628 },
]
export const packIds = (p) => Array.from({ length: p.to - p.from + 1 }, (_, k) => p.from + k)
export const isNewSticker = (i) => STICKER_PACKS.some((p) => i >= p.from && i <= p.to)
export const stickerUrl = (i) => `${BASE}stickers/${i}.webp`
