// 🎰 هوك مشترك لألعاب الفيشات (فود رويال، كنوز التنين، كنز الساحر) — السيرفر: /api/kemet/chip/<game>/* (server/pb_hooks/chiplib.js)
// العميل بيعرض بس: الوقت من ساعة السيرفر، والنتيجة من السيرفر بعد الكشف. كل طلب كتابة ليه مفتاح فريد، فلو النت قطع واتبعت تاني مفيش خصم مرتين
// كوينز اللعبة مجانية ومعزولة في اللعبة دي بس: مالهاش أي علاقة بكوينز الشات (علشان كده مابتتضربش ×٣٠)
import { useCallback, useEffect, useRef, useState } from 'react'
import { pb } from '../../../pb/client.js'

export const fmt = (n) => Number(n || 0).toLocaleString('en-US')
export const short = (n) => (n >= 1000000 ? fmt(n / 1000000) + 'M' : n >= 1000 ? fmt(n / 1000) + 'K' : String(n))
export const pct = (p) => (Math.round(p * 1000) / 10) + '%'
const newKey = () => (globalThis.crypto?.randomUUID?.().replace(/-/g, '') || (Date.now().toString(36) + Math.random().toString(36).slice(2, 14))).slice(0, 32)
export const errMsg = (e) => e?.response?.message || e?.message || 'حصلت مشكلة، جرب تاني'

function useSfx(mute) {
  const ref = useRef(null)
  useEffect(() => () => { try { ref.current?.close() } catch (_) { /* */ } }, [])
  return useCallback((k) => {
    if (mute) return
    try {
      if (!ref.current) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; ref.current = new AC() }
      const ac = ref.current
      if (ac.state === 'suspended') ac.resume().catch(() => {})
      const tone = (f, d, type = 'sine', vol = 0.07, at = 0) => {
        const o = ac.createOscillator(), g = ac.createGain(), t0 = ac.currentTime + at
        o.type = type; o.frequency.value = f; g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d)
        o.connect(g).connect(ac.destination); o.start(t0); o.stop(t0 + d)
      }
      if (k === 'chip') tone(700, 0.07, 'triangle')
      else if (k === 'tick') tone(900, 0.03, 'square', 0.02)
      else if (k === 'win') { tone(523, 0.15); tone(784, 0.3, 'sine', 0.07, 0.14) }
      else if (k === 'lose') tone(200, 0.22, 'sawtooth', 0.035)
    } catch (_) { /* */ }
  }, [mute])
}

export function useChip(game, ctx) {
  const { reportError, active = true } = ctx || {}
  const base = `/api/kemet/chip/${game}`
  const PK = `kemet-chip-${game}-prefs`
  const [s, setS] = useState(null)
  const [err, setErr] = useState('')
  const [chip, setChip] = useState(0)
  const [busy, setBusy] = useState(false)
  const [toast, setToast] = useState('')
  const [prefs, setPrefs] = useState(() => { try { const v = JSON.parse(localStorage.getItem(PK) || '{}'); return { mute: !!v.mute, music: v.music !== false } } catch (_) { return { mute: false, music: true } } })
  const [, setTick] = useState(0)
  const off = useRef(0), played = useRef(null), t = useRef(0)
  const sfx = useSfx(prefs.mute)
  useEffect(() => { try { localStorage.setItem(PK, JSON.stringify(prefs)) } catch (_) { /* */ } }, [prefs, PK])
  const say = useCallback((m) => { setToast(m); clearTimeout(t.current); t.current = setTimeout(() => setToast(''), 1800) }, [])

  const load = useCallback(() => pb.send(base + '/state', { requestKey: null }).then((r) => {
    off.current = r.now - Date.now(); setS(r); setErr('')
  }).catch((e) => { setErr(e?.status === 0 ? 'النت فاصل، بنحاول نوصل تاني…' : errMsg(e)); if (e?.status && e.status !== 400) reportError?.(e) }), [base, reportError])
  useEffect(() => { load(); const iv = setInterval(() => { if (active !== false && !document.hidden) load() }, 1200); return () => clearInterval(iv) }, [load, active])
  useEffect(() => { const iv = setInterval(() => setTick((x) => x + 1), 200); return () => clearInterval(iv) }, [])

  const now = Date.now() + off.current
  const r = s?.round
  const cfg = s?.cfg
  const phase = !r ? 'paused' : r.status === 'VOID' ? 'void' : now < r.locks_at ? 'open' : now < r.reveal_at ? 'locked' : 'result'
  const left = !r ? 0 : Math.max(0, Math.ceil(((phase === 'open' ? r.locks_at : phase === 'locked' ? r.reveal_at : r.ends_at) - now) / 1000))
  const alloc = s?.alloc || {}
  const staked = Object.values(alloc).reduce((a, b) => a + (b | 0), 0)
  const wins = r?.result && cfg ? (cfg.groups[r.result] || (cfg.animals.includes(r.result) ? [r.result] : [])) : []
  useEffect(() => { if (cfg && !cfg.chips.includes(chip)) setChip(cfg.chips[0]) }, [cfg, chip])
  useEffect(() => {
    if (r && r.result && s.mine && played.current !== r.round_id) { played.current = r.round_id; if (s.mine.staked) sfx(s.mine.won ? 'win' : 'lose') }
  }, [r?.round_id, r?.result]) // eslint-disable-line react-hooks/exhaustive-deps

  async function write(path, body) {
    const key = newKey()
    const go = () => pb.send(base + path, { method: 'POST', body: { ...body, key }, requestKey: null })
    try { return await go() } catch (e) { if (e?.status === 0) return go(); throw e }
  }
  const act = async (fn) => { if (busy) return; setBusy(true); try { await fn() } catch (e) { say(errMsg(e)) } finally { setBusy(false) } }
  const place = (a) => phase === 'open' && act(async () => { const x = await write('/predict', { k: r.round_id, animal: a, chip }); sfx('chip'); setS((p) => ({ ...p, alloc: x.alloc, wallet: { ...p.wallet, balance: x.balance, canRefill: false } })) })
  const cancel = () => act(async () => { const x = await write('/cancel', { k: r.round_id }); say('رجعلك ' + fmt(x.back)); setS((p) => ({ ...p, alloc: {}, wallet: { ...p.wallet, balance: x.balance } })); load() })
  const refill = () => act(async () => { const x = await write('/refill', {}); say('🌱 رصيدك اتجدد'); setS((p) => ({ ...p, wallet: { ...p.wallet, balance: x.balance, canRefill: false } })) })
  const history = () => pb.send(base + '/history', { requestKey: null })

  return { s, err, cfg, r, phase, left, now, alloc, staked, wins, chip, setChip, busy, toast, say, prefs, setPrefs, sfx, place, cancel, refill, history, load }
}
