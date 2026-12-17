import { lazy } from 'react'

let recovery
export function recoverScreenUpdate() {
  if (!import.meta.env.PROD || !navigator.onLine) return Promise.resolve(false)
  recovery ??= checkVersion().finally(() => { recovery = undefined })
  return recovery
}

async function checkVersion() {
  try {
    const current = document.querySelector('script[type="module"][src*="assets/index-"]')?.src
    if (!current) return false
    const response = await fetch(import.meta.env.BASE_URL, { cache: 'no-store' })
    if (!response.ok) return false
    const next = (await response.text()).match(/<script[^>]+src=["']([^"']*\/assets\/index-[^"']+\.js)["']/)?.[1]
    if (!next || new URL(next, response.url || location.href).href === current) return false
    const guard = 'kemet-chunk-reload'
    if (sessionStorage.getItem(guard) === current) return false
    sessionStorage.setItem(guard, current)
    location.reload()
    return true
  } catch {
    return false
  }
}

export const lazyScreen = (load) => lazy(async () => {
  try {
    return await load()
  } catch (error) {
    if (/dynamically imported|Loading chunk|importing a module script/i.test(String(error?.message))) {
      if (await recoverScreenUpdate()) return new Promise(() => {})
    }
    throw error
  }
})
