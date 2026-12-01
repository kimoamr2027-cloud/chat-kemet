// 👤 «أنا»: كل حاجة تخصك في صفحة واحدة — انت مين، وأرقامك، والمحفظة والـ VIP، والمتجر، والارتباط، والإعدادات
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import BottomNav from '../components/BottomNav.jsx'
import { Avatar, IdChip, useToast, WHATSAPP_URL, WHATSAPP_NUMBER } from '../components/ui.jsx'
import { useAuth } from '../auth.jsx'
import { isAdminUid } from '../roles.js'
import { colorIndex } from '../rooms.js'
import { ar } from '../utils.js'
import { useMyCoins, WalletSheet, Coin, fmtCoins } from '../components/Coins.jsx'
import { useVip, vipInfo } from '../vip.js'
import { useTribeOf } from '../tribes.js'
import { usePerks, coupleOf, ringInfo, frameOf } from '../perks.js'
import { frameInfo } from '../components/Frames.jsx'
import { useFollowStats } from '../follow.js'
import { useFriends, useNewVisits } from '../social.js'
import { useParties } from '../party.js'
import { useIsGuest, SignupSheet } from '../components/Signup.jsx'
import { FollowListSheet } from '../components/Follow.jsx'
import { FirstTasks } from '../components/Newcomers.jsx'
import { Sheet } from '../components/ui.jsx'
import { GoldIcon } from '../components/SkinArt.jsx'
import { useUser } from '../dm.js'
import { supportersOf } from '../pk.js'

// 💪 أكبر ٣ داعمين الشهر ده: الأول في النص وأكبر، التاني يمين، التالت شمال
function SupSlot({ s, rank }) {
  const u = useUser(s?.uid || null)
  const size = rank === 1 ? 74 : 58
  const body = (
    <>
      <span className="me-sup-n">{ar(rank)}</span>
      <span className="me-sup-face">
        {s ? <Avatar text={(s.name || '؟').charAt(0)} c={colorIndex(s.uid)} size={size} round src={u?.avatar} /> : <i style={{ width: size, height: size }}>?</i>}
      </span>
      <b>{s ? s.name : 'مكان فاضي'}</b>
      {s && <small><Coin /> {fmtCoins(s.n)}</small>}
    </>
  )
  return s
    ? <Link to={`/u/${s.uid}`} className={`me-sup me-sup-${rank}`}>{body}</Link>
    : <span className={`me-sup me-sup-${rank} me-sup-empty`}>{body}</span>
}
function TopSupporters({ uid }) {
  const [list, setList] = useState(null)
  useEffect(() => { supportersOf(uid).then(setList).catch(() => setList([])) }, [uid])
  if (list === null) return null
  return (
    <section className="me-sups">
      <span className="me-sups-h">💪 أكبر الداعمين الشهر ده</span>
      <div className="me-sups-row">
        <SupSlot s={list[1]} rank={2} />
        <SupSlot s={list[0]} rank={1} />
        <SupSlot s={list[2]} rank={3} />
      </div>
    </section>
  )
}

export default function Me() {
  const { user, profile, roles } = useAuth()
  const navigate = useNavigate()
  const [toast, showToast] = useToast()
  const guest = useIsGuest()
  const admin = isAdminUid(roles, user.uid)
  const { wallet } = useMyCoins()
  const vip = vipInfo(useVip(user.uid))
  const tribe = useTribeOf(user.uid)
  const perks = usePerks()
  const couple = coupleOf(perks, user.uid)
  const ring = couple && ringInfo(couple.ring)
  const partner = useUser(couple?.partner || null)
  const frame = frameInfo(frameOf(perks, user.uid))
  const [fs] = useFollowStats({ u: user.uid })
  const friends = (useFriends(user.uid) || []).filter((f) => f.status === 'ok').length
  const newVisits = useNewVisits(user.uid)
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
  ]
  return (
    <main className="screen">
      <div className="scroll me-page">
        <section className="me-head">
          <Link to="/settings" className="me-set" aria-label="الإعدادات"><span>⚙️</span>الإعدادات</Link>
          <div className="me-id">
            <b className="me-name">{admin ? '👑 ' : ''}{name}</b>
            {!guest && <IdChip num={profile?.num} vip={profile?.numVip} onCopied={() => showToast('📋 اتنسخ رقمك')} />}
            <div className="me-chips">
              {profile?.gender && <span className="me-chip">{profile.gender === 'female' ? '♀ أنثى' : '♂ ذكر'}</span>}
              {guest && <button type="button" className="me-chip me-chip-cta" onClick={() => setSignup(true)}>🔓 سجّل حسابك</button>}
            </div>
            {tribe && <button type="button" className="me-tribe" onClick={() => navigate('/tribes')}><span>{tribe.icon}</span><small>القبيلة<b>{tribe.name}</b></small></button>}
          </div>
          <Link to={`/u/${user.uid}`} className="me-face" aria-label="بروفايلي زي ما الناس شايفاه">
            <Avatar text={(name || '؟').charAt(0)} c={colorIndex(user.uid)} size={112} round src={profile?.avatar} uid={user.uid} />
            {frame && <small className="me-frame-name">🖼 {frame.name}</small>}
          </Link>
        </section>

        <section className="me-stats">
          <button type="button" onClick={() => setSheet('followers')}><b>{fs ? ar(fs.followers) : '…'}</b><small>المتابعين</small></button>
          <button type="button" onClick={() => setSheet('following')}><b>{fs ? ar(fs.following) : '…'}</b><small>بتتابع</small></button>
          <button type="button" onClick={() => navigate('/online')}><b>{ar(friends)}</b><small>أصحابي</small></button>
          <button type="button" onClick={() => navigate('/visitors')}><b>{ar(newVisits || 0)}{newVisits > 0 && <i className="me-dot" />}</b><small>زوار جداد</small></button>
        </section>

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

        <section className={`me-love${couple ? '' : ' me-love-off'}`}>
          {couple ? (
            <button type="button" className="me-love-b" onClick={() => navigate(`/u/${couple.partner}`)}>
              <span className="me-love-p"><Avatar text={(name || '؟').charAt(0)} c={colorIndex(user.uid)} size={66} round src={profile?.avatar} /><b>{name}</b></span>
              <span className="me-love-mid"><small>الكابل</small><i>{ring?.icon || '💍'}</i><em>معًا إلى الأبد</em></span>
              <span className="me-love-p"><Avatar text={(couple.partnerName || '؟').charAt(0)} c={colorIndex(couple.partner)} size={66} round src={partner?.avatar} /><b>{couple.partnerName}</b></span>
            </button>
          ) : (
            <span className="me-love-empty">
              <span className="me-love-p"><Avatar text={(name || '؟').charAt(0)} c={colorIndex(user.uid)} size={58} round src={profile?.avatar} /></span>
              <span className="me-love-mid"><small>الكابل</small><i>💍</i><em>ادخل بروفايل حد ودوس «اطلب الارتباط»</em></span>
              <span className="me-love-p"><i className="me-love-q">?</i></span>
            </span>
          )}
        </section>

        <TopSupporters uid={user.uid} />

        <section className="me-grid">
          {tiles.map(([ic, label, go]) => (
            <button key={label} type="button" className="me-tile" onClick={go}><span><GoldIcon name={ic} size={34} /></span><small>{label}</small></button>
          ))}
        </section>

        <section className="me-list">
          {admin && <Link to="/admin"><span>🛡</span>لوحة الأدمن<em>‹</em></Link>}
          <Link to="/profile"><span>✏️</span>تعديل بياناتي وصوري<em>‹</em></Link>
          <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer"><span>💬</span>الدعم — كلّمنا واتساب<em dir="ltr">{WHATSAPP_NUMBER}</em></a>
        </section>
      </div>

      {wallet0 && <WalletSheet uid={user.uid} wallet={wallet} admin={admin} onClose={() => setWalletTab(null)} showToast={showToast} start={wallet0} />}
      {(sheet === 'followers' || sheet === 'following') && <FollowListSheet uid={user.uid} kind={sheet} name={name} onClose={() => setSheet(null)} />}
      {sheet === 'tasks' && <Sheet onClose={() => setSheet(null)}><span className="grabber" aria-hidden="true" /><FirstTasks showToast={showToast} inSheet /></Sheet>}
      {signup && <SignupSheet onClose={() => setSignup(false)} showToast={showToast} icon="🔒" title="سجّل حسابك ببلاش" why="علشان تشتري من المتجر، وتلبس إطارات، وتاخد ID، وتتابع الناس" />}
      {toast}
      <BottomNav />
    </main>
  )
}
