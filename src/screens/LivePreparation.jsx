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
        setReady(true)
      })
      .catch(() => {
        if (!cancelled) setError('Check camera or microphone access / راجع إذن الكاميرا والمايك')
      })
    return () => {
      cancelled = true
      stream?.getTracks().forEach(track => track.stop())
      element.srcObject = null
    }
  }, [camera, facing, mic, busy, attempt])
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
