import { useEffect, useRef } from 'react'
import './profile-cover.css'

export function CoverMedia({ video, onLoadedMetadata, onError }) {
  const element = useRef(null)

  useEffect(() => {
    const player = element.current
    if (!player) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => {
      if (reduced.matches || document.hidden) player.pause()
      else player.play().catch(() => {})
    }
    sync()
    document.addEventListener('visibilitychange', sync)
    reduced.addEventListener?.('change', sync)
    return () => {
      player.pause()
      document.removeEventListener('visibilitychange', sync)
      reduced.removeEventListener?.('change', sync)
    }
  }, [video])

  return (
    <span className="profile-cover-wallpaper" aria-hidden="true">
      {video && (
        <>
          <video ref={element} src={video} muted loop playsInline preload="auto"
            onLoadedMetadata={onLoadedMetadata} onError={onError} />
          <span className="profile-cover-video-shade" />
        </>
      )}
    </span>
  )
}
