import { useEffect, useId, useRef, useState } from 'react'
import { pb } from '../../pb/client.js'
import { compressImage } from '../../media.js'
import { logDiag } from '../../diag.js'
import { coverStyle, coverUrl, coverVideoUrl, hasCover } from './assets.js'
import { CoverMedia } from './CoverMedia.jsx'

export const supportsProfileCover = import.meta.env.VITE_BACKEND === 'pb'
const MAX_VIDEO_BYTES = 5 * 1024 * 1024

function coverErrorMessage(error) {
  const details = Object.values(error?.response?.data || {})
  if (error?.status === 413 || details.some((item) => /too_large|size/.test(item?.code || ''))) {
    return 'حجم الملف أكبر من الحد المسموح. جرّب ملف أصغر'
  }
  if (details.some((item) => /mime|file_type/.test(item?.code || ''))) {
    return 'صيغة الملف مش مدعومة. للفيديو اختار ملف MP4'
  }
  if (error?.status === 401 || error?.status === 403) return 'اتأكد إنك داخل بحسابك وحاول تحفظ تاني'
  if (error?.status === 0) return 'الرفع ما وصلش للسيرفر. اتأكد من النت واضغط حفظ الغلاف تاني'
  return error?.response?.message || 'مقدرناش نحفظ الغلاف، جرّب تاني'
}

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
  const pick = async (event, isVideo) => {
    const selected = event.target.files?.[0]
    event.target.value = ''
    if (!selected) return
    if (isVideo && selected.size > MAX_VIDEO_BYTES) {
      showToast?.('الفيديو أكبر من ٥ ميجا')
      return
    }
    setBusy(true)
    try {
      // Read from the Android file picker once. Preview and upload use the same bytes.
      const stableFile = isVideo ? new Blob([await selected.arrayBuffer()], { type: 'video/mp4' }) : selected
      setDraft({ file: stableFile, url: URL.createObjectURL(stableFile), video: isVideo, valid: isVideo ? null : true })
      setPosition(0)
    } catch {
      showToast?.('مقدرناش نقرأ الفيديو. نزّله على الموبايل واختاره من الملفات')
    } finally {
      setBusy(false)
    }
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
      logDiag('profile.cover.save', error?.status || 'unknown', {
        video: !!draft?.video,
        fields: Object.values(error?.response?.data || {}).map((item) => item?.code).filter(Boolean),
      })
      showToast?.(coverErrorMessage(error))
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
      <input ref={file} type="file" accept="image/*" hidden disabled={busy} onChange={(event) => pick(event, false)} />
      <input ref={videoFile} type="file" accept="video/mp4,.mp4" hidden disabled={busy} onChange={(event) => pick(event, true)} />
    </section>
  )
}
