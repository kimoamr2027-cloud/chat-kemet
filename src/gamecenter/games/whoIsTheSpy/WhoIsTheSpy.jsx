// 🕵️ مين الجاسوس؟ (GAME 005) — الواجهة: اللوبي، كارت الدور السري، النقاش، التصويت السري، تخمين الجاسوس، النتيجة
// السيرفر هو الحكم: الجهاز مابيعرفش مين الجاسوس ولا المكان غير لو هو محقق (والجاسوس مابيعرفش المكان لحد النهاية)
// اللعبة مجانية خالص: نقاط للتسلية بس، مفيش كوينز ولا رهان. الصوت بيفضل في الروم زي ما هو (مفيش صوت تاني)
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { pb } from '../../../pb/client.js'
import { useUser } from '../../../dm.js'
import { Avatar } from '../../../components/ui.jsx'
import { createAudio, loadSound, saveSound } from './audio.js'
import './spy.css'

const T = {
  ar: {
    title: 'مين الجاسوس؟', online: 'العب مع اللي في الروم', top: 'الترتيب', how: 'طريقة اللعب', sound: 'الصوت', back: 'رجوع لمركز الألعاب',
    total: 'نقاطك', played: 'ماتشات', spyW: 'فوز جاسوس', detW: 'فوز محقق', votesOk: 'أصوات صح', guessOk: 'تخمين صح', streak: 'ورا بعض',
    err: 'حصلت مشكلة، جرب تاني', guest: 'سجّل حسابك الأول علشان تلعب', noRoom: 'اللعبة بتشتغل من جوه الروم بس',
    lobby: 'الماتش', create: 'اعمل ماتش', priv: 'ماتش خاص (بالدعوة بس)', join: 'انضم', leave: 'اخرج', ready: 'جاهز', notReady: 'مش جاهز', start: 'ابدأ الماتش', cancel: 'إلغاء الماتش',
    host: 'صاحب الماتش', invite: 'ادعي', invited: 'اتدعى', declined: 'رفض', onMic: 'اللي على المايك', noMic: 'مفيش حد تاني على المايك', players: 'اللاعبين', spect: 'بتتفرج — الأدوار مخفية عنك',
    talkLen: 'مدة النقاش', min: 'دقيقة', mode: 'النقاش', free: 'حر', turn: 'بالدور', need: (n) => `محتاجين ${n} لاعبين على الأقل`, kick: 'شيل',
    role: 'دورك السري', tapOpen: 'دوس علشان تفتح الملف', hide: 'خبّي الدور', show: 'اعرض الدور', youSpy: 'إنت الجاسوس 🕶', youDet: 'إنت محقق 🔍',
    spyHint: 'محدش يعرف إنك الجاسوس. اسمع كويس وحاول تعرف المكان من كلامهم، ورد بإجابات عامة علشان ماتتكشفش.',
    detHint: 'كلكم عارفين المكان ماعدا الجاسوس. اسألوا أسئلة ذكية من غير ما تقولوا اسم المكان، واكشفوا مين مش فاهم.',
    secret: 'المكان السري', unknown: '؟؟؟', talk: 'النقاش', left: 'فاضل', speaker: 'بيتكلم دلوقتي', next: 'اللي بعده', ask: 'اقتراح سؤال', other: 'سؤال تاني',
    voteNow: 'ابدأ التصويت', vote: 'التصويت السري', pick: 'اختار اللي شاكك إنه الجاسوس', confirm: 'تأكيد الصوت', sure: 'متأكد؟ الصوت مايتغيرش', yes: 'أيوه، صوّت', no: 'لأ',
    votedOk: 'صوتك اتسجل ✅', progress: (a, b) => `${a} من ${b} صوّتوا`, caught: 'الجاسوس اتكشف!', guessT: 'آخر فرصة للجاسوس', guessYou: 'خمّن المكان السري — عندك فرصة واحدة',
    guessWait: (n) => `${n} بيخمّن المكان…`, sent: 'اتبعت',
    spyWin: 'الجاسوس كسب! 🕶', detWin: 'المحققين كسبوا! 🔍', why: { innocent: 'اتمسك واحد بريء', tie: 'التصويت اتعادل', none: 'محدش صوّت', guessOk: 'الجاسوس عرف المكان', guessBad: 'الجاسوس خمّن غلط', timeout: 'الجاسوس ماخمّنش في الوقت' },
    theSpy: 'الجاسوس', place: 'المكان', guess: 'تخمين الجاسوس', noGuess: 'ماخمّنش', votes: 'الأصوات', pts: 'نقطة', again: 'ماتش تاني', voted2: 'مستنيين الباقيين…', youWon: 'كسبت', youLost: 'خسرت',
    weekTop: 'الأسبوع', allTop: 'كل الأوقات', you: 'إنت', empty: 'لسه محدش لعب', mute: 'كتم', vol: 'مستوى الصوت', close: 'تمام', ach: 'الإنجازات', live: 'الماتش شغال', watch: 'اتفرج',
    free2: 'اللعبة مجانية: النقاط للتسلية بس، مابتتباعش ولا بتتحول لكوينز أو هدايا',
    howText: ['من ٤ لـ ١٢ لاعب من اللي في الروم. الكلام بيبقى بالصوت على المايك عادي.', 'السيرفر بيختار جاسوس واحد بالقرعة، ومكان سري. كل المحققين بيشوفوا المكان، والجاسوس لأ.', 'في النقاش: كل واحد يسأل ويجاوب من غير ما يقول اسم المكان. المحققين بيحاولوا يكشفوا الجاسوس، والجاسوس بيحاول يعرف المكان.', 'التصويت سري: كل واحد يختار مين شاكك فيه (مش نفسه). الصوت مايتغيرش، واللي ماصوّتش في الوقت بيتحسب ممتنع.', 'لو أكتر واحد خد أصوات هو الجاسوس: الجاسوس عنده ٢٠ ثانية يخمّن المكان من ١٢ اختيار. صح = الجاسوس كسب، غلط أو الوقت خلص = المحققين كسبوا.', 'لو اتمسك واحد بريء، أو الأصوات اتعادلت، أو محدش صوّت: الجاسوس كسب.'],
  },
  en: {
    title: 'Who Is The Spy?', online: 'Play with the room', top: 'Leaderboard', how: 'How to play', sound: 'Sound', back: 'Back to Game Center',
    total: 'Points', played: 'Matches', spyW: 'Spy wins', detW: 'Detective wins', votesOk: 'Correct votes', guessOk: 'Correct guesses', streak: 'Streak',
    err: 'Something went wrong, try again', guest: 'Sign up first to play', noRoom: 'This game works inside a room only',
    lobby: 'Match', create: 'Create match', priv: 'Private match (invite only)', join: 'Join', leave: 'Leave', ready: 'Ready', notReady: 'Not ready', start: 'Start match', cancel: 'Cancel match',
    host: 'Host', invite: 'Invite', invited: 'Invited', declined: 'Declined', onMic: 'On mic', noMic: 'Nobody else is on the mic', players: 'Players', spect: 'Spectating — roles are hidden from you',
    talkLen: 'Discussion time', min: 'min', mode: 'Discussion', free: 'Free', turn: 'Turns', need: (n) => `Needs at least ${n} players`, kick: 'Remove',
    role: 'Your secret role', tapOpen: 'Tap to open the file', hide: 'Hide role', show: 'Show role', youSpy: 'You are the SPY 🕶', youDet: 'You are a Detective 🔍',
    spyHint: 'Nobody knows you are the spy. Listen carefully, figure out the place from their answers, and keep your answers vague.',
    detHint: 'Everyone knows the place except the spy. Ask smart questions without saying the place, and find who is lost.',
    secret: 'Secret location', unknown: '???', talk: 'Discussion', left: 'Left', speaker: 'Speaking now', next: 'Next', ask: 'Suggested question', other: 'Another',
    voteNow: 'Start voting', vote: 'Secret vote', pick: 'Pick who you think is the spy', confirm: 'Confirm vote', sure: 'Sure? Votes cannot be changed', yes: 'Yes, vote', no: 'No',
    votedOk: 'Vote saved ✅', progress: (a, b) => `${a} of ${b} voted`, caught: 'The spy is caught!', guessT: 'Spy’s last chance', guessYou: 'Guess the secret location — one try only',
    guessWait: (n) => `${n} is guessing…`, sent: 'Sent',
    spyWin: 'The Spy wins! 🕶', detWin: 'Detectives win! 🔍', why: { innocent: 'An innocent player was caught', tie: 'The vote was a tie', none: 'Nobody voted', guessOk: 'The spy guessed the place', guessBad: 'The spy guessed wrong', timeout: 'The spy ran out of time' },
    theSpy: 'Spy', place: 'Location', guess: 'Spy’s guess', noGuess: 'No guess', votes: 'Votes', pts: 'pts', again: 'Play again', voted2: 'Waiting for others…', youWon: 'You won', youLost: 'You lost',
    weekTop: 'Week', allTop: 'All time', you: 'You', empty: 'No scores yet', mute: 'Mute', vol: 'Volume', close: 'OK', ach: 'Achievements', live: 'Match in progress', watch: 'Watch',
    free2: 'Free game: points are for fun only — never sold, transferred or exchanged for coins or gifts',
    howText: ['4 to 12 players from the room. You talk by voice on the mic as usual.', 'The server randomly picks one spy and a secret location. Detectives see the location, the spy does not.', 'Discuss: ask and answer without saying the location. Detectives hunt the spy; the spy tries to work out the place.', 'Secret vote: pick who you suspect (not yourself). Votes are final; not voting in time counts as abstaining.', 'If the most-voted player is the spy, they get 20 seconds to guess the place from 12 options. Right = spy wins; wrong or timeout = detectives win.', 'If an innocent is caught, the vote ties, or nobody votes: the spy wins.'],
  },
}
const ACH = [
  { k: 'F', ar: 'أول فوز', en: 'First Win' },
  { k: 'S', ar: 'أول فوز كجاسوس', en: 'Master Spy' },
  { k: 'G', ar: 'خمّن المكان صح', en: 'Sharp Guess' },
  { k: 'V', ar: '١٠ أصوات صح', en: 'Spy Hunter' },
  { k: 'W', ar: '٣ انتصارات ورا بعض', en: 'Win Streak' },
]
const fmt = (n) => Number(n || 0).toLocaleString('en-US')
const errMsg = (e, t) => e?.response?.message || t.err
const api = (path, body) => pb.send('/api/kemet/spy/' + path, body ? { method: 'POST', body, requestKey: null } : { requestKey: null })
const mmss = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }
const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

function Who({ uid, name, size = 40, mic }) {
  const u = useUser(uid)
  const n = u?.name || name || '؟'
  return (
    <span className="spy-who">
      <Avatar text={n.charAt(0)} size={size} round src={u?.avatar} />
      {mic && <i className="spy-mic" aria-label="mic">🎙</i>}
    </span>
  )
}
function Name({ uid, name }) { const u = useUser(uid); return <>{u?.name || name || '؟'}</> }

function Confetti() {
  const bits = useMemo(() => Array.from({ length: 36 }, (_, i) => ({ l: (i * 37) % 100, d: (i % 9) * 0.18, r: (i * 53) % 360, w: 6 + (i % 4) * 2 })), [])
  if (reduced()) return null
  return <div className="spy-conf" aria-hidden="true">{bits.map((b, i) => <i key={i} style={{ left: b.l + '%', animationDelay: b.d + 's', transform: `rotate(${b.r}deg)`, width: b.w }} />)}</div>
}

export default function WhoIsTheSpy({ ctx }) {
  const { room = '', lang = 'ar', reportError, base = import.meta.env.BASE_URL } = ctx || {}
  const t = T[lang] || T.ar
  const img = (k) => base + 'games/who-is-the-spy/' + k + '.webp'
  const myId = pb.authStore.record?.id
  const guest = !!pb.authStore.record?.guest
  const [screen, setScreen] = useState('home') // home | game | top | how
  const [d, setD] = useState(null) // { me, set, lb, mine, members }
  const [qs, setQs] = useState([])
  const [qi, setQi] = useState(0)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [now, setNow] = useState(Date.now())
  const [open, setOpen] = useState(false) // كارت الدور مفتوح
  const [hidden, setHidden] = useState(false)
  const [pick, setPick] = useState('')
  const [ask, setAsk] = useState(false)
  const [snd, setSnd] = useState(loadSound)
  const [sndOpen, setSndOpen] = useState(false)
  const [topP, setTopP] = useState('week')
  const [top, setTop] = useState(null)
  const off = useRef(0), audio = useRef(null), lastPh = useRef(''), lastWarn = useRef(0), pend = useRef(false)
  if (!audio.current) audio.current = createAudio(snd)
  useEffect(() => () => audio.current?.close(), [])
  useEffect(() => { audio.current?.set(snd); saveSound(snd) }, [snd])
  const play = (k) => audio.current?.play(k)

  const load = useCallback(async (withQ) => {
    if (pend.current) return
    pend.current = true
    try {
      const r = await api('me?' + (room ? 'room=' + encodeURIComponent(room) + '&' : '') + (withQ ? 'q=1' : ''))
      off.current = r.now - Date.now()
      if (r.qs) { setQs(r.qs); setQi(Math.floor(Math.random() * r.qs.length)) }
      setD(r)
    } catch (e) { setMsg(errMsg(e, t)); reportError?.(e) } finally { pend.current = false }
  }, [room]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load(true) }, [load])
  // التحديثات اللحظية: أي تغيير في config/spylb_<room> → نجيب دوري من جديد. وكمان كل ٣ ثواني احتياطي
  useEffect(() => {
    if (!room) return
    let on = true, unsub = null
    pb.collection('config').subscribe('spylb_' + room, () => { if (on) load(false) }).then((u) => { unsub = u }).catch(() => {})
    const iv = setInterval(() => load(false), 3000)
    return () => { on = false; clearInterval(iv); try { unsub?.() } catch (_) { /* */ } }
  }, [room, load])
  useEffect(() => { const iv = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(iv) }, [])

  const lb = d?.lb && d.lb.status !== 'cancelled' ? d.lb : null
  const mine = d?.mine || null
  const sNow = now + off.current
  const left = lb?.phaseEnd ? lb.phaseEnd - sNow : 0
  const seats = (lb?.seats || []).filter(Boolean)
  const inLb = !!lb && seats.some((s) => s.u === myId)
  const host = lb?.host === myId
  const micSet = new Set((d?.members || []).map((m) => m.u))
  const nameOf = (u) => seats.find((s) => s.u === u)?.name || ''

  // الوقت خلص عندي: نطلب الحالة (السيرفر بيقدّم المرحلة)
  useEffect(() => { if (lb?.status === 'live' && lb.phaseEnd && left < -300 && left > -4000) load(false) }, [Math.floor(left / 1000)]) // eslint-disable-line react-hooks/exhaustive-deps
  // أصوات وتغيير المراحل
  useEffect(() => {
    if (!lb) return
    const k = lb.id + ':' + lb.round + ':' + lb.phase
    if (lastPh.current === k) return
    const first = !lastPh.current
    lastPh.current = k
    if (lb.phase === 'role') { setOpen(false); setHidden(false); setPick(''); setAsk(false); if (!first) play('file') }
    if (first) return
    if (lb.phase === 'vote') play('warn')
    if (lb.phase === 'guess') play('caught')
    if (lb.phase === 'done' && lb.results) {
      const mySpy = lb.results.spies.includes(myId), won = inLb && ((lb.results.win === 'spy') === mySpy)
      play(lb.results.why === 'guessOk' ? 'right' : lb.results.why === 'guessBad' || lb.results.why === 'timeout' ? 'wrong' : 'caught')
      setTimeout(() => play(won ? 'win' : 'wrong'), 900)
    }
  }, [lb?.id, lb?.round, lb?.phase]) // eslint-disable-line react-hooks/exhaustive-deps
  // تحذير آخر ١٠ ثواني
  useEffect(() => {
    if (!lb || lb.status !== 'live' || lb.phase === 'role') return
    const s = Math.ceil(left / 1000)
    if (s > 0 && s <= 10 && s !== lastWarn.current) { lastWarn.current = s; play('warn') }
  }, [Math.ceil(left / 1000)]) // eslint-disable-line react-hooks/exhaustive-deps
  // لو الماتش شغال وأنا فيه، افتح شاشة اللعبة على طول (رجوع بعد قطع النت)
  useEffect(() => { if (lb && (lb.status === 'live' || inLb) && screen === 'home') setScreen('game') }, [lb?.id, lb?.status]) // eslint-disable-line react-hooks/exhaustive-deps

  const act = async (action, extra = {}) => {
    if (busy) return
    setBusy(true); setMsg('')
    try {
      const r = await api('lobby', { action, room, id: lb?.id, ...extra })
      off.current = r.now - Date.now()
      setD((x) => ({ ...x, lb: r.lb, mine: r.mine }))
      return r
    } catch (e) { setMsg(errMsg(e, t)) } finally { setBusy(false) }
  }
  const loadTop = (p) => { setTopP(p); setTop(null); api('top?p=' + p).then(setTop).catch(() => setTop({ list: [], me: null })) }

  const loc = (o) => (o ? (lang === 'en' ? o.en : o.ar) : '')
  const Timer = ({ total }) => {
    const pct = total ? Math.max(0, Math.min(100, (left / (total * 1000)) * 100)) : 0
    return <div className={`spy-timer ${left < 10500 ? 'hot' : ''}`}><b>{mmss(left)}</b><span style={{ width: pct + '%' }} /></div>
  }

  // ===== الشاشات =====
  const Head = ({ title, onBack }) => (
    <div className="spy-head">
      <button type="button" className="spy-ib" onClick={onBack} aria-label={t.back}>{lang === 'en' ? '‹' : '›'}</button>
      <b>{title}</b>
      <button type="button" className="spy-ib" onClick={() => setSndOpen(true)} aria-label={t.sound}>{snd.mute ? '🔇' : '🔊'}</button>
    </div>
  )

  const home = (
    <div className="spy-home">
      <img className="spy-logo" src={img('game_icon')} alt={t.title} />
      {d?.me && (
        <div className="spy-stats">
          <div><b>{fmt(d.me.total)}</b><span>{t.total}</span></div>
          <div><b>{fmt(d.me.played)}</b><span>{t.played}</span></div>
          <div><b>{fmt(d.me.spyWins)}</b><span>{t.spyW}</span></div>
          <div><b>{fmt(d.me.detWins)}</b><span>{t.detW}</span></div>
        </div>
      )}
      <button type="button" className="spy-btn gold" disabled={guest} onClick={() => { setScreen('game'); load(false) }}>{guest ? t.guest : t.online}</button>
      {lb?.status === 'live' && !inLb && <p className="spy-muted">{t.live}</p>}
      <div className="spy-row">
        <button type="button" className="spy-btn" onClick={() => { setScreen('top'); loadTop(topP) }}>🏆 {t.top}</button>
        <button type="button" className="spy-btn" onClick={() => setScreen('how')}>❓ {t.how}</button>
      </div>
      {d?.me && (
        <div className="spy-ach">
          <small>{t.ach}</small>
          <div>{ACH.map((a) => <span key={a.k} className={d.me.ach?.includes(a.k) ? 'on' : ''}>{lang === 'en' ? a.en : a.ar}</span>)}</div>
        </div>
      )}
      <p className="spy-free">{t.free2}</p>
      {ctx?.back && <button type="button" className="spy-link" onClick={ctx.back}>{t.back}</button>}
    </div>
  )

  const lobbyView = () => {
    if (!room) return <p className="spy-muted">{t.noRoom}</p>
    const set = d?.set
    if (!lb || lb.status === 'done' && !inLb) {
      return (
        <div className="spy-card">
          <img className="spy-art" src={img('investigation')} alt="" />
          <button type="button" className="spy-btn gold" disabled={busy || guest} onClick={() => act('create', { talk: set?.talk, mode: 'free' })}>{t.create}</button>
        </div>
      )
    }
    const free = (d?.members || []).filter((m) => m.u !== myId && !seats.some((s) => s.u === m.u))
    return (
      <div className="spy-card">
        <div className="spy-sub">{t.players} ({seats.length}/{lb.max}) · {t.need(lb.min)}</div>
        <ul className="spy-seats">
          {seats.map((s) => (
            <li key={s.u} className={s.ready || s.u === lb.host ? 'rd' : ''}>
              <Who uid={s.u} name={s.name} mic={micSet.has(s.u)} />
              <span className="spy-nm">{s.name}{s.u === myId ? ` (${t.you})` : ''}</span>
              {s.u === lb.host ? <i className="spy-tag">{t.host}</i> : <i className="spy-tag">{s.ready ? t.ready : t.notReady}</i>}
              {host && s.u !== myId && <button type="button" className="spy-x" onClick={() => act('kick', { u: s.u })} aria-label={t.kick}>✕</button>}
            </li>
          ))}
        </ul>
        {host && (
          <div className="spy-opts">
            <label>{t.talkLen}
              <select value={lb.talk} onChange={(e) => act('opts', { talk: Number(e.target.value) })}>{(set?.talks || [180, 300, 600]).map((x) => <option key={x} value={x}>{x / 60} {t.min}</option>)}</select>
            </label>
            <label>{t.mode}
              <select value={lb.mode} onChange={(e) => act('opts', { mode: e.target.value })}><option value="free">{t.free}</option><option value="turn">{t.turn}</option></select>
            </label>
            <label className="spy-chk"><input type="checkbox" checked={!!lb.priv} onChange={(e) => act('opts', { priv: e.target.checked })} /> {t.priv}</label>
          </div>
        )}
        {!host && <div className="spy-sub">{t.talkLen}: {lb.talk / 60} {t.min} · {t.mode}: {lb.mode === 'turn' ? t.turn : t.free}</div>}
        {host && (
          <>
            <div className="spy-sub">{t.onMic}</div>
            {free.length ? (
              <ul className="spy-inv">{free.map((m) => (
                <li key={m.u}><Who uid={m.u} name={m.name} size={30} /> <span>{m.name}</span>
                  {lb.dec.includes(m.u) ? <i>{t.declined}</i> : lb.inv.includes(m.u) ? <i>{t.invited}</i> : <button type="button" onClick={() => act('invite', { u: m.u })}>{t.invite}</button>}
                </li>
              ))}</ul>
            ) : <p className="spy-muted">{t.noMic}</p>}
          </>
        )}
        <div className="spy-row">
          {!inLb && <button type="button" className="spy-btn gold" disabled={busy || guest} onClick={() => act('join')}>{t.join}</button>}
          {inLb && !host && lb.status === 'lobby' && <button type="button" className="spy-btn gold" disabled={busy} onClick={() => act('ready', { on: !seats.find((s) => s.u === myId)?.ready })}>{seats.find((s) => s.u === myId)?.ready ? t.notReady : t.ready}</button>}
          {host && <button type="button" className="spy-btn gold" disabled={busy || seats.length < lb.min} onClick={() => act('start')}>{t.start}</button>}
          {inLb && <button type="button" className="spy-btn" disabled={busy} onClick={() => act('leave')}>{t.leave}</button>}
        </div>
      </div>
    )
  }

  // شريط اللاعبين فوق (صور + المايك). اللي صوّت عليه علامة من غير ما نقول صوّت لمين
  const strip = (
    <div className="spy-strip">
      {(lb?.order?.length ? lb.order : seats.map((s) => s.u)).map((u) => (
        <div key={u} className={`spy-p ${lb?.voted?.includes(u) && lb.phase === 'vote' ? 'vt' : ''}`}>
          <Who uid={u} name={nameOf(u)} size={34} mic={micSet.has(u)} />
          <small><Name uid={u} name={nameOf(u)} /></small>
        </div>
      ))}
    </div>
  )

  const roleCard = mine && (
    <div className={`spy-role ${open && !hidden ? 'open' : ''}`}>
      {!open ? (
        <button type="button" className="spy-file" onClick={() => { setOpen(true); play('reveal') }}>
          <img src={img('secret_file')} alt="" />
          <span>{t.tapOpen}</span>
        </button>
      ) : hidden ? (
        <button type="button" className="spy-btn" onClick={() => setHidden(false)}>👁 {t.show}</button>
      ) : (
        <div className={`spy-flip ${mine.role}`}>
          <div className="spy-flip-in">
            <img className="spy-back" src={img('role_card')} alt="" />
            <div className="spy-front">
              <img src={img(mine.role === 'spy' ? 'spy' : 'detective')} alt="" />
              <b>{mine.role === 'spy' ? t.youSpy : t.youDet}</b>
              <div className="spy-loc"><small>{t.secret}</small><strong>{mine.role === 'spy' ? t.unknown : loc(mine.loc)}</strong></div>
              <p>{mine.role === 'spy' ? t.spyHint : t.detHint}</p>
              <button type="button" className="spy-link" onClick={() => setHidden(true)}>🙈 {t.hide}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )

  const talkView = () => {
    const n = lb.order.length, turnMs = (lb.set.turn || 30) * 1000
    const k = Math.floor(Math.max(0, sNow - lb.phaseAt) / turnMs)
    const cur = lb.order[k % n], nxt = lb.order[(k + 1) % n]
    return (
      <div className="spy-card">
        <div className="spy-sub">💬 {t.talk} · {t.left}</div>
        <Timer total={lb.set.talk} />
        {lb.set.mode === 'turn' && (
          <div className="spy-turn">
            <div><Who uid={cur} name={nameOf(cur)} size={48} mic={micSet.has(cur)} /><small>{t.speaker}</small><b><Name uid={cur} name={nameOf(cur)} /></b><em>{mmss(turnMs - ((sNow - lb.phaseAt) % turnMs))}</em></div>
            <div className="nx"><Who uid={nxt} name={nameOf(nxt)} size={34} /><small>{t.next}</small><Name uid={nxt} name={nameOf(nxt)} /></div>
          </div>
        )}
        {qs.length > 0 && (
          <div className="spy-q">
            {!ask ? <button type="button" className="spy-btn" onClick={() => setAsk(true)}>💡 {t.ask}</button> : (
              <>
                <p>{lang === 'en' ? qs[qi % qs.length][1] : qs[qi % qs.length][0]}</p>
                <button type="button" className="spy-link" onClick={() => setQi((x) => x + 1 + Math.floor(Math.random() * 7))}>{t.other} ↻</button>
              </>
            )}
          </div>
        )}
        {host && <button type="button" className="spy-btn gold" disabled={busy || sNow - lb.phaseAt < 30000} onClick={() => act('skip')}>🗳 {t.voteNow}</button>}
      </div>
    )
  }

  const voteView = () => {
    const done = mine?.vote
    const cands = lb.order.filter((u) => u !== myId)
    return (
      <div className="spy-card">
        <img className="spy-box" src={img('vote_box')} alt="" />
        <div className="spy-sub">🗳 {t.vote}</div>
        <Timer total={lb.set.vote} />
        <div className="spy-prog">{t.progress(lb.voted.length, lb.order.length)}</div>
        {!mine ? <p className="spy-muted">{t.spect}</p> : done ? (
          <p className="spy-ok">{t.votedOk}</p>
        ) : (
          <>
            <p className="spy-muted">{t.pick}</p>
            <div className="spy-cands">{cands.map((u) => (
              <button type="button" key={u} className={pick === u ? 'on' : ''} onClick={() => setPick(u)}>
                <Who uid={u} name={nameOf(u)} size={44} /><span><Name uid={u} name={nameOf(u)} /></span>
              </button>
            ))}</div>
            <button type="button" className="spy-btn gold" disabled={!pick || busy} onClick={() => setPick((p) => p && ('?' + p))}>{t.confirm}</button>
          </>
        )}
        {pick.startsWith('?') && (
          <div className="spy-modal" role="dialog">
            <div>
              <Who uid={pick.slice(1)} name={nameOf(pick.slice(1))} size={56} />
              <p>{t.sure}</p>
              <div className="spy-row">
                <button type="button" className="spy-btn gold" disabled={busy} onClick={async () => { const u = pick.slice(1); setPick(''); const r = await act('vote', { u }); if (r) play('vote') }}>{t.yes}</button>
                <button type="button" className="spy-btn" onClick={() => setPick(pick.slice(1))}>{t.no}</button>
              </div>
            </div>
          </div>
        )}
      </div>
    )
  }

  const guessView = () => (
    <div className="spy-card spy-alert">
      <img className="spy-caught" src={img('spy_caught')} alt="" />
      <b className="spy-big">{t.caught}</b>
      <Timer total={lb.set.guess} />
      {mine?.role === 'spy' ? (
        mine.guessed ? <p className="spy-ok">{t.sent}</p> : (
          <>
            <p>{t.guessYou}</p>
            <div className="spy-opts12">{(mine.opts || []).map((o) => <button type="button" key={o.id} disabled={busy} onClick={() => act('guess', { loc: o.id })}>{loc(o)}</button>)}</div>
          </>
        )
      ) : <p className="spy-muted">{t.guessWait(nameOf(lb.caught))}</p>}
    </div>
  )

  const resultView = () => {
    const r = lb.results
    if (!r) return null
    const spy = r.spies[0], mySpy = r.spies.includes(myId), won = inLb && ((r.win === 'spy') === mySpy)
    const tallies = Object.entries(r.tally || {}).sort((a, b) => b[1] - a[1])
    return (
      <div className={`spy-card spy-res ${r.win}`}>
        <Confetti />
        <img className="spy-trophy" src={img('trophy')} alt="" />
        <b className="spy-big">{r.win === 'spy' ? t.spyWin : t.detWin}</b>
        <p className="spy-muted">{t.why[r.why]}</p>
        {inLb && <p className={won ? 'spy-ok' : 'spy-bad'}>{won ? t.youWon : t.youLost} · +{fmt(r.pts[myId] || 0)} {t.pts}</p>}
        <div className="spy-facts">
          <div><small>{t.theSpy}</small><span><Who uid={spy} name={nameOf(spy)} size={36} /> <Name uid={spy} name={nameOf(spy)} /></span></div>
          <div><small>{t.place}</small><b>{loc(r.loc)}</b></div>
          <div><small>{t.guess}</small><b>{r.guess ? loc(r.guess) : t.noGuess}</b></div>
        </div>
        <div className="spy-sub">{t.votes}</div>
        <ul className="spy-tally">
          {lb.order.map((u) => (
            <li key={u} className={r.spies.includes(u) ? 'spy' : ''}>
              <Who uid={u} name={nameOf(u)} size={30} /><span><Name uid={u} name={nameOf(u)} /> {r.spies.includes(u) ? '🕶' : '🔍'}</span>
              <i>{tallies.find((x) => x[0] === u)?.[1] || 0}</i>
              <em>→ {r.votes[u] ? nameOf(r.votes[u]) : '—'}</em>
              <b>+{r.pts[u] || 0}</b>
            </li>
          ))}
        </ul>
        <div className="spy-row">
          {inLb && <button type="button" className="spy-btn gold" disabled={busy || lb.votes.includes(myId)} onClick={() => act('rematch')}>{lb.votes.includes(myId) ? t.voted2 : t.again} ({lb.votes.length}/{seats.length})</button>}
          {inLb && <button type="button" className="spy-btn" disabled={busy} onClick={() => act('leave')}>{t.leave}</button>}
          {ctx?.back && <button type="button" className="spy-btn" onClick={ctx.back}>{t.back}</button>}
        </div>
      </div>
    )
  }

  const game = () => {
    if (!lb || lb.status === 'lobby' || (lb.status === 'done' && !lb.results)) return lobbyView()
    return (
      <>
        {strip}
        {lb.status === 'live' && !mine && <p className="spy-muted spy-spect">👀 {t.spect}</p>}
        {lb.phase === 'role' && (
          <div className="spy-card">
            <div className="spy-sub">🗂 {t.role}</div>
            <Timer total={12} />
            {roleCard || <img className="spy-art" src={img('secret_file')} alt="" />}
          </div>
        )}
        {lb.status === 'live' && lb.phase !== 'role' && mine && <div className="spy-mini">{roleCard}</div>}
        {lb.phase === 'talk' && talkView()}
        {lb.phase === 'vote' && voteView()}
        {lb.phase === 'guess' && guessView()}
        {lb.status === 'done' && resultView()}
        {lb.status === 'live' && host && <button type="button" className="spy-link" onClick={() => act('cancel')}>{t.cancel}</button>}
      </>
    )
  }

  const topView = (
    <div className="spy-card">
      <div className="spy-tabs">
        <button type="button" className={topP === 'week' ? 'on' : ''} onClick={() => loadTop('week')}>{t.weekTop}</button>
        <button type="button" className={topP === 'all' ? 'on' : ''} onClick={() => loadTop('all')}>{t.allTop}</button>
      </div>
      {!top ? <p className="spy-muted">…</p> : top.list.length ? (
        <ol className="spy-top">{top.list.map((r, i) => <li key={r.uid} className={r.uid === myId ? 'me' : ''}><i>{i + 1}</i><Who uid={r.uid} name={r.name} size={30} /><span>{r.name}</span><b>{fmt(r.n)}</b></li>)}</ol>
      ) : <p className="spy-muted">{t.empty}</p>}
      {top?.me && <p className="spy-sub">{t.you}: #{top.me.rank} · {fmt(top.me.n)}</p>}
    </div>
  )
  const howView = (
    <div className="spy-card spy-how">
      <img className="spy-art" src={img('detective')} alt="" />
      <ol>{t.howText.map((x, i) => <li key={i}>{x}</li>)}</ol>
      <p className="spy-free">{t.free2}</p>
    </div>
  )

  return (
    <div className="spy-root" dir={lang === 'en' ? 'ltr' : 'rtl'} style={{ backgroundImage: `url(${img('background')})` }}>
      {screen === 'home' ? home : (
        <div className="spy-scr">
          <Head title={screen === 'top' ? t.top : screen === 'how' ? t.how : t.title} onBack={() => setScreen('home')} />
          {screen === 'game' && game()}
          {screen === 'top' && topView}
          {screen === 'how' && howView}
        </div>
      )}
      {msg && <div className="spy-toast" role="alert" onClick={() => setMsg('')}>{msg}</div>}
      {sndOpen && (
        <div className="spy-modal" role="dialog" onClick={(e) => { if (e.target === e.currentTarget) setSndOpen(false) }}>
          <div>
            <b>{t.sound}</b>
            <label className="spy-chk"><input type="checkbox" checked={snd.mute} onChange={(e) => setSnd((s) => ({ ...s, mute: e.target.checked }))} /> {t.mute}</label>
            <label>{t.vol}<input type="range" min="0" max="1" step="0.05" value={snd.vol} onChange={(e) => setSnd((s) => ({ ...s, vol: Number(e.target.value) }))} /></label>
            <button type="button" className="spy-btn gold" onClick={() => { setSndOpen(false); play('vote') }}>{t.close}</button>
          </div>
        </div>
      )}
    </div>
  )
}
