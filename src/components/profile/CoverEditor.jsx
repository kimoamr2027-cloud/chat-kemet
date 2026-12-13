import { useEffect, useRef, useState } from 'react'
import { pb } from '../../pb/client.js'
import { compressImage } from '../../media.js'
import { logDiag } from '../../diag.js'
import { coverStyle, coverUrl, coverVideoUrl, hasCover } from './assets.js'
import { CoverMedia } from './CoverMedia.jsx'

export const supportsProfileCover = import.meta.env.VITE_BACKEND === 'pb'
const MAX_VIDEO_BYTES = 5 * 1024 * 1024
const DEFAULT_FRAMING = { coverX: 0, coverY: 0, coverZoom: 0 }
const bound = (value, min, max) => Math.min(max, Math.max(min, Math.round(value)))
const moveCover = (framing, x, y) => ({
  ...framing,
  coverX: bound(framing.coverX + x, -50, 50),
  coverY: bound(framing.coverY + y, 0, 100),
})
function measureGesture(pointers) {
  const [first, second] = pointers.values()
  if (!second) return { ...first, distance: 0 }
  return {
    x: (first.x + second.x) / 2,
    y: (first.y + second.y) / 2,
    distance: Math.hypot(first.x - second.x, first.y - second.y),
  }
}

function coverErrorMessage(error) {
  const details = Object.values(error?.response?.data || {})
  if (error?.status === 413 || details.some((item) => /too_large|size/.test(item?.code || ''))) {
    return 'حجم الملف أكبر من الحد المسموح. جرّب ملف أصغر'
  }
  if (details.some((item) => /mime|file_type/.test(item?.code || ''))) {
    return 'صيغة الملف مش مدعومة. للفيديو اختار ملف MP4 أو MOV'
  }
  if (error?.status === 401 || error?.status === 403) return 'اتأكد إنك داخل بحسابك وحاول تحفظ تاني'
  if (error?.status === 0) return 'الرفع ما وصلش للسيرفر. اتأكد من النت واضغط حفظ الغلاف تاني'
  return error?.response?.message || 'مقدرناش نحفظ الغلاف، جرّب تاني'
}

async function saveCover(uid, draft, framing) {
  if (!draft) return pb.collection('users').update(uid, framing)
  const data = new FormData()
  if (draft.video) {
    data.append('coverVideo', draft.file, draft.file.type === 'video/quicktime' ? 'cover.mov' : 'cover.mp4')
  } else {
    const { dataUrl } = await compressImage(draft.file, 1080, 900000)
    data.append('cover', await (await fetch(dataUrl)).blob(), 'cover.jpg')
    data.append('coverVideo', '')
  }
  for (const [key, value] of Object.entries(framing)) data.append(key, String(value))
  return pb.collection('users').update(uid, data)
}

export function CoverEditor({ uid, person, showToast, guest, onGuest }) {
  const [busy, setBusy] = useState(false)
  const [draft, setDraft] = useState(null)
  const [framing, setFraming] = useState(null)
  const [saved, setSaved] = useState(null)
  const file = useRef(null)
  const videoFile = useRef(null)
  const pointers = useRef(new Map())
  const gesture = useRef(null)
  const draftUrl = draft?.url
  useEffect(() => () => { if (draftUrl) URL.revokeObjectURL(draftUrl) }, [draftUrl])
  useEffect(() => { setSaved(null) }, [uid, person?.cover, person?.coverVideo, person?.coverX, person?.coverY, person?.coverZoom])
  if (!supportsProfileCover) return null

  const record = saved || person
  const savedFraming = {
    coverX: record?.coverX || 0,
    coverY: record?.coverY || 0,
    coverZoom: record?.coverZoom || 0,
  }
  const current = framing || savedFraming
  const photo = draft && !draft.video ? draft.url : (hasCover(record) ? coverUrl(record, { full: true }) : '')
  const video = draft ? (draft.video ? draft.url : '') : coverVideoUrl(record)
  const hasMedia = !!(photo || video)
  const changed = !!draft || Object.keys(savedFraming).some((key) => current[key] !== savedFraming[key])
  const pick = async (event, isVideo) => {
    const selected = event.target.files?.[0]
    event.target.value = ''
    if (!selected) return
    if (isVideo && selected.size > MAX_VIDEO_BYTES) {
      showToast?.('الفيديو أكبر من 5 ميجا')
      return
    }
    setBusy(true)
    try {
      let stableFile = selected
      if (isVideo) {
        const bytes = await selected.arrayBuffer()
        const signature = String.fromCharCode(...new Uint8Array(bytes.slice(4, 12)))
        const quickTime = signature.startsWith('ftyp')
          ? signature === 'ftypqt  '
          : selected.type === 'video/quicktime' || /\.mov$/i.test(selected.name)
        stableFile = new Blob([bytes], { type: quickTime ? 'video/quicktime' : 'video/mp4' })
      }
      setDraft({ file: stableFile, url: URL.createObjectURL(stableFile), video: isVideo, valid: isVideo ? null : true })
      setFraming(DEFAULT_FRAMING)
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
  const startGesture = (target, framingAtStart) => {
    gesture.current = {
      ...measureGesture(pointers.current),
      width: target.clientWidth,
      height: target.clientHeight,
      start: framingAtStart,
      latest: framingAtStart,
    }
  }
  const pointerDown = (event) => {
    if (guest || busy || event.button !== 0 || pointers.current.size >= 2) return
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    startGesture(event.currentTarget, gesture.current?.latest || current)
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  const pointerMove = (event) => {
    const active = gesture.current
    if (!active?.width || !active.height || !pointers.current.has(event.pointerId)) return
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    const point = measureGesture(pointers.current)
    const next = moveCover(active.start, (active.x - point.x) * 400 / active.width,
      (active.y - point.y) * 400 / active.height)
    if (active.distance && point.distance) {
      const scale = (1 + active.start.coverZoom / 100) * (point.distance / active.distance)
      next.coverZoom = bound((scale - 1) * 100, 0, 100)
    }
    active.latest = next
    setFraming(next)
  }
  const releasePointer = (event) => {
    if (!pointers.current.delete(event.pointerId)) return
    if (pointers.current.size) startGesture(event.currentTarget, gesture.current.latest)
    else gesture.current = null
  }
  const save = async () => {
    setBusy(true)
    try {
      const updated = await saveCover(uid, draft, current)
      setSaved(updated)
      setDraft(null)
      setFraming(null)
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
      <small>{hasMedia && !guest ? 'اسحب الغلاف بإصبع، وكبّره أو صغّره بإصبعين' : 'اختار صورة ثابتة أو فيديو للغلاف'}</small>
      {hasMedia && (
        <div className="cover-position-preview" role="group" aria-label="معاينة صورة الغلاف"
          tabIndex={guest || busy ? undefined : 0}
          style={coverStyle(photo, current)}
          onKeyDown={(event) => {
            if (guest || busy) return
            if (event.key === '+' || event.key === '-') {
              event.preventDefault()
              setFraming({ ...current, coverZoom: bound(current.coverZoom + (event.key === '+' ? 10 : -10), 0, 100) })
              return
            }
            const arrow = { ArrowLeft: [5, 0], ArrowRight: [-5, 0], ArrowUp: [0, 5], ArrowDown: [0, -5] }[event.key]
            if (!arrow) return
            event.preventDefault()
            setFraming(moveCover(current, ...arrow))
          }}
          onPointerDown={pointerDown} onPointerMove={pointerMove} onLostPointerCapture={releasePointer}>
          <CoverMedia key={video} video={video} onError={() => checkVideo(false)}
            onLoadedMetadata={(event) => {
              const duration = event.currentTarget.duration
              checkVideo(duration >= 5 && duration <= 8)
            }} />
        </div>
      )}
      <button type="button" className="btn-outline" disabled={busy}
        onClick={() => (guest ? onGuest?.() : file.current?.click())}>
        اختار صورة ثابتة
      </button>
      <button type="button" className="btn-outline" disabled={busy}
        onClick={() => (guest ? onGuest?.() : videoFile.current?.click())}>
        اختار فيديو MP4 أو MOV
      </button>
      <small role="status">{draft?.video && draft.valid === false ? 'اختار فيديو MP4 أو MOV صالح من 5 لـ8 ثواني' : 'الفيديو من 5 لـ8 ثواني، لحد 5 ميجا، وبيتكرر من غير صوت'}</small>
      {hasMedia && !guest && <button type="button" className="btn-primary" disabled={!changed || busy || (!!draft && !draft.valid)} onClick={save}>{busy ? 'بيتحفظ...' : 'حفظ الغلاف'}</button>}
      <input ref={file} type="file" accept="image/*" hidden disabled={busy} onChange={(event) => pick(event, false)} />
      <input ref={videoFile} type="file" accept="video/mp4,video/quicktime,.mp4,.mov" hidden disabled={busy} onChange={(event) => pick(event, true)} />
    </section>
  )
}
