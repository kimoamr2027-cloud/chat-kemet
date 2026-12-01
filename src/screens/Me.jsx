// 👤 «أنا»: كل حاجة تخصك في صفحة واحدة — انت مين، وأرقامك، والمحفظة والـ VIP، والمتجر، والارتباط، والإعدادات
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import BottomNav from '../components/BottomNav.jsx'
import { Avatar, useToast, WHATSAPP_URL } from '../components/ui.jsx'
import { colorIndex } from '../rooms.js'
import { useAuth } from '../auth.jsx'
import { isAdminUid } from '../roles.js'
import { ar } from '../utils.js'
import { useMyCoins, WalletSheet, Coin, fmtCoins } from '../components/Coins.jsx'
import { useVip, vipInfo } from '../vip.js'
import { useTribeOf } from '../tribes.js'
import { useFollowStats } from '../follow.js'
import { useFriends, useNewVisits, useVisitors } from '../social.js'
import { useParties } from '../party.js'
import { useIsGuest, SignupSheet } from '../components/Signup.jsx'
import { FollowListSheet } from '../components/Follow.jsx'
import { FirstTasks } from '../components/Newcomers.jsx'
import { Sheet } from '../components/ui.jsx'
import { GoldIcon } from '../components/SkinArt.jsx'
import { ProfileHero, CoupleDuo } from '../components/ProfileHero.jsx'
import { LevelBar } from '../levels.jsx'

export default function Me() {
  const { user, profile, roles } = useAuth()
  const navigate = useNavigate()
  const [toast, showToast] = useToast()
  const guest = useIsGuest()
  const admin = isAdminUid(roles, user.uid)
  const { wallet } = useMyCoins()
  const vip = vipInfo(useVip(user.uid))
  const tribe = useTribeOf(user.uid)
  const [fs] = useFollowStats({ u: user.uid })
  const friends = (useFriends(user.uid) || []).filter((f) => f.status === 'ok').length
  const newVisits = useNewVisits(user.uid)
  const visitors = useVisitors(user.uid)
  const myParty = (useParties() || []).find((p) => p.owner === user.uid)
  const [wallet0, setWalletTab] = useState(null) // تاب شاشة الكوينز اللي هتتفتح
  const [sheet, setSheet] = useState(null) // 'followers' | 'following' | 'tasks' | 'invite'
  const [signup, setSignup] = useState(false)
  const name = profile?.name || ''
  const openWallet = (tab) => (guest && tab !== 'log' ? setSignup(true) : setWalletTab(tab))
  const goParty = () => {
    if (myParty) return navigate(`/voice/${myParty.id}`)
    try { sessionStorage.setItem('kemet-rooms-sec', 'party') } catch { /* مش مهم */ }
    navigate('/rooms')
  }
  const tiles = [
    ['shop', 'المتجر', () => openWallet('frame')],
    ['bag', 'حقيبتي', () => openWallet('bag')],
    ['crown', 'ID مميز', () => openWallet('id')],
    ['rooms', 'الفقاعات', () => openWallet('bub')],
    ['calendar', 'مهامي', () => setSheet('tasks')],
    ['podium', 'لوحة الشرف', () => navigate('/honor')],
    ['members', tribe ? tribe.name : 'القبايل', () => navigate('/tribes')],
    ['live', myParty ? 'حفلتي' : 'افتح حفلة', goParty],
    ['messages', 'الدعم', () => window.open(WHATSAPP_URL, '_blank', 'noopener')],
  ]
  return (
    <main className="screen">
      <div className="scroll me-page">
        <ProfileHero mine uid={user.uid} person={profile} showToast={showToast} onFace={() => navigate(`/u/${user.uid}`)}
          badge={admin ? '👑 ' : ''}
          top={<>
            <Link to="/settings" className="me-set" aria-label="الإعدادات"><span>⚙️</span>الإعدادات</Link>
            <Link to="/profile" className="me-set" aria-label="تعديل بياناتي وصوري"><span>✏️</span>تعديل</Link>
          </>}
          chips={guest && <button type="button" className="me-chip me-chip-cta" onClick={() => setSignup(true)}>🔓 سجّل حسابك</button>}
          extra={<>
            <LevelBar uid={user.uid} onInfo={() => setSheet('level')} />
            {tribe && <button type="button" className="me-tribe" onClick={() => navigate('/tribes')}><span>{tribe.icon}</span><small>القبيلة<b>{tribe.name}</b></small></button>}
          </>}
          stats={[
            [fs ? ar(fs.followers) : '…', 'المتابعين', () => setSheet('followers')],
            [fs ? ar(fs.following) : '…', 'بتتابع', () => setSheet('following')],
            [ar(friends), 'أصحابي', () => navigate('/online')],
            [ar(newVisits || 0), 'زوار جداد', () => navigate('/visitors'), newVisits > 0],
          ]}
        />

        {visitors?.length > 0 && (
          <button type="button" className="me-visits" onClick={() => navigate('/visitors')}>
            <small>👀 زاروك مؤخرًا</small>
            <span>{visitors.slice(0, 10).map((x) => <Avatar key={x.uid} text={(x.name || '؟').charAt(0)} c={colorIndex(x.uid)} size={30} round />)}</span>
            <em>‹</em>
          </button>
        )}

        <section className="me-cards">
          <button type="button" className="me-card me-wallet" onClick={() => openWallet('log')}>
            <span><small>🪙 محفظتي</small><b>{admin ? '∞' : wallet ? fmtCoins(wallet.coins) : '…'}</b></span>
            <Coin size="lg" />
          </button>
          <button type="button" className="me-card me-vip" onClick={() => openWallet('vip')}>
            <span><small>👑 VIP</small><b>{vip ? vip.name : 'اشترك'}</b></span>
            <em>{vip ? 'مستواك ' + ar(vip.level) : 'مزايا أكتر ›'}</em>
          </button>
        </section>

        <section className="me-grid">
          {tiles.map(([ic, label, go]) => (
            <button key={label} type="button" className="me-tile" onClick={go}><span><GoldIcon name={ic} size={34} /></span><small>{label}</small></button>
          ))}
        </section>

        <CoupleDuo uid={user.uid} person={profile} mine />

        {admin && (
          <section className="me-list">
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
