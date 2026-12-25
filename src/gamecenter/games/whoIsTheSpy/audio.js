// 🔊 أصوات مين الجاسوس: كلها متولّدة بالـ Web Audio API (مفيش ملفات، ومفيش حقوق حد)
// AudioContext لوحده للعبة، مش متوصل بالميكروفون ولا بـ LiveKit، فالأصوات مابتروحش للروم. من غير موسيقى
const KEY = 'kemet-spy-sound'
export function loadSound() {
  try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); return { vol: v.vol >= 0 && v.vol <= 1 ? v.vol : 0.5, mute: !!v.mute } } catch (_) { return { vol: 0.5, mute: false } }
}
export function saveSound(s) { try { localStorage.setItem(KEY, JSON.stringify(s)) } catch (_) { /* */ } }

export function createAudio(initial) {
  let ctx = null, master = null, st = { ...initial }
  const ok = () => {
    if (st.mute || st.vol <= 0) return false
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext
      if (!AC) return false
      ctx = new AC()
      master = ctx.createGain(); master.gain.value = st.vol * 0.5; master.connect(ctx.destination)
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
    return true
  }
  const tone = (type, f0, f1, t, a, dec, peak) => {
    const o = ctx.createOscillator(), g = ctx.createGain()
    o.type = type; o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + a + dec)
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec)
    o.connect(g).connect(master); o.start(t); o.stop(t + a + dec + 0.05)
  }
  const seq = (type, notes, gap, dec, peak) => { const t = ctx.currentTime; notes.forEach((f, i) => tone(type, f, 0, t + i * gap, 0.01, dec, peak)) }
  const sfx = {
    reveal: () => { const t = ctx.currentTime; tone('sine', 220, 660, t, 0.05, 0.5, 0.16); tone('triangle', 440, 880, t + 0.25, 0.02, 0.4, 0.1) },
    file: () => { const t = ctx.currentTime; tone('triangle', 300, 180, t, 0.005, 0.12, 0.12); tone('triangle', 500, 900, t + 0.1, 0.005, 0.15, 0.08) },
    warn: () => { const t = ctx.currentTime; tone('square', 1200, 0, t, 0.002, 0.07, 0.06) },
    vote: () => seq('triangle', [523, 784], 0.09, 0.18, 0.15),
    caught: () => { const t = ctx.currentTime; for (let i = 0; i < 3; i++) { tone('sawtooth', 880, 440, t + i * 0.22, 0.01, 0.18, 0.08) } },
    right: () => seq('sine', [523, 659, 784, 1047], 0.1, 0.25, 0.14),
    wrong: () => seq('triangle', [392, 311, 233], 0.16, 0.3, 0.14),
    win: () => seq('triangle', [523, 659, 784, 659, 784, 1047], 0.12, 0.3, 0.13),
  }
  return {
    play(k) { try { if (ok() && sfx[k]) sfx[k]() } catch (_) { /* */ } },
    set(s) { st = { ...st, ...s }; if (master) master.gain.value = st.vol * 0.5 },
    close() { try { ctx?.close() } catch (_) { /* */ } ctx = null },
  }
}
