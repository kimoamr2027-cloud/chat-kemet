import { useCallback, useEffect, useRef, useState } from 'react'

export function useRoyalAudio(open) {
  const active = useRef(null)
  const [enabled, setEnabled] = useState(false)
  const [unavailable, setUnavailable] = useState(false)
  const dispose = useCallback(() => {
    const audio = active.current
    active.current = null
    audio?.close().catch(() => {})
  }, [])

  useEffect(() => dispose, [dispose])
  useEffect(() => {
    if (!open) {
      dispose()
      setEnabled(false)
    }
  }, [open, dispose])

  function chime(crowning = false) {
    const audio = active.current
    if (!audio || audio.state !== 'running') return
    const notes = crowning ? [392, 523.25, 659.25, 783.99] : [659.25, 1046.5]
    notes.forEach((frequency, index) => {
      const start = audio.currentTime + index * .09
      const bell = audio.createOscillator()
      const volume = audio.createGain()
      bell.type = 'sine'
      bell.frequency.value = frequency
      volume.gain.setValueAtTime(.001, start)
      volume.gain.exponentialRampToValueAtTime(.035, start + .018)
      volume.gain.exponentialRampToValueAtTime(.001, start + .65)
      bell.connect(volume).connect(audio.destination)
      bell.start(start)
      bell.stop(start + .66)
    })
  }

  async function start() {
    if (active.current || unavailable) return
    let audio
    try {
      const Audio = window.AudioContext || window.webkitAudioContext
      if (!Audio) throw new Error('Web Audio unavailable')
      audio = new Audio()
      active.current = audio
      await audio.resume()
      if (active.current !== audio) return
      const ambience = audio.createGain()
      ambience.gain.setValueAtTime(0, audio.currentTime)
      ambience.gain.linearRampToValueAtTime(.018, audio.currentTime + 1.3)
      ambience.connect(audio.destination)
      for (const frequency of [65.41, 98, 130.81]) {
        const tone = audio.createOscillator()
        tone.frequency.value = frequency
        tone.connect(ambience)
        tone.start()
      }
      setEnabled(true)
      chime(true)
    } catch {
      if (audio && active.current !== audio) return
      dispose()
      setUnavailable(true)
    }
  }

  function toggle() {
    if (!active.current) return start()
    dispose()
    setEnabled(false)
  }

  return { enabled, unavailable, start, toggle, chime }
}
