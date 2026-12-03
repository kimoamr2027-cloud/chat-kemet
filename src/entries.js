// 🎬 الدخلات: فيديو بيشتغل قدام الغرفة كلها لما العضو يدخل، واسمه بيتكتب على اللوحة في آخره
// السعر والمدة هنا للعرض بس — اللي بيتحسب فعلًا في server/pb_hooks/perkslib.js (ENTRIES)
const B = import.meta.env.BASE_URL
export const ENTRIES = [
  {
    id: 'sun-king', name: 'ملك الشمس', price: 30000, days: 30,
    video: `${B}entries/sun-king.mp4`, poster: `${B}entries/sun-king.jpg`, ms: 6000,
    // مكان لوحة الاسم في الفيديو (نسبة من العرض والطول) ووقت ظهورها
    plate: { x: 50, y: 76.1, w: 31 },
    // الدايرة السودا اللي فوق: صورة اللي اشترى بتتحط فيها
    face: { x: 50.2, y: 45, w: 27.4 },
  },
]
export const entryInfo = (id) => ENTRIES.find((x) => x.id === id) || null
