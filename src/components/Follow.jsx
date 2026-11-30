// 👥 قايمة المتابعين / اللي بيتابعهم
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Sheet, Avatar } from './ui.jsx'
import { followList } from '../follow.js'
import { colorIndex } from '../rooms.js'
import { ar } from '../utils.js'

export function FollowListSheet({ uid, kind, name, onClose }) {
  const [list, setList] = useState(null)
  useEffect(() => { followList(uid, kind).then(setList).catch(() => setList([])) }, [uid, kind])
  return (
    <Sheet onClose={onClose}>
      <span className="grabber" aria-hidden="true" />
      <h2 className="sheet-title">{kind === 'followers' ? `👥 متابعين ${name}` : `👥 ${name} بيتابع`}{list ? ` (${ar(list.length)})` : ''}</h2>
      {list === null ? <p className="game-hint">بيحمّل...</p> : list.length === 0 ? <p className="game-hint">{kind === 'followers' ? 'لسه محدش بيتابعه' : 'لسه مش بيتابع حد'}</p> : (
        <div className="fol-list">
          {list.map((p) => (
            <Link key={p.id} to={`/u/${p.id}`} className="fol-row" onClick={onClose}>
              <Avatar text={(p.name || '؟').charAt(0)} c={colorIndex(p.id)} size={42} round src={p.avatar} uid={p.id} />
              <span><b>{p.name}</b>{p.num ? <small dir="ltr">ID {p.num}</small> : null}</span>
            </Link>
          ))}
        </div>
      )}
    </Sheet>
  )
}
