// 🗂️ سجل عرض الأصول: إعدادات العرض لكل نوع (فقاعة، إطار، موجة مايك، شارة، شريط اسم، هدية، دخلة)
// القاعدة: مفيش أصل بيتمط. الإطارات والشارات والهدايا بتحافظ على نسبة أبعادها (contain)،
// والفقاعات بتتقسم ٩ قطع (9-slice): الزوايا والزخارف ثابتة، والنص بس هو اللي بيكبر
export const ASSET_TYPES = {
  chat_bubble: { fit: '9-slice', note: 'الزخارف ثابتة، النص بيلف، العرض ≤ ١٠٠٪ من عمود الشات' },
  avatar_frame: { fit: 'contain', aspect: 'source', overflow: 'visible', note: 'فوق الصورة، فتحته على الصورة، ومابيصغّرش الصورة' },
  mic_ring: { fit: 'contain', aspect: 1, note: 'ورا الصورة، بيظهر بس والعضو بيتكلم' },
  mic_seat_empty: { fit: 'contain', aspect: 1, note: 'الكرسي الفاضي مالوش أي إطار VIP' },
  badge: { fit: 'contain', aspect: 'source' },
  name_tag: { fit: 'contain', aspect: 'source', note: 'الاسم بيصغر لحد ما يدخل، مابيتقصّش' },
  gift: { fit: 'contain', aspect: 'source' },
  entry_effect: { fit: 'contain', aspect: 'source', playback: 'once' },
  svga: { player: 'svga (SVGA 2.x) → APNG بنفس نسبة الأبعاد', aspect: 'source' },
}

// 💬 فقاعة حزمة VIP الكاملة (٦٤٠×٢٤٠): الألماس على الجنبين في الثلث الفوقاني، والسهم تحت يمين
// slice = [فوق، يمين، تحت، شمال] كنسبة من الصورة. السطر اللي بين «فوق» و«تحت» سادة فبيتمد من غير تشويه
export const PACK_BUBBLE = { w: 640, h: 240, slice: [0.64, 0.25, 0.32, 0.177], text: { cy: 0.433, l: 0.19, r: 0.19 } }

// فقاعة قديمة أو مرفوعة من اللوحة: نعرف مكان الكلام بس (t = [x, y, w, h])، فبنقص على أطرافه
// والشريط اللي بيتمد بيبقى جوه منطقة الكلام (تحت نصها) علشان الزخارف اللي فوق تفضل سليمة
export function bubbleSpec({ w = 3, h = 1, t, slice, text, hEm } = {}) {
  if (slice && text) return { r: w / h, slice, text, hEm }
  const [x, y, tw, th] = t || [0.3, 0.3, 0.57, 0.4]
  const cut = Math.min(0.96, y + th * 0.75)
  return {
    r: w / h,
    slice: [cut, Math.max(0, 1 - x - tw), Math.max(0, 1 - cut - 0.02), Math.max(0, x)],
    text: { cy: y + th / 2, l: x + 0.02, r: Math.max(0, 1 - x - tw) + 0.02 },
  }
}

// متغيرات CSS للفقاعة (كلها بالنسبة لـ --kb-h = ارتفاع فقاعة سطر واحد، بالـ em فبتكبر مع الخط)
export function bubbleVars(src, spec) {
  const { r, slice: [t, rt, b, l], text } = spec
  const n = (v) => Number(v.toFixed(4))
  return {
    '--kb-src': `url("${src}")`,
    '--kb-slice': `${n(t * 100)}% ${n(rt * 100)}% ${n(b * 100)}% ${n(l * 100)}%`,
    '--kb-t': n(t), '--kb-b': n(b), '--kb-l': n(l * r), '--kb-r': n(rt * r),
    '--kb-cy': n(text.cy), '--kb-pl': n(text.l * r), '--kb-pr': n(text.r * r),
    // ارتفاع سطر واحد لو الفقاعة طويلة بطبيعتها (زي فقاعة النسر اللي فوقها تاج)
    ...(spec.hEm ? { '--kb-h': `${spec.hEm}em` } : {}),
  }
}

// 🧪 رسايل الاختبار (المعاينة في اللوحة): سطر واحد، إنجليزي، كلمة طويلة من غير مسافات، ٥ سطور، ٢٠ سطر
export const BUBBLE_TESTS = [
  ['one', 'أهلاً 👋'],
  ['en', 'Hello everyone, welcome to the room!'],
  ['long', 'هههههههههههههههههههههههههههههههههههههههههههههههههههه'],
  ['five', 'منورين يا جماعة والله الغرفة حلوة النهارده، وكل سنة وانتو طيبين وعقبال مية سنة يا رب ومستنيين الكل ينضم معانا في التحدي'],
  ['twenty', Array.from({ length: 20 }, (_, i) => `سطر ${i + 1}`).join('\n')],
]

// ✅ فحص الأصل قبل النشر (Validator) — بيرجع قايمة مشاكل بالعربي، فاضية = سليم
export const ALLOWED_TYPES = ['avatar_frame', 'mic_frame', 'mic_ring', 'chat_bubble', 'vip_badge', 'level_badge', 'nameplate', 'profile_card',
  'room_background', 'seat_skin', 'emoji', 'gift_small', 'gift_medium', 'gift_fullscreen', 'gift_combo', 'entrance_banner', 'entrance_effect', 'UI_icon']
const FORMATS = ['png', 'webp', 'jpg', 'jpeg', 'apng', 'webm', 'mp4', 'svga']
const MAX_BYTES = { default: 3 * 1024 * 1024, gift_fullscreen: 8 * 1024 * 1024, entrance_effect: 8 * 1024 * 1024, room_background: 4 * 1024 * 1024 }
export function validateAsset(a = {}) {
  const e = []
  if (!ALLOWED_TYPES.includes(a.type)) e.push('نوع الأصل مش معروف')
  const fmt = String(a.format || '').toLowerCase()
  if (!FORMATS.includes(fmt)) e.push(`الصيغة «${fmt || '؟'}» مش مدعومة`)
  const [w, h] = a.px || []
  if (!(w > 0 && h > 0)) e.push('المقاس مش معروف')
  else if (w > 4096 || h > 4096) e.push('المقاس أكبر من ٤٠٩٦ بكسل')
  if (a.bytes > (MAX_BYTES[a.type] || MAX_BYTES.default)) e.push('الملف تقيل أوي')
  if (a.type === 'chat_bubble') {
    const s = a.slice
    if (!Array.isArray(s) || s.length !== 4 || s.some((v) => !(v >= 0 && v < 1))) e.push('قص الفقاعة (slice) ناقص أو برا الصورة')
    else if (s[0] + s[2] >= 1 || s[1] + s[3] >= 1) e.push('قص الفقاعة مابيسيبش جزء يتمد')
    const t = a.text
    if (t && !(t.cy > 0 && t.cy < 1 && t.l >= 0 && t.r >= 0 && t.l + t.r < 1)) e.push('مكان الكلام برا الفقاعة')
  }
  if (a.anchor && (a.anchor.some?.((v) => v < -0.5 || v > 1.5))) e.push('نقطة التثبيت برا المدى')
  return e
}

// 🧓 الأصول القديمة: تصنيف من غير ما نلمس الملف
export function classifyLegacy(a = {}) {
  if (!a.path) return 'missing'
  if (!a.px && !['webm', 'mp4', 'ogg'].includes(a.format)) return 'unsupported'
  if (!ALLOWED_TYPES.includes(a.type)) return 'needs_metadata'
  if (a.type === 'chat_bubble' && !a.slice) return 'needs_layer_split'
  return 'compatible'
}

// 📏 حجم عرض إطار الصورة (contain): الصورة بتملى الفتحة، والإطار بيكبر حواليها من غير ما يتمط
export function frameBox(opening, photo = 1) {
  const [ox, oy, ow, oh] = opening
  const w = photo / ow, h = photo / oh
  return { w, h, left: 0.5 - (ox + ow / 2) * w, top: 0.5 - (oy + oh / 2) * h }
}
