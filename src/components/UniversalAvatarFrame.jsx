// 🎙️ UniversalAvatarFrame: صورة العضو + إطاره في مقاعد المايك (كل الأنواع: المتجر، الأساطير، قطع الأعضاء، VIP)
// طبقات منفصلة، ومفيش طبقة بتغيّر مقاس التانية:
//   1) الصورة الشخصية: قطر ثابت = size (مقاس المقعد)، مدوّرة و object-fit: cover
//   2) الإطار: مقاسه من قطر الصورة ÷ نسبة فتحته (frameMeta.js)، ومتحط فوق الصورة من غير ما ياخد مساحة
//   3) حالة المايك (الموجة)  4) رصيد الهدايا  5) الاسم — كلهم فوق الإطار
// لو رسمة الإطار هتخبط في المقعد اللي جنبه، الإطار بس هو اللي بيصغر (الصورة لأ)
import { Avatar } from './ui.jsx'
import { FrameLayer } from './Frames.jsx'
import { useFrameMeta, layoutFrame } from './frameMeta.js'
import { useFrameBounds } from './frameBounds.js'
import { colorIndex } from '../rooms.js'
import { useUser } from '../dm.js'
import './universal-avatar-frame.css'

// حدود الإطار في المقعد (كنسبة من عرض المقعد/قطر الصورة) — مركزية لكل الإطارات
export const SEAT_FRAME_LIMITS = {
  side: 0.47, // من عرض المقعد: الرسمة ماتعدّيش نص المسافة للمقعد اللي جنبه (وفاضل فاصل صغير)
  up: 0.62, // من عرض المقعد لفوق
  down: 0.78, // من قطر الصورة لتحت (الاسم ورصيد الهدايا فوق الإطار كده كده)
  minScale: 0.7, // أقل تصغير للإطار — بعدها الإطار يغطي طرف الصورة بدل ما يبقى صغير قوي
}

// موجة العضو من غير إطار: ٨٠٪ من مقاسها العادي علشان تحضن الصورة بس
export const WAVE_NO_FRAME = 0.8

export function seatLimits(size, cell, L = SEAT_FRAME_LIMITS) {
  const c = cell > 0 ? cell : size * 1.25 // عرض المقعد الفعلي (مع الفاصل)
  return { side: c * L.side, up: Math.max(c * L.up, size * 0.6), down: size * L.down, minScale: L.minScale }
}

export default function UniversalAvatarFrame({ uid, name, size, cell, vipLevel = 0, frameId, mic, score, label, limits, motion = true }) {
  const u = useUser(uid)
  const meta = useFrameMeta(frameId, vipLevel)
  const [bounds, ready] = useFrameBounds(meta?.boundsSrc)
  const lay = meta && size > 0 ? layoutFrame(meta, size, limits === null ? null : (limits || seatLimits(size, cell)), bounds) : null
  // 🎙️ مقاس موجة العضو: من غير إطار أصغر شوية وعلى قد الصورة، ومع إطار على قد الإطار (من غير ما تعدّي ١٫٧ من الصورة)
  const waveK = lay && size > 0 ? Math.min(Math.max(lay.W / size, 1), 1.7) : WAVE_NO_FRAME
  return (
    <span className="uaf" style={{ width: size, height: size }} data-frame={meta?.id || undefined}
      data-open={lay ? Math.round(Math.min(size, lay.opening)) : undefined}
      data-reach={lay ? `${Math.round(lay.reach.side)},${Math.round(lay.reach.up)},${Math.round(lay.reach.down)}` : undefined} data-bounds={meta?.boundsSrc ? (bounds ? 'scan' : ready ? 'none' : 'wait') : undefined}>
      {lay && <span className="uaf-under" aria-hidden="true"><FrameLayer meta={meta} lay={lay} part="under" motion={motion} /></span>}
      <span className="uaf-avatar">
        {size > 0 && <Avatar text={(name || '؟').charAt(0)} c={colorIndex(uid)} size={size} round src={u?.avatar} />}
      </span>
      {lay && <span className={`uaf-frame${ready ? '' : ' uaf-wait'}`} aria-hidden="true"><FrameLayer meta={meta} lay={lay} motion={motion} /></span>}
      {mic && <span className="uaf-mic" style={{ '--wave-k': waveK }}>{mic}</span>}
      {score && <span className="uaf-score">{score}</span>}
      {label && <span className="uaf-label">{label}</span>}
    </span>
  )
}
