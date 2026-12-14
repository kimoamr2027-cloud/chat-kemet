import { useSyncExternalStore } from 'react'

const listeners = new Set()
const fallback = new Map()

function subscribe(listener) {
  listeners.add(listener)
  window.addEventListener('storage', listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', listener)
  }
}

function usePreference(key, defaultOn) {
  return useSyncExternalStore(subscribe, () => {
    if (fallback.has(key)) return fallback.get(key)
    try {
      const value = localStorage.getItem(key)
      return value === null ? defaultOn : value === 'on'
    } catch { return defaultOn }
  }, () => defaultOn)
}

function setPreference(key, on) {
  try { localStorage.setItem(key, on ? 'on' : 'off'); fallback.delete(key) } catch { fallback.set(key, on) }
  listeners.forEach((listener) => listener())
}

export const useRoomAnnouncements = (uid) => usePreference(`kemet.roomAnnouncements.${uid}`, true)
export const setRoomAnnouncements = (uid, on) => setPreference(`kemet.roomAnnouncements.${uid}`, on)
export const useRoomSpeedMode = (uid) => usePreference(`kemet.roomSpeedMode.${uid}`, false)
export const setRoomSpeedMode = (uid, on) => setPreference(`kemet.roomSpeedMode.${uid}`, on)
export const useRoomGravity = (uid) => usePreference(`kemet.roomGravity.${uid}`, false)
export const setRoomGravity = (uid, on) => setPreference(`kemet.roomGravity.${uid}`, on)
