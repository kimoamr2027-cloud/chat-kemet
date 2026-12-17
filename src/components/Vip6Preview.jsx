import { useState } from 'react'
import './vip6-preview.css'

const assets = `${import.meta.env.BASE_URL}vip/dragon-red/`
const pieces = [
  ['emblem', 'شعار التنين الأحمر'],
  ['badge', 'شارة العضوية'],
  ['square', 'إطار صورة صاحب الروم'],
  ['round', 'إطار الصورة الشخصية'],
  ['message', 'إطار رسالة الروم'],
  ['entry', 'شريط دخول الروم'],
]

export default function Vip6Preview() {
  const [open, setOpen] = useState(false)
  return (
    <details className="vip6-preview" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>معاينة طقم التنين الأحمر المتحرك</summary>
      {open && <>
        <video className="vip6-preview-film" src={`${assets}showcase-7d.mp4`} controls playsInline preload="metadata" aria-label="تشغيل معاينة VIP6 بالصوت" />
        <ul>
          {pieces.map(([asset, label]) => (
            <li key={asset} className={`vip6-preview-${asset}`}>
              <img src={`${assets}${asset}.webp`} alt="" />
              <span>{label}</span>
            </li>
          ))}
          <li className="vip6-preview-seat">
            <video src={`${assets}seat.mp4`} muted loop playsInline controls preload="metadata" aria-label="معاينة كرسي التنين" />
            <span>كرسي المايك</span>
          </li>
        </ul>
      </>}
    </details>
  )
}
