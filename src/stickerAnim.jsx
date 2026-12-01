// 🎬 محرك تحريك إيموشنات كيمت
// - «rig»: أجزاء متحركة (إيد، جناح، راس، ديل…) كل واحد صورة لوحده متجهزة مسبقًا (tools/stickers/rigs.py)،
//   والطبقة الأساسية من غيرها — والمكان اللي الجزء سابه جوه الجسم متملي بألوان اللي حواليه (inpaint)
//   علشان لما الجزء يتحرك مايبانش خرم ولا نسختين. كل جزء بيتحرك حوالين مفصله (transform-origin)
// - «fx»: طبقات فوق الصورة: رمش، دموع، بوسة، لمعة دهب ماشية على الشكل نفسه، نجوم، كونفيتي، نوتات…
// - بيقف لوحده برّه الشاشة، ومع «تقليل الحركة»، وعلى الموبايلات الضعيفة بيقلل الجزيئات
import { useEffect, useRef, useState } from 'react'

// [x, y, w, h] بالنسبة المئوية + مفصل الحركة + اسم الحركة
export const RIGS = {
  // ١ فرعون بيرمش ويبتسم
  400: { parts: [{ r: [34, 47, 36, 18], o: '52% 50%', a: 'ka-smile' }], fx: [{ t: 'lids', eyes: [[38, 38.5, 9, 4.2], [61, 38.5, 9, 4.2]], c: '#E3A257' }], whole: 'ka-nod' },
  // ٢ ملكة بتبعت بوسة
  108: { parts: [{ r: [58, 30, 34, 48], o: '70% 78%', a: 'ka-kisshand' }], fx: [{ t: 'kiss', at: [55, 47] }], whole: 'ka-lean' },
  // ٣ قطة بتحرك راسها وديلها
  313: { parts: [{ r: [18, 0, 62, 56], o: '50% 92%', a: 'ka-headtilt' }, { r: [0, 54, 30, 34], o: '95% 70%', a: 'ka-tail' }], fx: [{ t: 'flicker', r: [74, 6, 22, 30] }] },
  // ٤ قلب دهب بينبض
  743: { whole: 'ka-beat', fx: [{ t: 'shine' }, { t: 'sparkle', pts: [[22, 22], [78, 20], [50, 86]] }] },
  // ٥ طاير بيرفرف
  303: { parts: [{ r: [6, 26, 40, 36], o: '96% 70%', a: 'ka-wingL' }, { r: [56, 26, 40, 36], o: '4% 70%', a: 'ka-wingR' }], whole: 'ka-hop', fx: [{ t: 'notes' }] },
  // ٦ بيضحك
  100: { parts: [{ r: [30, 50, 42, 28], o: '50% 30%', a: 'ka-laughjaw' }], whole: 'ka-laugh', fx: [{ t: 'tears', pts: [[16, 46], [86, 46]], c: '#5EC8FF', fast: true }] },
  // ٧ بيعيط
  163: { parts: [{ r: [34, 54, 34, 26], o: '50% 20%', a: 'ka-sob' }], whole: 'ka-shake', fx: [{ t: 'tears', pts: [[30, 52], [72, 52]], c: '#4FB6FF' }] },
  // ٨ بيرقص
  166: { parts: [{ r: [2, 14, 27, 46], o: '80% 96%', a: 'ka-armL' }, { r: [73, 12, 27, 46], o: '20% 96%', a: 'ka-armR' }], whole: 'ka-dance', fx: [{ t: 'confetti', n: 10 }] },
  // ٩ تاج بانعكاسات دهب
  143: { fx: [{ t: 'shine', slow: true }, { t: 'sparkle', pts: [[50, 56], [30, 63], [70, 63], [50, 28], [22, 40], [78, 40]] }], whole: 'ka-float' },
  // ١٠ بيحتفل
  324: { parts: [{ r: [0, 2, 30, 44], o: '80% 96%', a: 'ka-pumpL' }, { r: [70, 2, 30, 44], o: '20% 96%', a: 'ka-pumpR' }], fx: [{ t: 'rays' }, { t: 'confetti', n: 14 }, { t: 'shine' }] },
}
// تأثيرات عامة (لأي إيموشن من الاستوديو من غير rig)
export const FX = [
  ['shine', '✨ لمعة دهب'], ['sparkle', '⭐ نجوم'], ['hearts', '💗 قلوب'], ['confetti', '🎉 كونفيتي'],
  ['zzz', '💤 نوم'], ['tears', '💧 دموع'], ['glow', '🔆 توهج'], ['float', '🎈 طفو'], ['beat', '💓 نبض'],
]
const SPARK = [[24, 20], [78, 18], [86, 64], [14, 70]]

const lowEnd = () => {
  try { return (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 2 || matchMedia('(prefers-reduced-motion: reduce)').matches } catch { return false }
}
const LOW = typeof window !== 'undefined' ? lowEnd() : false
const RIG_DIR = `${import.meta.env.BASE_URL}stickers/rig/`

function Fx({ f, src, speed }) {
  const n = (k) => (LOW ? Math.ceil(k / 2) : k)
  switch (f.t) {
    case 'lids': return f.eyes.map(([x, y, w, h], i) => <i key={i} className="ka-lid" style={{ left: `${x - w / 2}%`, top: `${y - h / 2}%`, width: `${w}%`, height: `${h}%`, background: f.c }} />)
    case 'kiss': return <i className="ka-kissheart" style={{ left: `${f.at[0]}%`, top: `${f.at[1]}%` }}>💋</i>
    case 'tears': return f.pts.flatMap(([x, y], i) => [0, 1].map((k) => <i key={`${i}${k}`} className={`ka-tear ${f.fast ? 'fast' : ''}`} style={{ left: `${x}%`, top: `${y}%`, background: f.c, animationDelay: `${(i * .35 + k * .8) / speed}s` }} />))
    case 'shine': return <i className={`ka-shine ${f.slow ? 'slow' : ''}`} style={{ WebkitMaskImage: `url(${src})`, maskImage: `url(${src})` }} />
    case 'glow': return <i className="ka-glow" style={{ WebkitMaskImage: `url(${src})`, maskImage: `url(${src})` }} />
    case 'sparkle': return (f.pts || SPARK).slice(0, n(6)).map(([x, y], i) => <i key={i} className="ka-spark" style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${i * .37}s` }} />)
    case 'confetti': return Array.from({ length: n(f.n || 10) }, (_, i) => <i key={i} className="ka-conf" style={{ left: `${8 + (i * 83) % 86}%`, animationDelay: `${(i * .23) % 1.6}s`, background: ['#FFD54A', '#FF5C8A', '#4FC3F7', '#7CE38B', '#C77DFF'][i % 5] }} />)
    case 'hearts': return [0, 1, 2].slice(0, n(3)).map((i) => <i key={i} className="ka-heart" style={{ left: `${22 + i * 28}%`, animationDelay: `${i * .6}s` }}>❤</i>)
    case 'zzz': return <i className="ka-zzz">z</i>
    case 'notes': return ['♪', '♫'].map((c, i) => <i key={i} className="ka-note" style={{ left: `${i ? 74 : 18}%`, animationDelay: `${i * .9}s` }}>{c}</i>)
    case 'rays': return <i className="ka-rays" />
    case 'flicker': return <i className="ka-flick" style={{ left: `${f.r[0]}%`, top: `${f.r[1]}%`, width: `${f.r[2]}%`, height: `${f.r[3]}%`, WebkitMaskImage: `url(${src})`, maskImage: `url(${src})`, WebkitMaskSize: `${10000 / f.r[2]}% ${10000 / f.r[3]}%`, maskSize: `${10000 / f.r[2]}% ${10000 / f.r[3]}%`, WebkitMaskPosition: `${(f.r[0] / (100 - f.r[2])) * 100}% ${(f.r[1] / (100 - f.r[3])) * 100}%`, maskPosition: `${(f.r[0] / (100 - f.r[2])) * 100}% ${(f.r[1] / (100 - f.r[3])) * 100}%` }} />
    default: return null
  }
}

// الحركة النهائية لإيموشن: rig مدمج + إعدادات الاستوديو { fx: [...], speed, off }
export const animOf = (sid, anim) => {
  if (anim?.off) return null
  const rig = RIGS[sid]
  const extra = (anim?.fx || []).filter((t) => !(rig?.fx || []).some((f) => f.t === t)).map((t) => ({ t }))
  if (!rig && !extra.length) return null
  return { ...(rig || {}), whole: anim?.whole ?? rig?.whole ?? (extra.some((f) => f.t === 'float') ? 'ka-float' : extra.some((f) => f.t === 'beat') ? 'ka-beat' : undefined), fx: [...(rig?.fx || []), ...extra], speed: Math.max(.4, Math.min(2.5, Number(anim?.speed) || 1)) }
}

export function AnimSticker({ sid, src, size, anim, paused, replaced }) {
  const rigged = !replaced
  const ref = useRef(null)
  const [on, setOn] = useState(false)
  const A = animOf(sid, anim)
  // بيشتغل بس وهو ظاهر على الشاشة
  useEffect(() => {
    if (!A || !ref.current) return
    const io = new IntersectionObserver(([e]) => setOn(e.isIntersecting), { rootMargin: '40px' })
    io.observe(ref.current)
    return () => io.disconnect()
  }, [!!A]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!A) return <img className="stk-img" src={src} alt="" width={size} height={size} draggable="false" />
  // الأجزاء بتتحرك بس لو الصورة الأصلية (مش بديلة من الاستوديو)
  const parts = rigged ? (A.parts || []) : []
  const run = on && !paused
  return (
    <span ref={ref} className={`ka ${run ? 'run' : ''}`} style={{ width: size, height: size, '--ka-s': `${1 / A.speed}` }}>
      <span className={`ka-body ${A.whole || ''}`}>
        <img className="ka-base" src={parts.length ? `${RIG_DIR}${sid}-base.webp` : src} alt="" draggable="false" />
        {parts.map((p, i) => (
          <img key={i} className={`ka-part ${p.a}`} src={`${RIG_DIR}${sid}-p${i}.webp`} alt="" draggable="false" style={{ transformOrigin: p.o }} />
        ))}
        {A.fx.filter((f) => ['lids', 'shine', 'glow', 'flicker'].includes(f.t)).map((f, i) => <Fx key={i} f={f} src={src} speed={A.speed} />)}
      </span>
      {A.fx.filter((f) => !['lids', 'shine', 'glow', 'flicker'].includes(f.t)).map((f, i) => <Fx key={i} f={f} src={src} speed={A.speed} />)}
    </span>
  )
}
