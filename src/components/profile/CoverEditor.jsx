// غلاف البروفايل له ملف مستقل في حقل cover بتاع العضو.
import { useEffect, useId, useRef, useState } from 'react'
import { pb } from '../../pb/client.js'
import { compressImage } from '../../media.js'
import { coverStyle, coverUrl, hasCover } from './assets.js'
import './profile-cover.css'

export const supportsProfileCover = import.meta.env.VITE_BACKEND === 'pb'

async function saveCover(uid, file, position) {
  if (!file) return pb.collection('users').update(uid, { coverY: position })
  const { dataUrl } = await compressImage(file, 1080, 900000)
  const blob = await (await fetch(dataUrl)).blob()
  const data = new FormData()
  data.append('cover', blob, 'cover.jpg')
  data.append('coverY', String(position))
  return pb.collection('users').update(uid, data)
}

export function CoverEditor({ uid, person, showToast, guest, onGuest }) {
  const [busy, setBusy] = useState(false)
  const [draft, setDraft] = useState(null)
  const [position, setPosition] = useState(null)
  const [saved, setSaved] = useState(null)
  const file = useRef(null)
  const drag = useRef(null)
  const sliderId = useId()
  useEffect(() => () => { if (draft) URL.revokeObjectURL(draft.url) }, [draft])
  useEffect(() => { setSaved(null) }, [uid, person?.cover, person?.coverY])
  if (!supportsProfileCover) return null

  const record = saved || person
  const savedPosition = record?.coverY || 0
  const currentPosition = position ?? savedPosition
  const src = draft?.url || (hasCover(record) ? coverUrl(record, { full: true }) : '')
  const changed = !!draft || currentPosition !== savedPosition
  const pick = (event) => {
    const selected = event.target.files?.[0]
    event.target.value = ''
    if (!selected) return
    setDraft({ file: selected, url: URL.createObjectURL(selected) })
    setPosition(0)
  }
  const save = async () => {
    setBusy(true)
    try {
      const updated = await saveCover(uid, draft?.file, currentPosition)
      setSaved(updated)
      setDraft(null)
      setPosition(null)
      showToast?.('🖼 غلاف البروفايل اتحفظ')
    } catch (error) {
      showToast?.(error?.response?.message || 'مقدرناش نحفظ الغلاف، جرّب تاني')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card cover-edit">
      <b>صورة الغلاف</b>
      <small>{src && !guest ? 'اسحب الصورة لفوق أو لتحت واضغط حفظ الغلاف' : 'صورة الغلاف بتظهر خلف البروفايل'}</small>
      {src && (
        <div className="cover-position-preview" role="img" aria-label="معاينة صورة الغلاف"
          style={coverStyle(src, currentPosition)}
          onPointerDown={(event) => {
            if (busy || guest || event.button !== 0) return
            const height = event.currentTarget.clientHeight
            drag.current = { id: event.pointerId, y: event.clientY, height, position: currentPosition }
            event.currentTarget.setPointerCapture(event.pointerId)
          }}
          onPointerMove={(event) => {
            const active = drag.current
            if (!active?.height || active.id !== event.pointerId) return
            const next = active.position + (active.y - event.clientY) * 400 / active.height
            setPosition(Math.min(100, Math.max(0, Math.round(next))))
          }}
          onLostPointerCapture={() => { drag.current = null }}>
          <span className="profile-cover-wallpaper" aria-hidden="true" />
        </div>
      )}
      {src && !guest && (
        <label className="cover-position-control" htmlFor={sliderId}>
          مكان صورة الغلاف
          <input id={sliderId} type="range" dir="ltr" min="0" max="100" value={currentPosition}
            disabled={busy} onChange={(event) => setPosition(Number(event.target.value))} />
          <span aria-hidden="true"><small>أسفل الصورة</small><small>أعلى الصورة</small></span>
        </label>
      )}
      <button type="button" className="btn-outline" disabled={busy}
        onClick={() => (guest ? onGuest?.() : file.current?.click())}>
        {src ? 'اختار صورة تانية' : 'اختار صورة الغلاف'}
      </button>
      {src && !guest && <button type="button" className="btn-primary" disabled={!changed || busy} onClick={save}>{busy ? 'بيتحفظ...' : 'حفظ الغلاف'}</button>}
      <input ref={file} type="file" accept="image/*" hidden onChange={pick} />
    </section>
  )
}
