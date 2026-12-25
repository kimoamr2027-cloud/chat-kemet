// 🏹 GOLDEN ARCHER — الواجهة: البداية، العداد، النتيجة، الترتيب، التحديات، والصوت
// اللعبة مجانية خالص: مفيش كوينز ولا رهان ولا مشتريات. النتيجة الرسمية من السيرفر (بيعيد حساب الأسهم)
import { useCallback, useEffect, useRef, useState } from 'react'
import { pb } from '../../../pb/client.js'
import { createArcher } from './scene.js'
import { createAudio, loadSound, saveSound } from './audio.js'
import './golden-archer.css'

const T = {
  ar: {
    title: 'الرامي الذهبي', play: 'ابدأ اللعب', friends: 'تحدي الأصدقاء', top: 'الترتيب', how: 'طريقة اللعب', sound: 'الصوت', back: 'رجوع لمركز الألعاب',
    best: 'أفضل نتيجة', week: 'الأسبوع', rounds: 'جولات', loading: 'بنحمّل اللعبة…', err: 'حصلت مشكلة، جرب تاني', guest: 'سجّل حسابك الأول علشان تلعب',
    time: 'الوقت', score: 'النقاط', shots: 'أسهم', hits: 'إصابات', bulls: 'مركز', acc: 'الدقة', combo: 'متتالي',
    final: 'النتيجة', newBest: 'رقم قياسي جديد! 🏆', again: 'العب تاني', sending: 'بنسجّل النتيجة…', retry: 'جرب تاني', offline: 'النت فاصل — النتيجة محفوظة وهتتسجل لما يرجع',
    weekTop: 'الأسبوع', allTop: 'كل الأوقات', you: 'إنت', rank: 'ترتيبك', empty: 'لسه محدش لعب',
    mute: 'كتم', vol: 'مستوى الصوت', low: 'مؤثرات خفيفة (للموبايلات الضعيفة)', close: 'تمام',
    ach: 'الإنجازات', free: 'اللعبة مجانية: النقاط والإنجازات للتسلية بس، مابتتباعش ولا بتتحول لكوينز أو هدايا',
    chTitle: 'التحديات', duel: '١ ضد ١', roomCh: 'تحدي الغرفة', create: 'اعمل تحدي', join: 'انضم', leave: 'اخرج', start: 'ابدأ التحدي', cancel: 'إلغاء',
    waiting: 'مستنيين لاعبين…', need2: 'لازم لاعبين على الأقل', host: 'صاحب التحدي', live: 'التحدي شغال', done: 'النتيجة النهائية', winner: 'الفايز',
    noRoom: 'التحديات من جوه الروم بس', players: 'اللاعبين', finished: 'خلّص', playing: 'بيلعب', yourRank: 'ترتيبك في التحدي', spectate: 'إنت مش في التحدي ده',
    howText: ['حرّك علامة التصويب باللمس أو الماوس، والقوس بيلف معاها.', 'دوس زرار السهم (أو كليك بالماوس / مسافة) علشان تضرب.', 'الإصابة بتتحسب لما السهم يوصل، مش لما تدوس. صوّب على مكان الهدف لما السهم يوصله.', 'الجولة ٦٠ ثانية، وكل ٢٠ ثانية بتصعب: الأهداف بتصغر وتسرع، والذهبي بيظهر من الثانية ٢٠، والبنفسجي من الثانية ٤٠ ولفترة قصيرة.', 'مفيش خصم على الأسهم اللي بتطيش.'],
    pts: 'النقاط (خارجي / وسط / مركز)', normal: 'العادي', gold: 'الذهبي', special: 'البنفسجي', paused: 'متوقفة — كمّل لما ترجع', go: 'يلا!',
  },
  en: {
    title: 'Golden Archer', play: 'Play', friends: 'Challenge friends', top: 'Leaderboard', how: 'How to play', sound: 'Sound', back: 'Back to Game Center',
    best: 'Best', week: 'This week', rounds: 'rounds', loading: 'Loading game…', err: 'Something went wrong, try again', guest: 'Sign up first to play',
    time: 'Time', score: 'Score', shots: 'Shots', hits: 'Hits', bulls: 'Bullseye', acc: 'Accuracy', combo: 'Streak',
    final: 'Final score', newBest: 'New record! 🏆', again: 'Play again', sending: 'Saving your score…', retry: 'Retry', offline: 'Offline — your score is kept and will be saved when you reconnect',
    weekTop: 'Week', allTop: 'All time', you: 'You', rank: 'Your rank', empty: 'No scores yet',
    mute: 'Mute', vol: 'Volume', low: 'Low effects (for slower phones)', close: 'OK',
    ach: 'Achievements', free: 'Free game: points and achievements are for fun only — never sold, transferred or exchanged for coins or gifts',
    chTitle: 'Challenges', duel: '1 vs 1', roomCh: 'Room challenge', create: 'Create', join: 'Join', leave: 'Leave', start: 'Start', cancel: 'Cancel',
    waiting: 'Waiting for players…', need2: 'Needs at least 2 players', host: 'Host', live: 'Challenge live', done: 'Final results', winner: 'Winner',
    noRoom: 'Challenges work inside a room only', players: 'Players', finished: 'done', playing: 'playing', yourRank: 'Your rank', spectate: 'You are not in this challenge',
    howText: ['Move the crosshair by touch or mouse; the bow follows it.', 'Tap the arrow button (or click / Space) to shoot.', 'A hit counts when the arrow arrives, not when you tap — lead moving targets.', '60-second round, harder every 20s: smaller and faster targets, gold targets from 20s, purple ones from 40s for a short time.', 'Missed arrows cost nothing.'],
    pts: 'Points (outer / middle / center)', normal: 'Normal', gold: 'Gold', special: 'Purple', paused: 'Paused — resumes when you come back', go: 'GO!',
  },
}
const ACH = [
  { k: 'F', en: 'First Hit', ar: 'أول إصابة' },
  { k: 'P', en: 'Perfect Shot', ar: 'إصابة في المركز' },
  { k: 'G', en: 'Golden Archer', ar: '١٥٠٠ نقطة في جولة' },
  { k: 'M', en: 'Precision Master', ar: 'دقة ٨٠٪ (٢٠ سهم على الأقل)' },
  { k: 'L', en: 'Legendary Archer', ar: '٢٥٠٠ نقطة في جولة' },
]
const PENDING = 'kemet-archer-pending'
const LOW = 'kemet-archer-low'
const fmt = (n) => Number(n || 0).toLocaleString('en-US')
const errMsg = (e, t) => e?.response?.message || t.err
const api = (path, body) => pb.send('/api/kemet/archer/' + path, body ? { method: 'POST', body, requestKey: null } : { requestKey: null })

export default function GoldenArcher({ ctx }) {
  const { room = '', lang = 'ar', active = true, reportError, base = import.meta.env.BASE_URL } = ctx || {}
  const t = T[lang] || T.ar
  const box = useRef(null)
  const h = useRef(null)
  const audio = useRef(null)
  const roundRef = useRef(null)
  const [ready, setReady] = useState(false)
  const [screen, setScreen] = useState('home') // home | how | top | ch | play | result
  const [me, setMe] = useState(null)
  const [hud, setHud] = useState(null)
  const [count, setCount] = useState(null) // العد التنازلي
  const [result, setResult] = useState(null)
  const [pending, setPending] = useState(null) // { state: 'sending' | 'error', msg }
  const [msg, setMsg] = useState('')
  const [snd, setSnd] = useState(loadSound)
  const [sndOpen, setSndOpen] = useState(false)
  const [low, setLow] = useState(() => { try { return localStorage.getItem(LOW) === '1' } catch (_) { return false } })
  const [top, setTop] = useState(null)
  const [topP, setTopP] = useState('week')
  const [ch, setCh] = useState(null)
  const [busy, setBusy] = useState(false)
  const offsetRef = useRef(0)
  const guest = pb.authStore.model?.guest

  const sound = useCallback((n) => audio.current?.play(n), [])
  const loadMe = useCallback(() => api('me').then((r) => { setMe(r); offsetRef.current = r.now - Date.now() }).catch(() => {}), [])

  // ===== تسجيل النتيجة (بيعيد المحاولة لو النت فصل) =====
  const submit = useCallback(async (rid, shots, tries = 0) => {
    setPending({ state: 'sending' })
    try { sessionStorage.setItem(PENDING, JSON.stringify({ rid, shots, at: Date.now() })) } catch (_) { /* */ }
    try {
      const r = await api('finish', { rid, shots })
      try { sessionStorage.removeItem(PENDING) } catch (_) { /* */ }
      setPending(null); setResult(r); setScreen('result')
      if (r.newBest || r.rank === 1) sound('victory')
      loadMe()
    } catch (e) {
      const status = e?.status
      if (status && status >= 400 && status < 500) {
        // السيرفر رفض (جولة قديمة أو مش سليمة): مفيش فايدة نعيد
        try { sessionStorage.removeItem(PENDING) } catch (_) { /* */ }
        setPending({ state: 'error', msg: errMsg(e, t), fatal: true })
      } else {
        setPending({ state: 'error', msg: t.offline, rid, shots })
        if (tries < 6) setTimeout(() => { if (navigator.onLine !== false) submit(rid, shots, tries + 1) }, 2000 * (tries + 1))
      }
    }
  }, [loadMe, sound, t])

  // ===== المشهد =====
  useEffect(() => {
    audio.current = createAudio(loadSound())
    let handle
    try {
      handle = createArcher(box.current, {
        base, low,
        onReady: () => setReady(true),
        onError: (e) => reportError?.(e),
        onStats: (s) => setHud(s),
        sound: (n) => audio.current?.play(n),
        vibrate: (ms) => { try { if (navigator.vibrate) navigator.vibrate(ms) } catch (_) { /* */ } },
        onEnd: ({ shots }) => { const r = roundRef.current; roundRef.current = null; if (r) submit(r.rid, shots) },
      })
      h.current = handle
    } catch (e) { reportError?.(e) }
    loadMe()
    ctx?.expand?.() // لعبة طولية: بتفتح بالحجم الكامل (واللاعب يقدر يصغّرها)
    // نتيجة قديمة ماتسجلتش (النت فصل أو الصفحة اتقفلت)
    try {
      const p = JSON.parse(sessionStorage.getItem(PENDING) || 'null')
      if (p && Date.now() - p.at < 25 * 60000) submit(p.rid, p.shots)
    } catch (_) { /* */ }
    const online = () => setPending((p) => { if (p?.state === 'error' && p.rid) submit(p.rid, p.shots); return p })
    window.addEventListener('online', online)
    return () => { window.removeEventListener('online', online); handle?.destroy(); h.current = null; audio.current?.close(); audio.current = null }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // تصغير النافذة: الفردي بيقف، والتحدي بيكمل بوقت السيرفر
  useEffect(() => {
    if (!h.current) return
    if (active) { h.current.resume(); h.current.setPaused(false) } else { h.current.setPaused(true); h.current.pause(); audio.current?.suspend() }
  }, [active])
  useEffect(() => { h.current?.setLow(low); try { localStorage.setItem(LOW, low ? '1' : '0') } catch (_) { /* */ } }, [low])
  useEffect(() => { audio.current?.set(snd); saveSound(snd) }, [snd])

  // ===== جولة فردية =====
  async function playSolo() {
    if (busy || guest) return
    setBusy(true); setMsg(''); setResult(null)
    try {
      const r = await api('start', {})
      ctx?.expand?.()
      await countdown(3)
      roundRef.current = r
      setScreen('play')
      h.current.start({ seed: r.seed, set: r.set, mode: 'solo' })
    } catch (e) { setMsg(errMsg(e, t)) }
    setBusy(false)
  }
  // عد تنازلي: في الفردي ٣ ثواني، وفي التحدي لحد وقت البداية بتاع السيرفر
  function countdown(n, untilServer) {
    return new Promise((resolve) => {
      setScreen('count')
      const end = untilServer || Date.now() + offsetRef.current + n * 1000
      let shown = null
      const iv = setInterval(() => {
        const left = Math.ceil((end - (Date.now() + offsetRef.current)) / 1000)
        if (left <= 0) { clearInterval(iv); setCount(t.go); sound('go'); setTimeout(() => { setCount(null); resolve() }, 350); return }
        if (left !== shown) { shown = left; setCount(left); sound('countdown') }
      }, 100)
    })
  }

  // ===== التحديات (لحظي من config/archch_<room>) =====
  useEffect(() => {
    if (!room) return
    let on = true, unsub = null
    api('ch?room=' + encodeURIComponent(room)).then((r) => { if (on) { setCh(r.ch); offsetRef.current = r.now - Date.now() } }).catch(() => {})
    pb.collection('config').subscribe('archch_' + room, (e) => {
      if (!on) return
      const d = e.record?.data
      if (!d || !d.id) return
      const c = { ...d }; delete c.seed
      setCh(c)
    }).then((u) => { unsub = u }).catch(() => {})
    return () => { on = false; try { unsub?.() } catch (_) { /* */ } }
  }, [room])
  const myId = pb.authStore.model?.id
  const inCh = ch && ch.players?.some((p) => p.u === myId)
  const myP = ch && ch.players?.find((p) => p.u === myId)
  const chActive = ch && (ch.status === 'lobby' || ch.status === 'live')

  async function chDo(action, extra = {}) {
    if (busy) return
    setBusy(true); setMsg('')
    try { const r = await api('ch', { action, room, id: ch?.id, ...extra }); setCh(r.ch); offsetRef.current = r.now - Date.now() } catch (e) { setMsg(errMsg(e, t)) }
    setBusy(false)
  }
  // التحدي بدأ وأنا فيه: ندخل الجولة تلقائي (بنفس الـ seed ووقت السيرفر)
  const joinedRound = useRef('')
  useEffect(() => {
    if (!ch || ch.status !== 'live' || !inCh || myP?.done || joinedRound.current === ch.id) return
    joinedRound.current = ch.id
    ;(async () => {
      try {
        const sent = Date.now()
        const r = await api('start', { ch: ch.id, room })
        offsetRef.current = r.now - (sent + Date.now()) / 2
        ctx?.expand?.()
        if (r.startAt > Date.now() + offsetRef.current) await countdown(0, r.startAt)
        roundRef.current = r
        setResult(null); setScreen('play')
        h.current.start({ seed: r.seed, set: r.set, mode: 'ch', startAt: r.startAt, offset: offsetRef.current })
      } catch (e) { setMsg(errMsg(e, t)); setScreen('ch') }
    })()
  }, [ch?.status, ch?.id, inCh, myP?.done]) // eslint-disable-line react-hooks/exhaustive-deps

  function openTop(p = topP) {
    setTopP(p); setTop(null); setScreen('top')
    api('top?p=' + p).then(setTop).catch((e) => setMsg(errMsg(e, t)))
  }
  const back = () => { h.current?.stop(); roundRef.current = null; ctx?.back ? ctx.back() : ctx?.close?.() }

  const sec = hud ? Math.ceil(hud.left / 1000) : 0
  const acc = hud && hud.shots ? Math.round((hud.hits / hud.shots) * 100) : 0
  const dir = lang === 'en' ? 'ltr' : 'rtl'

  return (
    <div className="gar" dir={dir}>
      <div className="gar-stage">
        <div ref={box} className="gar-canvas" dir="ltr" />
        {!ready && <div className="gar-loading">{t.loading}</div>}

        {/* العداد أثناء الجولة */}
        {screen === 'play' && hud && (
          <>
            <div className="gar-hud">
              <span className={`gar-time ${sec <= 10 ? 'warn' : ''}`}>⏱ {sec}</span>
              <span className="gar-score">{fmt(hud.score)}</span>
              {hud.combo >= 2 && <span className="gar-combo">🔥 ×{hud.combo}</span>}
            </div>
            <div className="gar-hud2">
              <span>🏹 {hud.shots}</span><span>🎯 {hud.hits}</span><span>⭐ {hud.bulls}</span><span>{acc}%</span>
            </div>
            {!active && roundRef.current && !roundRef.current.ch && <div className="gar-pause">{t.paused}</div>}
          </>
        )}
        {screen === 'count' && count != null && <div className="gar-count" key={String(count)}>{count}</div>}

        {/* شاشة البداية */}
        {screen === 'home' && (
          <div className="gar-panel gar-home">
            <img className="gar-logo" src={base + 'games/golden-archer/game_icon.webp'} alt="" />
            <h2 className="gar-title">GOLDEN ARCHER</h2>
            <p className="gar-sub">{t.title}</p>
            <div className="gar-bestrow">
              <span>🏆 {t.best}: <b>{fmt(me?.best)}</b></span>
              <span>{t.week}: <b>{fmt(me?.week)}</b></span>
            </div>
            {guest ? <p className="gar-msg">{t.guest}</p> : (
              <button type="button" className="gar-btn gar-primary" disabled={busy || !ready || me?.modes?.solo === false} onClick={playSolo}>▶ {t.play}</button>
            )}
            <div className="gar-grid2">
              <button type="button" className="gar-btn" disabled={guest} onClick={() => setScreen('ch')}>⚔️ {t.friends}{chActive ? ' •' : ''}</button>
              <button type="button" className="gar-btn" onClick={() => openTop()}>📊 {t.top}</button>
              <button type="button" className="gar-btn" onClick={() => setScreen('how')}>❔ {t.how}</button>
              <button type="button" className="gar-btn" onClick={() => setSndOpen(true)}>{snd.mute ? '🔇' : '🔊'} {t.sound}</button>
            </div>
            <div className="gar-ach" aria-label={t.ach}>
              {ACH.map((a) => <span key={a.k} className={me?.ach?.includes(a.k) ? 'on' : ''} title={a[lang] || a.ar}>{a.en}</span>)}
            </div>
            {msg && <p className="gar-msg" role="alert">{msg}</p>}
            <button type="button" className="gar-link" onClick={back}>‹ {t.back}</button>
          </div>
        )}

        {screen === 'how' && (
          <div className="gar-panel gar-how">
            <h3>{t.how}</h3>
            <ol>{t.howText.map((x, i) => <li key={i}>{x}</li>)}</ol>
            <div className="gar-pts">
              <b>{t.pts}</b>
              <span><img src={base + 'games/golden-archer/target_normal.webp'} alt="" /> {t.normal}: 10 / 20 / 50</span>
              <span><img src={base + 'games/golden-archer/target_gold.webp'} alt="" /> {t.gold}: 25 / 50 / 100</span>
              <span><img src={base + 'games/golden-archer/target_special.webp'} alt="" /> {t.special}: 50 / 100 / 200</span>
            </div>
            <small className="gar-free">{t.free}</small>
            <button type="button" className="gar-btn" onClick={() => setScreen('home')}>{t.close}</button>
          </div>
        )}

        {screen === 'top' && (
          <div className="gar-panel gar-top">
            <h3>📊 {t.top}</h3>
            <div className="gar-tabs" role="tablist">
              <button type="button" role="tab" aria-selected={topP === 'week'} className={topP === 'week' ? 'on' : ''} onClick={() => openTop('week')}>{t.weekTop}</button>
              <button type="button" role="tab" aria-selected={topP === 'all'} className={topP === 'all' ? 'on' : ''} onClick={() => openTop('all')}>{t.allTop}</button>
            </div>
            {!top ? <p className="gar-muted">…</p> : !top.list.length ? <p className="gar-muted">{t.empty}</p> : (
              <ol className="gar-list">
                {top.list.map((r, i) => <li key={r.uid} className={r.uid === myId ? 'me' : ''}><i>{i + 1}</i><span>{r.name || '—'}</span><b>{fmt(r.n)}</b></li>)}
              </ol>
            )}
            {top?.me && <p className="gar-muted">{t.rank}: <b>#{top.me.rank}</b> · {fmt(top.me.n)}</p>}
            <button type="button" className="gar-btn" onClick={() => setScreen('home')}>{t.close}</button>
          </div>
        )}

        {screen === 'ch' && (
          <div className="gar-panel gar-ch">
            <h3>⚔️ {t.chTitle}</h3>
            {!room ? <p className="gar-muted">{t.noRoom}</p> : !chActive && (!ch || ch.status !== 'done') ? (
              <>
                <p className="gar-muted">{t.waiting.replace('…', '')}</p>
                <div className="gar-grid2">
                  <button type="button" className="gar-btn gar-primary" disabled={busy || me?.modes?.duel === false} onClick={() => chDo('create', { mode: 'duel' })}>{t.duel}</button>
                  <button type="button" className="gar-btn gar-primary" disabled={busy || me?.modes?.room === false} onClick={() => chDo('create', { mode: 'room' })}>{t.roomCh}</button>
                </div>
              </>
            ) : (
              <>
                <p className="gar-chhead">{ch.mode === 'duel' ? t.duel : t.roomCh} · {t.host}: <b>{ch.hostName}</b> · {ch.players.length}/{ch.max}</p>
                <p className="gar-chstate">{ch.status === 'lobby' ? t.waiting : ch.status === 'live' ? '🔴 ' + t.live : '🏁 ' + t.done}</p>
                <ol className="gar-list">
                  {[...ch.players].sort((a, b) => (b.score ?? -1) - (a.score ?? -1)).map((p, i) => (
                    <li key={p.u} className={p.u === myId ? 'me' : ''}>
                      <i>{ch.status === 'lobby' ? '•' : p.done ? (p.rank || i + 1) : '…'}</i>
                      <span>{p.name}{p.u === ch.winner ? ' 👑' : ''}</span>
                      <b>{p.done ? fmt(p.score) : ch.status === 'live' ? t.playing : ''}</b>
                    </li>
                  ))}
                </ol>
                {ch.status === 'lobby' && (
                  <div className="gar-grid2">
                    {!inCh && <button type="button" className="gar-btn gar-primary" disabled={busy || ch.players.length >= ch.max} onClick={() => chDo('join')}>{t.join}</button>}
                    {inCh && ch.host === myId && <button type="button" className="gar-btn gar-primary" disabled={busy || ch.players.length < 2} onClick={() => chDo('start')} title={ch.players.length < 2 ? t.need2 : ''}>{t.start}</button>}
                    {inCh && <button type="button" className="gar-btn" disabled={busy} onClick={() => chDo('leave')}>{ch.host === myId ? t.cancel : t.leave}</button>}
                  </div>
                )}
                {ch.status === 'lobby' && ch.host === myId && ch.players.length < 2 && <small className="gar-muted">{t.need2}</small>}
                {ch.status === 'live' && !inCh && <small className="gar-muted">{t.spectate}</small>}
                {ch.status === 'done' && (
                  <button type="button" className="gar-btn gar-primary" disabled={busy} onClick={() => chDo('create', { mode: ch.mode })}>{t.create}</button>
                )}
              </>
            )}
            {msg && <p className="gar-msg" role="alert">{msg}</p>}
            <button type="button" className="gar-btn" onClick={() => { setMsg(''); setScreen('home') }}>{t.close}</button>
          </div>
        )}

        {screen === 'result' && result && (
          <div className="gar-panel gar-result">
            <img className="gar-trophy" src={base + 'games/golden-archer/trophy.webp'} alt="" />
            <p className="gar-muted">{t.final}</p>
            <div className="gar-big">{fmt(result.score)}</div>
            {result.newBest && <p className="gar-new">{t.newBest}</p>}
            {result.rank > 0 && <p className="gar-new">{t.yourRank}: #{result.rank}</p>}
            <div className="gar-stats">
              <span><b>{fmt(result.best)}</b>{t.best}</span>
              <span><b>{result.acc}%</b>{t.acc}</span>
              <span><b>{result.hits}/{result.shots}</b>{t.hits}</span>
              <span><b>{result.bulls}</b>{t.bulls}</span>
              <span><b>×{result.maxCombo}</b>{t.combo}</span>
            </div>
            {result.newAch && (
              <div className="gar-ach">{ACH.filter((a) => result.newAch.includes(a.k)).map((a) => <span key={a.k} className="on new">🏅 {a.en}</span>)}</div>
            )}
            <div className="gar-grid2">
              <button type="button" className="gar-btn gar-primary" disabled={busy} onClick={() => (result.rank ? setScreen('ch') : playSolo())}>{result.rank ? '⚔️ ' + t.chTitle : '↻ ' + t.again}</button>
              <button type="button" className="gar-btn" onClick={() => setScreen('ch')}>⚔️ {t.friends}</button>
            </div>
            <button type="button" className="gar-link" onClick={back}>‹ {t.back}</button>
          </div>
        )}

        {pending && (
          <div className="gar-panel gar-pending" role="status">
            <p>{pending.state === 'sending' ? t.sending : pending.msg}</p>
            {pending.state === 'error' && !pending.fatal && <button type="button" className="gar-btn gar-primary" onClick={() => submit(pending.rid, pending.shots)}>{t.retry}</button>}
            {pending.state === 'error' && pending.fatal && <button type="button" className="gar-btn" onClick={() => { setPending(null); setScreen('home') }}>{t.close}</button>}
          </div>
        )}

        {sndOpen && (
          <div className="gar-panel gar-snd" role="dialog" aria-label={t.sound}>
            <label><input type="checkbox" checked={snd.mute} onChange={(e) => setSnd((s) => ({ ...s, mute: e.target.checked }))} /> {t.mute}</label>
            <label>{t.vol}<input type="range" min="0" max="1" step="0.05" value={snd.vol} onChange={(e) => setSnd((s) => ({ ...s, vol: Number(e.target.value) }))} /></label>
            <label><input type="checkbox" checked={low} onChange={(e) => setLow(e.target.checked)} /> {t.low}</label>
            <button type="button" className="gar-btn" onClick={() => { setSndOpen(false); sound('target_hit') }}>{t.close}</button>
          </div>
        )}
      </div>
    </div>
  )
}
