// 🐧 ICE BATTLE — الواجهة: البداية، اختيار اللون، اللوبي والدعوات، العداد، النتيجة، الترتيب، والصوت
// اللعبة مجانية خالص: نقاط للتسلية بس، مفيش كوينز ولا رهان ولا مشتريات
// الأونلاين: السيرفر هو الحكم (بيشغّل الماتش)، والجهاز بيبعت الاتجاه بس ~١٠ مرات في الثانية
import { useCallback, useEffect, useRef, useState } from 'react'
import { pb } from '../../../pb/client.js'
import { useUser } from '../../../dm.js'
import { Avatar } from '../../../components/ui.jsx'
import { createIce } from './scene.js'
import { createAudio, loadSound, saveSound } from './audio.js'
import './ice-battle.css'

const T = {
  ar: {
    title: 'معركة الجليد', solo: 'العب ضد البوتات', online: 'معركة أونلاين', top: 'الترتيب', how: 'طريقة اللعب', sound: 'الصوت', back: 'رجوع لمركز الألعاب',
    total: 'نقاطك', week: 'الأسبوع', wins: 'انتصارات', played: 'ماتشات', elims: 'إقصاءات', streak: 'ورا بعض',
    loading: 'بنحمّل اللعبة…', err: 'حصلت مشكلة، جرب تاني', guest: 'سجّل حسابك الأول علشان تلعب', pick: 'اختار البطريق بتاعك', go: 'يلا!',
    time: 'الوقت', alive: 'فاضلين', ot: 'وقت إضافي!', out: 'وقعت في المية 💦', spect: 'بتتفرج دلوقتي', skip: 'شوف النتيجة', paused: 'متوقفة — هتكمّل لما ترجع',
    win: 'كسبت! 🏆', lose: 'خسرت المرة دي', draw: 'تعادل', rank: 'المركز', pts: 'نقطة', again: 'العب تاني', rematch: 'ماتش تاني', voted: 'مستنيين الباقيين…', sending: 'بنسجّل النتيجة…',
    lobby: 'الماتش', create: 'اعمل ماتش', priv: 'ماتش خاص (بالدعوة بس)', fill: 'كمّل الأماكن الفاضية بالبوتات', join: 'انضم', leave: 'اخرج', ready: 'جاهز', notReady: 'مش جاهز', start: 'ابدأ الماتش', cancel: 'إلغاء',
    host: 'صاحب الماتش', empty: 'مكان فاضي', bot: 'بوت', invite: 'ادعي', invited: 'اتدعى', declined: 'رفض', onMic: 'اللي على المايك', noMic: 'مفيش حد على المايك دلوقتي',
    invCard: 'دعاك لمعركة الجليد', accept: 'قبول', decline: 'رفض', watch: 'اتفرج', live: 'الماتش شغال', noRoom: 'الأونلاين من جوه الروم بس', color: 'اللون', need: 'لازم لاعبين على الأقل، أو شغّل البوتات',
    weekTop: 'الأسبوع', allTop: 'كل الأوقات', you: 'إنت', empty2: 'لسه محدش لعب', mute: 'كتم', vol: 'مستوى الصوت', low: 'مؤثرات خفيفة + ٣٠ فريم (للموبايلات الضعيفة)', close: 'تمام',
    ach: 'الإنجازات', free: 'اللعبة مجانية: النقاط والإنجازات للتسلية بس، مابتتباعش ولا بتتحول لكوينز أو هدايا',
    howText: ['حرّك البطريق بالجويستيك (شمال تحت) أو الأسهم/WASD.', 'زرار الاندفاع (يمين تحت) أو المسافة: زقة قوية، وليها وقت تستنّاه.', 'زق الباقيين برّه الجزيرة. آخر بطريق فاضل هو اللي بيكسب.', 'الجليد بيزحلق! والجزيرة بتصغر مع الوقت (الشقوق الحمرا بتحذرك قبلها).', 'القدرات: ⚡ سرعة ٥ ثواني · 🛡 درع ٤ ثواني · ⏫ اندفاع قوي مرة واحدة.', 'الماتش دقيقة. لو فضل أكتر من واحد: وقت إضافي ١٠ ثواني، وبعدها تعادل.'],
    ptsText: 'النقاط: فوز أونلاين ١٠ · تعادل ٤ · كل إقصاء ٢ · فوز على البوتات ٣ · كل ماتش ١',
  },
  en: {
    title: 'Ice Battle', solo: 'Play vs AI', online: 'Online battle', top: 'Leaderboard', how: 'How to play', sound: 'Sound', back: 'Back to Game Center',
    total: 'Points', week: 'Week', wins: 'Wins', played: 'Matches', elims: 'Eliminations', streak: 'Streak',
    loading: 'Loading game…', err: 'Something went wrong, try again', guest: 'Sign up first to play', pick: 'Pick your penguin', go: 'GO!',
    time: 'Time', alive: 'Alive', ot: 'Overtime!', out: 'You fell in the water 💦', spect: 'Spectating', skip: 'See results', paused: 'Paused — resumes when you come back',
    win: 'You win! 🏆', lose: 'Not this time', draw: 'Draw', rank: 'Rank', pts: 'pts', again: 'Play again', rematch: 'Rematch', voted: 'Waiting for others…', sending: 'Saving result…',
    lobby: 'Match', create: 'Create match', priv: 'Private match (invite only)', fill: 'Fill empty seats with AI', join: 'Join', leave: 'Leave', ready: 'Ready', notReady: 'Not ready', start: 'Start match', cancel: 'Cancel',
    host: 'Host', empty: 'Empty seat', bot: 'AI', invite: 'Invite', invited: 'Invited', declined: 'Declined', onMic: 'On mic', noMic: 'Nobody is on the mic right now',
    invCard: 'invited you to Ice Battle', accept: 'Accept', decline: 'Decline', watch: 'Watch', live: 'Match in progress', noRoom: 'Online works inside a room only', color: 'Color', need: 'Needs 2 players, or turn on AI fill',
    weekTop: 'Week', allTop: 'All time', you: 'You', empty2: 'No scores yet', mute: 'Mute', vol: 'Volume', low: 'Low effects + 30 FPS (slower phones)', close: 'OK',
    ach: 'Achievements', free: 'Free game: points and achievements are for fun only — never sold, transferred or exchanged for coins or gifts',
    howText: ['Move with the joystick (bottom left) or arrows/WASD.', 'Dash button (bottom right) or Space: a strong push with a cooldown.', 'Push everyone off the island. Last penguin standing wins.', 'Ice is slippery! The island shrinks over time (red cracks warn you first).', 'Power-ups: ⚡ speed 5s · 🛡 shield 4s · ⏫ one power dash.', '60-second match. If more than one survives: 10s overtime, then a draw.'],
    ptsText: 'Points: online win 10 · draw 4 · each elimination 2 · win vs AI 3 · each match 1',
  },
}
const ACH = [
  { k: 'F', en: 'First Win', ar: 'أول فوز' },
  { k: 'E', en: 'First Knockout', ar: 'أول إقصاء' },
  { k: 'T', en: 'Triple Knockout', ar: '٣ إقصاءات في ماتش' },
  { k: 'S', en: 'Win Streak', ar: '٣ انتصارات ورا بعض' },
  { k: 'C', en: 'Ice Champion', ar: '١٠ انتصارات أونلاين' },
]
const PENG = ['penguin_yellow', 'penguin_green', 'penguin_red', 'penguin_blue']
const CNAME = { ar: ['أصفر', 'أخضر', 'أحمر', 'أزرق'], en: ['Yellow', 'Green', 'Red', 'Blue'] }
const LOW = 'kemet-ice-low', COLOR = 'kemet-ice-color'
const fmt = (n) => Number(n || 0).toLocaleString('en-US')
const errMsg = (e, t) => e?.response?.message || t.err
const api = (path, body, signal) => pb.send('/api/kemet/ice/' + path, body ? { method: 'POST', body, requestKey: null, signal } : { requestKey: null, signal })
// طلب الماتش ليه مهلة ٣ ثواني: لو النت قطع والطلب علّق، مانفضلش مستنيينه للأبد
function poll(body) {
  const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 3000)
  return api('in', body, ac.signal).finally(() => clearTimeout(tm))
}

function Who({ uid, name, size = 34 }) {
  const u = useUser(uid)
  const n = u?.name || name || '؟'
  return <Avatar text={n.charAt(0)} size={size} round src={u?.avatar} />
}

export default function IceBattle({ ctx }) {
  const { room = '', lang = 'ar', active = true, reportError, base = import.meta.env.BASE_URL } = ctx || {}
  const t = T[lang] || T.ar
  const img = (k) => base + 'games/ice-battle/' + k + '.webp'
  const box = useRef(null), h = useRef(null), audio = useRef(null)
  const [ready, setReady] = useState(false)
  const [screen, setScreen] = useState(ctx.openLobby ? 'lobby' : 'home') // home | pick | lobby | play | result | top | how
  const [me, setMe] = useState(null)
  const [hud, setHud] = useState(null)
  const [count, setCount] = useState(null)
  const [result, setResult] = useState(null)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [snd, setSnd] = useState(loadSound)
  const [sndOpen, setSndOpen] = useState(false)
  const [low, setLow] = useState(() => { try { return localStorage.getItem(LOW) === '1' } catch (_) { return false } })
  const [color, setColor] = useState(() => { try { return Math.max(0, Math.min(3, Number(localStorage.getItem(COLOR)) || 0)) } catch (_) { return 0 } })
  const [top, setTop] = useState(null), [topP, setTopP] = useState('week')
  const [lb, setLb] = useState(null), [members, setMembers] = useState([])
  const [out, setOut] = useState(false)
  const [mode, setMode] = useState('') // solo | online
  const soloRef = useRef(null) // { rid, log, sent }
  const matchRef = useRef('') // id الماتش الأونلاين اللي شغال
  const offRef = useRef(0)
  const myId = pb.authStore.record?.id
  const guest = pb.authStore.record?.guest
  const myName = pb.authStore.record?.name || ''

  const sound = useCallback((n) => audio.current?.play(n), [])
  const loadMe = useCallback(() => api('me').then((r) => { setMe(r); offRef.current = r.now - Date.now() }).catch(() => {}), [])

  // ===== الفردي: تسجيل النتيجة (السيرفر بيعيد الجولة من الأوامر) =====
  const submitSolo = useCallback(async () => {
    const s = soloRef.current
    if (!s || s.sent) return
    s.sent = true
    setResult({ sending: true }); setScreen('result')
    try {
      const r = await api('solo/finish', { rid: s.rid, log: s.log })
      setResult({ mode: 'solo', res: r.res.map((x) => ({ ...x, name: x.id === 0 ? myName : '🤖 AI' })), win: r.win, me: r.me, pts: r.pts, newAch: r.newAch })
      if (r.me?.win) sound('victory')
      loadMe()
    } catch (e) { setResult({ error: errMsg(e, t) }) }
    h.current?.stop(); setMode('')
  }, [loadMe, myName, sound, t])

  // ===== المشهد =====
  useEffect(() => {
    audio.current = createAudio(loadSound())
    let handle
    try {
      handle = createIce(box.current, {
        base, low, fps30: low, myName, youLabel: lang === 'en' ? 'YOU' : 'إنت',
        onReady: () => setReady(true),
        onError: (e) => reportError?.(e),
        onStats: (s) => setHud(s),
        sound: (n) => audio.current?.play(n),
        vibrate: (ms) => { try { navigator.vibrate?.(ms) } catch (_) { /* */ } },
        onOut: ({ log }) => { if (soloRef.current) soloRef.current.log = log; setOut(true) },
        onOvertime: () => setMsg('ot'),
        onEnd: ({ log, mode: m }) => {
          if (m === 'solo') { if (soloRef.current) soloRef.current.log = log; submitSolo() }
        },
      })
      h.current = handle
    } catch (e) { reportError?.(e) }
    loadMe()
    ctx?.expand?.() // لعبة طولية
    return () => { matchRef.current = ''; handle?.destroy(); h.current = null; audio.current?.close(); audio.current = null }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // التصغير: الفردي بيقف، والأونلاين بيكمّل (السيرفر شغال والبوت مش هيلعب مكانك طول ما الجهاز بيبعت)
  useEffect(() => {
    if (!h.current) return
    if (mode === 'online') return
    if (active) { h.current.resume(); h.current.setPaused(false) } else { h.current.setPaused(true); h.current.pause(); audio.current?.suspend() }
  }, [active, mode])
  useEffect(() => { h.current?.setLow(low); try { localStorage.setItem(LOW, low ? '1' : '0') } catch (_) { /* */ } }, [low])
  useEffect(() => { audio.current?.set(snd); saveSound(snd) }, [snd])
  useEffect(() => { try { localStorage.setItem(COLOR, String(color)) } catch (_) { /* */ } }, [color])

  function countdown(until) {
    return new Promise((resolve) => {
      let shown = null
      const iv = setInterval(() => {
        const left = Math.ceil((until - (Date.now() + offRef.current)) / 1000)
        if (left <= 0) { clearInterval(iv); setCount(t.go); sound('go'); setTimeout(() => { setCount(null); resolve() }, 400); return }
        if (left !== shown) { shown = left; setCount(left); sound('countdown') }
      }, 100)
    })
  }

  async function playSolo() {
    if (busy || guest) return
    setBusy(true); setMsg(''); setResult(null); setOut(false); setHud(null)
    try {
      const r = await api('solo/start', { c: color })
      offRef.current = r.now - Date.now()
      soloRef.current = { rid: r.rid, log: { mv: [], ds: [] }, sent: false }
      setScreen('play'); setMode('solo')
      await countdown(Date.now() + offRef.current + 3000)
      h.current.startSolo(r)
    } catch (e) { setMsg(errMsg(e, t)); setScreen('home') }
    setBusy(false)
  }

  // ===== اللوبي (لحظي من config/icelb_<room>) =====
  const loadLobby = useCallback(() => {
    if (!room) return
    api('lobby?room=' + encodeURIComponent(room)).then((r) => { setLb(r.lb); setMembers(r.members || []); offRef.current = r.now - Date.now() }).catch(() => {})
  }, [room])
  useEffect(() => {
    if (!room) return
    let on = true, unsub = null
    loadLobby()
    pb.collection('config').subscribe('icelb_' + room, (e) => { if (on && e.record?.data?.id) setLb(e.record.data) }).then((u) => { unsub = u }).catch(() => {})
    const iv = setInterval(() => { if (on) loadLobby() }, 15000) // احتياطي لو realtime وقف
    return () => { on = false; clearInterval(iv); try { unsub?.() } catch (_) { /* */ } }
  }, [room, loadLobby])
  const seatI = lb ? lb.seats.findIndex((s) => s && s.u === myId) : -1
  const inLb = seatI >= 0
  const isHost = lb && lb.host === myId
  const lbOpen = lb && (lb.status === 'lobby' || lb.status === 'live' || lb.status === 'done')
  const invitedMe = lb && lb.status === 'lobby' && !inLb && (lb.inv || []).includes(myId)

  async function lbDo(action, extra = {}) {
    if (busy) return
    setBusy(true); setMsg('')
    try { const r = await api('lobby', { action, room, id: lb?.id, ...extra }); setLb(r.lb); offRef.current = r.now - Date.now() } catch (e) { setMsg(errMsg(e, t)) }
    setBusy(false)
  }

  // ===== الماتش الأونلاين: بنبعت الاتجاه ونستلم الحالة =====
  const runMatch = useCallback(async (mid, watch) => {
    if (matchRef.current === mid) return
    matchRef.current = mid
    setResult(null); setOut(false); setMode('online'); setScreen('play'); setHud(null)
    let started = false, endAt = 0, lastOk = Date.now(), cd = false, lastT = 0
    while (matchRef.current === mid) {
      const sent = Date.now()
      try {
        const inp = watch ? {} : (h.current?.getInput() || {})
        const s = await poll({ m: mid, x: inp.x || 0, y: inp.y || 0, dn: inp.dn || 0, ev: Math.max(0, lastT - 10) })
        lastT = s.t
        lastOk = Date.now()
        const off = s.now - (sent + Date.now()) / 2
        if (!started) {
          offRef.current = off; started = true
          h.current?.startOnline(s, off)
          if (s.startAt > Date.now() + off && !cd) { cd = true; countdown(s.startAt) }
        } else h.current?.pushSnap(s, off)
        if (s.seat >= 0 && s.st.p.find((p) => p.id === s.seat && !p.a)) setOut(true)
        if (s.end) {
          if (!endAt) {
            endAt = Date.now()
            const mine = s.res.find((r) => r.id === s.seat)
            setResult({ mode: 'online', res: s.res.map((r) => ({ ...r, name: s.names?.[r.id] || '' })), win: s.win, me: mine || null })
            if (mine?.win) sound('victory')
            setTimeout(() => { if (matchRef.current === mid) setScreen('result') }, 1400)
            loadMe()
          }
          // لو المتصفح بطّأ التايمرات، الشاشة لازم تظهر قبل ما نوقف (مانعتمدش على التايمر بس)
          if (Date.now() - endAt > 1500) { setScreen('result'); break }
        }
      } catch (e) {
        // النت قطع: نفضل نحاول (بهدوء) لحد ٤٥ ثانية، ونبطل بس لو السيرفر قال إن الماتش مش موجود
        if (e?.status === 400 || Date.now() - lastOk > 45000) { setMsg(errMsg(e, t)); break }
        await new Promise((r) => setTimeout(r, 400))
      }
      await new Promise((r) => setTimeout(r, Math.max(30, 100 - (Date.now() - sent))))
    }
    if (matchRef.current === mid) { matchRef.current = ''; setMode('') }
  }, [loadMe, sound, t])

  // الماتش بدأ وأنا فيه (أو رجعت بعد ما النت فصل): ندخل تلقائي
  useEffect(() => {
    if (lb && lb.status === 'live' && lb.mid && inLb && matchRef.current !== lb.mid) runMatch(lb.mid, false)
  }, [lb?.status, lb?.mid, inLb, runMatch]) // eslint-disable-line react-hooks/exhaustive-deps

  function openTop(p = topP) {
    setTopP(p); setTop(null); setScreen('top')
    api('top?p=' + p).then(setTop).catch((e) => setMsg(errMsg(e, t)))
  }
  const back = () => { matchRef.current = ''; h.current?.stop(); ctx?.back ? ctx.back() : ctx?.close?.() }
  const toHome = () => { matchRef.current = ''; soloRef.current = null; h.current?.stop(); setMode(''); setScreen('home'); setMsg('') }
  const dir = lang === 'en' ? 'ltr' : 'rtl'
  const sec = hud ? Math.ceil(hud.left) : 0
  const playing = screen === 'play'

  return (
    <div className="icb" dir={dir}>
      <div className="icb-stage">
        <div ref={box} className="icb-canvas" dir="ltr" />
        {!ready && <div className="icb-loading">{t.loading}</div>}

        {playing && hud && (
          <div className="icb-hud">
            <span className={`icb-time ${sec <= 10 ? 'warn' : ''}`}>{hud.ot ? '⏱ ' + t.ot : '⏱ ' + sec}</span>
            <span className="icb-alive">🐧 {hud.alive}/{hud.total}</span>
            {hud.me?.el > 0 && <span className="icb-el">💥 {hud.me.el}</span>}
          </div>
        )}
        {playing && hud?.me && (hud.me.sp > 0 || hud.me.sh > 0 || !!hud.me.pw) && (
          <div className="icb-pows">
            {hud.me.sp > 0 && <img src={img('power_speed')} alt="speed" />}
            {hud.me.sh > 0 && <img src={img('power_shield')} alt="shield" />}
            {hud.me.pw ? <img src={img('dash_button')} alt="power dash" /> : null}
          </div>
        )}
        {playing && out && !result && (
          <div className="icb-out">
            <b>{t.out}</b><small>{t.spect}</small>
            {mode === 'solo' && <button type="button" className="icb-btn icb-primary" onClick={submitSolo}>{t.skip}</button>}
          </div>
        )}
        {playing && !active && mode === 'solo' && <div className="icb-out"><b>{t.paused}</b></div>}
        {count != null && <div className="icb-count" key={String(count)}>{count}</div>}

        {screen === 'home' && (
          <div className="icb-panel icb-home">
            <img className="icb-logo" src={img('game_icon')} alt="" />
            <h2 className="icb-title">ICE BATTLE</h2>
            <p className="icb-sub">{t.title}</p>
            <div className="icb-stats">
              <span><b>{fmt(me?.total)}</b>{t.total}</span><span><b>{fmt(me?.wins)}</b>{t.wins}</span>
              <span><b>{fmt(me?.played)}</b>{t.played}</span><span><b>{fmt(me?.elims)}</b>{t.elims}</span>
            </div>
            {invitedMe && (
              <div className="icb-invite">
                <Who uid={lb.host} name={lb.hostName} /><span><b>{lb.hostName}</b> {t.invCard}</span>
                <button type="button" className="icb-btn icb-primary" disabled={busy} onClick={async () => { await lbDo('join'); setScreen('lobby') }}>{t.accept}</button>
                <button type="button" className="icb-btn" disabled={busy} onClick={() => lbDo('decline')}>{t.decline}</button>
              </div>
            )}
            {guest ? <p className="icb-msg">{t.guest}</p> : (
              <>
                <button type="button" className="icb-btn icb-primary" disabled={busy || !ready || me?.modes?.solo === false} onClick={() => setScreen('pick')}>🤖 {t.solo}</button>
                <button type="button" className="icb-btn icb-primary icb-online" disabled={busy || !ready || me?.modes?.online === false} onClick={() => { loadLobby(); setScreen('lobby') }}>⚔️ {t.online}{lbOpen && lb.status !== 'done' ? ' •' : ''}</button>
              </>
            )}
            <div className="icb-grid2">
              <button type="button" className="icb-btn" onClick={() => openTop()}>📊 {t.top}</button>
              <button type="button" className="icb-btn" onClick={() => setScreen('how')}>❔ {t.how}</button>
              <button type="button" className="icb-btn" onClick={() => setSndOpen(true)}>{snd.mute ? '🔇' : '🔊'} {t.sound}</button>
              <button type="button" className="icb-btn" onClick={back}>‹ {t.back}</button>
            </div>
            <div className="icb-ach" aria-label={t.ach}>{ACH.map((a) => <span key={a.k} className={me?.ach?.includes(a.k) ? 'on' : ''} title={a[lang] || a.ar}>{a.en}</span>)}</div>
            {msg && msg !== 'ot' && <p className="icb-msg" role="alert">{msg}</p>}
          </div>
        )}

        {screen === 'pick' && (
          <div className="icb-panel">
            <h3>{t.pick}</h3>
            <div className="icb-pick">
              {PENG.map((k, i) => (
                <button key={k} type="button" className={color === i ? 'on' : ''} onClick={() => setColor(i)} aria-label={CNAME[lang]?.[i] || CNAME.ar[i]}>
                  <img src={img(k)} alt="" /><small>{CNAME[lang]?.[i] || CNAME.ar[i]}</small>
                </button>
              ))}
            </div>
            <button type="button" className="icb-btn icb-primary" disabled={busy} onClick={playSolo}>▶ {t.solo}</button>
            {msg && <p className="icb-msg" role="alert">{msg}</p>}
            <button type="button" className="icb-btn" onClick={() => setScreen('home')}>{t.close}</button>
          </div>
        )}

        {screen === 'lobby' && (
          <div className="icb-panel icb-lobby">
            <h3>⚔️ {t.lobby}</h3>
            {!room ? <p className="icb-muted">{t.noRoom}</p> : !lbOpen || lb.status === 'done' && !inLb ? (
              <LobbyCreate t={t} busy={busy} onCreate={(o) => lbDo('create', o)} />
            ) : (
              <>
                <p className="icb-muted">{t.host}: <b>{lb.hostName}</b>{lb.priv ? ' · 🔒' : ''}{lb.status === 'live' ? ' · 🔴 ' + t.live : ''}</p>
                <div className="icb-seats">
                  {[0, 1, 2, 3].map((i) => {
                    const s = lb.seats[i]
                    if (i >= lb.max) return null
                    return (
                      <div key={i} className={`icb-seat ${s && s.u === myId ? 'me' : ''}`}>
                        {s ? (
                          <>
                            <img className="icb-seat-p" src={img(PENG[s.c])} alt="" />
                            <Who uid={s.u} name={s.name} size={30} />
                            <b>{s.name}</b>
                            <small className={s.ready || s.u === lb.host ? 'ok' : ''}>{s.u === lb.host ? '👑' : s.ready ? '✔ ' + t.ready : t.notReady}</small>
                            {isHost && s.u !== myId && lb.status === 'lobby' && <button type="button" className="icb-x" onClick={() => lbDo('kick', { u: s.u })} aria-label="kick">✕</button>}
                          </>
                        ) : lb.fill ? <><span className="icb-seat-bot">🤖</span><b>{t.bot}</b><small>AI</small></> : <span className="icb-seat-empty">{t.empty}</span>}
                      </div>
                    )
                  })}
                </div>
                {lb.status === 'lobby' && inLb && (
                  <div className="icb-colors" aria-label={t.color}>
                    {PENG.map((k, i) => {
                      const taken = lb.seats.some((s, j) => s && j !== seatI && s.c === i)
                      return <button key={k} type="button" disabled={taken || busy} className={lb.seats[seatI].c === i ? 'on' : ''} onClick={() => lbDo('color', { c: i })}><img src={img(k)} alt={CNAME.ar[i]} /></button>
                    })}
                  </div>
                )}
                {lb.status === 'lobby' && isHost && (
                  <>
                    <label className="icb-check"><input type="checkbox" checked={!!lb.fill} onChange={(e) => lbDo('fill', { on: e.target.checked })} /> {t.fill}</label>
                    <div className="icb-mic">
                      <small>{t.onMic}</small>
                      {members.filter((m) => m.u !== myId && !lb.seats.some((s) => s && s.u === m.u)).length === 0 ? <small className="icb-muted">{t.noMic}</small> : members.filter((m) => m.u !== myId && !lb.seats.some((s) => s && s.u === m.u)).map((m) => (
                        <div key={m.u} className="icb-mem">
                          <Who uid={m.u} name={m.name} size={28} /><span>{m.name}</span>
                          {(lb.inv || []).includes(m.u) ? <small>✉ {t.invited}</small> : (lb.dec || []).includes(m.u) ? <small className="no">{t.declined}</small> : <button type="button" className="icb-mini" disabled={busy} onClick={() => lbDo('invite', { u: m.u })}>{t.invite}</button>}
                        </div>
                      ))}
                    </div>
                  </>
                )}
                {invitedMe && <p className="icb-muted">✉ {lb.hostName} {t.invCard}</p>}
                <div className="icb-grid2">
                  {lb.status === 'lobby' && !inLb && (!lb.priv || invitedMe) && <button type="button" className="icb-btn icb-primary" disabled={busy} onClick={() => lbDo('join')}>{t.join}</button>}
                  {invitedMe && <button type="button" className="icb-btn" disabled={busy} onClick={() => lbDo('decline')}>{t.decline}</button>}
                  {lb.status === 'lobby' && inLb && !isHost && <button type="button" className="icb-btn icb-primary" disabled={busy} onClick={() => lbDo('ready', { on: !lb.seats[seatI].ready })}>{lb.seats[seatI].ready ? t.notReady : t.ready}</button>}
                  {lb.status === 'lobby' && isHost && <button type="button" className="icb-btn icb-primary" disabled={busy} onClick={() => lbDo('start')}>{t.start}</button>}
                  {lb.status === 'lobby' && inLb && <button type="button" className="icb-btn" disabled={busy} onClick={() => lbDo('leave')}>{isHost ? t.cancel : t.leave}</button>}
                  {lb.status === 'live' && !inLb && <button type="button" className="icb-btn icb-primary" onClick={() => runMatch(lb.mid, true)}>👁 {t.watch}</button>}
                  {lb.status === 'live' && inLb && <button type="button" className="icb-btn icb-primary" onClick={() => runMatch(lb.mid, false)}>▶ {t.live}</button>}
                </div>
                {lb.status === 'lobby' && isHost && lb.seats.filter(Boolean).length < 2 && !lb.fill && <small className="icb-muted">{t.need}</small>}
              </>
            )}
            {msg && msg !== 'ot' && <p className="icb-msg" role="alert">{msg}</p>}
            <button type="button" className="icb-btn" onClick={() => { setMsg(''); setScreen('home') }}>{t.close}</button>
          </div>
        )}

        {screen === 'result' && result && (
          <div className="icb-panel icb-result">
            {result.sending ? <p>{t.sending}</p> : result.error ? <><p className="icb-msg">{result.error}</p><button type="button" className="icb-btn" onClick={toHome}>{t.close}</button></> : (
              <>
                {result.me?.win ? <img className="icb-trophy" src={img('trophy')} alt="" /> : <img className="icb-sad" src={img(PENG[result.res.find((r) => r.id === result.me?.id)?.c ?? color])} alt="" />}
                <h3 className="icb-big">{result.me?.win ? t.win : result.me?.draw ? t.draw : t.lose}</h3>
                <ol className="icb-list">
                  {result.res.map((r) => (
                    <li key={r.id} className={result.me && r.id === result.me.id ? 'me' : ''}>
                      <i>{r.rank}</i><img src={img(PENG[r.c])} alt="" /><span>{r.name || (r.bot ? '🤖 AI' : '')}{r.win ? ' 👑' : ''}</span>
                      <small>💥 {r.el}</small>
                    </li>
                  ))}
                </ol>
                {result.pts != null && <p className="icb-new">+{result.pts} {t.pts}</p>}
                {result.newAch && <div className="icb-ach">{ACH.filter((a) => result.newAch.includes(a.k)).map((a) => <span key={a.k} className="on new">🏅 {a.en}</span>)}</div>}
                <div className="icb-grid2">
                  {result.mode === 'solo' ? <button type="button" className="icb-btn icb-primary" disabled={busy} onClick={playSolo}>↻ {t.again}</button>
                    : lb && lb.status === 'done' && inLb ? <button type="button" className="icb-btn icb-primary" disabled={busy || (lb.votes || []).includes(myId)} onClick={() => lbDo('rematch')}>{(lb.votes || []).includes(myId) ? t.voted : '↻ ' + t.rematch + ` (${(lb.votes || []).length}/${lb.seats.filter(Boolean).length})`}</button>
                      : <button type="button" className="icb-btn icb-primary" onClick={() => setScreen('lobby')}>⚔️ {t.online}</button>}
                  <button type="button" className="icb-btn" onClick={() => { if (inLb && lb?.status === 'done') lbDo('leave'); toHome() }}>{t.close}</button>
                </div>
              </>
            )}
          </div>
        )}

        {screen === 'top' && (
          <div className="icb-panel">
            <h3>📊 {t.top}</h3>
            <div className="icb-tabs" role="tablist">
              <button type="button" role="tab" aria-selected={topP === 'week'} className={topP === 'week' ? 'on' : ''} onClick={() => openTop('week')}>{t.weekTop}</button>
              <button type="button" role="tab" aria-selected={topP === 'all'} className={topP === 'all' ? 'on' : ''} onClick={() => openTop('all')}>{t.allTop}</button>
            </div>
            {!top ? <p className="icb-muted">…</p> : !top.list.length ? <p className="icb-muted">{t.empty2}</p> : (
              <ol className="icb-list">{top.list.map((r, i) => <li key={r.uid} className={r.uid === myId ? 'me' : ''}><i>{i + 1}</i><span>{r.name || '—'}</span><b>{fmt(r.n)}</b></li>)}</ol>
            )}
            {top?.me && <p className="icb-muted">#{top.me.rank} · {fmt(top.me.n)}</p>}
            <button type="button" className="icb-btn" onClick={() => setScreen('home')}>{t.close}</button>
          </div>
        )}

        {screen === 'how' && (
          <div className="icb-panel icb-how">
            <h3>{t.how}</h3>
            <ol>{t.howText.map((x, i) => <li key={i}>{x}</li>)}</ol>
            <p className="icb-muted">{t.ptsText}</p>
            <small className="icb-free">{t.free}</small>
            <button type="button" className="icb-btn" onClick={() => setScreen('home')}>{t.close}</button>
          </div>
        )}

        {sndOpen && (
          <div className="icb-panel icb-snd" role="dialog" aria-label={t.sound}>
            <label><input type="checkbox" checked={snd.mute} onChange={(e) => setSnd((s) => ({ ...s, mute: e.target.checked }))} /> {t.mute}</label>
            <label>{t.vol}<input type="range" min="0" max="1" step="0.05" value={snd.vol} onChange={(e) => setSnd((s) => ({ ...s, vol: Number(e.target.value) }))} /></label>
            <label><input type="checkbox" checked={low} onChange={(e) => setLow(e.target.checked)} /> {t.low}</label>
            <button type="button" className="icb-btn" onClick={() => { setSndOpen(false); sound('hit') }}>{t.close}</button>
          </div>
        )}
      </div>
    </div>
  )
}

function LobbyCreate({ t, busy, onCreate }) {
  const [priv, setPriv] = useState(false), [fill, setFill] = useState(false)
  return (
    <div className="icb-create">
      <label className="icb-check"><input type="checkbox" checked={priv} onChange={(e) => setPriv(e.target.checked)} /> {t.priv}</label>
      <label className="icb-check"><input type="checkbox" checked={fill} onChange={(e) => setFill(e.target.checked)} /> {t.fill}</label>
      <button type="button" className="icb-btn icb-primary" disabled={busy} onClick={() => onCreate({ priv, fill })}>{t.create}</button>
    </div>
  )
}
