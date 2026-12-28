// 🎁 صندوق هدية 3D (CSS بس، من غير صور ولا مكتبات): بيلف ويطفو، ولما يتداس بيتهز وغطاه يطير وتطلع منه كوينز ونور
// phase: 'idle' (مستني) | 'shake' (بيكلّم السيرفر) | 'open' (اتفتح)
import './giftbox3d.css'

const W = 112, D = 112, H = 84 // الصندوق
const LW = 124, LD = 124, LH = 26 // الغطا (أكبر شوية من الصندوق)

const face = (cls, w, h, transform) => (
  <div className={`gb3-f ${cls}`} style={{ width: w, height: h, marginLeft: -w / 2, marginTop: -h / 2, transform }} />
)

export default function GiftBox3D({ phase = 'idle', onOpen, label = 'افتح الهدية' }) {
  const base = import.meta.env.BASE_URL
  return (
    <button type="button" className={`gb3 gb3-${phase}`} onClick={phase === 'idle' ? onOpen : undefined} aria-label={label} disabled={phase !== 'idle'}>
      <span className="gb3-rays" aria-hidden="true" />
      <span className="gb3-stage" aria-hidden="true">
        <span className="gb3-rot">
          <span className="gb3-float">
            {/* الصندوق (من غير سقف — جواه نور) */}
            {face('gb3-front', W, H, `translateZ(${D / 2}px)`)}
            {face('gb3-back', W, H, `rotateY(180deg) translateZ(${D / 2}px)`)}
            {face('gb3-side', D, H, `rotateY(90deg) translateZ(${W / 2}px)`)}
            {face('gb3-side', D, H, `rotateY(-90deg) translateZ(${W / 2}px)`)}
            {face('gb3-bottom', W, D, `rotateX(-90deg) translateZ(${H / 2}px)`)}
            {face('gb3-inner', W - 4, D - 4, `rotateX(90deg) translateZ(${H / 2 - 3}px)`)}
            {/* الغطا + الفيونكة */}
            <span className="gb3-lid" style={{ transform: `translateY(${-(H / 2 + LH / 2)}px)` }}>
              <span className="gb3-lid-in">
                {face('gb3-lfront', LW, LH, `translateZ(${LD / 2}px)`)}
                {face('gb3-lfront', LW, LH, `rotateY(180deg) translateZ(${LD / 2}px)`)}
                {face('gb3-lside', LD, LH, `rotateY(90deg) translateZ(${LW / 2}px)`)}
                {face('gb3-lside', LD, LH, `rotateY(-90deg) translateZ(${LW / 2}px)`)}
                {face('gb3-ltop', LW, LD, `rotateX(90deg) translateZ(${LH / 2}px)`)}
                {face('gb3-lbottom', LW, LD, `rotateX(-90deg) translateZ(${LH / 2}px)`)}
                {face('gb3-loop', 54, 40, `translateY(${-LH / 2 - 18}px) rotateY(45deg) translateX(-24px) rotateZ(-18deg)`)}
                {face('gb3-loop', 54, 40, `translateY(${-LH / 2 - 18}px) rotateY(45deg) translateX(24px) rotateZ(18deg)`)}
                {face('gb3-loop', 54, 40, `translateY(${-LH / 2 - 18}px) rotateY(-45deg) translateX(-24px) rotateZ(-18deg)`)}
                {face('gb3-loop', 54, 40, `translateY(${-LH / 2 - 18}px) rotateY(-45deg) translateX(24px) rotateZ(18deg)`)}
                {face('gb3-knot', 20, 20, `translateY(${-LH / 2 - 8}px) rotateY(45deg)`)}
                {face('gb3-knot', 20, 20, `translateY(${-LH / 2 - 8}px) rotateY(-45deg)`)}
              </span>
            </span>
          </span>
        </span>
      </span>
      <span className="gb3-shadow" aria-hidden="true" />
      {/* الكوينز اللي بتطلع لما يتفتح */}
      <span className="gb3-coins" aria-hidden="true">
        {[...Array(9)].map((_, i) => <img key={i} src={`${base}coin-sm.webp`} alt="" style={{ '--i': i }} />)}
      </span>
      <span className="gb3-spark" aria-hidden="true">✨</span>
      <span className="gb3-spark s2" aria-hidden="true">✨</span>
      <span className="gb3-spark s3" aria-hidden="true">⭐</span>
    </button>
  )
}
