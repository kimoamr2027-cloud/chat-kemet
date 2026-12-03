// 💪 منصة أكبر ٣ داعمين الشهر ده: الأول في النص وأكبر وفوقه تاج، التاني يمين، التالت شمال
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Avatar } from './ui.jsx'
import { Coin, fmtCoins } from './Coins.jsx'
import { useUser } from '../dm.js'
import { supportersOf } from '../pk.js'
import { colorIndex } from '../rooms.js'
import { ar } from '../utils.js'

function Slot({ s, rank, small }) {
  const u = useUser(s?.uid || null)
  const size = small ? (rank === 1 ? 56 : 44) : (rank === 1 ? 74 : 58)
  const body = (
    <>
      {rank === 1 && <span className="me-sup-crown" aria-hidden="true">👑</span>}
      <span className="me-sup-n">{ar(rank)}</span>
      <span className="me-sup-face">
        {s ? <Avatar text={(s.name || '؟').charAt(0)} c={colorIndex(s.uid)} size={size} round src={u?.avatar} /> : <i style={{ width: size, height: size }}>?</i>}
      </span>
      <b>{s ? s.name : 'مستني داعم'}</b>
      {s && <small><Coin /> {fmtCoins(s.n)}</small>}
    </>
  )
  return s
    ? <Link to={`/u/${s.uid}`} className={`me-sup me-sup-${rank}`}>{body}</Link>
    : <span className={`me-sup me-sup-${rank} me-sup-empty`}>{body}</span>
}

export function SupPodium({ uid, mine, small, compact }) {
  const [list, setList] = useState(null)
  useEffect(() => { supportersOf(uid).then(setList).catch(() => setList([])) }, [uid])
  if (list === null) return null
  // في البروفيل: لو مفيش داعمين، سطر واحد بدل ٣ دواير فاضية
  if (compact && list.length === 0) return <p className="me-sups-line">💪 {mine ? 'أول ما حد يبعتلك هدية هيظهر هنا كأكبر داعم' : 'ابعتله هدية وابقى أول داعم ليه'}</p>
  return (
    <section className={`me-sups${small ? ' me-sups-sm' : ''}`}>
      <span className="me-sups-h">💪 أكبر الداعمين الشهر ده</span>
      <div className="me-sups-row">
        <Slot s={list[1]} rank={2} small={small} />
        <Slot s={list[0]} rank={1} small={small} />
        <Slot s={list[2]} rank={3} small={small} />
      </div>
      {list.length === 0 && <p className="me-sups-empty">{mine ? '🎁 أول ما حد يبعتلك هدية هيظهر هنا في المركز الأول' : '🎁 ابعتله هدية وابقى أول داعم ليه'}</p>}
    </section>
  )
}
