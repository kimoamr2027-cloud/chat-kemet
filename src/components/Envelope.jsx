// 🧧 ظرف العيدية في الغرفة الصوتية: حد يرمي ظرف كوينز، وأول N يدوسوا ياخدوا نصيب عشوائي (كوينز حظ)
import { useEffect, useState } from 'react'
import { pb } from '../pb/client.js'
import { Sheet } from './ui.jsx'
import { fmtCoins, Coin, useMyCoins } from './Coins.jsx'
import { ar } from '../utils.js'

const TOTALS = [1000, 2000, 5000, 10000, 20000]
const COUNTS = [5, 10, 20]
const errMsg = (e) => e?.response?.message || 'حصلت مشكلة، جرب تاني'

// 💌 ظرف مرسوم (بدل إيموجي 🧧): أحمر ودهبي وعليه ختم عنخ
export function EnvIcon({ size = 40 }) {
  return (
    <svg className="env-svg" width={size} height={size * 1.2} viewBox="0 0 50 60" aria-hidden="true">
      <defs><linearGradient id="envg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#e2343c" /><stop offset="1" stopColor="#9b1019" /></linearGradient></defs>
      <rect x="3" y="3" width="44" height="54" rx="6" fill="url(#envg)" stroke="#F7DC8C" strokeWidth="2.5" />
      <path d="M3 9 Q25 30 47 9" fill="#b81b24" stroke="#F7DC8C" strokeWidth="2.5" />
      <circle cx="25" cy="27" r="9" fill="#F2C24E" stroke="#a86b12" strokeWidth="1.5" />
      <path d="M25 31.5v5M21.5 26h7M25 26c-2.6 0-3.6-2-3.6-3.4 0-1.7 1.6-3 3.6-3s3.6 1.3 3.6 3c0 1.4-1 3.4-3.6 3.4z" stroke="#8a4a08" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      <path d="M10 45h30M13 50h24" stroke="#F7DC8C" strokeWidth="1.4" strokeLinecap="round" opacity=".7" />
    </svg>
  )
}

const toEnv = (r) => ({ id: r.id, from: r.from, fromName: r.fromName, total: r.total, n: r.n, left: r.left, got: r.got || [], expires: r.expires, done: r.done })

export function useEnvelopes(room) {
  const [list, setList] = useState([])
  useEffect(() => {
    if (!room) return undefined
    let dead = false
    const load = () => pb.collection('envelopes').getFullList({ filter: pb.filter('room = {:r} && done = false', { r: room }), sort: 'created', requestKey: null })
      .then((rs) => { if (!dead) setList(rs.map(toEnv)) }).catch(() => {})
    load()
    let un = null
    pb.collection('envelopes').subscribe('*', (ev) => { if (ev.record?.room === room) load() }, { filter: pb.filter('room = {:r}', { r: room }) })
      .then((u) => { if (dead) u(); else un = u }).catch(() => {})
    const t = setInterval(() => setList((l) => l.filter((x) => x.expires > Date.now())), 15000)
    return () => { dead = true; clearInterval(t); if (un) un() }
  }, [room])
  return list.filter((x) => x.expires > Date.now() && !x.done)
}

// الظرف اللي بيطير في الغرفة + زرار ترمي ظرف + نتيجة الفتح
export function EnvelopeLayer({ room, me, sheetOpen, onSheet, showToast }) {
  const list = useEnvelopes(room)
  const [res, setRes] = useState(null)
  const [busy, setBusy] = useState(false)
  const ready = list.find((x) => x.from !== me && !x.got.some((g) => g.uid === me))
  async function grab(env) {
    if (busy) return
    setBusy(true)
    try {
      const r = await pb.send('/api/kemet/envelope/grab', { method: 'POST', body: { id: env.id }, requestKey: null })
      setRes({ ...r, fromName: env.fromName, total: env.total, n: env.n })
    } catch (e) { showToast(errMsg(e)) }
    setBusy(false)
  }
  return (
    <>
      {ready && !res && (
        <button type="button" className="env-fly" onClick={() => grab(ready)} disabled={busy}>
          <span className="env-ic"><EnvIcon size={40} /></span>
          <b>عيدية من {ready.fromName}</b>
          <small>دوس وافتحها — فاضل {ar(ready.left)}</small>
        </button>
      )}
      {res && <EnvResult r={res} me={me} onClose={() => setRes(null)} />}
      {sheetOpen && <DropSheet room={room} list={list} me={me} onClose={() => onSheet(false)} showToast={showToast} />}
    </>
  )
}

function EnvResult({ r, me, onClose }) {
  const got = [...(r.got || [])].sort((a, b) => b.amt - a.amt)
  return (
    <div className="env-res" role="dialog" aria-label="العيدية" onClick={onClose}>
      <div className="env-card" onClick={(e) => e.stopPropagation()}>
        <span className="env-big"><EnvIcon size={58} /></span>
        <small>عيدية من {r.fromName}</small>
        <b className="env-amt"><Coin size="sm" /> {fmtCoins(r.amt)}</b>
        <small className="env-note">{r.again ? 'انت خدت نصيبك من الظرف ده قبل كده' : 'اتحطّوا في كوينز الحظ 🍀 (للألعاب والهدايا)'}</small>
        <div className="env-list">
          {got.map((g, i) => (
            <div key={g.uid} className={`env-row ${g.uid === me ? 'me' : ''}`}><span>{i === 0 && got.length > 1 ? '👑 ' : ''}{g.name}</span><b>{fmtCoins(g.amt)}</b></div>
          ))}
        </div>
        <small className="env-note">خدوا {ar(got.length)} من {ar(r.n)}</small>
        <button type="button" className="btn-primary" onClick={onClose}>تمام 🎉</button>
      </div>
    </div>
  )
}

function DropSheet({ room, list, me, onClose, showToast }) {
  const { wallet, admin } = useMyCoins()
  const [total, setTotal] = useState(TOTALS[0])
  const [n, setN] = useState(COUNTS[0])
  const [busy, setBusy] = useState(false)
  async function drop() {
    if (!admin && (wallet?.coins ?? 0) < total) return showToast('رصيدك مش مكفي 🪙')
    setBusy(true)
    try {
      await pb.send('/api/kemet/envelope/drop', { method: 'POST', body: { room, total, n }, requestKey: null })
      showToast('💌 رميت الظرف في الغرفة!')
      onClose()
    } catch (e) { showToast(errMsg(e)) }
    setBusy(false)
  }
  return (
    <Sheet onClose={onClose}>
      <span className="grabber" aria-hidden="true" />
      <h2 className="sheet-title">💌 ارمي عيدية في الغرفة</h2>
      <p className="sheet-sub">اختار المبلغ وعدد اللي هياخدوا. كل واحد بياخد نصيب عشوائي، والظرف بيفضل ٥ دقايق — اللي يفضل منه بيرجعلك.</p>
      <p className="env-lbl">المبلغ</p>
      <div className="env-opts">
        {TOTALS.map((t) => <button key={t} type="button" className={`env-opt ${total === t ? 'on' : ''}`} onClick={() => setTotal(t)}><Coin size="sm" /> {fmtCoins(t)}</button>)}
      </div>
      <p className="env-lbl">هياخدوا كام واحد</p>
      <div className="env-opts">
        {COUNTS.map((c) => <button key={c} type="button" className={`env-opt ${n === c ? 'on' : ''}`} onClick={() => setN(c)}>{ar(c)} أشخاص</button>)}
      </div>
      <button type="button" className="btn-primary" disabled={busy} onClick={drop}>ارمي الظرف — <Coin size="sm" /> {admin ? 'ببلاش' : fmtCoins(total)}</button>
      <small className="v-bgby">رصيدك: {fmtCoins(wallet?.coins ?? 0)}</small>
      {list.length > 0 && (
        <>
          <p className="env-lbl">ظروف مفتوحة دلوقتي</p>
          {list.map((x) => <div key={x.id} className="env-row"><span>💌 {x.from === me ? 'ظرفك' : x.fromName}</span><b>فاضل {ar(x.left)} من {ar(x.n)}</b></div>)}
        </>
      )}
    </Sheet>
  )
}
