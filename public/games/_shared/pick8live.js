// وضع اللعبة الحقيقية لكنز الساحر وكنوز التنين: نفس صفحة المعاينة المعتمدة جوه التطبيق (iframe من نفس الموقع)
// - الصفحة دي مابتستخدمش أي توكن ولا بتكلم السيرفر بنفسها: بتطلب من التطبيق (postMessage لنفس الموقع بس)، والتطبيق بيكلم السيرفر
// - السيرفر هو اللي بيحدد الجولة والنتيجة والنقاط؛ الصفحة بتعرض بس
// - الوقت بيتظبط على ساعة السيرفر علشان كل الأعضاء يشوفوا نفس اللحظة
window.Pick8Live = (function () {
  const on = new URLSearchParams(location.search).has('live') && window.parent !== window
  const real = Date.now.bind(Date)
  let off = 0, bestRtt = Infinity, seq = 0, cfgCb = null, stop = false, timer = 0, lastS = null, failCount = 0, busy = false
  const wait = new Map()
  if (on) Date.now = () => real() + off // الساعة المظبوطة على السيرفر (جوه الصفحة دي بس)
  addEventListener('message', (e) => {
    if (e.origin !== location.origin || e.source !== window.parent) return
    const d = e.data || {}
    if (d.t === 'p8res' && wait.has(d.id)) { const w = wait.get(d.id); wait.delete(d.id); d.ok ? w.res(d.body) : w.rej(new Error(d.msg || 'error')) }
    if (d.t === 'p8cfg' && cfgCb) cfgCb(d)
  })
  function call(op, body) {
    return new Promise((res, rej) => {
      const id = ++seq
      wait.set(id, { res, rej })
      window.parent.postMessage({ t: 'p8req', id, op, body }, location.origin)
      setTimeout(() => { if (wait.has(id)) { wait.delete(id); rej(new Error('timeout')) } }, 8000)
    })
  }
  async function state() {
    const t0 = real(), s = await call('state'), t1 = real(), rtt = t1 - t0
    if (rtt <= bestRtt * 1.5 || !lastS) { if (rtt < bestRtt) bestRtt = rtt; off = s.now - (t0 + t1) / 2 } // أقل تأخير = أدق ساعة
    lastS = s
    return s
  }
  // بنسأل كل ثانية، وكمان بالظبط بعد القفل وبعد نهاية الجولة علشان النتيجة والجولة الجديدة يوصلوا على طول
  function start(onState, onErr) {
    const tick = async () => {
      clearTimeout(timer)
      if (stop || busy) return
      if (document.hidden) { timer = setTimeout(tick, 1500); return }
      busy = true
      try { onState(await state()); failCount = 0 } catch (err) { failCount++; onErr && onErr(err, failCount) }
      busy = false
      let next = 1000
      if (lastS) { const n = Date.now(); for (const at of [lastS.selEnd, lastS.lockEnd, lastS.end]) { const d = at - n + 80; if (d > 0 && d < next) next = d } }
      timer = setTimeout(tick, failCount ? Math.min(5000, 1000 * failCount) : next)
    }
    tick()
    document.addEventListener('visibilitychange', () => { if (!document.hidden) tick() })
  }
  return {
    on,
    onCfg: (cb) => { cfgCb = cb; if (on) window.parent.postMessage({ t: 'p8hello' }, location.origin) },
    start,
    refresh: () => state(),
    pick: (f, k) => call('pick', { f, k }),
    top: (p) => call('top', { p }),
    end: () => { stop = true; clearTimeout(timer) },
  }
})()
