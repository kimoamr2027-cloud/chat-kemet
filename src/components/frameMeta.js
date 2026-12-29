// 🖼 نظام الإطارات الموحّد: بيانات كل إطار في مكان واحد + حساب المقاس من قطر الصورة
// الإطار ماينفعش يغيّر مقاس صورة العضو: الصورة بقطر ثابت (D)، والإطار بيتحسب منها:
//   عرض الإطار = D ÷ avatarOpeningRatio × frameScale
// avatarOpeningRatio = قطر فتحة الصورة ÷ عرض صورة الإطار (مش دقة الملف — الملف ممكن يبقى 300 أو 700 أو 1024)
// avatarCenterX/Y = مركز الفتحة كنسبة من عرض/طول صورة الإطار (للإطارات اللي فيها تاج أو أجنحة والفتحة مش في النص)
// offsetX/Y = تزحيق بسيط كنسبة من قطر الصورة، aspect = طول الإطار ÷ عرضه
// bounds = حدود الرسمة الظاهرة (من غير الشفاف) [x0, y0, x1, y1] كنسبة من الصورة — بتتقاس من الصورة نفسها (frameBounds.js)
import { useLegends, legendOf, isLegend } from '../legends.js'
import { isMemberArt, useMemberArt, useVipArt } from '../vipArt.js'
import { royalKit, royalArt } from '../vipRoyalKits.js'
import { isManaged, itemsOf, itemArt, useVipItems } from '../vipItems.js'
import { vipInfo } from '../vip.js'

const BASE = import.meta.env.BASE_URL
export const FRAME_DEFAULTS = { avatarOpeningRatio: 0.65, avatarCenterX: 0.5, avatarCenterY: 0.5, frameScale: 1, offsetX: 0, offsetY: 0, aspect: 1 }
const TUNE_KEYS = ['avatarOpeningRatio', 'avatarCenterX', 'avatarCenterY', 'frameScale', 'offsetX', 'offsetY']

// 🏺 الإطارات الفرعونية القديمة (صورة 512×512، فتحة نص قطرها ١٩٠÷٦٨٠ ومركزها عند ٣٧٠÷٦٨٠ من فوق)
export const FRAMES = [
  { id: 'boat', name: 'المركب المقدس', price: 6500 },
  { id: 'bastet', name: 'باستت المقدسة', price: 8000 },
  { id: 'maat', name: 'ميزان ماعت', price: 8500 },
  { id: 'obelisk', name: 'المسلة العظمى', price: 9000 },
  { id: 'cobra', name: 'الكوبرا الملكية', price: 9500 },
  { id: 'throne', name: 'العرش الملكي', price: 10000 },
  { id: 'isis', name: 'أجنحة إيزيس', price: 11000 },
  { id: 'sphinx', name: 'حارس الأهرام', price: 12000 },
  { id: 'anubis', name: 'تميمة أنوبيس', price: 13500 },
  { id: 'horus', name: 'حورس الصقر', price: 14000 },
  { id: 'mask', name: 'قناع الفرعون', price: 15000 },
  { id: 'karnak', name: 'بوابة الكرنك', price: 16000 },
].map((f) => ({ ...f, img: `${BASE}frames/${f.id}.webp?v=3` })).concat([
  // ✨ الإطارات المتحركة (CSS من غير صور)
  { id: 'a-orbit', name: 'مدار الطاقة', price: 20000, anim: true },
  { id: 'a-hiero', name: 'حلقة الهيروغليف', price: 22000, anim: true },
  { id: 'a-crystal', name: 'كرة الكريستال', price: 25000, anim: true },
  { id: 'a-sun', name: 'بوابة رع', price: 30000, anim: true },
])
const STATIC_OPENING = (2 * 190) / 680
const STATIC_CY = 370 / 680
// الإطارات المتحركة CSS: الصورة جواها 72% من الصندوق، والحلقات بتطلع برّه الصندوق بالنسب دي
export const CSS_OPENING = 0.72
const CSS_BOUNDS = { 'a-orbit': [0, 0, 1, 1], 'a-hiero': [0, 0, 1, 1], 'a-crystal': [-0.06, -0.06, 1.06, 1.06], 'a-sun': [-0.1, -0.1, 1.1, 1.1] }
// إطارات VIP القديمة (لو الطقم الملكي مقفول): الصورة جوه الإطار بالنسب دي من عرضه
const SWAN_OPENING = [0.82, 0.8, 0.78, 0.84, 0.83, 0.86].map((x) => x / 1.32)

// ضبط يدوي لإطار معيّن لو تصميمه محتاج (بيغلب أي قيمة تانية). مثال: 'lg-crown': { offsetY: 0.02 }
export const FRAME_TUNING = {}

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined)
function tune(meta, ...srcs) {
  for (const s of srcs) if (s) for (const k of TUNE_KEYS) if (num(s[k]) !== undefined) meta[k] = s[k]
  return meta
}
const fromOpening = (o, w = 1, h = 1) => {
  const [ox, oy, ow, oh] = o || [0.25, 0.25, 0.5, 0.5]
  return { avatarOpeningRatio: ow, avatarCenterX: ox + ow / 2, avatarCenterY: oy + oh / 2, aspect: (h || 1) / (w || 1) }
}

export const staticFrame = (id) => FRAMES.find((f) => f.id === id) || null

// بيرجّع بيانات الإطار (أو null لو مفيش إطار) — من غير hooks علشان تتجرّب لوحدها
// src: { legend, memberArt, vipLevel, vipOvr }
export function resolveFrameMeta(id, src = {}) {
  let m = null
  if (id && isMemberArt(id)) {
    const art = src.memberArt
    if (!art) return null
    const c = art.cfg || {}
    m = { ...FRAME_DEFAULTS, kind: 'member', id, art, ...fromOpening(c.o, c.fw, c.fh), boundsSrc: art.poster || (c.kind === 'sprite' ? '' : art.url) }
    tune(m, c)
  } else if (id && isLegend(id)) {
    const f = src.legend
    if (!f) return null
    m = { ...FRAME_DEFAULTS, kind: 'legend', id, legend: f, avatarOpeningRatio: 2 * f.hole, avatarCenterY: f.cy || 0.5, boundsSrc: f.still?.lg }
    tune(m, f)
  } else if (id && staticFrame(id)) {
    const f = staticFrame(id)
    m = f.anim
      ? { ...FRAME_DEFAULTS, kind: 'css', id, avatarOpeningRatio: CSS_OPENING, bounds: CSS_BOUNDS[id] || [0, 0, 1, 1] }
      : { ...FRAME_DEFAULTS, kind: 'static', id, src: f.img, avatarOpeningRatio: STATIC_OPENING, avatarCenterY: STATIC_CY, boundsSrc: f.img }
  } else if (src.vipLevel > 0) {
    const L = src.vipLevel, kit = royalKit(L)
    // 👑 مركز إدارة VIP: الإطار الافتراضي المنشور للمستوى (ولو مفيش = من غير إطار)
    if (kit && isManaged(L)) {
      const it = itemsOf(L, 'frame')[0]
      if (!it || (Array.isArray(it.cfg.places) && it.cfg.places.length && !it.cfg.places.includes('seat') && !it.cfg.places.includes('profile'))) return null
      const g = it.cfg.geo || kit.round
      m = { ...FRAME_DEFAULTS, kind: 'royal', id: `vip${L}-${it.id}`, level: L, src: itemArt(it, true), ...fromOpening(g.o, g.w, g.h), boundsSrc: itemArt(it, false) }
    } else if (kit) {
      const ovr = src.vipOvr
      m = ovr
        ? { ...FRAME_DEFAULTS, kind: 'member', id: `vip${L}`, art: ovr, ...fromOpening(ovr.cfg?.o, ovr.cfg?.fw, ovr.cfg?.fh), boundsSrc: ovr.poster || ovr.url }
        : { ...FRAME_DEFAULTS, kind: 'royal', id: `vip${L}`, level: L, src: royalArt(L, 'round_avatar', true), ...fromOpening(kit.round.o, kit.round.w, kit.round.h), boundsSrc: royalArt(L, 'round_avatar', false) }
      if (ovr) tune(m, ovr.cfg)
    } else if (vipInfo(L)) {
      const kitInfo = vipInfo(L)
      const url = `${BASE}vip/${kitInfo.folder}/round.webp`
      m = { ...FRAME_DEFAULTS, kind: 'swan', id: `vip${L}`, level: L, src: url, avatarOpeningRatio: SWAN_OPENING[kitInfo.level - 1] || 0.62, boundsSrc: url }
    }
  }
  if (!m) return null
  return tune(m, FRAME_TUNING[m.id])
}

// نفس اللي فوق بس جوه كومبوننت (بيحمّل الكتالوج وقطع الأعضاء وإطار VIP المنشور من اللوحة)
export function useFrameMeta(id, vipLevel = 0) {
  useVipItems()
  useLegends()
  const memberArt = useMemberArt(isMemberArt(id) ? id : '')
  const vipOvr = useVipArt(!id && vipLevel > 0 ? vipLevel : 0, 'frame')
  return resolveFrameMeta(id, { legend: isLegend(id) ? legendOf(id) : null, memberArt, vipLevel: id ? 0 : vipLevel, vipOvr })
}

// 📐 مكان ومقاس الإطار حوالين صورة قطرها D (الصورة نفسها مابتتغيرش أبداً)
// limits (اختياري): أقصى مسافة الرسمة الظاهرة تطلعها من مركز الصورة {side, up, down} بالبكسل
//   لو الإطار هيخبط في المقعد اللي جنبه أو يغطي الاسم، الإطار هو اللي بيصغر (مش الصورة)، لحد minScale
// bounds: حدود الرسمة الظاهرة (من frameBounds) — لو مش معروفة بنعتبر الصورة كلها
export function layoutFrame(meta, D, limits, bounds) {
  const r = meta.avatarOpeningRatio || FRAME_DEFAULTS.avatarOpeningRatio
  const aspect = meta.aspect || 1
  const cx = meta.avatarCenterX ?? 0.5, cy = meta.avatarCenterY ?? 0.5
  const b = bounds || meta.bounds || [0, 0, 1, 1]
  let W = (D / r) * (meta.frameScale || 1)
  // كل امتداد بوحدة عرض الإطار
  const ext = { side: Math.max(cx - b[0], b[2] - cx), up: (cy - b[1]) * aspect, down: (b[3] - cy) * aspect }
  let scale = 1
  if (limits) {
    // فوق وتحت: بنصغّر لحد minScale بس (الاسم والرصيد فوق الإطار كده كده)
    for (const k of ['up', 'down']) if (limits[k] > 0 && ext[k] > 0) scale = Math.min(scale, limits[k] / (W * ext[k]))
    scale = Math.max(scale, limits.minScale ?? 0.7)
    // الجنب: حد صارم — الإطار عمره ما يدخل في المقعد اللي جنبه
    if (limits.side > 0 && ext.side > 0) scale = Math.min(scale, limits.side / (W * ext.side))
  }
  W *= scale
  const H = W * aspect
  const ox = (meta.offsetX || 0) * D, oy = (meta.offsetY || 0) * D
  return {
    W, H, scale,
    left: D / 2 + ox - cx * W,
    top: D / 2 + oy - cy * H,
    opening: r * W / (meta.frameScale || 1), // قطر الفتحة الفعلي بعد التصغير
    reach: { side: ext.side * W, up: ext.up * W, down: ext.down * W },
  }
}
