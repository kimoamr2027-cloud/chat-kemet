// اختصار مهام العضو في صفحة الحفلات
import { GoldIcon } from './SkinArt.jsx'
import { useEffect, useState } from 'react'
import { Sheet } from './ui.jsx'
import { pb } from '../pb/client.js'
import { ar } from '../utils.js'
import { FirstTasks, shownTask } from './Newcomers.jsx'
import { Link } from 'react-router-dom'
import { useRewardsPublic } from '../welcome.js'
import './welcome/welcome.css'

const IS_PB = import.meta.env.VITE_BACKEND === 'pb'
function useJSON(path, every = 120000) {
  const [d, setD] = useState(null)
  useEffect(() => {
    if (!IS_PB) return
    let alive = true
    const load = () => pb.send(path, { method: 'GET' }).then((r) => alive && setD(r)).catch(() => {})
    load()
    const t = setInterval(() => { if (document.visibilityState === 'visible') load() }, every)
    return () => { alive = false; clearInterval(t) }
  }, [path, every])
  return d
}

export default function KemetStrip({ showToast, noRewards = false }) {
  const [open, setOpen] = useState(false)
  const rawTasks = useJSON('/api/kemet/tasks', 300000)
  const tasks = rawTasks?.tasks ? { ...rawTasks, tasks: rawTasks.tasks.filter(shownTask) } : rawTasks
  const openTasks = tasks && !tasks.expired ? tasks.tasks.filter((t) => !t.claimed && !t.locked) : []
  const doneTasks = tasks?.tasks ? tasks.tasks.filter((t) => t.claimed).length : 0
  const pub = useRewardsPublic()
  const rewards = !noRewards && !!(pub && (pub.streakOn || pub.levelsOn || pub.wheelOn))
  return (
    <>
      {(openTasks.length > 0 || rewards) && (
        <div className="kemet-strip">
          {rewards && <Link to="/rewards" className="ks-tile ks-rewards">
            <span className="ks-ic" aria-hidden="true">🎁</span>
            <b>مكافآتي</b>
            <small>{pub.wheelOn ? 'لفّة مجانية النهارده' : 'أيام الدخول والمستوى'}</small>
          </Link>}
          {openTasks.length > 0 && <button type="button" className="ks-tile ks-hot" onClick={() => setOpen(true)}>
            <span className="ks-ic" aria-hidden="true"><GoldIcon name="calendar" size={32} /></span>
            <b>مهامك</b>
            <small>{ar(doneTasks)} من {ar(tasks.tasks.length)}</small>
          </button>}
        </div>
      )}
      {open && (
        <Sheet onClose={() => setOpen(false)}>
          <span className="grabber" aria-hidden="true" />
          <div className="ks-sheet"><FirstTasks showToast={showToast} inSheet /></div>
        </Sheet>
      )}
    </>
  )
}
