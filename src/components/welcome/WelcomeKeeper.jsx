// 🎁 الترحيب للأعضاء المسجّلين: صندوق الترحيب لما يوصل + جولة الترحيب أول مرة
// الصندوق بيستنى لحد ما الجولة تخلص علشان مايظهروش فوق بعض
import { useEffect, useState } from 'react'
import { rewardsCheckin } from '../../welcome.js'
import { useAuth, isGuest } from '../../auth.jsx'
import WelcomeInbox from './WelcomeInbox.jsx'
import WelcomeTour, { tourWanted } from './WelcomeTour.jsx'
import LevelUp from './LevelUp.jsx'

export default function WelcomeKeeper() {
  const { user, profile } = useAuth()
  if (!user || !profile || isGuest(user, profile)) return null
  return <Keeper key={user.uid} profile={profile} />
}

function Keeper({ profile }) {
  const [touring, setTouring] = useState(() => tourWanted(profile))
  // 🔥 أيام الدخول ورا بعض (والمستوى): مرة أول ما يفتح، ومرة لو رجع للتطبيق في يوم جديد
  useEffect(() => {
    const t = setTimeout(rewardsCheckin, 1200)
    let last = new Date().toDateString()
    const vis = () => { if (document.visibilityState === 'visible' && new Date().toDateString() !== last) { last = new Date().toDateString(); rewardsCheckin() } }
    document.addEventListener('visibilitychange', vis)
    return () => { clearTimeout(t); document.removeEventListener('visibilitychange', vis) }
  }, [])
  return <><WelcomeInbox hold={touring} /><LevelUp hold={touring} />{touring && <WelcomeTour profile={profile} onDone={() => setTouring(false)} />}</>
}
