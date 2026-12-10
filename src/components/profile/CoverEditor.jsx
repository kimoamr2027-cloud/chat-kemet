// غلاف البروفايل له ملف مستقل في حقل cover بتاع العضو.
import { useRef, useState } from 'react'
import { pb } from '../../pb/client.js'
import { compressImage } from '../../media.js'
import { coverUrl, hasCover } from './assets.js'

export const supportsProfileCover = import.meta.env.VITE_BACKEND === 'pb'
async function uploadCover(uid, file) {
  const { dataUrl } = await compressImage(file, 1080, 900000)
  const blob = await (await fetch(dataUrl)).blob()
  const fd = new FormData()
  fd.append('cover', blob, 'cover.jpg')
  return pb.collection('users').update(uid, fd)
}

export function CoverEditor({ uid, person, showToast, guest, onGuest }) {
  const [busy, setBusy] = useState(false)
  const [url, setUrl] = useState(null)
  const file = useRef(null)
  if (!supportsProfileCover) return null
  const pick = async (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    setBusy(true)
    try { const r = await uploadCover(uid, f); setUrl(coverUrl(r)); showToast?.('🖼 غلاف البروفايل اتغيّر') } catch (er) { showToast?.(er?.response?.message || 'الصورة ماترفعتش، جرّب صورة تانية') }
    setBusy(false)
  }
  const cur = url || (hasCover(person) ? coverUrl(person) : '')
  return (
    <section className="card cover-edit">
      <b>صورة الغلاف</b>
      <small>{cur ? 'بتظهر ورا صورتك في البروفايل' : 'من غيرها بتظهر الخلفية الفرعونية'}</small>
      {cur && <img className="cover-edit-prev" src={cur} alt="معاينة صورة الغلاف" style={{ width: '100%', objectFit: 'cover' }} />}
      <button type="button" className="btn-outline" disabled={busy} onClick={() => (guest ? onGuest?.() : file.current?.click())}>{busy ? 'بيترفع...' : cur ? 'غيّر صورة الغلاف' : 'اختار صورة الغلاف'}</button>
      <input ref={file} type="file" accept="image/*" hidden onChange={pick} />
    </section>
  )
}
