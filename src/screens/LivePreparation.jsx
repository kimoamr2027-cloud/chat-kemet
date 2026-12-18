import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { LIVE_CATS } from '../live.js'

export default function LivePreparation({ title, setTitle, cat, setCat, onClose, onStart, busy }) {
  const video = useRef(null)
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
      <video ref={video} autoPlay muted playsInline aria-label={label('معاينة الكاميرا', 'Camera preview')} />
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
