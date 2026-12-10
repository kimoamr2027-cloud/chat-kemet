import { useEffect, useId, useRef, useState } from 'react'
import { pb } from '../../pb/client.js'
import { compressImage } from '../../media.js'
import { coverStyle, coverUrl, coverVideoUrl, hasCover } from './assets.js'
import { CoverMedia } from './CoverMedia.jsx'

export const supportsProfileCover = import.meta.env.VITE_BACKEND === 'pb'
const MAX_VIDEO_BYTES = 5 * 1024 * 1024

async function saveCover(uid, draft, position) {
  if (!draft) return pb.collection('users').update(uid, { coverY: position })
  const data = new FormData()
  if (draft.video) {
    data.append('coverVideo', draft.file, 'cover.mp4')
  } else {
    const { dataUrl } = await compressImage(draft.file, 1080, 900000)
    data.append('cover', await (await fetch(dataUrl)).blob(), 'cover.jpg')
    data.append('coverVideo', '')
  }
  data.append('coverY', String(position))
  return pb.collection('users').update(uid, data)
}

export function CoverEditor({ uid, person, showToast, guest, onGuest }) {
  const [busy, setBusy] = useState(false)
  const [draft, setDraft] = useState(null)
  const [position, setPosition] = useState(null)
  const [saved, setSaved] = useState(null)
  const file = useRef(null)
  const videoFile = useRef(null)
  const drag = useRef(null)
  const sliderId = useId()
  const draftUrl = draft?.url
  useEffect(() => () => { if (draftUrl) URL.revokeObjectURL(draftUrl) }, [draftUrl])
  useEffect(() => { setSaved(null) }, [uid, person?.cover, person?.coverVideo, person?.coverY])
  if (!supportsProfileCover) return null

  const record = saved || person
  const savedPosition = record?.coverY || 0
  const currentPosition = position ?? savedPosition
  const photo = draft && !draft.video ? draft.url : (hasCover(record) ? coverUrl(record, { full: true }) : '')
  const video = draft ? (draft.video ? draft.url : '') : coverVideoUrl(record)
  const hasMedia = !!(photo || video)
  const changed = !!draft || currentPosition !== savedPosition
  const pick = (event, isVideo) => {
    const selected = event.target.files?.[0]
    event.target.value = ''
    if (!selected) return
    if (isVideo && selected.size > MAX_VIDEO_BYTES) {
      showToast?.('الفيديو أكبر من ٥ ميجا')
      return
    }
    setDraft({ file: selected, url: URL.createObjectURL(selected), video: isVideo, valid: isVideo ? null : true })
    setPosition(0)
  }
  const checkVideo = (valid) => {
    setDraft((current) => current?.video && current?.url === video && current.valid !== valid
      ? { ...current, valid } : current)
  }
  const save = async () => {
    setBusy(true)
    try {
      const updated = await saveCover(uid, draft, currentPosition)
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
      <small>{hasMedia && !guest ? 'اسحب الغلاف لفوق أو لتحت واضغط حفظ الغلاف' : 'اختار صورة ثابتة أو فيديو للغلاف'}</small>
      {hasMedia && (
        <div className="cover-position-preview" role="img" aria-label="معاينة صورة الغلاف"
          style={coverStyle(photo, currentPosition)}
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
          <CoverMedia key={video} video={video} onError={() => checkVideo(false)}
            onLoadedMetadata={(event) => {
              const duration = event.currentTarget.duration
              checkVideo(duration >= 5 && duration <= 8)
            }} />
        </div>
      )}
      {hasMedia && !guest && (
        <label className="cover-position-control" htmlFor={sliderId}>
          مكان صورة الغلاف
          <input id={sliderId} type="range" dir="ltr" min="0" max="100" value={currentPosition}
            disabled={busy} onChange={(event) => setPosition(Number(event.target.value))} />
          <span aria-hidden="true"><small>أسفل الصورة</small><small>أعلى الصورة</small></span>
        </label>
      )}
      <button type="button" className="btn-outline" disabled={busy}
        onClick={() => (guest ? onGuest?.() : file.current?.click())}>
        اختار صورة ثابتة
      </button>
      <button type="button" className="btn-outline" disabled={busy}
        onClick={() => (guest ? onGuest?.() : videoFile.current?.click())}>
        اختار فيديو MP4
      </button>
      <small role="status">{draft?.video && draft.valid === false ? 'اختار فيديو MP4 صالح من ٥ لـ٨ ثواني' : 'الفيديو من ٥ لـ٨ ثواني، لحد ٥ ميجا، وبيتكرر من غير صوت'}</small>
      {hasMedia && !guest && <button type="button" className="btn-primary" disabled={!changed || busy || (!!draft && !draft.valid)} onClick={save}>{busy ? 'بيتحفظ...' : 'حفظ الغلاف'}</button>}
      <input ref={file} type="file" accept="image/*" hidden onChange={(event) => pick(event, false)} />
      <input ref={videoFile} type="file" accept="video/mp4,.mp4" hidden onChange={(event) => pick(event, true)} />
    </section>
  )
}
