// 👤 «أنا»: كل حاجة تخصك في صفحة واحدة — انت مين، وأرقامك، والمحفظة والـ VIP، والمتجر، والارتباط، والإعدادات
import { useState } from 'react'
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
import { MemberCardButton } from '../components/MemberCard.jsx'
import { FollowListSheet } from '../components/Follow.jsx'
import { FirstTasks } from '../components/Newcomers.jsx'
import { InviteCard } from '../components/Invite.jsx'
import { Sheet } from '../components/ui.jsx'
import { GoldIcon, SkinHero } from '../components/SkinArt.jsx'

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
        <SkinHero title="أنا في كيمت" sub="كل حاجة تخصك هنا" height={120} />
        <section className="me-head">
          <Link to="/profile" className="me-edit" aria-label="تعديل بياناتي">✏️</Link>
          <Link to={`/u/${user.uid}`} className="me-face" aria-label="بروفايلي زي ما الناس شايفاه">
            <Avatar text={(name || '؟').charAt(0)} c={colorIndex(user.uid)} size={96} round src={profile?.avatar} uid={user.uid} />
          </Link>
          <div className="me-id">
            <b className="me-name">{admin ? '👑 ' : ''}{name}</b>
            {!guest && <IdChip num={profile?.num} vip={profile?.numVip} onCopied={() => showToast('📋 اتنسخ رقمك')} />}
            <div className="me-chips">
              {vip && <span className="me-chip" style={{ background: vip.c, color: '#fff' }}>{vip.icon} VIP {ar(vip.level)}</span>}
              {profile?.gender && <span className="me-chip">{profile.gender === 'female' ? '♀ أنثى' : '♂ ذكر'}</span>}
              {tribe && <span className="me-chip">{tribe.icon} {tribe.name}</span>}
              {frame && <span className="me-chip">🖼 {frame.name}</span>}
              {guest && <button type="button" className="me-chip me-chip-cta" onClick={() => setSignup(true)}>🔓 سجّل حسابك</button>}
            </div>
          </div>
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

        <section className="me-grid">
          {tiles.map(([ic, label, go]) => (
            <button key={label} type="button" className="me-tile" onClick={go}><span><GoldIcon name={ic} size={40} /></span><small>{label}</small></button>
          ))}
        </section>

        <section className="me-love">
          <span className="me-love-h">💍 ملتقى الأحبة</span>
          {couple ? (
            <button type="button" className="me-love-b" onClick={() => navigate(`/u/${couple.partner}`)}>
              <Avatar text={(name || '؟').charAt(0)} c={colorIndex(user.uid)} size={44} round src={profile?.avatar} />
              <i>{ring?.icon || '💍'}</i>
              <Avatar text={(couple.partnerName || '؟').charAt(0)} c={colorIndex(couple.partner)} size={44} round />
              <small>مرتبط بـ <b>{couple.partnerName}</b></small>
            </button>
          ) : (
            <span className="me-love-empty"><i>?</i><i>💍</i><i>?</i><small>ادخل بروفايل حد ودوس «اطلب الارتباط»</small></span>
          )}
        </section>

        <section className="me-list">
          {!guest && <button type="button" onClick={() => setSheet('invite')}><span>🎁</span>ادعي صحابك واكسب كوينز<em>‹</em></button>}
          <MemberCardButton className="me-li" />
          {admin && <Link to="/admin"><span>🛡</span>لوحة الأدمن<em>‹</em></Link>}
          <Link to="/profile"><span>✏️</span>تعديل بياناتي وصوري<em>‹</em></Link>
          <Link to="/settings"><span>⚙️</span>الإعدادات<em>‹</em></Link>
          <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer"><span>💬</span>الدعم — كلّمنا واتساب<em dir="ltr">{WHATSAPP_NUMBER}</em></a>
        </section>
      </div>

      {wallet0 && <WalletSheet uid={user.uid} wallet={wallet} admin={admin} onClose={() => setWalletTab(null)} showToast={showToast} start={wallet0} />}
      {(sheet === 'followers' || sheet === 'following') && <FollowListSheet uid={user.uid} kind={sheet} name={name} onClose={() => setSheet(null)} />}
      {sheet === 'tasks' && <Sheet onClose={() => setSheet(null)}><span className="grabber" aria-hidden="true" /><FirstTasks showToast={showToast} inSheet /></Sheet>}
      {sheet === 'invite' && <Sheet onClose={() => setSheet(null)}><span className="grabber" aria-hidden="true" /><InviteCard showToast={showToast} /></Sheet>}
      {signup && <SignupSheet onClose={() => setSignup(false)} showToast={showToast} icon="🔒" title="سجّل حسابك ببلاش" why="علشان تشتري من المتجر، وتلبس إطارات، وتاخد ID، وتتابع الناس" />}
      {toast}
      <BottomNav />
    </main>
  )
}
