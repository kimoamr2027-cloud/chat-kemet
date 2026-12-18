// 🎁 حيطة الهدايا: كل الهدايا اللي جات للعضو وعدد كل نوع، وتدوس على الهدية تعرف مين بعتها
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Sheet } from '../ui.jsx'
import { ar } from '../../utils.js'
import { pb } from '../../pb/client.js'
import { giftOf, useVGifts } from '../../gifts.js'

// 🎁 حيطة الهدايا: كل الهدايا اللي جاتله وعدد كل نوع، وتدوس على الهدية تعرف مين بعتها
export function GiftWall({ uid, name, mine }) {
  const [list, setList] = useState(null)
  const [pick, setPick] = useState(null)
  const [from, setFrom] = useState(null)
  useVGifts() // 🦁 هدايا الفيديو تظهر في الحائط برضه
  useEffect(() => { pb.send(`/api/kemet/giftwall?uid=${encodeURIComponent(uid)}`, { method: 'GET', requestKey: null }).then(setList).catch(() => setList([])) }, [uid])
  useEffect(() => {
    if (!pick) return
    setFrom(null)
    pb.send(`/api/kemet/giftwall/from?uid=${encodeURIComponent(uid)}&gift=${encodeURIComponent(pick)}`, { method: 'GET' }).then(setFrom).catch(() => setFrom([]))
  }, [pick, uid])
  const items = (list || []).filter((x) => giftOf(x.gift))
  const count = items.reduce((a, x) => a + x.n, 0)
  const g = pick && giftOf(pick)
  return (
    <div className="pv3-card">
      <h4>🎁 حيطة الهدايا {list !== null && <small>{ar(count)} هدية</small>}</h4>
      {list === null ? <p className="pv3-empty">بيحمّل...</p> : !items.length ? <p className="pv3-empty">{mine ? '🎁 أول هدية تجيلك هتظهر هنا' : `🎁 ابعت لـ ${name} أول هدية وتظهر هنا`}</p> : (
        <div className="pv3-gw">
          {items.map((x) => {
            const gi = giftOf(x.gift)
            return (
              <button key={x.gift} type="button" onClick={() => setPick(x.gift)} aria-label={`${gi.name} ×${x.n}`}>
                <em>×{ar(x.n)}</em>
                <span>{gi.img ? <img src={gi.img} alt="" loading="lazy" /> : gi.e}</span>
                <small>{gi.name}</small>
              </button>
            )
          })}
        </div>
      )}
      {g && (
        <Sheet onClose={() => setPick(null)}>
          <span className="grabber" aria-hidden="true" />
          <div className="gw-pick"><span className="gw-ic gw-ic-big">{g.img ? <img src={g.img} alt="" /> : g.e}</span><h2 className="sheet-title">{g.name}</h2></div>
          <p className="sheet-sub">مين بعت «{g.name}» لـ {name}</p>
          {from === null ? <p className="game-hint">بيحمّل...</p> : from.map((s, i) => (
            <Link key={s.uid} to={`/u/${s.uid}`} className="top-member" onClick={() => setPick(null)}><span className="top-rank">{['🥇', '🥈', '🥉'][i] || ar(i + 1)}</span><span className="top-name">{s.name}</span><span className="hbar-val">×{ar(s.n)}</span></Link>
          ))}
        </Sheet>
      )}
    </div>
  )
}
