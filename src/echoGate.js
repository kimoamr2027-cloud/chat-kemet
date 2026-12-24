// 🔁 مانع صدى الأغاني في الغرف
// المشكلة: الأغنية (أو أصوات الناس) بتطلع من سماعة الموبايل، والمايك بيلقطها ويبعتها للغرفة تاني ← صدى
export function rmsOf(an, buf) {
  an.getFloatTimeDomainData(buf)
  let s = 0
  for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i]
  return Math.sqrt(s / buf.length)
}

export const SONG_GATE = 'kemet-song-gate'
const NO_SONG = 0.004 // الأغنية ساكتة
const FLOOR = 0.015   // أقل صوت كلام
const OVER = 3      // الكلام لازم يبقى أعلى من اللي المايك بيلقطه من السماعة بالنسبة دي
const HOLD = 400      // المايك يفضل مفتوح شوية بعد آخر كلمة

// 🚪 بوابة المايك وانت بتشغّل أغنية للغرفة: المايك مابيفتحش غير لما تتكلم فعلاً
// refLevel() = مستوى الأغنية اللي شغالة دلوقتي (قبل ما تتبعت)
export function songGateProcessor(refLevel) {
  let nodes = [], timer = null
  const st = { bleed: 0, mic: 0, micS: 0, refS: 0, rs: [], songAt: 0, last: -1e9, open: true, talk: false }
  const proc = {
    name: SONG_GATE,
    processedTrack: undefined,
    async init({ track, audioContext }) {
      const src = audioContext.createMediaStreamSource(new MediaStream([track]))
      const an = audioContext.createAnalyser()
      an.fftSize = 512
      const buf = new Float32Array(an.fftSize)
      const gate = audioContext.createGain()
      const dest = audioContext.createMediaStreamDestination()
      src.connect(gate).connect(dest)
      src.connect(an)
      nodes = [src, an, gate]
      proc.processedTrack = dest.stream.getAudioTracks()[0]
      timer = setInterval(() => {
        const now = performance.now()
        const m = rmsOf(an, buf)
        const r = refLevel() || 0
        st.mic = st.mic * 0.5 + m * 0.5          // المايك دلوقتي (سريع)
        st.micS = st.micS * 0.95 + m * 0.05     // متوسط المايك في آخر نص ثانية
        st.refS = st.refS * 0.95 + r * 0.05     // متوسط الأغنية في آخر نص ثانية
        if (st.refS < NO_SONG) {
          st.talk = st.mic > 0.02
          st.open = true
          if (st.songAt && now - st.songAt > 2000) { st.songAt = 0; st.rs = [] } // الأغنية وقفت: نتعلم من الأول مع اللي بعدها
        } else {
          // بنتعلم المايك بيلقط قد إيه من الأغنية: أول ثانيتين من الأغنية، وبعد كده بس وانت ساكت
          // (علشان لو بتغني مع الأغنية فترة طويلة، البوابة ماتفتكرش صوتك جزء من الأغنية وتقفل عليك)
          if (!st.songAt) st.songAt = now
          const learn = now - st.songAt < 2000 || !st.talk
          if (learn && st.micS > 0.002) { st.rs.push(st.micS / st.refS); if (st.rs.length > 150) st.rs.shift() }
          const sorted = [...st.rs].sort((x, y) => x - y)
          st.bleed = sorted.length ? sorted[Math.floor(sorted.length * 0.3)] : 0
          st.talk = st.mic > Math.max(FLOOR, st.bleed * st.refS * OVER)
          if (st.talk) st.last = now
          st.open = now - st.last < HOLD
        }
        gate.gain.setTargetAtTime(st.open ? 1 : 0, audioContext.currentTime, st.open ? 0.005 : 0.06)
      }, 20)
    },
    async restart(opts) { await proc.destroy(); await proc.init(opts) },
    async destroy() {
      clearInterval(timer)
      nodes.forEach((n) => { try { n.disconnect() } catch { /* خلاص */ } })
      nodes = []
      proc.processedTrack?.stop()
    },
    talking: () => st.talk || performance.now() - st.last < 150,
    state: () => ({ open: st.open, mic: st.mic, bleed: st.bleed, ref: st.refS }),
  }
  return proc
}

// 👂 حد تاني بيتكلم دلوقتي؟ (بنسمع صوت الناس عندنا على طول بدل ما نستنى السيرفر)
export function remoteTalkMeter() {
  const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext
  if (!Ctx) return null
  const ctx = new Ctx()
  const map = new Map()
  const buf = new Float32Array(512)
  return {
    level(tracks) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {})
      const seen = new Set()
      let m = 0
      for (const t of tracks) {
        if (!t || t.readyState !== 'live') continue
        seen.add(t.id)
        let e = map.get(t.id)
        if (!e) {
          try {
            const src = ctx.createMediaStreamSource(new MediaStream([t]))
            const an = ctx.createAnalyser(); an.fftSize = 512
            src.connect(an)
            e = { src, an }; map.set(t.id, e)
          } catch { continue }
        }
        m = Math.max(m, rmsOf(e.an, buf))
      }
      for (const [id, e] of map) if (!seen.has(id)) { try { e.src.disconnect() } catch { /* خلاص */ } map.delete(id) }
      return m
    },
    close() { map.forEach((e) => { try { e.src.disconnect() } catch { /* خلاص */ } }); map.clear(); ctx.close().catch(() => {}) },
  }
}
