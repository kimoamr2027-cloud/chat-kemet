// 🌳 مهرجان الغابة — معاينة محلية من غير شبكة. النتيجة هنا بتتسحب على الجهاز (crypto.getRandomValues) للتجربة بس؛
// النسخة الحقيقية بتسحبها على السيرفر (server/pb_hooks/forestlib.js) والعميل بيعرض بس
;(function () {
  const E = window.FFEngine
  const $ = (id) => document.getElementById(id)
  const fmt = (n) => Number(n || 0).toLocaleString('en-US')
  const SKEY = 'ff-preview'
  const saved = (() => { try { return JSON.parse(localStorage.getItem(SKEY) || '{}') } catch (_) { return {} } })()
  const prefs = { mute: !!saved.mute, reduce: !!saved.reduce || matchMedia('(prefers-reduced-motion: reduce)').matches }
  const w = E.wallet(Number.isSafeInteger(saved.balance) ? saved.balance : E.START)
  const hist = Array.isArray(saved.hist) ? saved.hist.slice(0, 20) : []
  let k = saved.k | 0, r = null, chip = E.CHIPS[0], phaseEnd = 0, timer = null, spin = null
  const save = () => { try { localStorage.setItem(SKEY, JSON.stringify({ balance: w.balance, hist, k, mute: prefs.mute, reduce: prefs.reduce })) } catch (_) { /* */ } }
  const rnd = () => { const a = new Uint32Array(2); crypto.getRandomValues(a); return (a[0] * 2 ** 21 + (a[1] >>> 11)) / 2 ** 53 }

  // ===== صوت متولّد (Web Audio) =====
  let ac = null
  function beep(f, d, type, vol) {
    if (prefs.mute) return
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)()
      const o = ac.createOscillator(), g = ac.createGain()
      o.type = type || 'sine'; o.frequency.value = f; g.gain.value = vol || 0.08
      g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + d)
      o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + d)
    } catch (_) { /* */ }
  }
  const sfx = { chip: () => beep(660, 0.08, 'triangle'), tick: () => beep(440, 0.05, 'square', 0.03), win: () => { beep(523, 0.15); setTimeout(() => beep(784, 0.25), 140) }, lose: () => beep(220, 0.2, 'sawtooth', 0.04) }

  let tt = null
  function toast(s) { const el = $('toast'); el.textContent = s; el.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => el.classList.remove('on'), 1800) }

  // ===== الرسم =====
  const board = $('board')
  E.ANIMALS.forEach((a) => {
    const b = document.createElement('button')
    b.type = 'button'; b.className = 'ff-card'; b.dataset.a = a
    b.innerHTML = `<i class="mine" hidden></i><img src="assets/${a}.png" alt="" /><b>${E.NAMES[a]}</b><span class="x${E.MULT[a] >= 25 ? ' big' : ''}">×${E.MULT[a]}</span><span class="grp">${E.GROUPS.wild.includes(a) ? '🐾' : '🌿'}</span>`
    b.addEventListener('click', () => place(a))
    board.appendChild(b)
  })
  const chips = $('chips')
  E.CHIPS.forEach((c) => {
    const b = document.createElement('button')
    b.type = 'button'; b.className = 'ff-chip'; b.textContent = c >= 1000 ? c / 1000 + 'K' : c
    b.addEventListener('click', () => { chip = c; sfx.chip(); draw() })
    chips.appendChild(b)
  })
  const P = E.probabilities()
  $('odds').innerHTML = E.OUTCOMES.map((o) => `<tr><td>${E.NAMES[o]}${E.GROUPS[o] ? ' (' + E.GROUPS[o].map((a) => E.NAMES[a]).join('، ') + ')' : ''}</td><td>${E.GROUPS[o] ? 'كل حيوان بمضاعفه' : '×' + E.MULT[o]}</td><td>${Math.round(P[o] * 100)}%</td></tr>`).join('')
  $('rulesList').innerHTML = [
    `كل جولة: ${E.TIMES.sel} ثانية اختيار ← ${E.TIMES.reveal} ثواني كشف ← ${E.TIMES.show} ثواني النتيجة.`,
    'اختار قيمة (1K / 5K / 10K / 50K) واضغط على حيوان أو أكتر. تقدر تزود نفس الحيوان أكتر من مرة.',
    'لو الحيوان طلع: بتاخد القيمة × المضاعف (شاملة القيمة الأصلية). لو لأ: القيمة بتروح.',
    'نتيجة «البرية» بتكسب الثعلب والذئب والنمر والأسد، ونتيجة «الأعشاب» بتكسب السنجاب والأيل والخروف والأرنب، كل واحد بمضاعفه.',
    'تقدر تلغي اختيارك وترجع قيمته قبل ما الوقت يخلص. لو ماشاركتش رصيدك مابيتغيرش.',
    `لو رصيدك قل عن ${fmt(E.REFILL_BELOW)} تقدر تجدده مجاناً لـ ${fmt(E.START)} (من غير اختيار مفتوح).`,
    'الاحتمالات تحت دي هي الأوزان التجريبية الحقيقية للعبة دي، ومفيش أي نظام مكسب أو خسارة مخفي.',
  ].map((s) => `<li>${s}</li>`).join('')

  function draw() {
    $('bal').textContent = fmt(w.balance)
    $('round').textContent = '#' + k
    $('phase').textContent = r.phase === 'open' ? 'اختار حيوانك' : r.phase === 'locked' ? 'الكشف…' : 'النتيجة'
    const open = r.phase === 'open'
    const wins = r.outcome && r.phase === 'settled' ? E.matched(r.outcome) : []
    board.querySelectorAll('.ff-card').forEach((b) => {
      const a = b.dataset.a, m = b.querySelector('.mine'), v = r.alloc[a] | 0
      m.hidden = !v; m.textContent = v >= 1000 ? fmt(v / 1000) + 'K' : v
      b.disabled = !open
      b.classList.toggle('win', wins.includes(a))
      b.classList.toggle('dim', r.phase === 'settled' && !wins.includes(a))
    })
    chips.querySelectorAll('.ff-chip').forEach((b, i) => { b.classList.toggle('on', E.CHIPS[i] === chip); b.disabled = !open || w.balance < E.CHIPS[i] })
    $('btnCancel').disabled = !open || !E.sum(r.alloc)
    $('btnRefill').disabled = !!E.refillError(w, r)
    $('btnSound').classList.toggle('off', prefs.mute); $('btnSound').textContent = prefs.mute ? '🔇' : '🔊'
    $('btnMotion').classList.toggle('off', !prefs.reduce)
    document.body.classList.toggle('reduce', prefs.reduce)
    $('hist').innerHTML = hist.map((o) => E.GROUPS[o] ? `<span title="${E.NAMES[o]}">${o === 'wild' ? '🐾' : '🌿'}<br>${E.NAMES[o]}</span>` : `<span title="${E.NAMES[o]}"><img src="assets/${o}.png" alt="${E.NAMES[o]}" /></span>`).join('')
  }

  function place(a) {
    try { E.bet(w, r, a, chip); sfx.chip(); save(); draw() } catch (e) { toast(e.message) }
  }
  $('btnCancel').addEventListener('click', () => { try { const n = E.cancel(w, r); toast('رجعلك ' + fmt(n)); save(); draw() } catch (e) { toast(e.message) } })
  $('btnRefill').addEventListener('click', () => { try { E.refill(w, r); toast('🌱 رصيدك اتجدد'); save(); draw() } catch (e) { toast(e.message) } })
  $('btnRules').addEventListener('click', () => $('rules').showModal())
  $('btnSound').addEventListener('click', () => { prefs.mute = !prefs.mute; save(); draw() })
  $('btnMotion').addEventListener('click', () => { prefs.reduce = !prefs.reduce; save(); draw() })

  // ===== دورة الجولة (وقت الجهاز في المعاينة بس) =====
  function startRound() {
    k++; r = E.round(k); phaseEnd = Date.now() + E.TIMES.sel * 1000
    $('reveal').textContent = ''
    save(); draw()
  }
  function lockRound() {
    E.lock(r, rnd())
    phaseEnd = Date.now() + E.TIMES.reveal * 1000
    draw()
    // إضاءة بتلف على الكروت وبتهدى (مجرد عرض، النتيجة اتحددت خلاص)
    const cards = [...board.querySelectorAll('.ff-card')]
    let i = 0
    clearInterval(spin)
    if (!prefs.reduce) spin = setInterval(() => { cards.forEach((c) => c.classList.remove('lit')); cards[i++ % 8].classList.add('lit'); sfx.tick() }, 160)
  }
  function revealRound() {
    clearInterval(spin); board.querySelectorAll('.ff-card').forEach((c) => c.classList.remove('lit'))
    const staked = E.sum(r.alloc), res = E.settle(w, r)
    hist.unshift(r.outcome); hist.length = Math.min(hist.length, 20)
    const name = E.NAMES[r.outcome] + (E.GROUPS[r.outcome] ? ' — ' + E.GROUPS[r.outcome].map((a) => E.NAMES[a]).join('، ') : '')
    $('reveal').innerHTML = !staked ? `النتيجة: ${name}<br><small>ماشاركتش في الجولة دي</small>` : res.total ? `النتيجة: ${name}<br><span class="w">🎉 كسبت ${fmt(res.total)}</span>` : `النتيجة: ${name}<br><span class="l">المرة الجاية إن شاء الله</span>`
    if (staked) (res.total ? sfx.win : sfx.lose)()
    phaseEnd = Date.now() + E.TIMES.show * 1000
    save(); draw()
  }
  function loop() {
    const left = Math.max(0, Math.ceil((phaseEnd - Date.now()) / 1000))
    $('timer').textContent = left
    if (Date.now() >= phaseEnd) {
      if (r.phase === 'open') lockRound()
      else if (r.phase === 'locked') revealRound()
      else startRound()
    }
  }
  startRound()
  timer = setInterval(loop, 200)
})()
