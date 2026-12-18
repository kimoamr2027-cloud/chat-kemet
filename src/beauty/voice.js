// 🎙 مؤثرات الصوت في اللايف (WebAudio على الموبايل نفسه — مفيش تسجيل ولا صوت بيتبعت لأي خدمة)
// بيشتغل كـ processor لمايك LiveKit: الصوت بيعدّي على السلسلة قبل ما يتبث
export const VOICES = [
  ['', '🎙', 'طبيعي'], ['studio', '🎧', 'ستوديو'], ['reverb', '🎤', 'صدى للغنا'], ['echo', '🔁', 'إيكو'],
  ['robot', '🤖', 'روبوت'], ['high', '🐿', 'صوت رفيع'], ['deep', '🐻', 'صوت تخين'], ['clean', '🔇', 'شيل الدوشة'],
]

// Worklet صغير: تغيير طبقة الصوت (خطين تأخير بيتبدّلوا بنعومة) + بوابة بتقفل الصوت الواطي (الدوشة)
const WORKLET = `class KemetVoice extends AudioWorkletProcessor {
  constructor() { super(); this.W = 2048; this.buf = new Float32Array(this.W * 2); this.w = 0; this.d = 0; this.ratio = 1; this.gate = 0; this.env = 0; this.g = 1
    this.port.onmessage = (e) => { if (e.data.ratio) this.ratio = e.data.ratio; if (e.data.gate !== undefined) this.gate = e.data.gate } }
  read(pos) { const N = this.buf.length; pos = ((pos % N) + N) % N; const i = Math.floor(pos), f = pos - i; return this.buf[i] * (1 - f) + this.buf[(i + 1) % N] * f }
  process(inputs, outputs) {
    const inp = inputs[0] && inputs[0][0], out = outputs[0] && outputs[0][0]
    if (!out) return true
    if (!inp) { out.fill(0); return true }
    const N = this.buf.length, W = this.W
    for (let i = 0; i < inp.length; i++) {
      let x = inp[i]
      if (this.gate) { const a = Math.abs(x); this.env = Math.max(a, this.env * 0.9993); this.g += ((this.env > this.gate ? 1 : 0.04) - this.g) * 0.003; x *= this.g }
      this.buf[this.w] = x
      if (this.ratio === 1) out[i] = x
      else {
        this.d -= this.ratio - 1; if (this.d < 0) this.d += W; if (this.d >= W) this.d -= W
        const d2 = (this.d + W / 2) % W
        const w1 = Math.sin(Math.PI * this.d / W) ** 2
        out[i] = this.read(this.w - this.d - 1) * w1 + this.read(this.w - d2 - 1) * (1 - w1)
      }
      this.w = (this.w + 1) % N
    }
    for (let c = 1; c < outputs[0].length; c++) outputs[0][c].set(out)
    return true
  }
}
registerProcessor('kemet-voice', KemetVoice)`
const ready = new WeakMap()
function loadWorklet(ctx) {
  if (!ready.has(ctx)) {
    const url = URL.createObjectURL(new Blob([WORKLET], { type: 'application/javascript' }))
    ready.set(ctx, ctx.audioWorklet.addModule(url).finally(() => URL.revokeObjectURL(url)))
  }
  return ready.get(ctx)
}
// صدى صناعي (impulse بيتولّد بالكود)
function impulse(ctx, sec, decay) {
  const n = Math.round(ctx.sampleRate * sec), b = ctx.createBuffer(2, n, ctx.sampleRate)
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** decay }
  return b
}

export function makeVoiceProcessor(initialMode = '') {
  let mode = initialMode
  let ctx = null, src = null, dest = null, nodes = [], osc = null
  const clear = () => { try { src?.disconnect() } catch { /* */ } nodes.forEach((n) => { try { n.disconnect() } catch { /* */ } }); try { osc?.stop() } catch { /* */ } nodes = []; osc = null }
  const build = async () => {
    clear()
    const N = (n) => { nodes.push(n); return n }
    const out = N(ctx.createGain()); out.connect(dest)
    if (!mode) { src.connect(out); return }
    if (mode === 'studio') {
      const hp = N(ctx.createBiquadFilter()); hp.type = 'highpass'; hp.frequency.value = 80
      const pk = N(ctx.createBiquadFilter()); pk.type = 'peaking'; pk.frequency.value = 3000; pk.gain.value = 3; pk.Q.value = 0.9
      const cmp = N(ctx.createDynamicsCompressor()); cmp.threshold.value = -24; cmp.ratio.value = 3
      const cv = N(ctx.createConvolver()); cv.buffer = impulse(ctx, 0.6, 3); const wet = N(ctx.createGain()); wet.gain.value = 0.12
      src.connect(hp); hp.connect(pk); pk.connect(cmp); cmp.connect(out); cmp.connect(cv); cv.connect(wet); wet.connect(out); return
    }
    if (mode === 'reverb') {
      const cv = N(ctx.createConvolver()); cv.buffer = impulse(ctx, 2.2, 2.5); const wet = N(ctx.createGain()); wet.gain.value = 0.35
      const cmp = N(ctx.createDynamicsCompressor()); cmp.threshold.value = -20; cmp.ratio.value = 2.5
      src.connect(cmp); cmp.connect(out); cmp.connect(cv); cv.connect(wet); wet.connect(out); return
    }
    if (mode === 'echo') {
      const dl = N(ctx.createDelay(1)); dl.delayTime.value = 0.28; const fb = N(ctx.createGain()); fb.gain.value = 0.35; const wet = N(ctx.createGain()); wet.gain.value = 0.5
      src.connect(out); src.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(wet); wet.connect(out); return
    }
    if (mode === 'robot') {
      const ring = N(ctx.createGain()); ring.gain.value = 0; osc = ctx.createOscillator(); osc.frequency.value = 55; osc.connect(ring.gain); osc.start()
      const ws = N(ctx.createWaveShaper()); const curve = new Float32Array(256); for (let i = 0; i < 256; i++) { const x = i / 128 - 1; curve[i] = Math.tanh(x * 2.2) } ws.curve = curve
      const dry = N(ctx.createGain()); dry.gain.value = 0.2
      src.connect(ring); ring.connect(ws); ws.connect(out); src.connect(dry); dry.connect(out); return
    }
    // رفيع / تخين / شيل الدوشة: بالـ worklet
    await loadWorklet(ctx)
    const wk = N(new AudioWorkletNode(ctx, 'kemet-voice'))
    if (mode === 'high') wk.port.postMessage({ ratio: 1.45 })
    if (mode === 'deep') wk.port.postMessage({ ratio: 0.72 })
    if (mode === 'clean') {
      wk.port.postMessage({ gate: 0.018 })
      const hp = N(ctx.createBiquadFilter()); hp.type = 'highpass'; hp.frequency.value = 120
      const cmp = N(ctx.createDynamicsCompressor()); cmp.threshold.value = -22; cmp.ratio.value = 3
      src.connect(hp); hp.connect(wk); wk.connect(cmp); cmp.connect(out); return
    }
    src.connect(wk); wk.connect(out)
  }
  const proc = {
    name: 'kemet-voice',
    processedTrack: undefined,
    init: async (opts) => {
      ctx = opts.audioContext
      src = ctx.createMediaStreamSource(new MediaStream([opts.track]))
      dest = ctx.createMediaStreamDestination()
      proc.processedTrack = dest.stream.getAudioTracks()[0]
      await build()
    },
    restart: async (opts) => { clear(); await proc.init(opts) },
    destroy: async () => { clear(); try { proc.processedTrack?.stop() } catch { /* */ } },
    setMode: async (m) => { mode = m; if (ctx) await build() },
  }
  return proc
}
