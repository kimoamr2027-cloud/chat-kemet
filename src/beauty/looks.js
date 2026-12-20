// ✨ إعدادات التجميل والفلاتر: القيم الافتراضية، والقوالب المحفوظة، وتعريف كل فلتر (أرقام بس — من غير صور ولا أصول خارجية)

// التجميل (كل قيمة من 0 لـ 100)
export const BEAUTY_KEYS = [
  ['smooth', 'تنعيم البشرة'],
  ['whiten', 'تفتيح'],
  ['even', 'توحيد اللون'],
  ['rosy', 'توريد'],
  ['shine', 'شيل اللمعة'],
  ['sharpen', 'وضوح التفاصيل'],
]
export const BEAUTY_DEFAULT = { smooth: 45, whiten: 20, even: 25, rosy: 10, shine: 30, sharpen: 20, light: 1 }
export const BEAUTY_MEN = { smooth: 20, whiten: 5, even: 15, rosy: 0, shine: 40, sharpen: 35, light: 1 }
export const BEAUTY_OFF = { smooth: 0, whiten: 0, even: 0, rosy: 0, shine: 0, sharpen: 0, light: 0 }
export const beautyActive = (b) => !!b && (BEAUTY_KEYS.some(([k]) => (b[k] || 0) > 0) || !!b.light)

const BKEY = 'kemet-live-beauty'
const PKEY = 'kemet-live-presets'
const read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v ?? d } catch { return d } }
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* التخزين مقفول */ } }
export const savedBeauty = () => ({ ...BEAUTY_DEFAULT, ...read(BKEY, {}) })
export const saveBeauty = (b) => write(BKEY, b)
// ٣ قوالب: كل واحد فيه التجميل + الفلتر + الشدة
export const savedPresets = () => { const p = read(PKEY, []); return Array.isArray(p) ? p.slice(0, 3) : [] }
export const savePreset = (i, data) => { const p = savedPresets(); while (p.length < 3) p.push(null); p[i] = data; write(PKEY, p) }

// الفلاتر: كل فلتر = أرقام تصحيح ألوان بيطبّقها الشيدر
// ex تعريض · co تباين · sa تشبع · te حرارة (+دافي/-ساقع) · ti صبغة (+أخضر/-بنفسجي) · fa بهتان · vi تعتيم الأطراف · gr حبيبات
// gy أبيض وأسود · se سيبيا · spl/shc/hic تلوين الظل والإضاءة · st ستايل: 1 كرتون، 2 رصاص، 3 ألوان مائية، 4 كوميكس، 5 أنمي
const G = { ex: 0, co: 1, sa: 1, te: 0, ti: 0, fa: 0, vi: 0, gr: 0, gy: 0, se: 0, spl: 0, shc: [0.5, 0.5, 0.5], hic: [0.5, 0.5, 0.5], st: 0 }
export const GRADES = {
  none: G,
  smooth: { ...G, ex: 0.1, sa: 1.04 },
  bright: { ...G, ex: 0.28, co: 1.04, sa: 1.1 },
  rose: { ...G, ex: 0.12, sa: 1.15, te: 0.15, ti: -0.35, spl: 0.18, hic: [0.62, 0.45, 0.55] },
  gold: { ...G, ex: 0.06, co: 1.05, sa: 1.25, se: 0.3, te: 0.35 },
  cool: { ...G, ex: 0.06, co: 1.06, sa: 0.92, te: -0.55 },
  bw: { ...G, co: 1.14, gy: 1, ex: 0.04 },
  cinema: { ...G, co: 1.16, sa: 0.82, ex: -0.05, spl: 0.3, shc: [0.38, 0.55, 0.6], hic: [0.62, 0.52, 0.4], vi: 0.35 },
  warm: { ...G, ex: 0.07, sa: 1.12, te: 0.45 },
  studio: { ...G, ex: 0.24, co: 1.08, sa: 1.03 },
  // جديد
  soft: { ...G, ex: 0.12, co: 0.92, sa: 0.95, fa: 0.25, te: 0.1 },
  dark: { ...G, ex: 0.55, co: 0.95, sa: 1.08, fa: 0.08 },
  yellow: { ...G, te: -0.6, ti: 0.05, ex: 0.08, sa: 0.95 },
  sun: { ...G, ex: -0.22, co: 1.1, sa: 1.08, te: -0.1 },
  neon: { ...G, co: 1.2, sa: 1.45, spl: 0.45, shc: [0.35, 0.3, 0.75], hic: [0.75, 0.35, 0.65], vi: 0.25 },
  film: { ...G, co: 0.95, sa: 0.78, fa: 0.3, se: 0.25, gr: 0.07, vi: 0.45, te: 0.15 },
  vintage: { ...G, co: 1.05, sa: 0.8, fa: 0.2, spl: 0.35, shc: [0.42, 0.5, 0.6], hic: [0.65, 0.55, 0.38], vi: 0.3, gr: 0.03 },
  cartoon: { ...G, sa: 1.35, co: 1.08, ex: 0.05, st: 1 },
  anime: { ...G, sa: 1.5, ex: 0.12, co: 1.02, st: 5 },
  pencil: { ...G, st: 2 },
  water: { ...G, sa: 1.15, ex: 0.08, st: 3 },
  comic: { ...G, sa: 1.4, co: 1.15, st: 4 },
}
// الفلاتر اللي بتتبدّل لوحدها لما «تلقائي» يكون شغال (من غير الستايلات التقيلة)
export const AUTO_CYCLE = ['soft', 'bright', 'rose', 'warm', 'cool', 'cinema', 'neon', 'vintage']

// 🙂 الملامح والميكب والمؤثرات (كل قيمة من 0 لـ 100)
export const SHAPE_KEYS = [
  ['slim', 'تنحيف الوش'], ['jaw', 'تحديد الفك'], ['chin', 'تصغير الدقن'], ['nose', 'تصغير الأنف'],
  ['cheek', 'رفع الخدود'], ['fore', 'تصغير الجبهة'], ['eyes', 'تكبير العينين'],
  ['dark', 'شيل الهالات'], ['eyeW', 'تفتيح العينين'], ['teeth', 'تبييض الأسنان'],
]
export const MAKEUP_KEYS = [['lip', 'روج'], ['blush', 'بلاشر'], ['liner', 'كحل ورموش'], ['shadow', 'ظل العين'], ['brow', 'حواجب'], ['iris', 'العدسات الملونة'], ['highlight', 'هايلايتر']]
export const LIP_COLORS = [['nude', '#C98B7B', 'نود'], ['pink', '#E36A8E', 'بينك'], ['red', '#C8142C', 'أحمر'], ['berry', '#8E1F4F', 'توتي'], ['coral', '#F2694F', 'مرجاني']]
export const IRIS_COLORS = [['hazel', '#B3814B', 'عسلي'], ['olive', '#68965E', 'زيتوني'], ['blue', '#6599C7', 'أزرق'], ['gray', '#9AA5B6', 'رمادي']]
export const SHADOW_COLORS = [['brown', '#8A5A3C', 'بني'], ['pink', '#D98BA6', 'وردي'], ['smoky', '#3A3440', 'سموكي'], ['gold', '#C9A04A', 'ذهبي']]
export const LOOKS = [
  ['none', '⭕', 'من غير', { lip: 0, blush: 0, liner: 0, shadow: 0, brow: 0 }],
  ['natural', '🌿', 'طبيعي', { lip: 25, lipC: 'nude', blush: 20, liner: 15, shadow: 0, brow: 15 }],
  ['evening', '🌙', 'سهرة', { lip: 60, lipC: 'red', blush: 30, liner: 50, shadow: 40, shadowC: 'brown', brow: 35 }],
  ['soft', '🌸', 'ناعم', { lip: 35, lipC: 'pink', blush: 35, liner: 10, shadow: 20, shadowC: 'pink', brow: 15 }],
  ['bold', '🔥', 'جريء', { lip: 75, lipC: 'berry', blush: 25, liner: 70, shadow: 55, shadowC: 'smoky', brow: 45 }],
]
export const FUNNY = [['', '⭕', 'من غير'], ['bigface', '🤯', 'وش كبير'], ['bigeyes', '👀', 'عيون كبيرة'], ['small', '🤏', 'وش صغير'], ['mirror', '🪞', 'مراية']]
export const BG_MODES = [['', '⭕', 'من غير'], ['blur', '🌫', 'تغبيش'], ['image', '🖼', 'صورة من الموبايل'], ['gradient', '🌈', 'ألوان'], ['sea', '🌊', 'بحر'], ['rain', '🌧', 'مطر'], ['city', '🌃', 'مدينة بالليل'], ['space', '🪐', 'فضا']]
export const FX_DEFAULT = {
  slim: 0, jaw: 0, chin: 0, nose: 0, cheek: 0, fore: 0, eyes: 0, dark: 0, eyeW: 0, teeth: 0,
  lip: 0, lipC: 'pink', blush: 0, liner: 0, shadow: 0, shadowC: 'brown', brow: 0, iris: 0, irisC: 'hazel', highlight: 0,
  sticker: '', triggers: false, hands: false, weather: '', frame: '', funny: '', bg: '', game: false,
}
const FKEY = 'kemet-live-fx'
export const savedFx = () => ({ ...FX_DEFAULT, ...read(FKEY, {}), game: false, bg: (read(FKEY, {}).bg === 'image' ? '' : read(FKEY, {}).bg || '') })
export const saveFx = (f) => write(FKEY, { ...f, game: false })
