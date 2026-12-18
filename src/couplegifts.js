// 💞 هدايا العلاقة: صورة 3D في النص، وصورة واسم الاتنين على الجنبين، وقلوب طايرة (كله بالكود، من غير فيديو)
// السعر هنا للعرض بس — اللي بيتحسب فعلًا في server/pb_hooks/perkslib.js (CGIFTS)
// الهدايا القديمة (فيديوهات فرعوني) اتشالت بقرار صاحب المشروع؛ سجلاتها في قاعدة البيانات زي ما هي بس مش بتظهر
const B = import.meta.env.BASE_URL
const C = (id, e, name, price) => {
  const img = `${B}cgifts/new/${id.slice(2)}.webp`
  return { id, e, name, price, img, poster: img, ms: 4600 }
}
export const CGIFTS = [
  C('c_letter', '💌', 'جواب حب', 500),
  C('c_ring', '💍', 'خاتم الخطوبة', 1000),
  C('c_lock', '🔒', 'قفل الحب', 2000),
  C('c_bouquet', '💐', 'بوكيه ورد', 3000),
  C('c_bears', '🧸', 'دبدوبين', 5000),
  C('c_cake', '🎂', 'تورتة الحب', 8000),
]
export const cgiftInfo = (id) => CGIFTS.find((x) => x.id === id) || null
