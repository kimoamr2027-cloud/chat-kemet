// 🚀 صاروخ المجرة (GAME 007) — لعبة ترفيهية بنقاط مجانية (Galaxy Points) ومفيش فيها أي كوينز
// كل الحسبة على السيرفر (/api/kemet/rocket/*). الرسم والأصوات من public/games/rocket-galaxy/engine.js
// (نفس الملف اللي بتستخدمه المعاينة المستقلة). الأصوات مش متوصلة بالمايك ومش بتأثر على صوت الغرفة
import { useCallback, useEffect, useRef, useState } from 'react'
import { pb } from '../../../pb/client.js'
import './rocket.css'

const T = {
  ar: {
    title: 'صاروخ المجرة', round: 'جولة', pts: 'نقاط المجرة', help: 'إزاي بتلعب', hist: 'آخر النتايج', top: 'الأفضل', sound: 'الصوت والأداء',
    join: 'شارك في الجولة', start: 'ابدأ جولة جديدة', joined: 'إنت مشارك ✓', leave: 'انسحاب', back: 'عودة آمنة', watching: 'بتتفرج — شارك في الجولة الجاية',
    wait: 'مستنيين حد يبدأ الجولة', count: 'الإطلاق بعد', fly: 'الصاروخ في الرحلة', done: 'الرحلة خلصت عند', next: 'الجولة الجاية بعد',
    auto: 'عودة تلقائية عند', autoOff: 'من غير عودة تلقائية', you: 'إنت', backAt: 'رجعت عند', got: 'نقطة', crashed: 'رحلة غير مكتملة 💥', noPlay: 'ماشاركتش الجولة دي',
    players: 'المشاركين', none: 'لسه محدش شارك', today: 'النهارده', best: 'أحسن مؤشر', solo: 'لوحدك', roomMode: 'جولة الغرفة',
    day: 'اليوم', week: 'الأسبوع', month: 'الشهر', all: 'الكل', close: 'تمام', mute: 'كتم صوت اللعبة', vol: 'مستوى الصوت', low: 'وضع الأداء الخفيف (للموبايلات الضعيفة)',
    guest: 'سجّل حسابك الأول علشان تلعب', err: 'حصلت مشكلة، جرب تاني', offline: 'النت فاصل — بنحاول نوصل تاني…', rank: 'ترتيبك',
    howText: [
      'كل جولة: عد تنازلي ١٠ ثواني تقدر تشارك فيه ← الصاروخ ينطلق والمشاركة تقفل ← المؤشر يبدأ من 1.00x ويطلع.',
      'دوس «عودة آمنة» قبل ما الرحلة تخلص علشان تسجّل نتيجتك. لو الرحلة خلصت قبل ما ترجع، الجولة بتتسجل رحلة غير مكتملة (صفر نقاط).',
      'تقدر تحدد «عودة تلقائية» عند رقم معين، والسيرفر بيرجّعك لوحده لو الصاروخ وصله.',
      'المشاركة مجانية تماماً. «نقاط المجرة» للترفيه والترتيب بس: مش بتتشحن ولا بتتباع ولا بتتحول ولا بتتسحب، ومالهاش أي قيمة.',
      'نهاية كل رحلة بتتحدد على السيرفر بعشوائية آمنة قبل الإطلاق، ومحدش (ولا الإدارة) يقدر يغيرها.',
      'المراحل اللي بتشوفها (القمر، المريخ، الثقب الأسود…) زينة بس ومالهاش أي تأثير على النتيجة.',
    ],
    odds: 'فرصة الصاروخ يوصل للمؤشر', pointsRule: (p, c) => `النقاط = المؤشر اللي رجعت عنده × ${p} (أقصى حاجة ${c} نقطة في اليوم)`,
  },
  en: {
    title: 'Rocket Galaxy', round: 'Round', pts: 'Galaxy Points', help: 'How to play', hist: 'Last results', top: 'Top', sound: 'Sound & performance',
    join: 'Join round', start: 'Start a new round', joined: 'You joined ✓', leave: 'Leave', back: 'Safe return', watching: 'Watching — join the next round',
    wait: 'Waiting for someone to start', count: 'Launch in', fly: 'Rocket in flight', done: 'Flight ended at', next: 'Next round in',
    auto: 'Auto return at', autoOff: 'No auto return', you: 'You', backAt: 'Returned at', got: 'pts', crashed: 'Incomplete flight 💥', noPlay: 'You didn’t join this round',
    players: 'Players', none: 'No players yet', today: 'Today', best: 'Best', solo: 'Solo', roomMode: 'Room round',
    day: 'Day', week: 'Week', month: 'Month', all: 'All', close: 'OK', mute: 'Mute game sound', vol: 'Volume', low: 'Low performance mode (weak phones)',
    guest: 'Sign up first to play', err: 'Something went wrong', offline: 'Offline — reconnecting…', rank: 'Your rank',
    howText: [
      'Each round: a 10s countdown where you can join → launch (joining closes) → the multiplier rises from 1.00x.',
      'Tap “Safe return” before the flight ends to record your result. If the flight ends first, the round counts as an incomplete flight (0 points).',
      'You can set an auto return value; the server returns you automatically if the rocket reaches it.',
      'Playing is free. Galaxy Points are for fun and rankings only: not purchasable, sellable, transferable or withdrawable, with no value.',
      'Each flight’s end point is drawn on the server with secure randomness before launch; nobody (not even admins) can change it.',
      'The stages you see (Moon, Mars, black hole…) are visual only and never affect the result.',
    ],
    odds: 'Chance to reach multiplier', pointsRule: (p, c) => `Points = return multiplier × ${p} (max ${c} points per day)`,
  },
}
const fmtX = (x) => (Number(x) || 1).toFixed(2) + 'x'
const fmt = (n) => Number(n || 0).toLocaleString('en-US')
const SKEY = 'kemet-rocket-prefs'
const loadPrefs = () => { try { const v = JSON.parse(localStorage.getItem(SKEY) || '{}'); return { vol: v.vol >= 0 && v.vol <= 1 ? v.vol : 0.5, mute: !!v.mute, low: !!v.low, autoOn: !!v.autoOn, auto: v.auto >= 1.01 ? v.auto : 2 } } catch (_) { return { vol: 0.5, mute: false, low: false, autoOn: false, auto: 2 } } }

export default function RocketGalaxy({ ctx }) {
  const { room = '', lang = 'ar', reportError, active = true } = ctx || {}
  const base = (ctx && ctx.base) || import.meta.env.BASE_URL
  const t = T[lang] || T.ar
  const A = base + 'games/rocket-galaxy/'
  const guest = !!pb.authStore.record?.guest
  const [s, setS] = useState(null)
  const [me, setMe] = useState(null)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [prefs, setPrefs] = useState(loadPrefs)
  const [modal, setModal] = useState('') // help | hist | top | sound
  const [topP, setTopP] = useState('day')
  const [topD, setTopD] = useState(null)
  const [offline, setOffline] = useState(false)
  const [, setTick] = useState(0)
  const [stageName, setStageName] = useState('')
  const panelRef = useRef(null), canvasRef = useRef(null), sceneRef = useRef(null), sfxRef = useRef(null), engRef = useRef(null)
  const off = useRef(0), sRef = useRef(null), prev = useRef({ phase: '', k: 0, cnt: -1 }), pend = useRef(false)
  sRef.current = s

  // الساعة متزامنة مع السيرفر
  const sNow = () => Date.now() + off.current
  const curMult = (st = sRef.current) => (st && st.phase === 'fly' ? Math.max(1, Math.floor(100 * Math.exp(st.r * (sNow() - st.launchAt))) / 100) : 1)

  const load = useCallback(async () => {
    if (pend.current) return
    pend.current = true
    const t0 = Date.now()
    try {
      const r = await pb.send('/api/kemet/rocket/state' + (room ? '?room=' + room : ''), { requestKey: null })
      const rtt = Date.now() - t0
      off.current = r.now - (t0 + rtt / 2)
      setS(r); if (r.me) setMe(r.me); setOffline(false)
    } catch (e) { if (!e?.status) setOffline(true); else { setMsg(e?.response?.message || t.err); reportError?.(e) } } finally { pend.current = false }
  }, [room]) // eslint-disable-line react-hooks/exhaustive-deps

  // تحميل المحرك (ملف مستقل في public) + الرسم
  useEffect(() => {
    let dead = false
    const url = new URL(A + 'engine.js?v=1', window.location.href).href
    import(/* @vite-ignore */ url).then((E) => {
      if (dead || !canvasRef.current) return
      engRef.current = E
      sfxRef.current = E.createSfx()
      sfxRef.current.set(prefs.vol, prefs.mute)
      sceneRef.current = E.createScene(canvasRef.current, {
        base: A, low: prefs.low,
        getView: () => {
          const st = sRef.current
          if (!st) return { phase: 'wait', m: 1, inset: (panelRef.current?.offsetHeight || 0) + 10 }
          return { phase: st.phase, flyMs: sNow() - st.launchAt, m: curMult(st), crash: st.crash, countLeft: st.launchAt - sNow(), out: st.mine?.out || 0, inset: (panelRef.current?.offsetHeight || 0) + 10 }
        },
        onStage: (i) => { setStageName(E.STAGES[i][lang === 'en' ? 'en' : 'ar']); if (i === 5) sfxRef.current?.meteor(); else sfxRef.current?.warp() },
      })
    }).catch((e) => { setMsg(t.err); reportError?.(e) })
    return () => { dead = true; sceneRef.current?.destroy(); sfxRef.current?.close(); sceneRef.current = null; sfxRef.current = null }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { try { localStorage.setItem(SKEY, JSON.stringify(prefs)) } catch (_) { /* */ } sfxRef.current?.set(prefs.vol, prefs.mute); sceneRef.current?.setLow(prefs.low) }, [prefs])

  // التحديث: كل ٧٠٠ms وقت العد والرحلة، وكل ثانيتين غير كده. بيقف لما اللعبة متصغرة
  useEffect(() => {
    load()
    let iv = null
    const loop = () => {
      const st = sRef.current, fast = st && (st.phase === 'count' || st.phase === 'fly')
      iv = setTimeout(() => { if (active !== false && !document.hidden) load(); loop() }, fast ? 700 : 2000)
    }
    loop()
    const onOnline = () => load()
    window.addEventListener('online', onOnline)
    return () => { clearTimeout(iv); window.removeEventListener('online', onOnline) }
  }, [load, active])
  // عداد الشاشة (المؤشر والعد) — ٢٠ مرة في الثانية
  useEffect(() => { const iv = setInterval(() => setTick((x) => x + 1), 50); return () => clearInterval(iv) }, [])

  // أصوات حسب المرحلة
  const phase = s?.phase || 'wait'
  const m = curMult()
  const countLeft = s && phase === 'count' ? Math.max(0, s.launchAt - sNow()) : 0
  const cntSec = Math.ceil(countLeft / 1000)
  useEffect(() => {
    const p = prev.current, sfx = sfxRef.current
    if (!s) return
    if (phase === 'count' && cntSec !== p.cnt && cntSec <= 5 && cntSec > 0) sfx?.tick(cntSec === 1)
    if (phase === 'count' && cntSec === 2 && p.cnt !== 2) sfx?.ignite()
    if (phase !== p.phase) {
      if (phase === 'fly') { sfx?.launch(); setStageName('') }
      if (phase === 'done' && p.phase === 'fly') sfx?.boom()
      if (phase === 'done' && s.mine?.out > 0) setTimeout(() => { sfxRef.current?.win(); sceneRef.current?.burst() }, 600)
    }
    sfx?.engine(phase === 'fly', m)
    prev.current = { phase, k: s.k, cnt: cntSec }
  })

  const act = async (action, extra = {}) => {
    if (busy) return
    setBusy(true); setMsg('')
    try {
      const r = await pb.send('/api/kemet/rocket/act', { method: 'POST', body: { action, room, ...extra }, requestKey: null })
      setS((x) => ({ ...(x || {}), ...r })); if (r.me) setMe(r.me)
      if (action === 'cashout') sfxRef.current?.back()
    } catch (e) { setMsg(e?.response?.message || t.err); load() } finally { setBusy(false) }
  }
  const join = () => act('join', { auto: prefs.autoOn ? prefs.auto : 0 })
  // تعديل العودة التلقائية وقت العد (لو أنا مشارك) بيتبعت للسيرفر
  const setAuto = (patch) => {
    const n = { ...prefs, ...patch }
    setPrefs(n)
    if (s?.mine && phase === 'count') act('join', { auto: n.autoOn ? n.auto : 0 })
  }
  useEffect(() => {
    if (modal !== 'top') return
    pb.send('/api/kemet/rocket/top?p=' + topP, { requestKey: null }).then(setTopD).catch(() => setTopD({ list: [], me: null }))
  }, [modal, topP])

  const mine = s?.mine
  const myOut = mine?.out || 0
  const autoHit = myOut > 0 && phase === 'fly' && mine.auto && myOut === mine.auto
  const resultX = phase === 'done' ? s.crash : 0
  const players = s?.players || []

  return (
    <div className="rg-root" dir={lang === 'en' ? 'ltr' : 'rtl'}>
      <canvas ref={canvasRef} className="rg-canvas" aria-hidden="true" />
      <div className="rg-top">
        <b className="rg-name">{t.title}</b>
        {s?.k > 0 && <span className="rg-chip">#{s.k}</span>}
        <span className="rg-chip">{s?.solo ? t.solo : t.roomMode}</span>
        <span className="rg-sp" />
        <span className="rg-pts" title={t.pts}><img src={A + 'coin.webp'} alt="" />{fmt(me?.total)}</span>
        <button type="button" className="rg-ib" onClick={() => setModal('help')} aria-label={t.help}>?</button>
        <button type="button" className="rg-ib" onClick={() => setModal('hist')} aria-label={t.hist}>🕘</button>
        <button type="button" className="rg-ib" onClick={() => setModal('top')} aria-label={t.top}>🏆</button>
        <button type="button" className="rg-ib" onClick={() => setModal('sound')} aria-label={t.sound}>{prefs.mute ? '🔇' : '🔊'}</button>
      </div>

      {(phase === 'fly' || phase === 'done') && (() => {
        const base = Math.max(1, Math.floor((phase === 'fly' ? m : resultX) * 5) / 5)
        return <div className="rg-scale" aria-hidden="true">{[4, 3, 2, 1, 0].map((i) => <span key={i}>{fmtX(Math.round((base + i * 0.2) * 10) / 10)}</span>)}</div>
      })()}
      {players.length > 0 && (phase === 'fly' || phase === 'done') && (
        <div className="rg-side" aria-hidden="true">{players.slice(0, 5).map((p) => <span key={p.u} className={p.out ? 'ok' : phase === 'done' ? 'bad' : ''}>{p.me ? t.you : p.name}{p.out ? ' ' + fmtX(p.out) : ''}</span>)}</div>
      )}
      <div className="rg-mid">
        {phase === 'wait' && <div className="rg-status">{t.wait}</div>}
        {phase === 'count' && <><div className="rg-status">{t.count}</div><div className="rg-count" key={cntSec}>{cntSec}</div></>}
        {phase === 'fly' && <div className="rg-moon" style={{ backgroundImage: `url(${A}moon.webp)` }}><div className={`rg-mult ${myOut ? 'safe' : ''}`}>{fmtX(m)}</div><div className="rg-status">{stageName || t.fly}</div></div>}
        {phase === 'done' && <div className="rg-moon" style={{ backgroundImage: `url(${A}moon.webp)` }}><div className="rg-mult boom">{fmtX(resultX)}</div><div className="rg-status">{t.done} {fmtX(resultX)} · {t.next} {Math.max(0, Math.ceil((s.endAt + (s.wait || 6) * 1000 - sNow()) / 1000))}</div></div>}
        {myOut > 0 && (phase === 'fly' || phase === 'done') && (
          <div className="rg-safe"><img src={A + 'trophy.webp'} alt="" /><span>{t.backAt} <b>{fmtX(myOut)}</b>{autoHit ? ' (auto)' : ''} · +{fmt(mine.pts || Math.round(myOut * (s.per || 10)))} {t.got}</span></div>
        )}
        {phase === 'done' && mine && !myOut && <div className="rg-fail">{t.crashed}</div>}
      </div>

      <div className="rg-panel" ref={panelRef} style={{ backgroundImage: `url(${A}panel.webp)` }}>
        <div className="rg-actions">
          {(phase === 'wait' || phase === 'count') && !mine && (
            <button type="button" className="rg-btn green" style={{ backgroundImage: `url(${A}btn_green.webp)` }} disabled={busy || guest} onClick={join}>{phase === 'wait' ? t.start : t.join}</button>
          )}
          {phase === 'count' && mine && (
            <button type="button" className="rg-btn blue" style={{ backgroundImage: `url(${A}btn_blue.webp)` }} disabled={busy} onClick={() => act('leave')}>{t.joined} · {t.leave}</button>
          )}
          {phase === 'fly' && mine && !myOut && (
            <button type="button" className="rg-btn blue big" style={{ backgroundImage: `url(${A}btn_blue.webp)` }} disabled={busy} onClick={() => act('cashout')}>{t.back} · {fmtX(m)}</button>
          )}
          {((phase === 'fly' || phase === 'done') && !mine) && <div className="rg-note rg-wait"><span aria-hidden="true">⏳</span>{t.watching}</div>}
        </div>
        <div className="rg-auto">
          <label><input type="checkbox" checked={prefs.autoOn} disabled={phase === 'fly'} onChange={(e) => setAuto({ autoOn: e.target.checked })} /> {prefs.autoOn ? t.auto : t.autoOff}</label>
          {prefs.autoOn && (
            <span className="rg-step">
              <button type="button" disabled={phase === 'fly'} onClick={() => setAuto({ auto: Math.max(1.1, Math.round((prefs.auto - (prefs.auto > 5 ? 1 : 0.1)) * 10) / 10) })}>−</button>
              <b>{fmtX(prefs.auto)}</b>
              <button type="button" disabled={phase === 'fly'} onClick={() => setAuto({ auto: Math.min(100, Math.round((prefs.auto + (prefs.auto >= 5 ? 1 : 0.1)) * 10) / 10) })}>+</button>
            </span>
          )}
        </div>
        <div className="rg-hist">{(s?.hist || []).map((h) => <span key={h.k} className={h.x >= 10 ? 'g' : h.x >= 2 ? 'b' : 'r'}>{fmtX(h.x)}</span>)}</div>
        <div className="rg-mine">
          <span>{t.today}: <b>{fmt(me?.today)}</b></span>
          <span>{t.best}: <b>{me?.best ? fmtX(me.best) : '—'}</b></span>
          {phase === 'done' && !mine && <span>{t.noPlay}</span>}
        </div>
        <div className="rg-players">
          <small>{t.players} ({players.length})</small>
          {players.length ? players.map((p) => (
            <span key={p.u} className={`${p.out ? 'ok' : phase === 'done' ? 'bad' : ''} ${p.me ? 'me' : ''}`}>{p.me ? t.you : p.name}{p.out ? ' · ' + fmtX(p.out) : phase === 'done' ? ' · 💥' : ''}</span>
          )) : <em>{t.none}</em>}
        </div>
      </div>

      {offline && <div className="rg-toast">{t.offline}</div>}
      {msg && <div className="rg-toast" role="alert" onClick={() => setMsg('')}>{msg}</div>}
      {guest && <div className="rg-toast soft">{t.guest}</div>}

      {modal && (
        <div className="rg-modal" role="dialog" onClick={(e) => { if (e.target === e.currentTarget) setModal('') }}>
          <div>
            {modal === 'help' && <>
              <b>{t.help}</b>
              <ol>{t.howText.map((x, i) => <li key={i}>{x}</li>)}</ol>
              <p className="rg-sub">{t.odds}:</p>
              <div className="rg-odds">{[1.5, 2, 3, 5, 10, 50, 100].map((x) => <span key={x}>{fmtX(x)} <b>{(97 / x).toFixed(x >= 50 ? 2 : 1)}٪</b></span>)}</div>
              <p className="rg-sub">{t.pointsRule(s?.per || 10, fmt(s?.cap || 5000))}</p>
            </>}
            {modal === 'hist' && <>
              <b>{t.hist}</b>
              <div className="rg-hist big">{(s?.hist || []).map((h) => <span key={h.k} className={h.x >= 10 ? 'g' : h.x >= 2 ? 'b' : 'r'}>#{h.k} {fmtX(h.x)}</span>)}</div>
            </>}
            {modal === 'top' && <>
              <b>{t.top}</b>
              <div className="rg-tabs">{['day', 'week', 'month', 'all'].map((p) => <button type="button" key={p} className={topP === p ? 'on' : ''} onClick={() => { setTopD(null); setTopP(p) }}>{t[p]}</button>)}</div>
              {!topD ? <p className="rg-sub">…</p> : topD.list.length ? <ol className="rg-lb">{topD.list.map((r, i) => <li key={r.uid}><i>{i + 1}</i><span>{r.name}</span><b>{fmt(r.n)}</b></li>)}</ol> : <p className="rg-sub">{t.none}</p>}
              {topD?.me && <p className="rg-sub">{t.rank}: #{topD.me.rank} · {fmt(topD.me.n)}</p>}
            </>}
            {modal === 'sound' && <>
              <b>{t.sound}</b>
              <label className="rg-chk"><input type="checkbox" checked={prefs.mute} onChange={(e) => setPrefs((x) => ({ ...x, mute: e.target.checked }))} /> {t.mute}</label>
              <label>{t.vol}<input type="range" min="0" max="1" step="0.05" value={prefs.vol} onChange={(e) => setPrefs((x) => ({ ...x, vol: Number(e.target.value) }))} /></label>
              <label className="rg-chk"><input type="checkbox" checked={prefs.low} onChange={(e) => setPrefs((x) => ({ ...x, low: e.target.checked }))} /> {t.low}</label>
            </>}
            <button type="button" className="rg-btn green" style={{ backgroundImage: `url(${A}btn_green.webp)` }} onClick={() => setModal('')}>{t.close}</button>
          </div>
        </div>
      )}
    </div>
  )
}
