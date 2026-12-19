// 🎁 مكافآتي: أيام الدخول ورا بعض + مكافآت المستوى + عجلة الحظ اليومية
// ⚠️ مفيش كوينز: كل المكافآت قطع لأيام (إطار/دخلة/فقاعة/موجة/خلفية) والأدمن هو اللي بيحددها
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Back } from '../components/Icons.jsx'
import { useToast } from '../components/ui.jsx'
import { rewardsMe, rewardsSpin } from '../welcome.js'
import { ar } from '../utils.js'
import '../components/welcome/welcome.css'

const ICON = { frame: '🖼️', entry: '🎬', wave: '🌊', theme: '🏛️', bubble: '💬' }
const COLORS = ['#7c4dff', '#ff7ab6', '#ffb74d', '#4dd0e1', '#81c784', '#e57373', '#ba68c8', '#ffd54f']
const err = (e) => e?.response?.message || e?.message || 'حصلت مشكلة'
const Items = ({ items }) => <ul className="rw-items">{items.map((it) => <li key={it.kind + it.id}><i>{ICON[it.kind] || '🎁'}</i>{it.name} <b>{ar(it.days)} يوم</b></li>)}</ul>

export default function Rewards() {
  const [d, setD] = useState(null)
  const [toast, showToast] = useToast()
  const navigate = useNavigate()
  const load = () => rewardsMe().then(setD).catch((e) => showToast(err(e)))
  useEffect(() => { load() }, [])
  const none = d && !d.streak.on && !d.levels.on && !d.wheel.on
  return (
    <main className="screen">
      <header className="head head-tight">
        <div className="head-row">
          <button type="button" aria-label="رجوع" className="icon-btn" onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/'))}><Back /></button>
          <h1 className="h-mid">🎁 مكافآتي</h1>
        </div>
      </header>
      <div className="kemet-bg list rw">
        {!d && <p className="empty">بيحمّل...</p>}
        {none && <p className="empty">مفيش مكافآت شغالة دلوقتي — ارجع بعدين 🌙</p>}
        {d?.wheel.on && d.wheel.slots.length > 0 && <Wheel w={d.wheel} onDone={load} showToast={showToast} />}
        {d?.streak.on && d.streak.steps.length > 0 && <Streak s={d.streak} />}
        {d?.levels.on && d.levels.steps.length > 0 && <Levels l={d.levels} />}
        {d && <p className="rw-note">القطع بتتلبس لوحدها لو مش لابس حاجة، وتقدر تغيّرها من <Link to="/me">بروفايلك</Link>.</p>}
      </div>
      {toast}
    </main>
  )
}

function Streak({ s }) {
  const max = s.steps[s.steps.length - 1].at
  const pos = s.n ? ((s.n - 1) % max) + 1 : 0
  const next = s.steps.find((x) => x.at > pos) || s.steps[0]
  const left = next.at > pos ? next.at - pos : max - pos + next.at
  return (
    <section className="wa-card rw-card">
      <div className="rw-flame"><span aria-hidden="true">🔥</span><b>{ar(s.n)}</b><small>{s.n === 1 ? 'يوم' : 'أيام ورا بعض'}</small></div>
      <div className="rw-track" aria-hidden="true">
        {Array.from({ length: max }, (_, i) => { const day = i + 1, step = s.steps.find((x) => x.at === day); return <i key={day} className={`${day <= pos ? 'on' : ''}${step ? ' gift' : ''}`}>{step ? '🎁' : ''}</i> })}
      </div>
      <p className="wa-hint">{s.today ? '✓ اتحسب النهارده. ' : ''}فاضل {left === 1 ? 'يوم واحد' : left === 2 ? 'يومين' : `${ar(left)} أيام`} على الهدية الجاية — افتح كيمت كل يوم ومتقطعش.</p>
      {s.steps.map((x) => <div key={x.at} className={`rw-step${pos >= x.at ? ' done' : ''}`}><b>يوم {ar(x.at)}</b><Items items={x.items} /></div>)}
      <small className="rw-best">أطول سلسلة ليك: {ar(s.best)} يوم</small>
    </section>
  )
}

function Levels({ l }) {
  return (
    <section className="wa-card rw-card">
      <h3>⭐ مكافآت المستوى <small>مستواك دلوقتي {ar(l.level)}</small></h3>
      {l.steps.map((x) => (
        <div key={x.at} className={`rw-step${x.got ? ' done' : ''}`}>
          <b>{x.got ? '✓' : l.level >= x.at ? '🎁' : '🔒'} مستوى {ar(x.at)}</b>
          <Items items={x.items} />
        </div>
      ))}
      <p className="wa-hint">المستوى بيزيد لما تقعد في الغرف وتكتب في الشات وتبعت هدايا.</p>
    </section>
  )
}

function Wheel({ w, onDone, showToast }) {
  const n = w.slots.length, seg = 360 / n
  const [rot, setRot] = useState(0)
  const [busy, setBusy] = useState(false)
  const [won, setWon] = useState(null)
  const bg = `conic-gradient(${w.slots.map((_, i) => `${COLORS[i % COLORS.length]} ${i * seg}deg ${(i + 1) * seg}deg`).join(',')})`
  const spin = async () => {
    setBusy(true); setWon(null)
    try {
      const r = await rewardsSpin()
      // الخانة رقم i في النص فوق (المؤشر فوق)
      const target = 360 * 5 + (360 - (r.slot * seg + seg / 2))
      setRot((x) => x - (x % 360) + target)
      setTimeout(() => { setWon(r); setBusy(false); onDone?.() }, 4200)
    } catch (e) { showToast(err(e)); setBusy(false) }
  }
  return (
    <section className="wa-card rw-card">
      <h3>🎡 عجلة الحظ اليومية <small>لفّة مجانية كل يوم</small></h3>
      <div className="rw-wheel-wrap">
        <span className="rw-pin" aria-hidden="true">▼</span>
        <div className="rw-wheel" style={{ background: bg, transform: `rotate(${rot}deg)` }}>
          {w.slots.map((s, i) => <span key={i} className="rw-slot" style={{ transform: `rotate(${i * seg + seg / 2}deg)` }}><i>{ICON[s.kind] || '🎁'}</i></span>)}
        </div>
      </div>
      {won ? <div className="rw-won" role="status">{won.given ? <>🎉 كسبت {won.item.name} <b>{ar(won.item.days)} يوم</b></> : <>طلعلك {won.item.name}، بس معاك واحدة شغالة من نفس النوع فماتغيرتش</>}</div>
        : <button type="button" className="btn-primary" disabled={busy || w.spun} onClick={spin}>{w.spun ? '✓ لفّيت النهارده — استنى لبكرة' : busy ? 'بتلف...' : '🎡 لف العجلة'}</button>}
      <ul className="rw-items rw-legend">{w.slots.map((s, i) => <li key={i}><i style={{ background: COLORS[i % COLORS.length] }} />{s.name} <b>{ar(s.days)} يوم</b></li>)}</ul>
    </section>
  )
}
