import { useEffect, useRef, useState } from 'react'
import { Sheet } from '../components/ui.jsx'

export default function LiveMusic({ room, open, onClose, label }) {
  const current = useRef(null)
  const generation = useRef(0)
  const busyRef = useRef(false)
  const [file, setFile] = useState(null)
  const [name, setName] = useState('')
  const [volume, setVolume] = useState(60)
  const [playing, setPlaying] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const release = async (session) => {
    if (!session) return
    session.audio.pause()
    await session.room.localParticipant.unpublishTrack(session.track).catch(() => {})
    session.track.stop()
    await session.context.close().catch(() => {})
    URL.revokeObjectURL(session.url)
  }
  useEffect(() => () => {
    generation.current += 1
    const session = current.current
    current.current = null
    void release(session)
  }, [room])
  const updateVolume = (value) => {
    setVolume(value)
    const session = current.current
    if (session) session.gain.gain.setTargetAtTime(value / 100, session.context.currentTime, 0.03)
  }
  async function toggle() {
    if (busyRef.current || !room || room.state !== 'connected') return
    busyRef.current = true
    setBusy(true)
    setError('')
    const revision = generation.current
    let session = current.current
    try {
      if (session && !session.audio.paused) {
        session.audio.pause()
        setPlaying(false)
        return
      }
      if (!session) {
        if (!file) return
        const context = new AudioContext()
        const destination = context.createMediaStreamDestination()
        const url = URL.createObjectURL(file)
        const audio = new Audio(url)
        const gain = context.createGain()
        gain.gain.value = volume / 100
        context.createMediaElementSource(audio).connect(gain).connect(destination)
        const track = destination.stream.getAudioTracks()[0]
        session = { context, url, audio, gain, track, room }
        await Promise.all([context.resume(), audio.play()])
        if (revision !== generation.current) { await release(session); return }
        await room.localParticipant.publishTrack(track, { name: 'kemet_live_music' })
        if (revision !== generation.current) { await release(session); return }
        current.current = session
        audio.onended = () => setPlaying(false)
        setName(file.name)
      } else {
        if (session.audio.ended) session.audio.currentTime = 0
        await session.audio.play()
      }
      setPlaying(true)
    } catch {
      if (session && current.current !== session) await release(session)
      setError(label('تعذّر تشغيل الملف في اللايف', 'Could not play this file in the live stream'))
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }
  async function stop() {
    if (busyRef.current) return
    busyRef.current = true
    setBusy(true)
    const session = current.current
    current.current = null
    await release(session)
    setName('')
    setPlaying(false)
    busyRef.current = false
    setBusy(false)
  }
  if (!open) return null
  return <Sheet onClose={onClose}>
    <h2 className="sheet-title">{label('موسيقى البث', 'Stream music')}</h2>
    <p>{label('المشاهدين هيسمعوا الملف مع المايك. الملف بيتشغّل من جهازك.', 'Viewers hear this file alongside your microphone. It is played from your device.')}</p>
    <input className="input" type="file" accept="audio/*" disabled={busy || Boolean(name)} onChange={(e) => setFile(e.target.files?.[0] || null)} />
    <label>{label('صوت الموسيقى', 'Music volume')}<input type="range" min={0} max={100} value={volume} onChange={(e) => updateVolume(Number(e.target.value))} /></label>
    {error && <p role="alert">{error}</p>}
    {name && <p><bdi>{name}</bdi></p>}
    <button className="btn-primary" type="button" disabled={busy || (!file && !name)} onClick={toggle}>{playing ? label('إيقاف مؤقت', 'Pause') : label('تشغيل', 'Play')}</button>
    {name && <button type="button" disabled={busy} onClick={stop}>{label('وقف الموسيقى', 'Stop music')}</button>}
  </Sheet>
}
