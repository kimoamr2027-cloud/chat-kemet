// 🎬 فيديو شفاف على كل الأجهزة:
// ١) webm بشفافية (VP9 alpha): كروم وأندرويد وتطبيق أندرويد
// ٢) mp4 «مزدوج» (اللون فوق والشفافية تحت) بيترسم على WebGL: آيفون وسفاري وأي جهاز مش بيشغّل الأول
// ٣) فيديو بخلفية خضرا (مرفوع من اللوحة) والخلفية بتتشال وقت العرض
// ولو كله فشل: onError والقطعة بتتعرض صورة ثابتة (احتياطي بس)
import { useEffect, useRef, useState } from 'react'
import ChromaVideo from './ChromaVideo.jsx'
import { isIOS } from '../browser.js'

const NO_POSTER = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'

export function webmAlphaOk() {
  if (typeof document === 'undefined' || isIOS()) return false
  const ua = navigator.userAgent || ''
  if (/Safari/i.test(ua) && !/Chrome|Chromium|CriOS|Android|Edg/i.test(ua)) return false
  try { return !!document.createElement('video').canPlayType('video/webm; codecs="vp09.00.10.08"') } catch { return false }
}
// للاختبار: localStorage['kemet-alpha-mode'] = 'packed' | 'green' | 'still'
const forced = () => { try { return localStorage.getItem('kemet-alpha-mode') || '' } catch { return '' } }

// الترتيب اللي هنجربه على الجهاز ده
export function alphaModes(media) {
  const f = forced()
  const all = [media?.video && webmAlphaOk() && 'webm', media?.packed && 'packed', media?.green && 'green'].filter(Boolean)
  if (f === 'still') return []
  if (f && all.includes(f)) return [f, ...all.filter((m) => m !== f)]
  if (f === 'packed' && media?.packed) return ['packed']
  return all
}
export const canAnimate = (media) => alphaModes(media).length > 0

const VS = 'attribute vec2 p;varying vec2 uv;void main(){uv=vec2((p.x+1.)*.5,(1.-p.y)*.5);gl_Position=vec4(p,0.,1.);}'
const FS = 'precision mediump float;varying vec2 uv;uniform sampler2D t;void main(){vec3 c=texture2D(t,vec2(uv.x,uv.y*.5)).rgb;float a=texture2D(t,vec2(uv.x,.5+uv.y*.5)).r;a=clamp((a-.02)/.96,0.,1.);gl_FragColor=vec4(c*a,a);}'
function packedGL(cv) {
  const gl = cv.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false, powerPreference: 'low-power' })
  if (!gl) return null
  const sh = (ty, s) => { const o = gl.createShader(ty); gl.shaderSource(o, s); gl.compileShader(o); return o }
  const pr = gl.createProgram()
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr)
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null
  gl.useProgram(pr)
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
  const lp = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(lp); gl.vertexAttribPointer(lp, 2, gl.FLOAT, false, 0, 0)
  const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex)
  for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
  gl.clearColor(0, 0, 0, 0)
  return {
    kind: 'webgl',
    draw(v) {
      const w = v.videoWidth, h = v.videoHeight >> 1
      if (!w || gl.isContextLost()) return false
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h }
      gl.viewport(0, 0, w, h)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, v)
      gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      return true
    },
    dispose() { try { gl.deleteTexture(tex); gl.deleteBuffer(buf); gl.deleteProgram(pr); gl.getExtension('WEBGL_lose_context')?.loseContext() } catch { /* */ } },
  }
}
// بديل من غير WebGL (أبطأ، على نسخة أصغر)
function packed2D(cv) {
  const ctx = cv.getContext('2d', { willReadFrequently: true })
  if (!ctx) return null
  const tmp = document.createElement('canvas'), tx = tmp.getContext('2d', { willReadFrequently: true })
  return {
    kind: 'canvas',
    draw(v) {
      const vw = v.videoWidth, vh = v.videoHeight >> 1
      if (!vw) return false
      const s = Math.min(1, 320 / vw), w = Math.round(vw * s), h = Math.round(vh * s)
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; tmp.width = w; tmp.height = h * 2 }
      tx.drawImage(v, 0, 0, w, h * 2)
      const c = tx.getImageData(0, 0, w, h), a = tx.getImageData(0, h, w, h).data, d = c.data
      for (let i = 0; i < d.length; i += 4) d[i + 3] = a[i]
      ctx.putImageData(c, 0, 0)
      return true
    },
    dispose() { cv.width = cv.height = 1 },
  }
}

function PackedVideo({ src, speed = 1, loop, className, onPlaying, onEnded, onError }) {
  const vRef = useRef(null), cRef = useRef(null)
  const cbs = useRef({}); cbs.current = { onPlaying, onEnded, onError }
  useEffect(() => {
    const v = vRef.current, cv = cRef.current
    if (!v || !cv) return
    let alive = true, raf = 0, vfc = 0, started = false
    let r = null
    try { r = packedGL(cv) } catch { r = null }
    if (!r) r = packed2D(cv)
    if (!r) { cbs.current.onError?.('no-canvas'); return }
    cv.dataset.kind = r.kind
    const draw = () => { if (!alive) return; try { r.draw(v) } catch { cbs.current.onError?.('draw'); return } next() }
    const next = () => { if (!alive) return; if (v.requestVideoFrameCallback) vfc = v.requestVideoFrameCallback(draw); else raf = requestAnimationFrame(draw) }
    const playing = () => { if (!started) { started = true; cbs.current.onPlaying?.() } }
    const ended = () => cbs.current.onEnded?.()
    const err = () => cbs.current.onError?.('video')
    v.addEventListener('playing', playing); v.addEventListener('ended', ended); v.addEventListener('error', err)
    v.muted = true; v.playbackRate = speed
    next()
    v.play()?.catch?.(() => cbs.current.onError?.('autoplay'))
    return () => {
      alive = false; cancelAnimationFrame(raf)
      try { if (vfc && v.cancelVideoFrameCallback) v.cancelVideoFrameCallback(vfc) } catch { /* */ }
      v.removeEventListener('playing', playing); v.removeEventListener('ended', ended); v.removeEventListener('error', err)
      r.dispose()
      try { v.pause(); v.removeAttribute('src'); v.load() } catch { /* */ }
    }
  }, [src]) // eslint-disable-line react-hooks/exhaustive-deps
  return <>
    <canvas ref={cRef} className={`alpha-canvas ${className || ''}`} />
    <video ref={vRef} className="cv-src" src={src} crossOrigin="anonymous" playsInline muted loop={loop} preload="auto" aria-hidden="true" />
  </>
}

// media: { video, packed, green } لينكات جاهزة، chroma = إعدادات شيل الأخضر
export default function AlphaVideo({ media, chroma, speed = 1, loop = false, className = '', onPlaying, onEnded, onError }) {
  const [modes] = useState(() => alphaModes(media))
  const [i, setI] = useState(0)
  const mode = modes[i]
  const failed = useRef(false)
  const fail = () => { if (i + 1 < modes.length) setI(i + 1); else if (!failed.current) { failed.current = true; onError?.() } }
  useEffect(() => { if (!mode && !failed.current) { failed.current = true; onError?.() } }, [mode]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!mode) return null
  if (mode === 'webm') return <video key="webm" className={className} data-alpha="webm" src={media.video} poster={NO_POSTER} preload="auto" autoPlay muted playsInline loop={loop} disablePictureInPicture
    ref={(el) => { if (el) el.playbackRate = speed }} onPlaying={onPlaying} onEnded={onEnded} onError={fail} />
  if (mode === 'packed') return <PackedVideo key="packed" src={media.packed} speed={speed} loop={loop} className={className} onPlaying={onPlaying} onEnded={onEnded} onError={fail} />
  return <ChromaVideo key="green" src={media.green} cfg={{ ...(chroma || {}), rate: speed }} sound={false} loop={loop} className={className}
    onStart={() => onPlaying?.()} onEnd={onEnded} onFail={fail} />
}
