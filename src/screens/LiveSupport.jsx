import { useEffect, useRef, useState } from 'react'
import { Sheet } from '../components/ui.jsx'
import { getLiveStats, setLiveGoal } from '../live.js'

export function LiveGoal({ id, goal, label, onReached }) {
  const revision = goal?.revision
  const [progress, setProgress] = useState(null)
  // 🎉 الهدف اتحقق دلوقتي (مش كان متحقق من قبل ما نفتح): بنبلّغ اللايف علشان يعمل احتفال
  const reached = progress?.revision === revision ? progress.current >= goal?.target : null
  const was = useRef(null)
  useEffect(() => {
    if (reached === null) return
    if (was.current === false && reached) onReached?.()
    was.current = reached
  }, [reached]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { was.current = null }, [revision])
  useEffect(() => {
    if (!revision) return
    let disposed = false
    let timer
    async function read() {
      try {
        if (!document.hidden) {
          const { progress } = await getLiveStats(id)
          if (!disposed) setProgress(progress)
        }
      } catch { /* Try again while the broadcast is visible. */ }
      if (!disposed) timer = setTimeout(read, 7000)
    }
    read()
    return () => { disposed = true; clearTimeout(timer) }
  }, [id, revision])
  if (!goal || progress?.revision !== revision) return null
  const current = progress.current
  return <aside className="live-pro-goal">
    <b>{goal.name}</b>
    <progress aria-label={label('تقدّم هدف الدعم', 'Support goal progress')} value={Math.min(current, goal.target)} max={goal.target} />
    <span dir="auto">{current.toLocaleString()} / {goal.target.toLocaleString()} {goal.type === 'points' ? label('نقطة دعم', 'support points') : label('هدية', 'gifts')}</span>
    {current >= goal.target && <strong>{label('الهدف اتحقق', 'Goal reached')}</strong>}
  </aside>
}

export function LiveGoalEditor({ id, active, label, onClose }) {
  const [name, setName] = useState(active?.name || '')
  const [type, setType] = useState(active?.type || 'points')
  const [target, setTarget] = useState(active?.target || '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function save(clear) {
    setBusy(true)
    setError('')
    try {
      await setLiveGoal(id, clear ? { clear: true } : { name, target: Number(target), type })
      onClose()
    } catch (e) {
      setError(e?.response?.message || label('تعذّر حفظ الهدف', 'Could not save the goal'))
    } finally { setBusy(false) }
  }
  return <Sheet onClose={onClose}>
    <h2 className="sheet-title">{label('هدف الدعم', 'Support goal')}</h2>
    <form className="new-room" onSubmit={(event) => { event.preventDefault(); if (!busy) save(false) }}>
      <label>{label('اسم الهدف', 'Goal name')}<input className="input" required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} /></label>
      <label>{label('نوع الهدف', 'Goal type')}<select className="input" value={type} onChange={(e) => setType(e.target.value)}><option value="points">{label('نقاط الدعم', 'Support points')}</option><option value="gifts">{label('عدد الهدايا', 'Gift count')}</option></select></label>
      <label>{label('العدد المطلوب', 'Target')}<input className="input" required type="number" min={1} max={100000000} value={target} onChange={(e) => setTarget(e.target.value)} /></label>
      {active && <p>{label('حفظ هدف جديد يبدأ العد من الصفر.', 'Saving a new goal resets its progress.')}</p>}
      {error && <p role="alert">{error}</p>}
      <button className="btn-primary" type="submit" disabled={busy}>{label('احفظ الهدف', 'Save goal')}</button>
      {active && <button type="button" disabled={busy} onClick={() => save(true)}>{label('أنهِ الهدف', 'End goal')}</button>}
    </form>
  </Sheet>
}

export function LiveSummary({ id, label }) {
  const [summary, setSummary] = useState(null)
  const [error, setError] = useState(false)
  useEffect(() => {
    let active = true
    getLiveStats(id).then(({ summary }) => { if (active) setSummary(summary) }).catch(() => { if (active) setError(true) })
    return () => { active = false }
  }, [id])
  if (error) return <p role="alert">{label('تعذّر تحميل ملخّص البث', 'Could not load the stream summary')}</p>
  if (!summary) return null
  return <dl className="live-pro-summary">
    <dt>{label('مدة البث', 'Stream duration')}</dt><dd>{Math.floor(summary.duration / 60000)}:{String(Math.floor(summary.duration / 1000) % 60).padStart(2, '0')}</dd>
    <dt>{label('الهدايا المستلمة', 'Gifts received')}</dt><dd>{summary.gifts.toLocaleString()}</dd>
    <dt>{label('نقاط الدعم', 'Support points')}</dt><dd>{summary.points.toLocaleString()}</dd>
    {summary.audience && <>
      <dt>{label('أعلى عدد مشاهدين مرصود', 'Peak sampled viewers')}</dt><dd>{summary.audience.peak.toLocaleString()}</dd>
      <dt>{label('متوسط المشاهدين المرصود', 'Average sampled viewers')}</dt><dd>{summary.audience.average.toLocaleString(undefined, { maximumFractionDigits: 1 })}</dd>
    </>}
  </dl>
}
