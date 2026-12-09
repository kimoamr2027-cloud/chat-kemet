// 🖼 خلفية البروفايل المخصوصة (الغلاف): اتنقلت من راس البروفايل لصفحة «تعديل بياناتي» (من الإعدادات)
// نفس الرفع اللي كان موجود — ملف على السيرفر في حقل cover بتاع العضو
import { useRef, useState } from 'react'
import { pb } from '../../pb/client.js'
import { compressImage } from '../../media.js'
import { coverUrl, hasCover } from './assets.js'

const IS_PB = import.meta.env.VITE_BACKEND === 'pb'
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
  if (!IS_PB) return null
  const pick = async (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    setBusy(true)
    try { const r = await uploadCover(uid, f); setUrl(coverUrl(r)); showToast?.('🖼 خلفية البروفايل اتغيّرت') } catch (er) { showToast?.(er?.response?.message || 'الصورة ماترفعتش، جرّب صورة تانية') }
    setBusy(false)
  }
  const cur = url || (hasCover(person) ? coverUrl(person) : '')
  return (
    <section className="card cover-edit">
      <b>🖼 خلفية البروفايل</b>
      <small>{cur ? 'بتظهر ورا صورتك في البروفايل' : 'من غيرها بتظهر الخلفية الفرعونية'}</small>
      {cur && <span className="cover-edit-prev" style={{ backgroundImage: `url(${cur})` }} />}
      <button type="button" className="btn-outline" disabled={busy} onClick={() => (guest ? onGuest?.() : file.current?.click())}>{busy ? '⏳ بيترفع...' : cur ? '📷 غيّر الخلفية' : '📷 حط خلفية'}</button>
      <input ref={file} type="file" accept="image/*" hidden onChange={pick} />
    </section>
  )
}
