import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { FILTERS, savedFilter, saveFilter, savedFilterStrength, saveFilterStrength, makeFilterProcessor } from '../liveFilters.js'
import { LIVE_CATS } from '../live.js'

export default function LivePreparation({ title, setTitle, cat, setCat, onClose, onStart, busy }) {
  const video = useRef(null)
  const preview = useRef(null)
  const previewProcessor = useRef(null)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [previewPlaying, setPreviewPlaying] = useState(false)
  const [previewError, setPreviewError] = useState(false)
  const [previewGL, setPreviewGL] = useState(false)
  const [previewMode, setPreviewMode] = useState(savedFilter)
  const [previewStrength, setPreviewStrength] = useState(savedFilterStrength)
  const [natural, setNatural] = useState(false)
  const settings = useRef(null)
  settings.current = { mode: previewMode, strength: natural ? 0 : previewStrength }
  const [facing, setFacing] = useState('user')
  const [mic, setMic] = useState(true)
  const [camera, setCamera] = useState(true)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const [seconds, setSeconds] = useState(0)
  const [attempt, setAttempt] = useState(0)
  // ✅ فحص قبل البث: النت والإضاءة والمايك (كله على الموبايل نفسه)
  const [check, setCheck] = useState({ net: '', light: '', mic: '' })
  const streamRef = useRef(null)
  useEffect(() => {
    setReady(false)
    setError('')
    if (!camera || busy) return
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Camera preview is unavailable / معاينة الكاميرا غير متاحة')
      return
    }
    let cancelled = false
    let stream
    const element = video.current
    navigator.mediaDevices.getUserMedia({ audio: mic, video: { facingMode: facing, width: { ideal: 640 } } })
      .then((capture) => {
        if (cancelled) { capture.getTracks().forEach(track => track.stop()); return }
        stream = capture
        element.srcObject = stream
        streamRef.current = stream
        setReady(true)
      })
      .catch(() => {
        if (!cancelled) setError('Check camera or microphone access / راجع إذن الكاميرا والمايك')
      })
    return () => {
      cancelled = true
      stream?.getTracks().forEach(track => track.stop())
      element.srcObject = null
      streamRef.current = null
    }
  }, [camera, facing, mic, busy, attempt])
  useEffect(() => {
    if (!ready) return
    let dead = false
    // النت: نوع الشبكة من المتصفح + وقت تحميل ملف صغير من الموقع نفسه
    const c = navigator.connection
    const t0 = performance.now()
    fetch(`${import.meta.env.BASE_URL}manifest.webmanifest?ping=${Date.now()}`, { cache: 'no-store' }).catch(() => null).then((r) => {
      if (dead) return
      const ms = performance.now() - t0
      const slow = !r || ms > 1500 || ['slow-2g', '2g'].includes(c?.effectiveType) || (c?.downlink && c.downlink < 0.8)
      const mid = ms > 600 || c?.effectiveType === '3g' || (c?.downlink && c.downlink < 2)
      setCheck((x) => ({ ...x, net: slow ? 'bad' : mid ? 'mid' : 'ok' }))
    })
    // الإضاءة: متوسط النور في الصورة كل ثانية ونص
    const cv = document.createElement('canvas'); cv.width = 32; cv.height = 32
    const g = cv.getContext('2d', { willReadFrequently: true })
    const light = () => {
      const v = video.current
      if (!v?.videoWidth || !g) return
      g.drawImage(v, 0, 0, 32, 32)
      const d = g.getImageData(0, 0, 32, 32).data
      let sum = 0
      for (let i = 0; i < d.length; i += 4) sum += d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114
      const avg = sum / 1024
      setCheck((x) => ({ ...x, light: avg < 55 ? 'dark' : avg > 215 ? 'bright' : 'ok' }))
    }
    const lt = setInterval(light, 1500)
    // المايك: بنسمع مستوى الصوت لحد ما يوصل كلام
    let ctx = null, raf = 0
    const track = streamRef.current?.getAudioTracks()[0]
    if (track && typeof AudioContext === 'function') {
      try {
        ctx = new AudioContext()
        const an = ctx.createAnalyser(); an.fftSize = 512
        ctx.createMediaStreamSource(new MediaStream([track])).connect(an)
        const buf = new Uint8Array(an.fftSize), since = performance.now()
        const tick = () => {
          if (dead) return
          an.getByteTimeDomainData(buf)
          let peak = 0
          for (const b of buf) peak = Math.max(peak, Math.abs(b - 128))
          if (peak > 10) { setCheck((x) => ({ ...x, mic: 'ok' })); return }
          if (performance.now() - since > 4000) setCheck((x) => (x.mic === 'ok' ? x : { ...x, mic: 'quiet' }))
          raf = requestAnimationFrame(tick)
        }
        tick()
      } catch { /* المتصفح مش بيدعم */ }
    }
    return () => { dead = true; clearInterval(lt); cancelAnimationFrame(raf); ctx?.close().catch(() => {}); setCheck({ net: '', light: '', mic: '' }) }
  }, [ready])
  useEffect(() => {
    const output = preview.current
    if (!ready || !camera || busy || !previewOpen || !output) return
    let active = true
    let processor
    const source = video.current
    setPreviewError(false)
    ;(async () => {
      try {
        const [{ makeBeautyProcessor, webglOk }, { savedBeauty, savedFx }] = await Promise.all([import('../beauty/engine.js'), import('../beauty/looks.js')])
        if (!active) return
        const { mode, strength } = settings.current
        setPreviewGL(webglOk())
        processor = makeBeautyProcessor(mode, strength, savedBeauty(), undefined, savedFx()) || makeFilterProcessor(mode, strength)
        previewProcessor.current = processor
        await processor.init({ element: source })
        if (!active) return
        processor.setMode(settings.current.mode)
        processor.setStrength(settings.current.strength)
        output.srcObject = new MediaStream([processor.processedTrack])
        await output.play()
        if (active) setPreviewPlaying(true)
      } catch {
        if (active) {
          previewProcessor.current = null
          output.srcObject = null
          if (processor) void processor.destroy().catch(() => {})
          processor = null
          setPreviewError(true)
        }
      }
    })()
    return () => {
      active = false
      previewProcessor.current = null
      output.srcObject = null
      setPreviewPlaying(false)
      if (processor) void processor.destroy().catch(() => {})
    }
  }, [ready, camera, busy, previewOpen, facing, mic, attempt])
  useEffect(() => {
    previewProcessor.current?.setMode(previewMode)
    previewProcessor.current?.setStrength(natural ? 0 : previewStrength)
  }, [previewMode, previewStrength, natural])

  const start = useRef(onStart)
  start.current = onStart
  useEffect(() => {
    if (!seconds) return
    const timeout = setTimeout(() => {
      if (seconds === 1) {
        setSeconds(0)
        start.current({ facing, mic })
      } else setSeconds(seconds - 1)
    }, 1000)
    return () => clearTimeout(timeout)
  }, [seconds, facing, mic])
  const locked = busy || seconds > 0
  const en = (document.documentElement.lang || navigator.language || '').toLowerCase().startsWith('en')
  const label = (ar, english) => en ? english : ar
  return createPortal(
    <section className="live-pro-setup" dir={en ? 'ltr' : 'rtl'} role="dialog" aria-modal="true" aria-labelledby="live-pro-setup-title">
      <header><h2 id="live-pro-setup-title">{label('تجهيز البث', 'Go live')}</h2><button type="button" disabled={busy} onClick={onClose}>{label('إغلاق', 'Close')}</button></header>
      <div className="live-pro-camera-stage">
        <video ref={video} autoPlay muted playsInline aria-label={label('معاينة الكاميرا', 'Camera preview')} />
        <video ref={preview} autoPlay muted playsInline className={`live-pro-camera-filter${previewPlaying && !natural ? ' on' : ''}`} aria-hidden={!previewPlaying || natural} />
      </div>
      {ready && camera && <div className="live-pro-controls">
        <button type="button" disabled={locked} aria-expanded={previewOpen} onClick={() => setPreviewOpen(!previewOpen)}>{label('معاينة الفلاتر', 'Preview filters')}</button>
        {previewOpen && <>
          {previewError && <p role="alert">{label('الفلتر مش متاح على الجهاز ده. الكاميرا شغالة.', 'This filter is unavailable. Camera preview is still on.')}</p>}
          <label>{label('الفلتر', 'Filter')}
            <select value={previewMode} disabled={locked} onChange={(event) => { setPreviewMode(event.target.value); saveFilter(event.target.value) }}>
              {FILTERS.filter((filter) => !filter.gl || previewGL).map((filter) => <option key={filter.id} value={filter.id}>{en ? filter.id : filter.name}</option>)}
            </select>
          </label>
          <label>{label('الشدة', 'Intensity')} · {previewStrength}%
            <input type="range" min={0} max={100} value={previewStrength} disabled={locked} onChange={(event) => { const value = Number(event.target.value); setPreviewStrength(value); saveFilterStrength(value) }} />
          </label>
          <button type="button" disabled={locked} aria-pressed={natural} onClick={() => setNatural(!natural)}>{natural ? label('عرض الفلتر', 'Show filter') : label('مقارنة بالطبيعي', 'Compare with natural') }</button>
        </>}
      </div>}
      {ready && (
        <ul className="live-check" aria-label={label('فحص قبل البث', 'Pre-live check')}>
          <li className={check.net === 'ok' ? 'ok' : check.net ? 'warn' : ''}>{!check.net ? label('📶 بنقيس النت…', '📶 Checking network…') : check.net === 'ok' ? label('📶 النت كويس', '📶 Network is good') : check.net === 'mid' ? label('📶 النت متوسط، الصورة ممكن تقل شوية', '📶 Network is average') : label('📶 النت ضعيف، قرّب من الراوتر أو شغّل واي فاي', '📶 Weak network, move closer to Wi‑Fi')}</li>
          {camera && <li className={check.light === 'ok' ? 'ok' : check.light ? 'warn' : ''}>{!check.light ? label('💡 بنقيس الإضاءة…', '💡 Checking light…') : check.light === 'ok' ? label('💡 الإضاءة كويسة', '💡 Lighting is good') : check.light === 'dark' ? label('💡 المكان ضلمة، قف قدّام نور أو شبّاك', '💡 Too dark, face a light') : label('💡 النور جامد ورا الصورة، غيّر مكانك', '💡 Too bright, change position')}</li>}
          {mic && <li className={check.mic === 'ok' ? 'ok' : check.mic ? 'warn' : ''}>{check.mic === 'ok' ? label('🎙 المايك شغال', '🎙 Microphone works') : check.mic === 'quiet' ? label('🎙 مش سامعين صوت، اتكلم أو راجع المايك', '🎙 No sound, check your mic') : label('🎙 قول أي حاجة نجرّب المايك…', '🎙 Say something to test…')}</li>}
        </ul>
      )}
      {error && <p role="alert">{error} <button type="button" onClick={() => setAttempt(attempt + 1)}>{label('جرّب تاني', 'Try again')}</button></p>}
      <form onSubmit={(event) => { event.preventDefault(); if (ready && !locked && navigator.onLine) setSeconds(3) }}>
        <label>{label('عنوان البث', 'Stream title')}<input maxLength={60} value={title} disabled={locked} onChange={(e) => setTitle(e.target.value)} /></label>
        <label>{label('التصنيف', 'Category')}<select value={cat} disabled={locked} onChange={(e) => setCat(e.target.value)}>{Object.entries(LIVE_CATS).map(([id, name]) => <option key={id} value={id}>{en ? id : name}</option>)}</select></label>
        <div className="live-pro-controls">
          <button type="button" disabled={locked} onClick={() => setFacing(facing === 'user' ? 'environment' : 'user')}>{label('بدّل الكاميرا', 'Flip camera')}</button>
          <button type="button" disabled={locked} aria-pressed={camera} onClick={() => setCamera(!camera)}>{label('الكاميرا', 'Camera')}</button>
          <button type="button" disabled={locked} aria-pressed={mic} onClick={() => setMic(!mic)}>{label('المايك', 'Microphone')}</button>
        </div>
        <button className="live-pro-start" type="submit" disabled={locked || !ready}>{busy ? label('جاري بدء البث…', 'Starting…') : seconds || label('ابدأ البث الآن', 'Start streaming')}</button>
      </form>
    </section>,
    document.body,
  )
}
