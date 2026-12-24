// 🎞🔊🎬 عرض الإيموشنات المتحركة/الصوتية/الفيديو
// - متحرك: WebP/GIF بيتحرك لوحده، WebM/MP4 بيلف من غير صوت
// - بصوت: الصورة + علامة 🔊 — الصوت بيشتغل لما تدوس (أو لوحده في الغرفة الصوتية لو auto)
// - فيديو: صورة الغلاف (من غير علامة) — بيشتغل لما تدوس (أو لوحده مرة في الغرفة الصوتية)، والخلفية الخضرا بتتشال
//   (مش بنشغّل كذا فيديو مع بعض في الشات علشان الموبايل مايتقلش)
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { AnimSticker } from '../stickerAnim.jsx'
import { claimSound, playEmoSound, soundMuted, stopEmoSound } from '../emojis.jsx'
const ChromaVideo = lazy(() => import('./ChromaVideo.jsx'))

const isVid = (u) => /\.(webm|mp4)(\?|$)/i.test(u || '')

export default function EmoSticker({ e, size, auto = false, still = false, mute = false }) {
  const vRef = useRef(null)
  const mark = useRef(null) // «دور» الصوت: صوت واحد بس في نفس الوقت
  // false = واقف، 'mute' = شغّال من غير صوت، 'snd' = شغّال بالصوت
  const start = () => {
    const m = { paused: false, ended: false, pause: () => { m.ended = true; setPlay(false) } }
    const snd = !mute && !e.anim?.mute && claimSound(m)
    if (snd) mark.current = m
    return snd ? 'snd' : 'mute'
  }
  const [play, setPlay] = useState(() => (auto && e.kind === 'video' ? start() : false))
  const box = { width: size, height: size }
  const [shown, setShown] = useState(false) // الفيديو بدأ فعلًا؟ لحد كده صورة الغلاف بتفضل ظاهرة
  useEffect(() => { if (auto && !mute && e.kind === 'sound') playEmoSound(e) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { if (mark.current && !mark.current.ended) { mark.current.ended = true; stopEmoSound() } }, [])
  // لو الفيديو ماشتغلش خلال ٦ ثواني (نت ضعيف/الموبايل منعه) نرجع لصورة الغلاف بدل ما الإيموشن يختفي
  useEffect(() => {
    if (!play || shown) return
    const t = setTimeout(() => { setPlay(false); if (mark.current && !mark.current.ended) { mark.current.ended = true; stopEmoSound() } mark.current = null }, 6000)
    return () => clearTimeout(t)
  }, [play, shown])
  const poster = <img className="stk-img" src={e.src} alt="" width={size} height={size} loading="lazy" draggable="false" />
  if (still) return poster
  if (e.kind === 'anim') {
    return isVid(e.media)
      ? <video className="emo-vid" style={box} src={e.media} autoPlay loop muted playsInline aria-hidden="true" />
      : <img className="stk-img" src={e.media || e.src} alt="" width={size} height={size} loading="lazy" draggable="false" />
  }
  if (e.kind === 'sound') {
    return (
      <span className="emo-wrap" style={box} role="button" aria-label="شغّل الصوت" onClick={(ev) => { ev.stopPropagation(); playEmoSound(e, { force: true }) }}>
        <AnimSticker sid={e.sid} src={e.src} size={size} anim={e.anim} replaced={e.replaced} />
        <i className="emo-badge">{soundMuted() ? '🔇' : '🔊'}</i>
      </span>
    )
  }
  if (e.kind === 'video' && e.media) {
    const done = () => { setPlay(false); setShown(false); if (mark.current && !mark.current.ended) { mark.current.ended = true; stopEmoSound() } mark.current = null }
    const withSound = play === 'snd'
    return (
      <span className="emo-wrap" style={box} role="button" aria-label="شغّل الفيديو" onClick={(ev) => { ev.stopPropagation(); if (play) done(); else setPlay(start()) }}>
        {play && !shown && <span className="emo-under" aria-hidden="true">{poster}</span>}
        {play ? (
          e.anim?.chroma ? (
            <Suspense fallback={poster}>
              <span className="emo-chroma" style={box}><ChromaVideo src={e.media} cfg={{ ...e.anim, loops: 1, rate: 1 }} sound={withSound} videoRef={vRef} onStart={() => { setShown(true); if (vRef.current) vRef.current.volume = Math.min(1, e.anim?.gain || 1) }} onEnd={done} onFail={done} /></span>
            </Suspense>
          ) : (
            <video ref={vRef} className="emo-vid" style={box} src={e.media} autoPlay playsInline muted={!withSound} onPlaying={() => setShown(true)} onEnded={done} onError={done}
              onLoadedMetadata={(ev) => { const v = ev.currentTarget; v.volume = Math.min(1, e.anim?.gain || 1); if (e.anim?.t0) v.currentTime = e.anim.t0 }}
              onTimeUpdate={(ev) => { if (e.anim?.t1 && ev.currentTarget.currentTime >= e.anim.t1) done() }} />
          )
        ) : poster}
      </span>
    )
  }
  return <AnimSticker sid={e.sid} src={e.src} size={size} anim={e.anim} replaced={e.replaced} />
}
