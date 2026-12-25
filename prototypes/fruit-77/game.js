// 🍉 فروت 77 — معاينة محلية فردية من غير شبكة ولا حسابات. النتيجة هنا بتتسحب على الجهاز (crypto.getRandomValues) للتجربة بس؛
// النسخة الحقيقية بتسحبها على السيرفر (server/pb_hooks/fruit77lib.js) والعميل بيعرض بس
;(function () {
  const E = window.F77Engine
  const $ = (id) => document.getElementById(id)
  const fmt = (n) => Number(n || 0).toLocaleString('en-US')
  const SKEY = 'f77-preview'
  const saved = (() => { try { return JSON.parse(localStorage.getItem(SKEY) || '{}') } catch (_) { return {} } })()
  const prefs = { mute: !!saved.mute, reduce: matchMedia('(prefers-reduced-motion: reduce)').matches }
  const w = E.wallet(Number.isSafeInteger(saved.balance) ? saved.balance : E.START)
  const last = Array.isArray(saved.last) ? saved.last.slice(0, 20) : []
  const log = Array.isArray(saved.log) ? saved.log.slice(0, 30) : []
  let k = saved.k | 0, r = null, prev = saved.prev || {}, chip = E.CHIPS[0], phaseEnd = 0, angle = 0
  const save = () => { try { localStorage.setItem(SKEY, JSON.stringify({ balance: w.balance, last, log, k, prev, mute: prefs.mute })) } catch (_) { /* */ } }
  const rnd = () => { const a = new Uint32Array(2); crypto.getRandomValues(a); return (a[0] * 2 ** 21 + (a[1] >>> 11)) / 2 ** 53 }
  document.body.classList.toggle('reduce', prefs.reduce)

  let ac = null
  function tone(f, d, type, vol, at) {
    if (prefs.mute) return
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)()
      const o = ac.createOscillator(), g = ac.createGain(), t0 = ac.currentTime + (at || 0)
      o.type = type || 'sine'; o.frequency.value = f; g.gain.setValueAtTime(vol || 0.07, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d)
      o.connect(g).connect(ac.destination); o.start(t0); o.stop(t0 + d)
    } catch (_) { /* */ }
  }
  const sfx = { chip: () => tone(700, 0.07, 'triangle'), spin: () => { for (let i = 0; i < 14; i++) tone(500 + i * 10, 0.04, 'square', 0.02, i * 0.22) }, win: () => { tone(523, 0.15); tone(784, 0.3, 'sine', 0.07, 0.14) }, lose: () => tone(200, 0.22, 'sawtooth', 0.035) }
  let tt = null
  const toast = (s) => { const el = $('toast'); el.textContent = s; el.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => el.classList.remove('on'), 1800) }

  // ===== العجلة: ٩ قطاعات، القطاع ٠ فوق، مع عقارب الساعة =====
  const wheel = $('wheel')
  const COL = { plum: '#2a1f4a', melon: '#14514a', seven: '#8f4f22' }
  wheel.style.setProperty('--g', E.SECTORS.map((s, i) => `${COL[s]} ${i * E.SECTOR_DEG}deg ${(i + 1) * E.SECTOR_DEG}deg`).join(', '))
  E.SECTORS.forEach((s, i) => {
    const d = document.createElement('div')
    d.className = 'f7-sec'; d.dataset.i = i
    d.style.transform = `rotate(${i * E.SECTOR_DEG}deg) translateY(-138%)`
    d.innerHTML = `<img src="assets/${s}.png" alt="${E.NAMES[s]}" />`
    wheel.appendChild(d)
  })
  const picks = $('picks')
  E.SYMBOLS.forEach((s) => {
    const b = document.createElement('button')
    b.type = 'button'; b.className = 'f7-pick'; b.dataset.s = s
    b.innerHTML = `<i class="mine" hidden></i><img src="assets/${s}.png" alt="" /><b>${E.NAMES[s]}</b><span class="x">×${E.MULT[s]}</span>`
    b.addEventListener('click', () => { try { E.bet(w, r, s, chip); sfx.chip(); save(); draw() } catch (e) { toast(e.message) } })
    picks.appendChild(b)
  })
  const chips = $('chips')
  E.CHIPS.forEach((c) => {
    const b = document.createElement('button')
    b.type = 'button'; b.className = 'f7-chip'; b.textContent = fmt(c)
    b.addEventListener('click', () => { chip = c; sfx.chip(); draw() })
    chips.appendChild(b)
  })
  const P = E.probabilities()
  $('odds').innerHTML = E.SYMBOLS.map((s) => `<tr><td>${E.NAMES[s]}</td><td>${E.SECTORS.filter((x) => x === s).length}</td><td>×${E.MULT[s]}</td><td>${E.SECTORS.filter((x) => x === s).length}/9 (${(P[s] * 100).toFixed(1)}%)</td></tr>`).join('')
  $('rulesList').innerHTML = [
    `كل جولة: ${E.TIMES.sel} ثانية اختيار ← ${E.TIMES.spin} ثواني دوران ← ${E.TIMES.show} ثواني النتيجة.`,
    'العجلة فيها ٩ قطاعات: ٤ برقوق و٤ بطيخ وقطاع 77 واحد، وكل قطاع ليه نفس الاحتمال في النسخة التجريبية.',
    `اختار قيمة (${E.CHIPS.map(fmt).join(' / ')}) واضغط على رمز أو أكتر، والضغط تاني بيزود القيمة.`,
    'لو المؤشر وقف على رمزك: بتاخد القيمة × المضاعف (شاملة القيمة الأصلية). غير كده القيمة بتروح.',
    '«إلغاء» بيرجع كل قيم الجولة قبل القفل. «كرر» بيعيد اختيارات الجولة اللي فاتت لو الجولة دي فاضية ورصيدك يكفي.',
    `لو رصيدك قل عن ${E.REFILL_BELOW} تقدر تجدده مجاناً لـ ${fmt(E.START)} في جولة مفتوحة من غير اختيار.`,
    'دي احتمالات تجريبية معلنة للعبة دي، مش احتمالات أي لعبة تانية، ومفيش أي نظام مكسب أو خسارة مخفي.',
  ].map((s) => `<li>${s}</li>`).join('')

  function draw() {
    const open = r.phase === 'open'
    $('bal').textContent = fmt(w.balance)
    $('round').textContent = '#' + k
    $('phase').textContent = open ? 'اختار رمزك' : r.phase === 'locked' ? 'العجلة بتلف…' : 'النتيجة'
    const win = r.phase === 'settled' ? E.SECTORS[r.sector] : null
    picks.querySelectorAll('.f7-pick').forEach((b) => {
      const s = b.dataset.s, v = r.alloc[s] | 0, m = b.querySelector('.mine')
      m.hidden = !v; m.textContent = fmt(v); b.disabled = !open; b.classList.toggle('win', win === s)
    })
    wheel.querySelectorAll('.f7-sec').forEach((d) => d.classList.toggle('win', r.phase === 'settled' && Number(d.dataset.i) === r.sector))
    chips.querySelectorAll('.f7-chip').forEach((b, i) => { b.classList.toggle('on', E.CHIPS[i] === chip); b.disabled = !open || w.balance < E.CHIPS[i] })
    $('btnCancel').disabled = !open || !E.sum(r.alloc)
    $('btnRepeat').disabled = !open || E.sum(r.alloc) > 0 || !E.sum(prev) || w.balance < E.sum(prev)
    $('btnRefill').disabled = !!E.refillError(w, r)
    $('btnSound').textContent = prefs.mute ? '🔇' : '🔊'; $('btnSound').classList.toggle('off', prefs.mute)
    $('hist').innerHTML = last.map((s) => `<img src="assets/${s}.png" alt="${E.NAMES[s]}" />`).join('')
    $('hub').innerHTML = r.phase === 'settled' ? `<img src="assets/${E.SECTORS[r.sector]}.png" alt="" />` : ''
  }
  $('btnCancel').addEventListener('click', () => { try { toast('رجعلك ' + fmt(E.cancel(w, r))); save(); draw() } catch (e) { toast(e.message) } })
  $('btnRepeat').addEventListener('click', () => { try { E.repeat(w, r, prev); sfx.chip(); save(); draw() } catch (e) { toast(e.message) } })
  $('btnRefill').addEventListener('click', () => { try { E.refill(w, r); toast('🌱 رصيدك اتجدد'); save(); draw() } catch (e) { toast(e.message) } })
  $('btnRules').addEventListener('click', () => $('rules').showModal())
  $('btnHist').addEventListener('click', () => { $('histRows').innerHTML = log.map((x) => `<tr><td>#${x.k}</td><td>${E.NAMES[x.s]}</td><td>${fmt(x.st)}</td><td>${fmt(x.won)}</td></tr>`).join('') || '<tr><td colspan="4">لسه مفيش</td></tr>'; $('histDlg').showModal() })
  $('btnSound').addEventListener('click', () => { prefs.mute = !prefs.mute; save(); draw() })
  const net = () => { $('off').hidden = navigator.onLine }
  addEventListener('online', net); addEventListener('offline', net); net()

  function startRound() { k++; r = E.round(k); phaseEnd = Date.now() + E.TIMES.sel * 1000; $('msg').textContent = ''; save(); draw() }
  function lockRound() {
    const i = E.lock(r, rnd()) // الأزرار بتتقفل فوراً والنتيجة اتحددت؛ العجلة بتلف لحد نفس القطاع بالظبط
    const base = Math.ceil(angle / 360) + (prefs.reduce ? 0 : 6)
    angle = E.angleFor(i, base); wheel.style.transform = `rotate(${angle}deg)`
    if (!prefs.reduce) sfx.spin()
    phaseEnd = Date.now() + E.TIMES.spin * 1000
    draw()
  }
  function revealRound() {
    const staked = E.sum(r.alloc), res = E.settle(w, r), s = E.SECTORS[r.sector]
    if (E.sectorAt(angle) !== r.sector) console.error('pointer mismatch') // حماية: المؤشر لازم يقف على نفس النتيجة
    last.unshift(s); last.length = Math.min(last.length, 20)
    if (staked) { prev = { ...r.alloc }; log.unshift({ k, s, st: staked, won: res.total }); log.length = Math.min(log.length, 30) }
    $('msg').innerHTML = !staked ? `النتيجة: ${E.NAMES[s]} — ماشاركتش في الجولة دي` : res.total ? `النتيجة: ${E.NAMES[s]} — <span class="w">🎉 كسبت ${fmt(res.total)}</span>` : `النتيجة: ${E.NAMES[s]} — <span class="l">المرة الجاية</span>`
    if (staked) (res.total ? sfx.win : sfx.lose)()
    phaseEnd = Date.now() + E.TIMES.show * 1000
    save(); draw()
  }
  function loop() {
    $('timer').textContent = Math.max(0, Math.ceil((phaseEnd - Date.now()) / 1000))
    if (Date.now() < phaseEnd) return
    if (r.phase === 'open') lockRound()
    else if (r.phase === 'locked') revealRound()
    else startRound()
  }
  startRound()
  setInterval(loop, 200)
})()
