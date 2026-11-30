// 🖼 إطارات الصور الفرعونية (بتتشترى بالكوينز من المتجر وبتظهر حوالين صورة العضو في كل حتة)
// كل إطار صورة شفافة (public/frames/*.webp) فيها فتحة مدوّرة في النص، والصورة بتظهر من تحتها
// والزخرفة اللي فوق (أنوبيس، الصقر، الكوبرا...) بتطلع فوق الصورة شوية زي التصميم
const BASE = import.meta.env.BASE_URL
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
].map((f) => ({ ...f, img: `${BASE}frames/${f.id}.webp?v=3` }))
export const FRAME_DAYS = 30
export const frameInfo = (id) => FRAMES.find((f) => f.id === id) || null

// الإطار بياخد نفس مساحة الصورة تقريبًا: الصورة بتصغر جوه (INNER من المقاس)، والإطار حواليها
// الفتحة في صورة الإطار: نص قطرها = ١٩٠÷٦٨٠ من عرض الصورة، ومركزها عند ٣٧٠÷٦٨٠ من فوق
const HOLE = 190 / 680
export const INNER = 0.72
export const innerSize = (size) => Math.round(size * INNER)
export function Framed({ id, size, children }) {
  const f = frameInfo(id)
  if (!f) return children
  const s = innerSize(size)
  const W = s / (2 * HOLE)
  return (
    <span className="framed" style={{ width: size, height: size }}>
      {children}
      <img className="frame-img" src={f.img} alt="" aria-hidden="true" loading="lazy" decoding="async"
        style={{ width: W, height: W, left: size / 2 - W / 2, top: size / 2 - W * 370 / 680 }} />
    </span>
  )
}
