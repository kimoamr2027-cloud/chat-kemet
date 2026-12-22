// 🔊 أصوات القنبلة المجنونة: كلها متولّدة بالـ Web Audio API (مفيش ملفات، ومفيش حقوق حد)
// AudioContext لوحده للعبة، مش متوصل بالميكروفون ولا بـ LiveKit، فالأصوات مابتروحش للروم. من غير موسيقى
const KEY = 'kemet-bomb-sound'
export function loadSound() {
  try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); return { vol: v.vol >= 0 && v.vol <= 1 ? v.vol : 0.5, mute: !!v.mute } } catch (_) { return { vol: 0.5, mute: false } }
}
export function saveSound(s) { try { localStorage.setItem(KEY, JSON.stringify(s)) } catch (_) { /* */ } }

export function createAudio(initial) {
  let ctx = null, master = null, noiseBuf = null, st = { ...initial }
  const last = {}
  const ok = () => {
    if (st.mute || st.vol <= 0) return false
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext
      if (!AC) return false
      ctx = new AC()
      master = ctx.createGain(); master.gain.value = st.vol * 0.5; master.connect(ctx.destination)
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.6, ctx.sampleRate)
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
    return true
  }
  const env = (g, t, a, peak, dec) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec) }
  const tone = (type, f0, f1, t, a, dec, peak) => {
    const o = ctx.createOscillator(), g = ctx.createGain()
    o.type = type; o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + a + dec)
    env(g, t, a, peak, dec); o.connect(g).connect(master); o.start(t); o.stop(t + a + dec + 0.05)
  }
  const noise = (t, dur, f0, f1, q, peak, type = 'bandpass') => {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
    s.buffer = noiseBuf; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur)
    env(g, t, 0.01, peak, dur); s.connect(f).connect(g).connect(master); s.start(t); s.stop(t + dur + 0.05)
  }
  const sfx = {
    tick: () => { const t = ctx.currentTime; tone('square', 1500, 0, t, 0.001, 0.04, 0.07) },
    tick2: () => { const t = ctx.currentTime; tone('square', 1900, 0, t, 0.001, 0.05, 0.1); tone('square', 1900, 0, t + 0.12, 0.001, 0.05, 0.1) },
    throw: () => { const t = ctx.currentTime; noise(t, 0.22, 500, 2800, 1.4, 0.2); tone('sine', 380, 760, t, 0.01, 0.15, 0.06) },
    pass: () => { const t = ctx.currentTime; tone('triangle', 520, 880, t, 0.005, 0.12, 0.18); noise(t, 0.06, 2500, 0, 2, 0.12) },
    catch: () => { const t = ctx.currentTime; tone('sine', 220, 90, t, 0.002, 0.14, 0.4); tone('triangle', 660, 990, t, 0.005, 0.1, 0.12) },
    back: () => { const t = ctx.currentTime; tone('triangle', 700, 420, t, 0.005, 0.12, 0.12) },
    block: () => { const t = ctx.currentTime; tone('triangle', 1250, 0, t, 0.002, 0.25, 0.16); tone('triangle', 1870, 0, t, 0.002, 0.18, 0.08) },
    bump: () => { const t = ctx.currentTime; tone('sine', 160, 70, t, 0.002, 0.1, 0.3) },
    boom: () => { const t = ctx.currentTime; noise(t, 0.9, 1800, 120, 0.6, 0.55, 'lowpass'); tone('sine', 110, 35, t, 0.003, 0.6, 0.7); noise(t + 0.05, 0.3, 3000, 600, 1, 0.2) },
    round: () => { const t = ctx.currentTime; [440, 660].forEach((f, i) => tone('triangle', f, 0, t + i * 0.09, 0.005, 0.18, 0.16)) },
    power: () => { const t = ctx.currentTime; [660, 880, 1320].forEach((f, i) => tone('triangle', f, 0, t + i * 0.06, 0.005, 0.22, 0.16)) },
    countdown: () => { const t = ctx.currentTime; tone('sine', 660, 0, t, 0.005, 0.12, 0.22) },
    go: () => { const t = ctx.currentTime; tone('sine', 990, 0, t, 0.005, 0.25, 0.25) },
    victory: () => { const t = ctx.currentTime; [523, 659, 784, 1047, 1319].forEach((f, i) => tone('triangle', f, 0, t + i * 0.1, 0.01, 0.45, 0.2)) },
  }
  return {
    play: (name) => {
      try {
        const now = performance.now()
        if (last[name] && now - last[name] < 45) return // من غير ما الأصوات تتكوم
        last[name] = now
        if (ok() && sfx[name]) sfx[name]()
      } catch (_) { /* */ }
    },
    set: (s) => { st = { ...st, ...s }; if (master) master.gain.value = st.mute ? 0 : st.vol * 0.5 },
    suspend: () => { try { ctx?.suspend() } catch (_) { /* */ } },
    close: () => { try { ctx?.close() } catch (_) { /* */ } ctx = null },
  }
}
