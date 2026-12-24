// 💣 CRAZY BOMB — الواجهة: البداية، اختيار اللون، اللوبي والدعوات، العداد، النتيجة، الترتيب، والصوت
// اللعبة مجانية خالص: نقاط للتسلية بس، مفيش كوينز ولا رهان ولا مشتريات
// الأونلاين: السيرفر هو الحكم (بيشغّل الماتش)، والجهاز بيبعت الاتجاه بس ~١٠ مرات في الثانية
import { useCallback, useEffect, useRef, useState } from 'react'
import { pb } from '../../../pb/client.js'
import { useUser } from '../../../dm.js'
import { Avatar } from '../../../components/ui.jsx'
import { createBomb } from './scene.js'
import { createAudio, loadSound, saveSound } from './audio.js'
import './crazy-bomb.css'

const T = {
  ar: {
    title: 'القنبلة المجنونة', solo: 'العب ضد البوتات', online: 'ماتش أونلاين', top: 'الترتيب', how: 'طريقة اللعب', sound: 'الصوت', back: 'رجوع لمركز الألعاب',
    total: 'نقاطك', week: 'الأسبوع', wins: 'انتصارات', played: 'ماتشات', elims: 'إقصاءات', streak: 'ورا بعض',
    loading: 'بنحمّل اللعبة…', err: 'حصلت مشكلة، جرب تاني', guest: 'سجّل حسابك الأول علشان تلعب', pick: 'اختار الشخصية بتاعتك', go: 'يلا!',
    time: 'الوقت', alive: 'فاضلين', round: 'الجولة', hold: 'القنبلة معاك! المسها في حد أو ارميها 💣', out: 'القنبلة انفجرت فيك 💥', spect: 'بتتفرج دلوقتي', skip: 'شوف النتيجة', paused: 'متوقفة — هتكمّل لما ترجع',
    win: 'كسبت! 🏆', lose: 'خسرت المرة دي', draw: 'تعادل', rank: 'المركز', pts: 'نقطة', again: 'العب تاني', rematch: 'ماتش تاني', voted: 'مستنيين الباقيين…', sending: 'بنسجّل النتيجة…',
    lobby: 'الماتش', create: 'اعمل ماتش', priv: 'ماتش خاص (بالدعوة بس)', fill: 'كمّل الأماكن الفاضية بالبوتات', join: 'انضم', leave: 'اخرج', ready: 'جاهز', notReady: 'مش جاهز', start: 'ابدأ الماتش', cancel: 'إلغاء',
    host: 'صاحب الماتش', empty: 'مكان فاضي', bot: 'بوت', invite: 'ادعي', invited: 'اتدعى', declined: 'رفض', onMic: 'اللي على المايك', noMic: 'مفيش حد على المايك دلوقتي',
    invCard: 'دعاك للقنبلة المجنونة', accept: 'قبول', decline: 'رفض', watch: 'اتفرج', live: 'الماتش شغال', noRoom: 'الأونلاين من جوه الروم بس', color: 'اللون', need: 'لازم لاعبين على الأقل، أو شغّل البوتات',
    weekTop: 'الأسبوع', allTop: 'كل الأوقات', you: 'إنت', empty2: 'لسه محدش لعب', mute: 'كتم', vol: 'مستوى الصوت', low: 'مؤثرات خفيفة + ٣٠ فريم (للموبايلات الضعيفة)', close: 'تمام',
    ach: 'الإنجازات', free: 'اللعبة مجانية: النقاط والإنجازات للتسلية بس، مابتتباعش ولا بتتحول لكوينز أو هدايا',
    howText: ['حرّك الشخصية بالجويستيك (شمال تحت) أو الأسهم/WASD.', 'القنبلة بتبدأ مع لاعب عشوائي، وعليها عداد.', 'لو القنبلة معاك: المس أي حد علشان تنقلها له، أو اضغط زرار الرمي (يمين تحت) أو المسافة علشان ترميها. الرمي ليه وقت تستنّاه، ولو مالمستش حد بترجعلك.', 'لما العداد يخلص، اللي ماسك القنبلة بيخرج من الماتش.', 'كل جولة العداد بيقصر. آخر واحد فاضل هو اللي بيكسب.', 'القدرات: ⚡ سرعة ٥ ثواني · 🛡 درع ٤ ثواني (القنبلة ماتتنقلش لك وانت لابسه).'],
    ptsText: 'النقاط: فوز أونلاين ١٠ · كل واحد القنبلة انفجرت فيه وانت اللي نقلتهاله ٢ · فوز على البوتات ٣ · كل ماتش ١',
  },
  en: {
    title: 'Crazy Bomb', solo: 'Play vs AI', online: 'Online match', top: 'Leaderboard', how: 'How to play', sound: 'Sound', back: 'Back to Game Center',
    total: 'Points', week: 'Week', wins: 'Wins', played: 'Matches', elims: 'Eliminations', streak: 'Streak',
    loading: 'Loading game…', err: 'Something went wrong, try again', guest: 'Sign up first to play', pick: 'Pick your character', go: 'GO!',
    time: 'Time', alive: 'Alive', round: 'Round', hold: 'You have the bomb! Touch someone or throw it 💣', out: 'The bomb blew up on you 💥', spect: 'Spectating', skip: 'See results', paused: 'Paused — resumes when you come back',
    win: 'You win! 🏆', lose: 'Not this time', draw: 'Draw', rank: 'Rank', pts: 'pts', again: 'Play again', rematch: 'Rematch', voted: 'Waiting for others…', sending: 'Saving result…',
    lobby: 'Match', create: 'Create match', priv: 'Private match (invite only)', fill: 'Fill empty seats with AI', join: 'Join', leave: 'Leave', ready: 'Ready', notReady: 'Not ready', start: 'Start match', cancel: 'Cancel',
    host: 'Host', empty: 'Empty seat', bot: 'AI', invite: 'Invite', invited: 'Invited', declined: 'Declined', onMic: 'On mic', noMic: 'Nobody is on the mic right now',
    invCard: 'invited you to Crazy Bomb', accept: 'Accept', decline: 'Decline', watch: 'Watch', live: 'Match in progress', noRoom: 'Online works inside a room only', color: 'Color', need: 'Needs 2 players, or turn on AI fill',
    weekTop: 'Week', allTop: 'All time', you: 'You', empty2: 'No scores yet', mute: 'Mute', vol: 'Volume', low: 'Low effects + 30 FPS (slower phones)', close: 'OK',
    ach: 'Achievements', free: 'Free game: points and achievements are for fun only — never sold, transferred or exchanged for coins or gifts',
    howText: ['Move with the joystick (bottom left) or arrows/WASD.', 'The bomb starts with a random player and has a timer.', 'Holding the bomb? Touch anyone to pass it, or press the throw button (bottom right) / Space to throw it. Throwing has a cooldown, and a miss comes back to you.', 'When the timer hits zero, whoever holds the bomb is out.', 'The timer gets shorter every round. Last one standing wins.', 'Power-ups: ⚡ speed 5s · 🛡 shield 4s (the bomb can’t be passed to you).'],
    ptsText: 'Points: online win 10 · each player the bomb blew up on after you passed it 2 · win vs AI 3 · each match 1',
  },
}
const ACH = [
  { k: 'F', en: 'First Win', ar: 'أول فوز' },
  { k: 'E', en: 'First Boom', ar: 'أول تفجير' },
  { k: 'T', en: 'Bomb Master', ar: '٣ تفجيرات في ماتش' },
  { k: 'S', en: 'Win Streak', ar: '٣ انتصارات ورا بعض' },
  { k: 'C', en: 'Bomb Champion', ar: '١٠ انتصارات أونلاين' },
]
const PENG = ['char_yellow', 'char_green', 'char_red', 'char_blue']
const DAZED = ['dazed_yellow', 'dazed_green', 'dazed_red', 'dazed_blue']
const CNAME = { ar: ['أصفر', 'أخضر', 'أحمر', 'أزرق'], en: ['Yellow', 'Green', 'Red', 'Blue'] }
const LOW = 'kemet-bomb-low', COLOR = 'kemet-bomb-color'
const fmt = (n) => Number(n || 0).toLocaleString('en-US')
const errMsg = (e, t) => e?.response?.message || t.err
const api = (path, body, signal) => pb.send('/api/kemet/bomb/' + path, body ? { method: 'POST', body, requestKey: null, signal } : { requestKey: null, signal })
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

export default function CrazyBomb({ ctx }) {
  const { room = '', lang = 'ar', active = true, reportError, base = import.meta.env.BASE_URL } = ctx || {}
  const t = T[lang] || T.ar
  const img = (k) => base + 'games/crazy-bomb/' + k + '.webp'
  const box = useRef(null), h = useRef(null), audio = useRef(null)
  const [ready, setReady] = useState(false)
  const [screen, setScreen] = useState(ctx.openLobby ? 'lobby' : 'home') // home | pick | lobby | play | result | top | how
  const [me, setMe] = useState(null)
  const [hud, setHud] = useState(null)
  const [banner, setBanner] = useState(0)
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
      handle = createBomb(box.current, {
        base, low, fps30: low, myName, youLabel: lang === 'en' ? 'YOU' : 'إنت',
        onReady: () => setReady(true),
        onError: (e) => reportError?.(e),
        onStats: (s) => setHud(s),
        sound: (n) => audio.current?.play(n),
        vibrate: (ms) => { try { navigator.vibrate?.(ms) } catch (_) { /* */ } },
        onOut: ({ log }) => { if (soloRef.current) soloRef.current.log = log; setOut(true) },
        onRound: (e) => { setBanner(e.rd); setTimeout(() => setBanner(0), 1500) },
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

  // ===== اللوبي (لحظي من config/bomblb_<room>) =====
  const loadLobby = useCallback(() => {
    if (!room) return
    api('lobby?room=' + encodeURIComponent(room)).then((r) => { setLb(r.lb); setMembers(r.members || []); offRef.current = r.now - Date.now() }).catch(() => {})
  }, [room])
  useEffect(() => {
    if (!room) return
    let on = true, unsub = null
    loadLobby()
    pb.collection('config').subscribe('bomblb_' + room, (e) => { if (on && e.record?.data?.id) setLb(e.record.data) }).then((u) => { unsub = u }).catch(() => {})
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
    <div className="cbm" dir={dir}>
      <div className="cbm-stage">
        <div ref={box} className="cbm-canvas" dir="ltr" />
        {!ready && <div className="cbm-loading">{t.loading}</div>}

        {playing && hud && (
          <div className="cbm-hud">
            <span className="cbm-alive">🎯 {t.round} {Math.max(1, hud.rd)}</span>
            <span className={`cbm-time ${hud.active && sec <= 3 ? 'warn' : ''}`}>💣 {hud.active ? sec : '–'}</span>
            <span className="cbm-alive">👥 {hud.alive}/{hud.total}{hud.me?.el > 0 ? ` · 💥${hud.me.el}` : ''}</span>
          </div>
        )}
        {playing && hud?.me && (hud.me.sp > 0 || hud.me.sh > 0) && (
          <div className="cbm-pows">
            {hud.me.sp > 0 && <img src={img('power_speed')} alt="speed" />}
            {hud.me.sh > 0 && <img src={img('power_shield')} alt="shield" />}
          </div>
        )}
        {playing && hud?.me?.hold && !out && <div className="cbm-holdbar">{t.hold}</div>}
        {playing && banner > 0 && <div className="cbm-banner" key={banner}>{t.round} {banner}</div>}
        {playing && out && !result && (
          <div className="cbm-out">
            <b>{t.out}</b><small>{t.spect}</small>
            {mode === 'solo' && <button type="button" className="cbm-btn cbm-primary" onClick={submitSolo}>{t.skip}</button>}
          </div>
        )}
        {playing && !active && mode === 'solo' && <div className="cbm-out"><b>{t.paused}</b></div>}
        {count != null && <div className="cbm-count" key={String(count)}>{count}</div>}

        {screen === 'home' && (
          <div className="cbm-panel cbm-home">
            <img className="cbm-logo" src={img('game_icon')} alt="" />
            <h2 className="cbm-title">CRAZY BOMB</h2>
            <p className="cbm-sub">{t.title}</p>
            <div className="cbm-stats">
              <span><b>{fmt(me?.total)}</b>{t.total}</span><span><b>{fmt(me?.wins)}</b>{t.wins}</span>
              <span><b>{fmt(me?.played)}</b>{t.played}</span><span><b>{fmt(me?.elims)}</b>{t.elims}</span>
            </div>
            {invitedMe && (
              <div className="cbm-invite">
                <Who uid={lb.host} name={lb.hostName} /><span><b>{lb.hostName}</b> {t.invCard}</span>
                <button type="button" className="cbm-btn cbm-primary" disabled={busy} onClick={async () => { await lbDo('join'); setScreen('lobby') }}>{t.accept}</button>
                <button type="button" className="cbm-btn" disabled={busy} onClick={() => lbDo('decline')}>{t.decline}</button>
              </div>
            )}
            {guest ? <p className="cbm-msg">{t.guest}</p> : (
              <>
                <button type="button" className="cbm-btn cbm-primary" disabled={busy || !ready || me?.modes?.solo === false} onClick={() => setScreen('pick')}>🤖 {t.solo}</button>
                <button type="button" className="cbm-btn cbm-primary cbm-online" disabled={busy || !ready || me?.modes?.online === false} onClick={() => { loadLobby(); setScreen('lobby') }}>⚔️ {t.online}{lbOpen && lb.status !== 'done' ? ' •' : ''}</button>
              </>
            )}
            <div className="cbm-grid2">
              <button type="button" className="cbm-btn" onClick={() => openTop()}>📊 {t.top}</button>
              <button type="button" className="cbm-btn" onClick={() => setScreen('how')}>❔ {t.how}</button>
              <button type="button" className="cbm-btn" onClick={() => setSndOpen(true)}>{snd.mute ? '🔇' : '🔊'} {t.sound}</button>
              <button type="button" className="cbm-btn" onClick={back}>‹ {t.back}</button>
            </div>
            <div className="cbm-ach" aria-label={t.ach}>{ACH.map((a) => <span key={a.k} className={me?.ach?.includes(a.k) ? 'on' : ''} title={a[lang] || a.ar}>{a.en}</span>)}</div>
            {msg && msg !== 'ot' && <p className="cbm-msg" role="alert">{msg}</p>}
          </div>
        )}

        {screen === 'pick' && (
          <div className="cbm-panel">
            <h3>{t.pick}</h3>
            <div className="cbm-pick">
              {PENG.map((k, i) => (
                <button key={k} type="button" className={color === i ? 'on' : ''} onClick={() => setColor(i)} aria-label={CNAME[lang]?.[i] || CNAME.ar[i]}>
                  <img src={img(k)} alt="" /><small>{CNAME[lang]?.[i] || CNAME.ar[i]}</small>
                </button>
              ))}
            </div>
            <button type="button" className="cbm-btn cbm-primary" disabled={busy} onClick={playSolo}>▶ {t.solo}</button>
            {msg && <p className="cbm-msg" role="alert">{msg}</p>}
            <button type="button" className="cbm-btn" onClick={() => setScreen('home')}>{t.close}</button>
          </div>
        )}

        {screen === 'lobby' && (
          <div className="cbm-panel cbm-lobby">
            <h3>⚔️ {t.lobby}</h3>
            {!room ? <p className="cbm-muted">{t.noRoom}</p> : !lbOpen || lb.status === 'done' && !inLb ? (
              <LobbyCreate t={t} busy={busy} onCreate={(o) => lbDo('create', o)} />
            ) : (
              <>
                <p className="cbm-muted">{t.host}: <b>{lb.hostName}</b>{lb.priv ? ' · 🔒' : ''}{lb.status === 'live' ? ' · 🔴 ' + t.live : ''}</p>
                <div className="cbm-seats">
                  {[0, 1, 2, 3].map((i) => {
                    const s = lb.seats[i]
                    if (i >= lb.max) return null
                    return (
                      <div key={i} className={`cbm-seat ${s && s.u === myId ? 'me' : ''}`}>
                        {s ? (
                          <>
                            <img className="cbm-seat-p" src={img(PENG[s.c])} alt="" />
                            <Who uid={s.u} name={s.name} size={30} />
                            <b>{s.name}</b>
                            <small className={s.ready || s.u === lb.host ? 'ok' : ''}>{s.u === lb.host ? '👑' : s.ready ? '✔ ' + t.ready : t.notReady}</small>
                            {isHost && s.u !== myId && lb.status === 'lobby' && <button type="button" className="cbm-x" onClick={() => lbDo('kick', { u: s.u })} aria-label="kick">✕</button>}
                          </>
                        ) : lb.fill ? <><span className="cbm-seat-bot">🤖</span><b>{t.bot}</b><small>AI</small></> : <span className="cbm-seat-empty">{t.empty}</span>}
                      </div>
                    )
                  })}
                </div>
                {lb.status === 'lobby' && inLb && (
                  <div className="cbm-colors" aria-label={t.color}>
                    {PENG.map((k, i) => {
                      const taken = lb.seats.some((s, j) => s && j !== seatI && s.c === i)
                      return <button key={k} type="button" disabled={taken || busy} className={lb.seats[seatI].c === i ? 'on' : ''} onClick={() => lbDo('color', { c: i })}><img src={img(k)} alt={CNAME.ar[i]} /></button>
                    })}
                  </div>
                )}
                {lb.status === 'lobby' && isHost && (
                  <>
                    <label className="cbm-check"><input type="checkbox" checked={!!lb.fill} onChange={(e) => lbDo('fill', { on: e.target.checked })} /> {t.fill}</label>
                    <div className="cbm-mic">
                      <small>{t.onMic}</small>
                      {members.filter((m) => m.u !== myId && !lb.seats.some((s) => s && s.u === m.u)).length === 0 ? <small className="cbm-muted">{t.noMic}</small> : members.filter((m) => m.u !== myId && !lb.seats.some((s) => s && s.u === m.u)).map((m) => (
                        <div key={m.u} className="cbm-mem">
                          <Who uid={m.u} name={m.name} size={28} /><span>{m.name}</span>
                          {(lb.inv || []).includes(m.u) ? <small>✉ {t.invited}</small> : (lb.dec || []).includes(m.u) ? <small className="no">{t.declined}</small> : <button type="button" className="cbm-mini" disabled={busy} onClick={() => lbDo('invite', { u: m.u })}>{t.invite}</button>}
                        </div>
                      ))}
                    </div>
                  </>
                )}
                {invitedMe && <p className="cbm-muted">✉ {lb.hostName} {t.invCard}</p>}
                <div className="cbm-grid2">
                  {lb.status === 'lobby' && !inLb && (!lb.priv || invitedMe) && <button type="button" className="cbm-btn cbm-primary" disabled={busy} onClick={() => lbDo('join')}>{t.join}</button>}
                  {invitedMe && <button type="button" className="cbm-btn" disabled={busy} onClick={() => lbDo('decline')}>{t.decline}</button>}
                  {lb.status === 'lobby' && inLb && !isHost && <button type="button" className="cbm-btn cbm-primary" disabled={busy} onClick={() => lbDo('ready', { on: !lb.seats[seatI].ready })}>{lb.seats[seatI].ready ? t.notReady : t.ready}</button>}
                  {lb.status === 'lobby' && isHost && <button type="button" className="cbm-btn cbm-primary" disabled={busy} onClick={() => lbDo('start')}>{t.start}</button>}
                  {lb.status === 'lobby' && inLb && <button type="button" className="cbm-btn" disabled={busy} onClick={() => lbDo('leave')}>{isHost ? t.cancel : t.leave}</button>}
                  {lb.status === 'live' && !inLb && <button type="button" className="cbm-btn cbm-primary" onClick={() => runMatch(lb.mid, true)}>👁 {t.watch}</button>}
                  {lb.status === 'live' && inLb && <button type="button" className="cbm-btn cbm-primary" onClick={() => runMatch(lb.mid, false)}>▶ {t.live}</button>}
                </div>
                {lb.status === 'lobby' && isHost && lb.seats.filter(Boolean).length < 2 && !lb.fill && <small className="cbm-muted">{t.need}</small>}
              </>
            )}
            {msg && msg !== 'ot' && <p className="cbm-msg" role="alert">{msg}</p>}
            <button type="button" className="cbm-btn" onClick={() => { setMsg(''); setScreen('home') }}>{t.close}</button>
          </div>
        )}

        {screen === 'result' && result && (
          <div className="cbm-panel cbm-result">
            {result.sending ? <p>{t.sending}</p> : result.error ? <><p className="cbm-msg">{result.error}</p><button type="button" className="cbm-btn" onClick={toHome}>{t.close}</button></> : (
              <>
                {result.me?.win ? <img className="cbm-trophy" src={img('trophy')} alt="" /> : <img className="cbm-sad" src={img(DAZED[result.res.find((r) => r.id === result.me?.id)?.c ?? color])} alt="" />}
                <h3 className="cbm-big">{result.me?.win ? t.win : result.me?.draw ? t.draw : t.lose}</h3>
                <ol className="cbm-list">
                  {result.res.map((r) => (
                    <li key={r.id} className={result.me && r.id === result.me.id ? 'me' : ''}>
                      <i>{r.rank}</i><img src={img(PENG[r.c])} alt="" /><span>{r.name || (r.bot ? '🤖 AI' : '')}{r.win ? ' 👑' : ''}</span>
                      <small>💥 {r.el}</small>
                    </li>
                  ))}
                </ol>
                {result.pts != null && <p className="cbm-new">+{result.pts} {t.pts}</p>}
                {result.newAch && <div className="cbm-ach">{ACH.filter((a) => result.newAch.includes(a.k)).map((a) => <span key={a.k} className="on new">🏅 {a.en}</span>)}</div>}
                <div className="cbm-grid2">
                  {result.mode === 'solo' ? <button type="button" className="cbm-btn cbm-primary" disabled={busy} onClick={playSolo}>↻ {t.again}</button>
                    : lb && lb.status === 'done' && inLb ? <button type="button" className="cbm-btn cbm-primary" disabled={busy || (lb.votes || []).includes(myId)} onClick={() => lbDo('rematch')}>{(lb.votes || []).includes(myId) ? t.voted : '↻ ' + t.rematch + ` (${(lb.votes || []).length}/${lb.seats.filter(Boolean).length})`}</button>
                      : <button type="button" className="cbm-btn cbm-primary" onClick={() => setScreen('lobby')}>⚔️ {t.online}</button>}
                  <button type="button" className="cbm-btn" onClick={() => { if (inLb && lb?.status === 'done') lbDo('leave'); toHome() }}>{t.close}</button>
                </div>
              </>
            )}
          </div>
        )}

        {screen === 'top' && (
          <div className="cbm-panel">
            <h3>📊 {t.top}</h3>
            <div className="cbm-tabs" role="tablist">
              <button type="button" role="tab" aria-selected={topP === 'week'} className={topP === 'week' ? 'on' : ''} onClick={() => openTop('week')}>{t.weekTop}</button>
              <button type="button" role="tab" aria-selected={topP === 'all'} className={topP === 'all' ? 'on' : ''} onClick={() => openTop('all')}>{t.allTop}</button>
            </div>
            {!top ? <p className="cbm-muted">…</p> : !top.list.length ? <p className="cbm-muted">{t.empty2}</p> : (
              <ol className="cbm-list">{top.list.map((r, i) => <li key={r.uid} className={r.uid === myId ? 'me' : ''}><i>{i + 1}</i><span>{r.name || '—'}</span><b>{fmt(r.n)}</b></li>)}</ol>
            )}
            {top?.me && <p className="cbm-muted">#{top.me.rank} · {fmt(top.me.n)}</p>}
            <button type="button" className="cbm-btn" onClick={() => setScreen('home')}>{t.close}</button>
          </div>
        )}

        {screen === 'how' && (
          <div className="cbm-panel cbm-how">
            <h3>{t.how}</h3>
            <ol>{t.howText.map((x, i) => <li key={i}>{x}</li>)}</ol>
            <p className="cbm-muted">{t.ptsText}</p>
            <small className="cbm-free">{t.free}</small>
            <button type="button" className="cbm-btn" onClick={() => setScreen('home')}>{t.close}</button>
          </div>
        )}

        {sndOpen && (
          <div className="cbm-panel cbm-snd" role="dialog" aria-label={t.sound}>
            <label><input type="checkbox" checked={snd.mute} onChange={(e) => setSnd((s) => ({ ...s, mute: e.target.checked }))} /> {t.mute}</label>
            <label>{t.vol}<input type="range" min="0" max="1" step="0.05" value={snd.vol} onChange={(e) => setSnd((s) => ({ ...s, vol: Number(e.target.value) }))} /></label>
            <label><input type="checkbox" checked={low} onChange={(e) => setLow(e.target.checked)} /> {t.low}</label>
            <button type="button" className="cbm-btn" onClick={() => { setSndOpen(false); sound('hit') }}>{t.close}</button>
          </div>
        )}
      </div>
    </div>
  )
}

function LobbyCreate({ t, busy, onCreate }) {
  const [priv, setPriv] = useState(false), [fill, setFill] = useState(false)
  return (
    <div className="cbm-create">
      <label className="cbm-check"><input type="checkbox" checked={priv} onChange={(e) => setPriv(e.target.checked)} /> {t.priv}</label>
      <label className="cbm-check"><input type="checkbox" checked={fill} onChange={(e) => setFill(e.target.checked)} /> {t.fill}</label>
      <button type="button" className="cbm-btn cbm-primary" disabled={busy} onClick={() => onCreate({ priv, fill })}>{t.create}</button>
    </div>
  )
}
