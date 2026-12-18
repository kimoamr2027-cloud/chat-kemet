// 🦁 مشغّل هدايا الفيديو الشفافة: الفيديو الأصلي (بصوته) مستخبي، وكل فريم بيترسم على canvas من غير الخلفية الخضرا
// WebGL → ولو اتقفل أو مش موجود Canvas 2D → ولو برضه مفيش (أو الفيديو ماشتغلش) onFail والهدية بتتعرض كصورة
// بيقفل كل حاجة لما يخلص (الفيديو والـ GPU والـ loop) علشان مايبقاش فيه تهنيج أو تسريب ذاكرة
import { useEffect, useRef, useState } from 'react'
import { makeKeyer, DEF_CFG } from '../chroma.js'

export default function ChromaVideo({ src, cfg, sound = true, loop = false, force, onStart, onEnd, onFail, className = '', videoRef }) {
  const vRef = useRef(null)
  const cRef = useRef(null)
  const cfgRef = useRef(cfg)
  cfgRef.current = { ...DEF_CFG, ...(cfg || {}) }
  const cbs = useRef({})
  cbs.current = { onStart, onEnd, onFail }
  // لو WebGL اتقفل في النص بنكمّل بـ Canvas 2D (canvas جديدة)
  const [mode, setMode] = useState(force || 'auto')
  useEffect(() => {
    const v = vRef.current, cv = cRef.current
    if (!v || !cv) return
    if (videoRef) videoRef.current = v
    let alive = true, started = false, failed = false, raf = 0, vfc = 0
    const keyer = makeKeyer(cv, mode === 'canvas' ? 'canvas' : undefined)
    const fail = (why) => { if (failed || !alive) return; failed = true; cbs.current.onFail?.(why) }
    if (!keyer) { fail('no-canvas'); return }
    cv.dataset.kind = keyer.kind
    const draw = () => {
      if (!alive) return
      try { keyer.draw(v, cfgRef.current) } catch (er) { fail(String(er?.name || er)); return }
      loopOn()
    }
    const loopOn = () => {
      if (!alive) return
      if (v.requestVideoFrameCallback) vfc = v.requestVideoFrameCallback(draw)
      else raf = requestAnimationFrame(draw)
    }
    const onPlaying = () => { if (!started) { started = true; cbs.current.onStart?.(keyer.kind) } }
    const onEnded = () => { if (!loop) cbs.current.onEnd?.() }
    const onErr = () => fail('video-error')
    // الإيقاف المؤقت (المعاينة): نرسم الفريم الحالي
    const onSeeked = () => { try { keyer.draw(v, cfgRef.current) } catch { /* */ } }
    const onLost = (ev) => { ev.preventDefault(); if (alive && mode !== 'canvas') setMode('canvas') }
    v.addEventListener('playing', onPlaying)
    v.addEventListener('ended', onEnded)
    v.addEventListener('error', onErr)
    v.addEventListener('seeked', onSeeked)
    v.addEventListener('loadeddata', onSeeked)
    cv.addEventListener('webglcontextlost', onLost)
    loopOn()
    // بنحاول بالصوت، ولو المتصفح منعه (من غير ضغطة من العضو) نشغّله من غير صوت
    v.muted = !sound
    const p = v.play()
    if (p && p.catch) p.catch(() => { if (!alive) return; v.muted = true; v.play().catch(() => fail('autoplay')) })
    return () => {
      alive = false
      cancelAnimationFrame(raf)
      try { if (vfc && v.cancelVideoFrameCallback) v.cancelVideoFrameCallback(vfc) } catch { /* */ }
      v.removeEventListener('playing', onPlaying); v.removeEventListener('ended', onEnded); v.removeEventListener('error', onErr)
      v.removeEventListener('seeked', onSeeked); v.removeEventListener('loadeddata', onSeeked)
      cv.removeEventListener('webglcontextlost', onLost)
      keyer.dispose()
      // نفضّي الفيديو من الذاكرة
      try { v.pause(); v.removeAttribute('src'); v.load() } catch { /* */ }
      if (videoRef) videoRef.current = null
    }
  }, [src, mode]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <canvas key={mode} ref={cRef} className={`cv-canvas ${className}`} data-mode={mode} />
      <video ref={vRef} className="cv-src" src={src} crossOrigin="anonymous" playsInline preload="auto" loop={loop} aria-hidden="true" />
    </>
  )
}
