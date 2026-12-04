// 👑 KEMET Royal FX: مؤثرات لايف فوق صورة إطار ثابتة (CSS بس — transform/opacity، مفيش WebGL ولا canvas لكل عضو)
// - لمعة دهب: بتعدّي على الدهب بس (ماسك الدهب اللي طلّعته أداة tools/frames/royal_fx.py)
// - بريق الأحجار: في أماكن الأحجار الحقيقية (gems من الكتالوج)
// - هالة نور بتلف ورا الإطار + تراب دهب طاير — وكلهم برّه فتحة الصورة، فصورة العضو مابتتغطاش
// بتشتغل بس والإطار ظاهر (on)، وفي المقاسات الصغيرة بنقلل المؤثرات
const DUST = [[8, 42, 0], [14, 70, 1.1], [24, 88, 2.3], [88, 34, 0.6], [92, 62, 1.7], [80, 90, 2.9], [50, 97, 0.3], [6, 22, 1.4], [94, 18, 2.1], [36, 95, 3.3], [66, 96, 1.9], [97, 46, 0.9]]

export default function RoyalFX({ f, W, on, lite }) {
  const fx = f.fx || {}
  const big = W >= 110 && !lite
  const gems = (f.gems || []).slice(0, W >= 110 ? (lite ? 8 : 14) : 5)
  const speed = fx.speed || 1
  const style = {
    '--rfx-mask': `url(${f.mask})`,
    '--rfx-sheen': fx.sheen || '#FFF6D6',
    '--rfx-glow': fx.glow || '#FFC450',
    '--rfx-hole': `${(f.hole * 100).toFixed(1)}%`,
    '--rfx-t': `${(3.2 / speed).toFixed(2)}s`,
  }
  return (
    <span className={`rfx ${on ? 'on' : ''}`} style={style} aria-hidden="true">
      {on && fx.halo && big && <i className="rfx-halo" />}
      {on && <i className="rfx-sheen" />}
      {on && gems.map(([x, y, s, blue], i) => (
        <i key={i} className={`rfx-glint ${blue ? 'b' : ''}`} style={{ left: `${x}%`, top: `${y}%`, width: `${s * 1.6}%`, animationDelay: `${((i * 0.37) % 1) * 2.6}s` }} />
      ))}
      {on && big && DUST.slice(0, fx.dust ?? 12).map(([x, y, d], i) => (
        <i key={`d${i}`} className="rfx-dust" style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${d}s` }} />
      ))}
    </span>
  )
}
