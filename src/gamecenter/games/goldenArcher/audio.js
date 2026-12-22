// 🔊 أصوات الرامي الذهبي: كلها متولّدة بالـ Web Audio API (مفيش ملفات، ومفيش حقوق حد)
// - AudioContext لوحده للعبة: مش متوصل بالميكروفون ولا بـ LiveKit، فالأصوات مابتروحش للروم
// - من غير موسيقى خلفية. الصوت هادي، وفيه كتم ومستوى صوت، وبيتقفل لما اللعبة تتقفل
const KEY = 'kemet-archer-sound'
export function loadSound() {
  try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); return { vol: v.vol >= 0 && v.vol <= 1 ? v.vol : 0.5, mute: !!v.mute } } catch (_) { return { vol: 0.5, mute: false } }
}
export function saveSound(s) { try { localStorage.setItem(KEY, JSON.stringify(s)) } catch (_) { /* */ } }

export function createAudio(initial) {
  let ctx = null, master = null, noiseBuf = null
  let st = { ...initial }
  const ok = () => {
    if (st.mute || st.vol <= 0) return false
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext
      if (!AC) return false
      ctx = new AC()
      master = ctx.createGain(); master.gain.value = st.vol * 0.5; master.connect(ctx.destination)
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate)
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
  const noise = (t, dur, freq, q, peak, type = 'bandpass') => {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
    s.buffer = noiseBuf; f.type = type; f.frequency.value = freq; f.Q.value = q
    env(g, t, 0.005, peak, dur); s.connect(f).connect(g).connect(master); s.start(t); s.stop(t + dur + 0.05)
  }
  const sfx = {
    // شد الوتر: صرير خفيف بيعلى
    bow_draw: () => { const t = ctx.currentTime; const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noiseBuf; f.type = 'bandpass'; f.Q.value = 6; f.frequency.setValueAtTime(500, t); f.frequency.linearRampToValueAtTime(1400, t + 0.25); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.12, t + 0.2); g.gain.linearRampToValueAtTime(0.0001, t + 0.28); s.connect(f).connect(g).connect(master); s.start(t); s.stop(t + 0.3) },
    // إطلاق السهم: «تونج» الوتر + هوا
    arrow_release: () => { const t = ctx.currentTime; tone('triangle', 220, 140, t, 0.003, 0.18, 0.35); noise(t, 0.22, 2400, 1.2, 0.18) },
    // إصابة: خبطة خشب
    target_hit: () => { const t = ctx.currentTime; tone('sine', 180, 70, t, 0.002, 0.12, 0.5); noise(t, 0.06, 900, 2, 0.25) },
    // المركز: رنة كريستال
    bullseye: () => { const t = ctx.currentTime; [880, 1320, 1760].forEach((f, i) => tone('sine', f, 0, t + i * 0.06, 0.004, 0.35, 0.18)); tone('sine', 160, 70, t, 0.002, 0.12, 0.4) },
    // العد التنازلي: بيب قصير
    countdown: () => { const t = ctx.currentTime; tone('sine', 660, 0, t, 0.005, 0.12, 0.22) },
    go: () => { const t = ctx.currentTime; tone('sine', 990, 0, t, 0.005, 0.25, 0.25) },
    // الفوز: أربيجيو صغير
    victory: () => { const t = ctx.currentTime; [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, 0, t + i * 0.11, 0.01, 0.4, 0.2)) },
  }
  return {
    play: (name) => { try { if (ok() && sfx[name]) sfx[name]() } catch (_) { /* */ } },
    set: (s) => { st = { ...st, ...s }; if (master) master.gain.value = st.mute ? 0 : st.vol * 0.5 },
    suspend: () => { try { ctx?.suspend() } catch (_) { /* */ } },
    close: () => { try { ctx?.close() } catch (_) { /* */ } ctx = null },
  }
}
