import mute from '../assets/quick/mute.webp'
import mic from '../assets/quick/mic.webp'
import down from '../assets/quick/down.webp'
import lock from '../assets/quick/lock.webp'
import ban from '../assets/quick/ban.webp'

// أيقونات 3D لأزرار الإدارة السريعة (صاحب المشروع عملها وإحنا شلنا خلفيتها).
const ICONS = { mute, mic, down, lock, ban }

export default function Quick3dIcon({ name, slash = false }) {
  const src = slash && name === 'mic' ? mute : (ICONS[name] || mic)
  return <img className="q3d-img" src={src} alt="" width="46" height="46" draggable="false" />
}
