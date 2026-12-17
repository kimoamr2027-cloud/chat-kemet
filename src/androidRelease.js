import { useEffect, useState } from 'react'

const endpoint = 'https://api.github.com/repos/kimoamr2027-cloud/chat-kemet/releases/latest'
let cached
let pending

export function readAndroidRelease() {
  if (cached && Date.now() - cached.at < 5 * 60 * 1000) return Promise.resolve(cached.value)
  if (pending) return pending
  pending = fetch(endpoint, { cache: 'no-cache' })
    .then(async (response) => {
      if (!response.ok) return null
      const release = await response.json()
      const version = /^android-v([1-9]\d*)$/.exec(release.tag_name || '')?.[1]
      if (!version || release.draft || release.prerelease ||
          !release.assets?.some((asset) => asset.name === 'chat-kemet.apk' && asset.state === 'uploaded' && asset.size > 0)) return null
      const value = { version, versionCode: Number(version) * 10, publishedAt: release.published_at }
      cached = { at: Date.now(), value }
      return value
    })
    .catch(() => null)
    .finally(() => { pending = null })
  return pending
}

export function useAndroidRelease(enabled = true) {
  const [release, setRelease] = useState(null)
  useEffect(() => {
    if (!enabled) return
    let active = true
    const refresh = () => { if (document.visibilityState !== 'hidden') readAndroidRelease().then((value) => { if (active && value) setRelease(value) }) }
    refresh()
    document.addEventListener('visibilitychange', refresh)
    return () => {
      active = false
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [enabled])
  return release
}
