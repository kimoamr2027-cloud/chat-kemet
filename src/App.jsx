import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { Suspense, lazy as lazyReact, useEffect } from 'react'
import Login from './screens/Login.jsx'
import Rooms from './screens/Rooms.jsx'
import { useSettings } from './store.js'
import { AGENCIES_ON } from './agencies.js'

// الصفحات دي بتتحمّل لما تفتحها بس (علشان التطبيق يفتح أسرع)
// لو اتنشرت نسخة جديدة والملف القديم مبقاش موجود: نعمل تحديث للصفحة مرة واحدة
const lazy = (f) => lazyReact(() => f().catch((e) => {
  if (!sessionStorage.getItem('kemet-chunk-reload')) {
    sessionStorage.setItem('kemet-chunk-reload', '1')
    window.location.reload()
    return new Promise(() => {})
  }
  throw e
}))
// ⚡ صفحات الشريط اللي تحت: بنحمّل الكود بتاعها في الخلفية بعد ما التطبيق يفتح، فالتنقل بينها يبقى فوري
const TAB_PAGES = [() => import('./screens/Square.jsx'), () => import('./screens/Messages.jsx'), () => import('./screens/Games.jsx'), () => import('./screens/Me.jsx')]
let tabsWarm = false
function warmTabs() {
  if (tabsWarm) return
  tabsWarm = true
  const go = () => TAB_PAGES.forEach((f) => f().catch(() => {}))
  if (window.requestIdleCallback) window.requestIdleCallback(go, { timeout: 2500 }); else setTimeout(go, 1200)
}
const Messages = lazy(() => import('./screens/Messages.jsx'))
// 🎲 ملك النرد: معاينة محلية معزولة (مش مربوطة بأي صفحة ولا بالسيرفر)
const DiceRoyale = lazy(() => import('./gamecenter/games/diceRoyale/DiceRoyale.jsx'))
const Calls = lazy(() => import('./screens/Calls.jsx'))
const AppLogin = lazy(() => import('./screens/AppLogin.jsx'))
const Online = lazy(() => import('./screens/Online.jsx'))
const Agencies = lazy(() => import('./screens/Agencies.jsx'))
const Visitors = lazy(() => import('./screens/Visitors.jsx'))
const Families = lazy(() => import('./screens/Families.jsx'))
const Family = lazy(() => import('./screens/Family.jsx'))
const Lives = lazy(() => import('./screens/Lives.jsx'))
const Square = lazy(() => import('./screens/Square.jsx'))
const Post = lazy(() => import('./screens/Post.jsx'))
const Honor = lazy(() => import('./screens/Honor.jsx'))
const Arena = lazy(() => import('./screens/Arena.jsx'))
const Events = lazy(() => import('./screens/Events.jsx'))
const LiveView = lazy(() => import('./screens/LiveView.jsx'))
const DM = lazy(() => import('./screens/DM.jsx'))
const Profile = lazy(() => import('./screens/Profile.jsx'))
const Me = lazy(() => import('./screens/Me.jsx'))
const Notifications = lazy(() => import('./screens/Notifications.jsx'))
const Settings = lazy(() => import('./screens/Settings.jsx'))
const VoiceRoom = lazy(() => import('./screens/VoiceRoom.jsx'))
const Admin = lazy(() => import('./screens/Admin.jsx'))
const Owner = lazy(() => import('./screens/Owner.jsx'))
const UserProfile = lazy(() => import('./screens/UserProfile.jsx'))
const Games = lazy(() => import('./screens/Games.jsx'))
const Rewards = lazy(() => import('./screens/Rewards.jsx'))
const LudoTable = lazy(() => import('./screens/LudoTable.jsx'))
const SnakesTable = lazy(() => import('./screens/SnakesTable.jsx'))
const DominoTable = lazy(() => import('./screens/DominoTable.jsx'))
const CarromTable = lazy(() => import('./screens/CarromTable.jsx'))
const CardsTable = lazy(() => import('./screens/CardsTable.jsx'))
const PoolTable = lazy(() => import('./screens/PoolTable.jsx'))
import { AuthProvider, useAuth } from './auth.jsx'
import { useMyStaff, useSwitches } from './staff.js'
import { isAdminUid } from './rolesShared.js'
import pyramids from './assets/pyramids.png'
import NotifBanner from './components/NotifBanner.jsx'
import UpdateBar from './components/UpdateBar.jsx'
import PresenceKeeper from './components/PresenceKeeper.jsx'
import { PerksKeeper } from './components/Perks.jsx'
import { CoinKeeper } from './components/Coins.jsx'
import { InviteKeeper } from './components/Invite.jsx'
import { BigGiftBanner } from './components/Wish.jsx'
import { LuckRibbon } from './components/Jackpot.jsx'
import { CoupleGiftKeeper } from './components/CoupleGifts.jsx'
import CallKeeper from './components/CallKeeper.jsx'
import WelcomeKeeper from './components/welcome/WelcomeKeeper.jsx'
import { ForceUpdate, AfterUpdate } from './components/AppUpdate.jsx'
import { VoiceProvider } from './voiceSession.jsx'

function Splash() {
  return (
    <main className="screen splash">
      <img src={pyramids} alt="" />
      <p>شات كيمت</p>
    </main>
  )
}

// الشاشات دي محتاجة تسجيل دخول وبيانات كاملة
function Private({ children }) {
  const { user, profile } = useAuth()
  if (user === undefined || (user && profile === undefined)) return <Splash />
  if (!user || !profile) return <Navigate to="/login" replace />
  return children
}

// 🔧 وضع الصيانة (من مركز القيادة): الأعضاء يشوفوا رسالة، والأدمن والفريق يدخلوا عادي
function Maintenance() {
  return (
    <main className="screen splash">
      <img src={pyramids} alt="" />
      <p>🔧 شات كيمت في صيانة سريعة</p>
      <p style={{ fontSize: 14, opacity: 0.8 }}>راجعين حالاً — جرّب كمان شوية</p>
    </main>
  )
}

function AppRoutes() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  const sw = useSwitches()
  const { user, roles } = useAuth()
  const staff = useMyStaff(user?.uid)
  useEffect(() => { if (user) warmTabs() }, [user])
  if (sw.maintenance && !['/login', '/app-login', '/cc'].includes(pathname) && !(user && roles.loaded && isAdminUid(roles, user.uid)) && !staff.perms.length) return <Maintenance />
  return (
    <Suspense fallback={<main className="screen" />}>
    <Routes>
      <Route path="/" element={<Navigate to="/rooms" replace />} />
      <Route path="/login" element={<Login />} />
      <Route path="/app-login" element={<AppLogin />} />
      <Route path="/rooms" element={<Private><Rooms /></Private>} />
      {/* غرف الدردشة النصية اتشالت: أي لينك قديم بيرجع لصفحة الحفلات */}
      <Route path="/rooms/:id" element={<Navigate to="/rooms" replace />} />
      <Route path="/voice/:id" element={<Private><VoiceRoom /></Private>} />
      <Route path="/messages" element={<Private><Messages /></Private>} />
      <Route path="/calls" element={<Private><Calls /></Private>} />
      <Route path="/online" element={<Private><Online /></Private>} />
      {AGENCIES_ON && <Route path="/agencies/:id?" element={<Private><Agencies /></Private>} />}
      <Route path="/tribes" element={<Navigate to="/" replace />} />
      <Route path="/visitors" element={<Private><Visitors /></Private>} />
      <Route path="/families" element={<Private><Families /></Private>} />
      <Route path="/family/:id" element={<Private><Family /></Private>} />
      {/* 💎 «أرباحي» بقت جوه «محفظتي» (تبويب الماس) */}
      {AGENCIES_ON && <Route path="/earnings" element={<Navigate to="/me?wallet=dia" replace />} />}
      <Route path="/live" element={<Private><Lives /></Private>} />
      <Route path="/square" element={<Private><Square /></Private>} />
      <Route path="/p/:id" element={<Private><Post /></Private>} />
      <Route path="/honor" element={<Private><Honor /></Private>} />
      <Route path="/arena" element={<Private><Arena /></Private>} />
      <Route path="/events" element={<Private><Events /></Private>} />
      <Route path="/live/:id" element={<Private><LiveView /></Private>} />
      <Route path="/dm/:id" element={<Private><DM /></Private>} />
      <Route path="/profile" element={<Private><Profile /></Private>} />
      <Route path="/me" element={<Private><Me /></Private>} />
      <Route path="/notifications" element={<Private><Notifications /></Private>} />
      <Route path="/settings" element={<Private><Settings /></Private>} />
      <Route path="/admin" element={<Private><Admin /></Private>} />
      <Route path="/cc" element={<Private><Owner /></Private>} />
      <Route path="/games" element={<Private><Games /></Private>} />
      <Route path="/lab/dice-royale" element={<Private><DiceRoyale /></Private>} />
      <Route path="/rewards" element={<Private><Rewards /></Private>} />
      <Route path="/ludo/:id" element={<Private><LudoTable /></Private>} />
      <Route path="/snakes/:id" element={<Private><SnakesTable /></Private>} />
      <Route path="/domino/:id" element={<Private><DominoTable /></Private>} />
      <Route path="/carrom/:id" element={<Private><CarromTable /></Private>} />
      <Route path="/cards/:id" element={<Private><CardsTable /></Private>} />
      <Route path="/pool/:id" element={<Private><PoolTable /></Private>} />
      <Route path="/u/:uid" element={<Private><UserProfile /></Private>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    {sw.forceUpdate && <ForceUpdate />}
    </Suspense>
  )
}

export default function App() {
  useSettings() // بيطبق الوضع الليلي لو متفعل
  return (
    <div className="app">
      <AuthProvider>
        <VoiceProvider>
        <AppRoutes />
        <NotifBanner />
        <UpdateBar />
        <PresenceKeeper />
        <PerksKeeper />
        <CoinKeeper />
        <InviteKeeper />
        <BigGiftBanner />
        <LuckRibbon />
        <CoupleGiftKeeper />
        <CallKeeper />
        <AfterUpdate />
        <WelcomeKeeper />
        </VoiceProvider>
      </AuthProvider>
    </div>
  )
}
