// 🦁 مشغّل هدايا الفيديو الشفافة: الفيديو الأصلي (بصوته) مستخبي، وكل فريم بيترسم على canvas من غير الخلفية الخضرا
// WebGL → ولو اتقفل أو مش موجود Canvas 2D → ولو برضه مفيش (أو الفيديو ماشتغلش) onFail والهدية بتتعرض كصورة
// بيقفل كل حاجة لما يخلص (الفيديو والـ GPU والـ loop) علشان مايبقاش فيه تهنيج أو تسريب ذاكرة
import { useEffect, useRef, useState } from 'react'
import { makeKeyer, DEF_CFG, cropWH, trimOf } from '../chroma.js'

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
    // التكرار (loops) من الإعدادات، والمعاينة بتلف على طول (loop)
    let played = 1, over = false
    const rng = () => trimOf(cfgRef.current, v.duration)
    const onEnded = () => {
      if (over) return
      if (loop) { try { v.currentTime = rng()[0]; v.play().catch(() => {}) } catch { /* */ } return }
      if (played < (cfgRef.current.loops || 1)) { played++; try { v.currentTime = rng()[0]; v.play().catch(() => {}) } catch { /* */ } return }
      over = true
      try { v.pause() } catch { /* */ }
      cbs.current.onEnd?.()
    }
    // ✂️ قص الوقت: بنبدأ من t0، ولما نوصل t1 كأن الفيديو خلص
    const onMetaT = () => { const [a] = rng(); if (a > 0) try { v.currentTime = a } catch { /* */ } }
    const onTrim = () => { const [, b] = rng(); if (isFinite(v.duration) && b < v.duration - 0.05 && v.currentTime >= b) onEnded() }
    const onErr = () => fail('video-error')
    // الإيقاف المؤقت (المعاينة): نرسم الفريم الحالي
    const onSeeked = () => { try { keyer.draw(v, cfgRef.current) } catch { /* */ } }
    // السرعة بتتغير على طول من المعاينة
    const onRate = () => { if (v.playbackRate !== (cfgRef.current.rate || 1)) v.playbackRate = cfgRef.current.rate || 1 }
    v.addEventListener('timeupdate', onRate)
    v.addEventListener('timeupdate', onTrim)
    v.addEventListener('loadedmetadata', onMetaT)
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
    v.playbackRate = cfgRef.current.rate || 1
    const p = v.play()
    if (p && p.catch) p.catch(() => { if (!alive) return; v.muted = true; v.play().catch(() => fail('autoplay')) })
    return () => {
      alive = false
      cancelAnimationFrame(raf)
      try { if (vfc && v.cancelVideoFrameCallback) v.cancelVideoFrameCallback(vfc) } catch { /* */ }
      v.removeEventListener('playing', onPlaying); v.removeEventListener('ended', onEnded); v.removeEventListener('error', onErr)
      v.removeEventListener('seeked', onSeeked); v.removeEventListener('timeupdate', onRate); v.removeEventListener('timeupdate', onTrim); v.removeEventListener('loadedmetadata', onMetaT); v.removeEventListener('loadeddata', onSeeked)
      cv.removeEventListener('webglcontextlost', onLost)
      keyer.dispose()
      // نفضّي الفيديو من الذاكرة
      try { v.pause(); v.removeAttribute('src'); v.load() } catch { /* */ }
      if (videoRef) videoRef.current = null
    }
  }, [src, mode]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <canvas key={mode} ref={cRef} className={`cv-canvas ${className}`} data-mode={mode}
        style={{ transform: cfgRef.current.flip ? 'scaleX(-1)' : undefined, opacity: (cfgRef.current.op ?? 100) / 100 }} />
      <video ref={vRef} className="cv-src" src={src} crossOrigin="anonymous" playsInline preload="auto" aria-hidden="true" />
    </>
  )
}

// 🎬 الهدية كاملة: تغميق ورا (اختياري) + الصندوق في مكانه وحجمه + حركة الدخول
// inStage: جوه المعاينة (النسب من المعاينة مش من الشاشة)
export function ChromaScene({ src, cfg, sound = true, loop = false, force, inStage = false, onStart, onEnd, onFail }) {
  const c = { ...DEF_CFG, ...(cfg || {}) }
  const [on, setOn] = useState(false)
  const ar0 = c.w && c.h ? (([w, h]) => w / h)(cropWH(c)) : 9 / 16
  const height = inStage ? `min(${c.size}%, ${56.25 / ar0}%)` : `min(${c.size}vh, ${100 / ar0}vw)`
  const fitted = c.fit === 'contain' || c.fit === 'cover'
  const fitScale = c.size / 100
  const fitFunction = c.fit === 'cover' ? 'max' : 'min'
  const fitHeight = `${fitFunction}(${100 * fitScale}cqh, ${100 * fitScale / ar0}cqw)`
  const fitWidth = `${fitFunction}(${100 * fitScale * ar0}cqh, ${100 * fitScale}cqw)`
  const box = { height: fitted ? fitHeight : height, width: fitted ? fitWidth : undefined, maxWidth: fitted ? 'none' : undefined, aspectRatio: `${ar0}`, left: `${50 + c.x}%`, top: `${50 + c.y}%`, '--gc-rate': c.rate || 1 }
  const scene = (
    <>
      {c.dim > 0 && <div className={`gc-dim ${on ? 'on' : ''}`} style={{ background: `rgba(0, 0, 0, ${c.dim / 100})` }} aria-hidden="true" />}
      <div className={`gc-box ${on ? `gc-in-${c.inA || 'fade'}` : 'gc-hold'}`} style={box}>
        <ChromaVideo src={src} cfg={c} sound={sound} loop={loop} force={force}
          onStart={(k) => { setOn(true); onStart?.(k) }} onEnd={onEnd} onFail={onFail} />
      </div>
    </>
  )
  return fitted ? <div style={{ position: 'absolute', inset: 0, containerType: 'size', overflow: 'hidden', pointerEvents: 'none' }}>{scene}</div> : scene
}
