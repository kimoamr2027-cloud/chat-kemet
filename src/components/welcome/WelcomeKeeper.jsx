// 🎁 الترحيب للأعضاء المسجّلين: صندوق الترحيب لما يوصل + جولة الترحيب أول مرة
// الصندوق بيستنى لحد ما الجولة تخلص علشان مايظهروش فوق بعض
import { useState } from 'react'
import { useAuth, isGuest } from '../../auth.jsx'
import WelcomeInbox from './WelcomeInbox.jsx'
import WelcomeTour, { tourWanted } from './WelcomeTour.jsx'

export default function WelcomeKeeper() {
  const { user, profile } = useAuth()
  if (!user || !profile || isGuest(user, profile)) return null
  return <Keeper key={user.uid} profile={profile} />
}

function Keeper({ profile }) {
  const [touring, setTouring] = useState(() => tourWanted(profile))
  return <><WelcomeInbox hold={touring} />{touring && <WelcomeTour profile={profile} onDone={() => setTouring(false)} />}</>
}
