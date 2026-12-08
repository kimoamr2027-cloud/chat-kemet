// 👤 «أنا»: كل حاجة تخصك في صفحة واحدة — انت مين، وأرقامك، والمحفظة والـ VIP، والمتجر، والارتباط، والإعدادات
import { useState } from 'react'
import { CoupleGiftWall } from '../components/CoupleGifts.jsx'
import { Link, useNavigate } from 'react-router-dom'
import BottomNav from '../components/BottomNav.jsx'
import { useToast } from '../components/ui.jsx'
import { useAuth } from '../auth.jsx'
import { isAdminUid } from '../roles.js'
import { ar } from '../utils.js'
import { useMyCoins, WalletSheet, Coin, fmtCoins } from '../components/Coins.jsx'
import { useTribeOf } from '../tribes.js'
import { useFollowStats } from '../follow.js'
import { useFriends, useNewVisits } from '../social.js'
import { useIsGuest, SignupSheet } from '../components/Signup.jsx'
import { FollowListSheet } from '../components/Follow.jsx'
import { FirstTasks } from '../components/Newcomers.jsx'
import { Sheet } from '../components/ui.jsx'
import { GoldIcon } from '../components/SkinArt.jsx'
import { CoupleDuo } from '../components/ProfileHero.jsx'
import { ProfileV3Head, ProfileTabs, GiftWall } from '../components/ProfileV3.jsx'
import { SupPodium } from '../components/Supporters.jsx'
import { LevelBar } from '../levels.jsx'

export default function Me() {
  const { user, profile, roles } = useAuth()
  const navigate = useNavigate()
  const [toast, showToast] = useToast()
  const guest = useIsGuest()
  const admin = isAdminUid(roles, user.uid)
  const { wallet } = useMyCoins()
  const tribe = useTribeOf(user.uid)
  const [fs] = useFollowStats({ u: user.uid })
  const friends = (useFriends(user.uid) || []).filter((f) => f.status === 'ok').length
  const newVisits = useNewVisits(user.uid)
  const [wallet0, setWalletTab] = useState(null) // تاب شاشة الكوينز اللي هتتفتح
  const [sheet, setSheet] = useState(null) // 'followers' | 'following' | 'tasks' | 'invite'
  const [signup, setSignup] = useState(false)
  const name = profile?.name || ''
  const openWallet = (tab) => (guest ? setSignup(true) : setWalletTab(tab))
  return (
    <main className="screen pv3-screen">
      <div className="scroll pv3-page">
        <ProfileV3Head mine guest={guest} uid={user.uid} person={profile} showToast={showToast} onFace={() => navigate(`/u/${user.uid}`)}
          onMenu={<Link to="/settings" className="pv3-round" aria-label="الإعدادات">⚙</Link>}
          badge={admin ? '👑 ' : ''}
          chips={guest && <button type="button" className="pv3-chip pv3-chip-cta" onClick={() => setSignup(true)}>🔓 سجّل حسابك</button>}
          extra={<div className="pv3-extra">
            <LevelBar uid={user.uid} onInfo={() => setSheet('level')} />
            {tribe && <button type="button" className="me-tribe" onClick={() => navigate('/tribes')}><span>{tribe.icon}</span><small>القبيلة<b>{tribe.name}</b></small></button>}
          </div>}
          stats={[
            [fs ? ar(fs.followers) : '…', 'المتابعين', () => setSheet('followers')],
            [fs ? ar(fs.following) : '…', 'بتتابع', () => setSheet('following')],
            [ar(friends), 'أصحابي', () => navigate('/messages?t=friends')],
            [ar(newVisits || 0), 'زوار جداد', () => navigate('/visitors'), newVisits > 0],
          ]}
        />

        <div className="pv3-acts">
          <Link to="/profile" className="pv3-btn pv3-gold">✏️ تعديل البروفايل</Link>
          <Link to={`/u/${user.uid}`} className="pv3-btn">👁 بروفايلي للناس</Link>
          <Link to="/settings" className="pv3-btn pv3-sq" aria-label="الإعدادات">⚙</Link>
        </div>

        <section className="pv3-tiles">
          <button type="button" className="pv3-tile" onClick={() => openWallet('wallet')}>
            <span><small>محفظتي</small><b>{admin ? '∞' : wallet ? fmtCoins(wallet.coins) : '…'}</b></span>
            <Coin size="lg" />
          </button>
          <button type="button" className="pv3-tile" onClick={() => openWallet('frame')}>
            <span><small>إطارات، دخلات، VIP</small><b>المتجر</b></span>
            <GoldIcon name="shop" size={44} />
          </button>
        </section>

        <ProfileTabs start="couple" tabs={[
          ['gifts', '🎁 الهدايا', <GiftWall key="g" uid={user.uid} name={name} mine />],
          ['couple', '💞 الكابل', <CoupleDuo key="c" uid={user.uid} person={profile} mine noSup showToast={showToast}><CoupleGiftWall inDuo uid={user.uid} name={name} /></CoupleDuo>],
          ['sups', '👑 الداعمين', <div key="s" className="pv3-card pv3-sups"><SupPodium uid={user.uid} mine /></div>],
        ]} />

        {admin && (
          <section className="me-list pv3-admin">
            <Link to="/admin"><span>🛡</span>لوحة الأدمن<em>‹</em></Link>
          </section>
        )}
      </div>

      {wallet0 && <WalletSheet uid={user.uid} wallet={wallet} admin={admin} onClose={() => setWalletTab(null)} showToast={showToast} start={wallet0} />}
      {(sheet === 'followers' || sheet === 'following') && <FollowListSheet uid={user.uid} kind={sheet} name={name} onClose={() => setSheet(null)} />}
      {sheet === 'tasks' && <Sheet onClose={() => setSheet(null)}><span className="grabber" aria-hidden="true" /><FirstTasks showToast={showToast} inSheet /></Sheet>}
      {sheet === 'level' && (
        <Sheet onClose={() => setSheet(null)}>
          <span className="grabber" aria-hidden="true" />
          <h2 className="sheet-title">⭐ مستواك في كيمت</h2>
          <p className="sheet-sub">المستوى بيظهر جنب اسمك في كل حتة، وكل ما تتفاعل أكتر بيعلى.</p>
          <ul className="lv-how">
            <li><span>🎙</span>كل دقيقة في غرفة صوتية<b>+١</b></li>
            <li><span>💬</span>كل رسالة في غرفة دردشة<b>+١</b></li>
            <li><small>(الاتنين لحد ٣٠٠ نقطة في اليوم)</small></li>
            <li><span>🎁</span>كل ١٠ كوينز هدايا بتبعتها<b>+١</b></li>
            <li><span>💝</span>كل ٢٠ كوين هدايا بتجيلك<b>+١</b></li>
          </ul>
          <div className="lv-tiers">
            {[[1, 'برونزي'], [10, 'فضي'], [20, 'دهبي'], [30, 'ملكي'], [50, 'أسطوري']].map(([l, n], i) => <span key={l} className="lv-tier"><span className={`lv-chip lv-t${i + 1}`}>Lv{ar(l)}+</span>{n}</span>)}
          </div>
        </Sheet>
      )}
      {signup && <SignupSheet onClose={() => setSignup(false)} showToast={showToast} icon="🔒" title="سجّل حسابك ببلاش" why="علشان تشتري من المتجر، وتلبس إطارات، وتاخد ID، وتتابع الناس" />}
      {toast}
      <BottomNav />
    </main>
  )
}
