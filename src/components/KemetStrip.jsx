// شريط صغير فوق الغرف: مهامك ونجم الأسبوع (بيظهروا بس لما يبقى ليهم حاجة) — تدوس يفتح الكارت كامل
import { GoldIcon } from './SkinArt.jsx'
import { useEffect, useState } from 'react'
import { Sheet } from './ui.jsx'
import { pb } from '../pb/client.js'
import { useStar } from '../star.js'
import { ar } from '../utils.js'
import { StarBanner, FirstTasks } from './Newcomers.jsx'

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

function Tile({ ic, label, sub, hot, onClick }) {
  return (
    <button type="button" className={`ks-tile ${hot ? 'ks-hot' : ''}`} onClick={onClick}>
      <span className="ks-ic" aria-hidden="true">{ic}</span>
      <b>{label}</b>
      {sub && <small>{sub}</small>}
    </button>
  )
}

export default function KemetStrip({ showToast }) {
  const [open, setOpen] = useState(null)
  const star = useStar()
  const tasks = useJSON('/api/kemet/tasks', 300000)
  const openTasks = tasks && !tasks.expired ? tasks.tasks.filter((t) => !t.claimed && !t.locked) : []
  const doneTasks = tasks?.tasks ? tasks.tasks.filter((t) => t.claimed).length : 0
  return (
    <>
      {(openTasks.length > 0 || star) && <div className="kemet-strip" role="list">
        {openTasks.length > 0 && <Tile ic={<GoldIcon name="calendar" size={32} />} label="مهامك" sub={`${ar(doneTasks)} من ${ar(tasks.tasks.length)}`} hot onClick={() => setOpen('tasks')} />}
        {star && <Tile ic={<GoldIcon name="crown" size={32} />} label="نجم الأسبوع" sub={star.name} onClick={() => setOpen('star')} />}
      </div>}
      {open && (
        <Sheet onClose={() => setOpen(null)}>
          <span className="grabber" aria-hidden="true" />
          <div className="ks-sheet">
            {open === 'tasks' && <FirstTasks showToast={showToast} inSheet />}
            {open === 'star' && <StarBanner />}
          </div>
        </Sheet>
      )}
    </>
  )
}
