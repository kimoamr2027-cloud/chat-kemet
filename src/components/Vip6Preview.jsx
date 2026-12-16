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
      {open && (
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
      )}
    </details>
  )
}
