import { useEffect, useState } from 'react'
import { live, pb } from '../pb/client.js'

export const gcConfig = () => pb.send('/api/kemet/gamecenter', { requestKey: null })
export const gcAdmin = () => pb.send('/api/kemet/gamecenter/admin', { requestKey: null })
export const gcSave = (body) => pb.send('/api/kemet/gamecenter/admin', { method: 'POST', body, requestKey: null })

let sent = 0
// أخطاء اللعبة بتروح للأدمن (من غير أي بيانات شخصية). بحد أقصى ٥ في الجلسة
export function gcReport(id, ver, err) {
  if (sent >= 5) return
  sent += 1
  const msg = String(err?.stack || err?.message || err || '').slice(0, 300)
  pb.send('/api/kemet/gamecenter/err', { method: 'POST', body: { id, ver, msg, ua: navigator.userAgent.slice(0, 120) }, requestKey: null }).catch(() => {})
}

export function useGcConfig(enabled = true) {
  const [cfg, setCfg] = useState(null)
  useEffect(() => {
    if (!enabled) return
    let active = true
    let generation = 0
    function reload() {
      const current = ++generation
      gcConfig().then((result) => { if (active && current === generation) setCfg(result) })
        .catch(() => { if (active && current === generation) setCfg((previous) => previous ?? { admin: false, games: {} }) })
    }
    const unsubscribe = live('config', 'gamecenter', reload)
    window.addEventListener('focus', reload)
    reload()
    return () => {
      active = false
      unsubscribe()
      window.removeEventListener('focus', reload)
    }
  }, [enabled])
  return cfg
}

const LANG_KEY = 'kemet-gc-lang'
export function useGcLang() {
  const [lang, setLang] = useState(() => { try { return localStorage.getItem(LANG_KEY) || 'ar' } catch (_) { return 'ar' } })
  const set = (l) => { setLang(l); try { localStorage.setItem(LANG_KEY, l) } catch (_) { /* */ } }
  return [lang, set]
}
