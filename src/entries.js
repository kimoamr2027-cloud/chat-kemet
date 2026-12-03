// 🎬 الدخلات: فيديو بيشتغل قدام الغرفة كلها لما العضو يدخل، واسمه بيتكتب على اللوحة في آخره
// السعر والمدة هنا للعرض بس — اللي بيتحسب فعلًا في server/pb_hooks/perkslib.js (ENTRIES)
const B = import.meta.env.BASE_URL
export const ENTRIES = [
  {
    id: 'sun-king', name: 'ملك الشمس', price: 30000, days: 30,
    video: `${B}entries/sun-king.mp4?v=2`, poster: `${B}entries/sun-king.jpg`, ms: 6000,
    // مكان لوحة الاسم والدايرة السودا (صورة اللي اشترى) — نسبة من العرض والطول، ووقت ظهورهم بالمللي ثانية
    plate: { x: 50, y: 76.1, w: 31, at: [4150, 5300] },
    face: { x: 50.2, y: 45, w: 27.4, at: [3850, 5000] },
  },
  {
    id: 'lotus-queen', name: 'ملكة اللوتس', price: 30000, days: 30,
    video: `${B}entries/lotus-queen.mp4?v=2`, poster: `${B}entries/lotus-queen.jpg`, ms: 6000,
    // اللوحة جوه الدايرة من تحت، فبنرسم لوحة شبهها فوق الصورة
    plate: { x: 50.1, y: 71.3, w: 34.7, at: [4350, 6100], box: true },
    face: { x: 50.2, y: 63.8, w: 44.6, at: [4350, 6100] },
  },
  {
    id: 'panther-queen', name: 'ملكة النمر الأسود', price: 30000, days: 30,
    video: `${B}entries/panther-queen.mp4`, poster: `${B}entries/panther-queen.jpg`, ms: 6100,
    // من غير اسم — الصورة بس جوه دايرة العرش، والكاميرا بتقرّب فالصورة بتكبر معاها (to)
    face: { x: 49.95, y: 33.35, w: 26.4, at: [3900, 6300], to: { x: 50.35, y: 31.75, w: 30.6 } },
  },
]
export const entryInfo = (id) => ENTRIES.find((x) => x.id === id) || null
