// 🚀 صاروخ المجرة — محرك الرسم (Canvas 2D) والأصوات (Web Audio)
// ملف مستقل من غير أي مكتبات: بتستخدمه اللعبة جوه التطبيق، والمعاينة المستقلة (preview/) بنفس الكود
// المراحل البصرية مرتبطة بالمؤشر بس للزينة — مالهاش أي علاقة بالنتيجة
export const STAGES = [
  { x: 1, ar: 'الإطلاق من الأرض', en: 'Launch from Earth' },
  { x: 1.25, ar: 'مغادرة الغلاف الجوي', en: 'Leaving the atmosphere' },
  { x: 1.6, ar: 'المرور جنب القمر', en: 'Passing the Moon' },
  { x: 2, ar: 'محطة الفضاء', en: 'Space station' },
  { x: 2.6, ar: 'كوكب المريخ', en: 'Planet Mars' },
  { x: 3.5, ar: 'حزام النيازك', en: 'Meteor belt' },
  { x: 5, ar: 'الكوكب البنفسجي', en: 'Purple planet' },
  { x: 7.5, ar: 'الأرض الكريستالية', en: 'Crystal Earth' },
  { x: 12, ar: 'بوابة الانتقال الكوني', en: 'Cosmic portal' },
  { x: 20, ar: 'السرعة الضوئية والثقب الأسود', en: 'Light speed & black hole' },
]
// رقم المرحلة (بكسور) من المؤشر
export function stageOf(m) {
  if (!(m > 1)) return 0
  for (let i = STAGES.length - 1; i >= 0; i--) {
    if (m >= STAGES[i].x) {
      if (i === STAGES.length - 1) return i + Math.min(0.99, Math.log(m / STAGES[i].x) / Math.log(5))
      return i + Math.log(m / STAGES[i].x) / Math.log(STAGES[i + 1].x / STAGES[i].x)
    }
  }
  return 0
}
const IMGS = ['background', 'rocket', 'flame', 'earth', 'moon', 'purple_planet', 'meteor', 'launch_pad', 'explosion', 'portal', 'energy_pad', 'hyperspeed', 'crystal_earth', 'mars', 'station', 'shield', 'black_hole', 'warp_pad']
const cache = {}
function loadImg(src) {
  if (cache[src]) return cache[src]
  const im = new Image(); im.decoding = 'async'; im.src = src
  cache[src] = im
  return im
}
const ready = (im) => im && im.complete && im.naturalWidth > 0
const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 - Math.pow(1 - t, 3))

// getView() كل فريم بيرجع: { phase: wait|count|fly|done, flyMs, m, crash, countLeft, out }
export function createScene(canvas, { base = '', getView, low = false, onStage } = {}) {
  const ctx = canvas.getContext('2d')
  const img = {}
  IMGS.forEach((k) => { img[k] = loadImg(base + k + '.webp') })
  let W = 0, H = 0, dpr = 1, raf = 0, last = 0, dead = false, lowMode = !!low
  let stars = [], parts = [], meteors = [], boomAt = 0, lastPhase = '', lastStage = -1, shake = 0, bgY = 0, frozenP = 0
  function resize() {
    const r = canvas.getBoundingClientRect()
    dpr = lowMode ? 1 : Math.min(2, window.devicePixelRatio || 1)
    W = Math.max(1, r.width); H = Math.max(1, r.height)
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr)
    const n = lowMode ? 45 : 130
    stars = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, z: 0.3 + Math.random() * 0.7 }))
  }
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null
  if (ro) ro.observe(canvas); else window.addEventListener('resize', resize)
  resize()

  function draw(im, x, y, w, rot = 0, alpha = 1) {
    if (!ready(im)) return
    const h = w * im.naturalHeight / im.naturalWidth
    ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y); if (rot) ctx.rotate(rot)
    ctx.drawImage(im, -w / 2, -h / 2, w, h); ctx.restore()
  }
  function spark(x, y, n, spread, gold) {
    const max = lowMode ? 60 : 220
    for (let i = 0; i < n && parts.length < max; i++) {
      const a = Math.random() * Math.PI * 2, s = Math.random() * spread
      parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1, c: gold ? (Math.random() < 0.6 ? '#ffd35a' : '#ff8a2a') : (Math.random() < 0.5 ? '#9b6bff' : '#58c8ff'), r: 1 + Math.random() * 2.5 })
    }
  }

  function frame(ts) {
    if (dead) return
    raf = requestAnimationFrame(frame)
    // وقف الرسم لما اللعبة متصغرة أو الصفحة مخفية
    if (document.hidden || !canvas.isConnected || canvas.offsetParent === null) return
    if (lowMode && ts - last < 32) return // ٣٠ فريم في الوضع الخفيف
    const dt = Math.min(0.05, (ts - (last || ts)) / 1000); last = ts
    const v = (getView && getView()) || { phase: 'wait', m: 1 }
    const t = ts / 1000
    const HP = Math.max(H * 0.5, H - (v.inset || 0)) // المساحة اللي فوق لوحة التحكم
    const fly = v.phase === 'fly', done = v.phase === 'done'
    let p = fly ? stageOf(v.m) : done ? stageOf(v.crash || 1) : 0
    if (done) p = frozenP = Math.max(frozenP, p); else if (!fly) frozenP = 0
    if (v.phase !== lastPhase) {
      if (done && lastPhase === 'fly' && !(v.out > 0 && false)) { boomAt = ts; shake = 1 }
      if (done && lastPhase !== 'fly') boomAt = ts - 2000 // دخلت والجولة خلصانة: مفيش انفجار متأخر
      lastPhase = v.phase
    }
    const si = Math.floor(p)
    if (si !== lastStage) { if (fly && lastStage >= 0 && si > lastStage && onStage) onStage(si); lastStage = si }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.fillStyle = '#05030f'; ctx.fillRect(0, 0, W, H)
    // كاميرا: زووم خفيف وقت الإطلاق والانفجار + اهتزاز
    const launchT = fly ? Math.min(1, (v.flyMs || 0) / 1500) : 0
    let zoom = 1 + (fly ? 0.05 * Math.sin(launchT * Math.PI) : 0)
    if (done) zoom += 0.06 * Math.max(0, 1 - (ts - boomAt) / 1200)
    shake = Math.max(0, shake - dt * 1.4)
    const sx = (Math.random() - 0.5) * 10 * shake, sy = (Math.random() - 0.5) * 10 * shake
    ctx.save()
    ctx.translate(W / 2 + sx, H / 2 + sy); ctx.scale(zoom, zoom); ctx.translate(-W / 2, -H / 2)

    // الخلفية (Parallax)
    const speed = fly ? 30 + p * 55 : 6
    bgY = (bgY + dt * speed * 0.35) % H
    if (ready(img.background)) {
      const bw = W, bh = Math.max(H, W * img.background.naturalHeight / img.background.naturalWidth)
      ctx.globalAlpha = 0.95
      ctx.drawImage(img.background, 0, bgY - bh + H, bw, bh)
      ctx.save(); ctx.translate(0, bgY - bh + H); ctx.scale(1, -1); ctx.drawImage(img.background, 0, 0, bw, bh); ctx.restore()
      ctx.globalAlpha = 1
    }
    // الغلاف الجوي (أزرق بيختفي)
    const atm = Math.max(0, 1 - p / 1.6)
    if (atm > 0) { const g = ctx.createLinearGradient(0, H, 0, 0); g.addColorStop(0, `rgba(60,140,255,${0.55 * atm})`); g.addColorStop(1, 'rgba(60,140,255,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H) }
    // النجوم
    const hyper = p >= 8.6 && fly
    ctx.fillStyle = '#fff'
    for (const s of stars) {
      s.y += dt * speed * s.z * (hyper ? 9 : 2.2)
      if (s.y > H) { s.y -= H; s.x = Math.random() * W }
      const tw = 0.5 + 0.5 * Math.sin(t * 3 + s.x)
      if (hyper) { ctx.globalAlpha = 0.5 * s.z; ctx.fillRect(s.x, s.y, 1.2, 16 * s.z) } else { ctx.globalAlpha = (0.35 + 0.65 * tw) * s.z; ctx.fillRect(s.x, s.y, 1.6 * s.z, 1.6 * s.z) }
    }
    ctx.globalAlpha = 1
    // المناظر حسب المرحلة: كل حاجة بتنزل لتحت والصاروخ بيعدّي جنبها
    const yAt = (stage) => HP * 0.42 + (p - stage) * H * 0.85
    const scen = [
      ['energy_pad', 1.15, 0.16, 0.3, 0], ['moon', 2, 0.78, 0.42, 0.05], ['station', 3, 0.22, 0.5, 0.03], ['mars', 4, 0.8, 0.46, 0.04],
      ['purple_planet', 6, 0.24, 0.58, 0.02], ['crystal_earth', 7, 0.78, 0.5, 0.05], ['warp_pad', 7.7, 0.2, 0.36, 0.1], ['portal', 8.1, 0.5, 0.95, 0.6],
    ]
    for (const [k, st, x, size, spin] of scen) {
      const y = yAt(st), w = W * size
      if (y < -w || y > H + w) continue
      draw(img[k], W * x, y, w, spin ? t * spin * (k === 'portal' ? 1 : 0.3) : 0, k === 'portal' ? 0.9 : 1)
    }
    // الثقب الأسود والسرعة الضوئية
    if (p >= 8.8) {
      const a = Math.min(1, (p - 8.8) / 0.6)
      draw(img.black_hole, W * 0.5, H * 0.2, W * (0.6 + 0.2 * a), -t * 0.5, a)
    }
    // الأرض ومنصة الإطلاق (تحت، وبتنزل مع الطلوع)
    const groundY = HP * 0.97 + p * H * 0.9
    if (groundY < H + W) { draw(img.earth, W * 0.5, groundY + W * 0.35, W * 1.5, t * 0.01) }
    const rocketW = Math.min(W * 0.28, HP * 0.22)
    const padY = HP * 0.9 + p * H * 0.9
    if (padY < H + 200) draw(img.launch_pad, W * 0.5, padY, W * 0.62)
    // النيازك (المرحلة ٦)
    if (fly && p > 4.4 && p < 6.4 && !lowMode ? meteors.length < 5 : false) meteors.push({ x: W * (0.1 + Math.random() * 0.8), y: -60, vx: (Math.random() - 0.5) * 120, vy: 260 + Math.random() * 200, r: Math.random() * 6, s: 0.12 + Math.random() * 0.12 })
    if (fly && lowMode && p > 4.4 && p < 6.4 && meteors.length < 2) meteors.push({ x: W * Math.random(), y: -60, vx: 40, vy: 300, r: 0, s: 0.16 })
    meteors = meteors.filter((m) => (m.y += m.vy * dt, m.x += m.vx * dt, m.r += dt * 2, m.y < H + 80))
    for (const m of meteors) draw(img.meteor, m.x, m.y, W * m.s, m.r)

    // الصاروخ
    const restY = HP * 0.9 - rocketW * 0.55
    const flyY = HP * 0.62
    let ry = fly ? restY + (flyY - restY) * ease(launchT) : done ? flyY : restY
    if (fly || done) ry += Math.sin(t * 2.1) * 4
    let vib = 0
    if (v.phase === 'count' && v.countLeft < 3000) vib = 1.2
    if (fly) vib = 1.4 + Math.min(3, p * 0.35)
    const rx = W * 0.5 + (Math.random() - 0.5) * vib + Math.sin(t * 1.3) * (fly ? 6 : 0)
    ry += (Math.random() - 0.5) * vib
    const boomT = done ? (ts - boomAt) / 900 : 9
    const crashed = done
    if (!crashed || boomT < 0.15) {
      // اللهب
      if (fly || (v.phase === 'count' && v.countLeft < 2000)) {
        const fl = 0.85 + Math.random() * 0.3, len = rocketW * (fly ? 1.1 + Math.min(0.8, p * 0.08) : 0.45) * fl
        const fx = rx, fy = ry + rocketW * 0.42
        if (ready(img.flame)) {
          const fw = len * img.flame.naturalWidth / img.flame.naturalHeight
          ctx.save(); if (!lowMode) { ctx.shadowColor = '#ff9a3a'; ctx.shadowBlur = 25 }
          ctx.drawImage(img.flame, fx - fw / 2, fy, fw, len); ctx.restore()
        }
        if (fly) spark(fx, fy + len * 0.6, lowMode ? 1 : 3, 60, true)
      }
      // درع الطاقة في حزام النيازك
      if (fly && p > 4.6 && p < 6.6) draw(img.shield, rx, ry, rocketW * 1.5, t * 1.5, 0.55 + 0.25 * Math.sin(t * 6))
      draw(img.rocket, rx, ry, rocketW, -Math.PI / 4 + Math.sin(t * 2.3) * (fly ? 0.03 : 0))
      // السرعة الضوئية
      if (hyper) draw(img.hyperspeed, rx, ry, rocketW * (2.4 + 0.3 * Math.sin(t * 8)), t * 2, 0.75)
    }
    // الانفجار الكوني
    if (crashed && boomT < 1.4) {
      if (boomT < 0.05) spark(rx, ry, lowMode ? 30 : 90, 260, true)
      draw(img.explosion, rx, ry, rocketW * (0.6 + 2.2 * ease(boomT)), boomT, Math.max(0, 1 - boomT / 1.4))
    }
    // الجزيئات
    for (const q of parts) { q.x += q.vx * dt; q.y += (q.vy + 40) * dt + (fly ? speed * dt * 0.8 : 0); q.life -= dt * 1.3 }
    parts = parts.filter((q) => q.life > 0)
    for (const q of parts) { ctx.globalAlpha = q.life; ctx.fillStyle = q.c; ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, 7); ctx.fill() }
    ctx.globalAlpha = 1
    ctx.restore()
  }
  raf = requestAnimationFrame(frame)
  return {
    setLow(on) { lowMode = !!on; resize() },
    burst() { spark(W * 0.5, H * 0.5, lowMode ? 25 : 80, 220, true) },
    destroy() { dead = true; cancelAnimationFrame(raf); if (ro) ro.disconnect(); else window.removeEventListener('resize', resize) },
  }
}

// أصوات متولّدة (مفيش ملفات صوت). مستقلة عن صوت الغرفة ومش بتروح للمايك
export function createSfx() {
  let ac = null, out = null, eng = null, vol = 0.5, muted = false
  function ctx() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext
      if (!AC) return null
      ac = new AC(); out = ac.createGain(); out.gain.value = vol * 0.6; out.connect(ac.destination)
    }
    if (ac.state === 'suspended') ac.resume().catch(() => {})
    return ac
  }
  const ok = () => !muted && vol > 0 && ctx()
  function tone(type, f, t, d, p, f2) {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t)
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d)
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(p, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d)
    o.connect(g).connect(out); o.start(t); o.stop(t + d + 0.05)
  }
  function noise(t, d, p, f1, f2, q = 1) {
    const len = Math.floor(ac.sampleRate * d), buf = ac.createBuffer(1, len, ac.sampleRate), ch = buf.getChannelData(0)
    for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain()
    s.buffer = buf; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f1, t); if (f2) f.frequency.exponentialRampToValueAtTime(f2, t + d)
    g.gain.setValueAtTime(p, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d)
    s.connect(f).connect(g).connect(out); s.start(t)
  }
  const api = {
    set(v, m) { vol = v; muted = m; if (out) out.gain.value = vol * 0.6; if (muted) api.engine(false) },
    tick(last) { if (!ok()) return; tone('square', last ? 1320 : 880, ac.currentTime, 0.08, 0.12) },
    ignite() { if (!ok()) return; noise(ac.currentTime, 1.2, 0.35, 200, 900, 0.7) },
    launch() { if (!ok()) return; const t = ac.currentTime; noise(t, 1.8, 0.6, 120, 2400, 0.6); tone('sawtooth', 70, t, 1.5, 0.12, 220) },
    engine(on, m = 1) {
      if (!on || muted || vol <= 0) { if (eng) { try { eng.g.gain.setTargetAtTime(0.0001, ac.currentTime, 0.1); const e = eng; setTimeout(() => { try { e.s.stop() } catch (_) { /* */ } }, 400) } catch (_) { /* */ } eng = null } return }
      if (!ctx()) return
      if (!eng) {
        const len = ac.sampleRate * 2, buf = ac.createBuffer(1, len, ac.sampleRate), ch = buf.getChannelData(0)
        for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1
        const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain()
        s.buffer = buf; s.loop = true; f.type = 'lowpass'; g.gain.value = 0.0001
        s.connect(f).connect(g).connect(out); s.start(); g.gain.setTargetAtTime(0.16, ac.currentTime, 0.2)
        eng = { s, f, g }
      }
      eng.f.frequency.setTargetAtTime(Math.min(2400, 260 + Math.log(m) * 420), ac.currentTime, 0.2) // التسارع
    },
    warp() { if (!ok()) return; const t = ac.currentTime; tone('sine', 300, t, 0.6, 0.12, 1400); noise(t, 0.6, 0.15, 800, 4000, 2) },
    meteor() { if (!ok()) return; noise(ac.currentTime, 0.7, 0.25, 2500, 300, 1.5) },
    back() { if (!ok()) return; const t = ac.currentTime;[660, 880, 1320].forEach((f, i) => tone('triangle', f, t + i * 0.08, 0.3, 0.14)) },
    boom() { if (!ok()) return; const t = ac.currentTime; noise(t, 1.4, 0.8, 900, 60, 0.5); tone('sine', 90, t, 1, 0.3, 30) },
    win() { if (!ok()) return; const t = ac.currentTime;[523, 659, 784, 1047, 1319].forEach((f, i) => tone('triangle', f, t + i * 0.1, 0.35, 0.13)) },
    close() { api.engine(false); try { ac && ac.close() } catch (_) { /* */ } ac = null; out = null },
  }
  return api
}
