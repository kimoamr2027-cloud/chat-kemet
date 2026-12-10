// طبقات البروفايل الملكي (public/assets/profile-premium) — متولّدة من التصميم المعتمد بـ tools/profile-premium/extract.py
import { pb } from '../../pb/client.js'

const D = `${import.meta.env.BASE_URL}assets/profile-premium/`
export const A = {
  bgTop: D + 'bg-top.webp', pillarLeft: D + 'pillar-left.webp', pillarRight: D + 'pillar-right.webp', floor: D + 'floor-glow.webp',
  settings: D + 'icon-settings.webp', frameAvatar: D + 'frame-avatar.webp', royalFrame: D + 'frame-royal-wings.webp', crown: D + 'crown.webp', crownSmall: D + 'crown-small.webp',
  frameHeart: D + 'frame-heart.webp', heartSmall: D + 'heart-small.webp', plateId: D + 'plate-id.webp',
  pillL: D + 'pill-left.webp', pillM: D + 'pill-mid.webp', pillR: D + 'pill-right.webp', badgeLv: D + 'badge-lv.webp', badgeLv2: D + 'badge-lv2.webp', badgeVip: D + 'badge-vip.webp',
  bio: D + 'bar-bio.webp', couple: D + 'card-couple.webp', stats: D + 'panel-stats.webp', wide: D + 'btn-wide.webp',
  wallet: D + 'card-wallet.webp', store: D + 'card-store.webp', gifts: D + 'btn-gifts.webp', sups: D + 'btn-supporters.webp',
  info: D + 'icon-info.webp', link: D + 'icon-link.webp',
  shaftL: D + 'pillar-shaft-left.webp', shaftR: D + 'pillar-shaft-right.webp',
}

const IS_PB = import.meta.env.VITE_BACKEND === 'pb'
// 🖼 خلفية العضو المخصوصة (الغلاف اللي رفعه) — من غيرها الخلفية الفرعونية الافتراضية
export const hasCover = (person) => !!(IS_PB && person?.cover && person?.collectionId)
export function coverUrl(person, { full = false } = {}) {
  try { return pb.files.getURL(person, person.cover, full ? undefined : { thumb: '720x0' }) } catch { return '' }
}

export function coverVideoUrl(person) {
  return IS_PB && person?.coverVideo && person?.collectionId ? pb.files.getURL(person, person.coverVideo) : ''
}

const clamp = (value, min, max) => Math.min(max, Math.max(min, Number(value) || 0))

export function coverStyle(url, framing) {
  const x = clamp(framing?.coverX, -50, 50)
  const y = clamp(framing?.coverY, 0, 100)
  const zoom = clamp(framing?.coverZoom, 0, 100)
  return {
    '--cover-photo': url ? `url("${url}")` : undefined,
    '--cover-x': `${50 + x}%`,
    '--cover-x-offset': `${x}%`,
    '--cover-y': `${y}%`,
    '--cover-zoom': 1 + zoom / 100,
  }
}
