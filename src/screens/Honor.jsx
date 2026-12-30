// 🏆 لوحة الشرف: الأغنى (بعتوا هدايا) + الأكثر جاذبية (استلموا) + الغرف — النهارده / الأسبوع / الشهر / الشهر اللي فات
// الرسومات (الخلفية والإطارات والمنصة والشارات) في src/assets/rank2 — رسم خاص بينا من غير وشوش ولا أسامي
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Back } from '../components/Icons.jsx'
import { Avatar } from '../components/ui.jsx'
import { useAvatar } from '../dm.js'
import { colorIndex } from '../rooms.js'
import { useAuth } from '../auth.jsx'
import { ar } from '../utils.js'
import { useHonor } from '../party.js'
import { cv } from '../cu.js'
import bg from '../assets/rank2/bg.webp'
import f1 from '../assets/rank2/f1.webp'
import f2 from '../assets/rank2/f2.webp'
import f3 from '../assets/rank2/f3.webp'
import crown from '../assets/rank2/crown.webp'
import wings from '../assets/rank2/wings.webp'
import ban2 from '../assets/rank2/ban2.webp'
import ban3 from '../assets/rank2/ban3.webp'
import './honor-royal.css'

const coin = `${import.meta.env.BASE_URL}coin-sm.webp`
const PERIODS = [['day', 'النهارده'], ['week', 'الأسبوع'], ['month', 'الشهر'], ['lastmonth', 'الشهر اللي فات']]
const KINDS = [['givers', 'الأغنى'], ['takers', 'الأكثر جاذبية'], ['rooms', 'الغرف']]
const WHEN = { day: 'النهارده', week: 'الأسبوع ده', month: 'الشهر ده', lastmonth: 'الشهر اللي فات' }
const SPOT = [{ frame: f1 }, { frame: f2, ban: ban2 }, { frame: f3, ban: ban3 }]

// 12.8M / 9.46K
function fmt(n) {
  const a = Math.abs(n)
  const t = (v, s) => `${Number(v.toFixed(v >= 100 ? 0 : v >= 10 ? 1 : 2))}${s}`
  if (a >= 1e9) return t(n / 1e9, 'B')
  if (a >= 1e6) return t(n / 1e6, 'M')
  if (a >= 1e4) return t(n / 1e3, 'K')
  return String(Math.round(n))
}
const coins = (n) => fmt(cv(n))

// صورة العضو من غير إطاره (علشان إطار الترتيب هو اللي يبان)
function Plain({ uid, name, size }) {
  const src = useAvatar(uid)
  return <Avatar text={(name || '؟').charAt(0)} c={colorIndex(uid)} size={size} round src={src || undefined} />
}
// في القايمة: بإطاره لو لابس
function Face({ uid, name, size }) {
  const src = useAvatar(uid)
  return <Avatar text={(name || '؟').charAt(0)} c={colorIndex(uid)} size={size} round src={src || undefined} uid={uid} />
}

// ✨ لمعة بتعدّي على الرسمة نفسها (ماسك بنفس الصورة)
const Glint = ({ src, className = '' }) => <span className={`hr-glint ${className}`} style={{ '--m': `url(${src})` }} aria-hidden="true" />

function Spot({ x, k }) {
  const S = SPOT[k]
  const size = k === 0 ? 168 : 92
  const inner = (
    <>
      <span className="hr-frame" style={{ width: size, height: size }}>
        {k === 0 && <span className="hr-rays" aria-hidden="true" />}
        {k === 0 && <span className="hr-wingbox"><img className="hr-wings-img" src={wings} alt="" aria-hidden="true" draggable="false" /><Glint src={wings} /></span>}
        <span className="hr-face">{x ? <Plain uid={x.uid} name={x.name} size={Math.round(size * 0.5)} /> : <i>؟</i>}</span>
        <img className="hr-art" src={S.frame} alt="" aria-hidden="true" draggable="false" />
        <Glint src={S.frame} className="hr-glint-frame" />
        {k === 0 && <span className="hr-crownbox"><img src={crown} alt="" aria-hidden="true" draggable="false" /><Glint src={crown} /></span>}
        {[0, 1, 2, 3].map((i) => <i key={i} className={`hr-spark hr-spark-${i}`} aria-hidden="true" />)}
      </span>
      <span className="hr-badge">TOP {k + 1}</span>
      <b className="hr-name"><bdi>{x ? x.name : '—'}</bdi></b>
    </>
  )
  const score = x && <span className="hr-score"><img src={coin} alt="" />{coins(x.n)}</span>
  return (
    <Link to={x ? `/u/${x.uid}` : '#'} className={`hr-spot hr-spot-${k + 1}${x ? '' : ' is-empty'}`} onClick={x ? undefined : (e) => e.preventDefault()}
      aria-label={x ? `المركز ${ar(k + 1)}: ${x.name}` : `المركز ${ar(k + 1)} فاضي`}>
      {S.ban ? <span className="hr-ban" style={{ backgroundImage: `url(${S.ban})` }}>{inner}</span> : inner}
      {score}
    </Link>
  )
}

export default function Honor() {
  const navigate = useNavigate()
  const { user, profile } = useAuth()
  const [p, setP] = useState('day')
  const [kind, setKind] = useState('givers')
  const d = useHonor(p)
  const list = d ? d[kind] || [] : null
  const back = () => (window.history.length > 1 ? navigate(-1) : navigate('/rooms'))
  const people = kind !== 'rooms'
  const mine = list && people ? list.findIndex((x) => x.uid === user.uid) : -1
  const rooms = list && !people ? [...list, ...(d.voice || []).map((v) => ({ ...v, voice: true }))] : []
  return (
    <main className="screen hr-screen">
      <div className="hr-bg" style={{ backgroundImage: `url(${bg})` }} aria-hidden="true" />
      <div className="hr-scroll">
      <header className="hr-head">
        <button type="button" aria-label="رجوع" className="hr-icon" onClick={back}><Back /></button>
        <h1>الترتيب</h1>
        <span className="hr-icon" aria-hidden="true" />
      </header>
      <div className="hr-kinds" role="tablist">
        {KINDS.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={kind === k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>{l}</button>)}
      </div>
      <div className="hr-periods" role="tablist">
        {PERIODS.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={p === k} className={p === k ? 'on' : ''} onClick={() => setP(k)}>{l}</button>)}
      </div>
      <div className="hr-body">
        {list === null && <p className="hr-empty">بيحمّل...</p>}
        {list?.length === 0 && <p className="hr-empty">لسه مفيش حد هنا {WHEN[p]}{p !== 'lastmonth' ? ' — كن الأول! 🔥' : ''}</p>}
        {people && list?.length > 0 && (
          <div className="hr-stage">
            <div className="hr-dust" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ '--i': i }} />)}</div>
            <div className="hr-spots"><Spot x={list[1]} k={1} /><Spot x={list[0]} k={0} /><Spot x={list[2]} k={2} /></div>
            <span className="hr-floor" aria-hidden="true" />
          </div>
        )}
        {people && list?.slice(3).map((x, i) => (
          <Link key={x.uid} to={`/u/${x.uid}`} className={`hr-row${x.uid === user.uid ? ' hr-me-row' : ''}`}>
            <span className="hr-rank">{i + 4}</span>
            <Face uid={x.uid} name={x.name} size={42} />
            <b><bdi>{x.name}</bdi></b>
            <span className="hr-val"><img src={coin} alt="" />{coins(x.n)}</span>
          </Link>
        ))}
        {!people && rooms.map((r, i) => (
          <Link key={(r.voice ? 'v' : 'r') + r.id} to={r.voice ? `/voice/${r.id}` : `/rooms/${r.id}`} className="hr-row">
            <span className="hr-rank">{i + 1}</span>
            <Avatar text={(r.name || '؟').replace(/^غرفة /, '').charAt(0)} c={i} size={42} src={r.photo || undefined} />
            <b><bdi>{r.voice ? '🎙 ' : ''}{r.name}</bdi></b>
            <span className="hr-val">{r.voice ? <><img src={coin} alt="" />{coins(r.n)}</> : `💬 ${fmt(r.n)}`}</span>
          </Link>
        ))}
      </div>
      </div>
      {people && list && (
        <div className="hr-mebar">
          <span className="hr-rank">{mine >= 0 ? mine + 1 : '—'}</span>
          <Face uid={user.uid} name={profile?.name} size={44} />
          <span className="hr-me-t"><b>انت</b><small>{mine >= 0 ? `انت رقم ${ar(mine + 1)} ${WHEN[p]} 🎉` : kind === 'givers' ? 'ابعت هدية في أي غرفة وادخل الترتيب' : 'خليك على المايك واستقبل هدايا وادخل الترتيب'}</small></span>
          {mine >= 0 && <span className="hr-val"><img src={coin} alt="" />{coins(list[mine].n)}</span>}
        </div>
      )}
    </main>
  )
}
