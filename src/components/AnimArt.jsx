// 👑 عرض قطعة VIP من اللوحة: صورة عادية، أو sprite (كل الفريمات في صورة واحدة) بتتحرك بـ CSS من غير فيديو
// خفيفة على الموبايل: صورة واحدة بتتحمّل مرة، ومفيش JS في كل فريم
import { useMemo } from 'react'
import './anim-art.css'

const reduced = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches } catch { return false } }

export default function AnimArt({ art, className = '', style, motion = true }) {
  const c = art?.cfg || {}
  const still = !motion || reduced()
  const st = useMemo(() => {
    if (c.kind !== 'sprite') return null
    const cols = c.cols || 1, rows = c.rows || 1, T = (cols * rows) / (c.fps || 10)
    const anim = still ? 'none' : [cols > 1 && `va-x ${T / rows}s steps(${cols}, jump-none) infinite`, rows > 1 && `va-y ${T}s steps(${rows}, jump-none) infinite`].filter(Boolean).join(', ')
    return { backgroundImage: `url("${art.url}")`, backgroundSize: `${cols * 100}% ${rows * 100}%`, aspectRatio: `${c.fw || 1} / ${c.fh || 1}`, animation: anim }
  }, [art?.url, c.kind, c.cols, c.rows, c.fps, c.fw, c.fh, still]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!art) return null
  if (!st) return <img className={className} src={still && art.poster ? art.poster : art.url} style={style} alt="" aria-hidden="true" draggable={false} />
  return <span className={`va-sprite ${className}`} style={{ ...st, ...style }} aria-hidden="true" />
}
