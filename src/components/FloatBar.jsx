// 🫧 الشريط العائم للمكالمة أو الغرفة الصوتية وانت بتتنقّل في التطبيق
// ٣ أشكال: شريط أفقي صغير ← فقاعة دايرية (اسحبه للحرف) ← عرض موسّع (زرار ⌄)
// بيتسحب ويلزق في الحرف، وآخر مكان بيتحفظ. الصوت نفسه مش هنا: الشريط بيعرض ويتحكم بس
import { useEffect, useRef, useState } from 'react'
import { Avatar } from './ui.jsx'
import { useAvatar } from '../dm.js'
import { colorIndex } from '../rooms.js'
import './float.css'

const KEY = 'kemet-float'
const OUT_IC = { earpiece: '📱', speaker: '🔊', bt: '🎧', wired: '🎧', usb: '🎧' }
const OUT_NAME = { earpiece: 'سماعة الموبايل', speaker: 'السبيكر', bt: 'سماعة بلوتوث', wired: 'سماعة بسلك', usb: 'سماعة USB' }
const read = () => { try { return { mode: 'bar', side: 'right', y: 0.72, ...JSON.parse(localStorage.getItem(KEY) || '{}') } } catch { return { mode: 'bar', side: 'right', y: 0.72 } } }
const save = (p) => { try { localStorage.setItem(KEY, JSON.stringify(p)) } catch { /* مش مهم */ } }
const buzz = (ms = 12) => { try { navigator.vibrate?.(ms) } catch { /* مفيش هزّاز */ } }

function Face({ uid, name, size, speaking }) {
  const src = useAvatar(uid)
  return (
    <span className={`fb-face ${speaking ? 'talk' : ''}`} style={{ width: size, height: size }}>
      <Avatar text={(name || '؟').charAt(0)} c={colorIndex(uid || '')} size={size} round src={src || undefined} uid={uid} fillFrame />
    </span>
  )
}

const MicIc = ({ off }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
    <rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" />{off && <path d="M4 4l16 16" />}
  </svg>
)
const EndIc = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 9c-1.6 0-3.15.25-4.6.72v3.1c0 .39-.23.74-.56.9-.98.49-1.87 1.12-2.66 1.85-.18.18-.43.28-.7.28-.28 0-.53-.11-.71-.29L.29 13.08a.996.996 0 0 1 0-1.41C3.34 8.78 7.46 7 12 7s8.66 1.78 11.71 4.67c.18.18.29.43.29.71 0 .28-.11.53-.29.71l-2.48 2.48c-.18.18-.43.29-.71.29-.27 0-.52-.11-.7-.28a11.27 11.27 0 0 0-2.67-1.85.996.996 0 0 1-.56-.9v-3.1C15.15 9.25 13.6 9 12 9z" /></svg>
)
const SpkIc = ({ on }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 9h4l5-4v14l-5-4H4z" />{on ? <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" /> : <path d="M16.5 10l4 4M20.5 10l-4 4" />}
  </svg>
)

/**
 * faces: [{ uid, name, speaking }] (١ للمكالمة، لحد ٣ للغرفة)
 * title / sub: الاسم + (الوقت أو «محمد بيتكلم»)
 * mic: { on, can, set } · end: { label, run } · open(): يرجع للمكالمة/الغرفة
 * speaker: { on, set } (تطبيق أندرويد بس) · net: 'ok' | 'poor' | 'lost'
 * level(): مستوى صوت اللي بيتكلم دلوقتي (٠ → ١) علشان الحلقات تتحرك معاه
 */
export default function FloatBar({ kind, faces, title, sub, mic, end, open, speaker, outputs, net = 'ok', level }) {
  const [outs, setOuts] = useState(null) // قايمة «الصوت يطلع منين» مفتوحة
  const [pos, setPos] = useState(read)
  const [drag, setDrag] = useState(null)
  const [enter, setEnter] = useState(true)
  const root = useRef(null)
  const start = useRef(null)
  const moved = useRef(false)
  const speaking = faces.some((f) => f.speaking)
  const update = (p) => { setPos(p); save(p) }

  useEffect(() => { const t = setTimeout(() => setEnter(false), 320); return () => clearTimeout(t) }, [])

  // 🔊 الحلقات على قد الصوت الحقيقي (١٥ مرة في الثانية، ومابتشتغلش والشاشة مستخبية)
  useEffect(() => {
    if (!level) return undefined
    let raf = 0; let last = 0; let v = 0
    const tick = (t) => {
      raf = requestAnimationFrame(tick)
      if (t - last < 66 || document.hidden) return
      last = t
      const x = Math.max(0, Math.min(1, Number(level()) || 0))
      v = v * 0.55 + x * 0.45
      root.current?.style.setProperty('--lvl', v.toFixed(3))
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [level])

  const clampY = (y) => Math.min(window.innerHeight - 90, Math.max(70, y))
  // السحب بيتتبع على الـ window: الصباع ممكن يخرج برّه الشريط من أول حركة
  const posRef = useRef(pos); posRef.current = pos
  const onDown = (e) => {
    if (e.target.closest('.fb-btn') || (e.button !== undefined && e.button > 0)) return
    start.current = { x: e.clientX, y: e.clientY }
    moved.current = false
    const move = (ev) => {
      if (!moved.current && Math.hypot(ev.clientX - start.current.x, ev.clientY - start.current.y) < 8) return
      moved.current = true
      setDrag({ x: ev.clientX, y: clampY(ev.clientY) })
    }
    const up = (ev) => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      start.current = null
      if (!moved.current) return
      const w = window.innerWidth
      const p = posRef.current
      const side = ev.clientX < w / 2 ? 'left' : 'right'
      const y = clampY(ev.clientY) / window.innerHeight
      const edge = ev.clientX < 44 || ev.clientX > w - 44
      // الشريط اتسحب للحرف ← يبقى فقاعة · الفقاعة بتلزق في أقرب جنب
      const mode = p.mode === 'bubble' || edge ? 'bubble' : p.mode
      if (mode !== p.mode) buzz()
      update({ ...p, mode, side, y })
      setDrag(null)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
  }
  const tapFace = () => {
    if (moved.current) return
    if (pos.mode === 'bubble') { buzz(); update({ ...pos, mode: 'bar' }) } else open()
  }

  const bubble = pos.mode === 'bubble'
  const expanded = pos.mode === 'expanded'
  const style = drag
    ? { top: drag.y, left: drag.x, transform: 'translate(-50%, -50%)', transition: 'none' }
    : bubble ? { top: clampY(pos.y * window.innerHeight), [pos.side]: 10, transform: 'translateY(-50%)' }
      : { top: clampY(pos.y * window.innerHeight), left: '50%', transform: 'translate(-50%, -50%)' }
  const muted = mic?.can && !mic.on
  const name = kind === 'call' ? 'المكالمة' : 'الغرفة'
  // الفقاعة صغيرة: الوقت بس (أو 📶 لو النت مش تمام)
  const mini = (net !== 'ok' && '📶') || String(sub || '').match(/[٠-٩0-9]+:[٠-٩0-9]+/)?.[0] || (kind === 'call' ? sub : '🎙')

  return (
    <div ref={root} className={`fb fb-${pos.mode} fb-net-${net} ${speaking ? 'fb-talk' : ''} ${drag ? 'fb-drag' : ''} ${enter ? 'fb-enter' : ''}`}
      style={style} role="region" aria-label={`${kind === 'call' ? 'مكالمة' : 'غرفة صوتية'}: ${title} — ${sub}`}
      onDragStart={(e) => e.preventDefault()} onPointerDown={onDown}>
      <button type="button" className="fb-faces" onClick={tapFace} aria-label={bubble ? 'كبّر الشريط' : `ارجع ل${name}`}>
        {faces.slice(0, bubble ? 1 : 3).map((f) => <Face key={f.uid} {...f} size={bubble ? 54 : 36} />)}
        {muted && <span className="fb-muted" aria-label="المايك مقفول">🔇</span>}
      </button>
      {bubble ? <span className="fb-mini">{mini}</span> : (
        <>
          <button type="button" className="fb-txt" onClick={() => { if (!moved.current) open() }} aria-label={`ارجع ل${name}`}>
            <b>{title}</b><small>{sub}</small>
          </button>
          {mic?.can && (
            <button type="button" className={`fb-btn fb-mic ${mic.on ? 'on' : 'off'}`} aria-pressed={!mic.on} aria-label={mic.on ? 'اقفل المايك' : 'افتح المايك'}
              onClick={() => { buzz(); mic.set(!mic.on) }}><MicIc off={!mic.on} /></button>
          )}
          <button type="button" className="fb-btn fb-end" aria-label={end.label} onClick={() => { buzz(25); end.run() }}><EndIc /></button>
          <button type="button" className="fb-btn fb-more" aria-label={expanded ? 'صغّر' : 'كل الأزرار'} aria-expanded={expanded}
            onClick={() => update({ ...pos, mode: expanded ? 'bar' : 'expanded' })}>{expanded ? '⌃' : '⌄'}</button>
        </>
      )}
      {expanded && (
        <div className="fb-panel">
          {mic?.can && (
            <button type="button" className={`fb-btn fb-act ${mic.on ? '' : 'pressed'}`} onClick={() => { buzz(); mic.set(!mic.on) }}><MicIc off={!mic.on} /><span>{mic.on ? 'كتم' : 'مكتوم'}</span></button>
          )}
          {outputs ? (
            <button type="button" className={`fb-btn fb-act ${outs ? 'pressed' : ''}`} aria-expanded={!!outs} onClick={() => { buzz(); setOuts(outs ? null : outputs.list()) }}><span className="fb-emo">🎧</span><span>الصوت</span></button>
          ) : speaker && (
            <button type="button" className={`fb-btn fb-act ${speaker.on ? 'pressed' : ''}`} aria-pressed={speaker.on} onClick={() => { buzz(); speaker.set(!speaker.on) }}><SpkIc on={speaker.on} /><span>السبيكر</span></button>
          )}
          <button type="button" className="fb-btn fb-act" onClick={open}><span className="fb-emo">↩</span><span>رجوع</span></button>
          <button type="button" className="fb-btn fb-act" onClick={() => update({ ...pos, mode: 'bubble' })}><span className="fb-emo">⚪</span><span>فقاعة</span></button>
          <button type="button" className="fb-btn fb-act fb-act-end" onClick={() => { buzz(25); end.run() }}><EndIc /><span>{end.label}</span></button>
        </div>
      )}
      {expanded && outs && (
        <div className="fb-outs" role="list" aria-label="الصوت يطلع منين">
          {outs.map((o) => (
            <button type="button" role="listitem" key={o.id} className={`fb-btn fb-out ${o.on ? 'on' : ''}`} aria-pressed={!!o.on}
              onClick={() => { buzz(); outputs.pick(o); setOuts(null) }}>
              <span>{OUT_IC[o.kind] || '🔈'} {o.name || OUT_NAME[o.kind] || 'سماعة'}</span>{o.on && <span>✓</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
