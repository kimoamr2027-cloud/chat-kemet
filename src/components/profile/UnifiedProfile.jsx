import MemberChips from '../welcome/MemberChips.jsx'
import WelcomeGift from '../welcome/WelcomeGift.jsx'
import { hasVipKit, SwanArt } from '../SwanVip.jsx'
// 👑 البروفايل الملكي الموحّد (UnifiedProfile) — المصدر الوحيد لشكل البروفايل في التطبيق كله:
// «صفحتي»، وبروفايل أي عضو (/u/:uid) من أي حتة (الشات، الخاص، المتابعين، البحث، الهدايا، الداعمين...)،
// وجوه الغرفة الصوتية (شيت فوق الغرفة من غير ما تخرج منها ولا المايك يتقفل).
// التصميم: tools/profile-premium/reference.png — المقاسات كلها بوحدة --u = عرض الشاشة ÷ ١٠٩٢ (عرض المرجع)
// فالنسب والمسافات هي هي على أي موبايل. الطبقات الجرافيكية في public/assets/profile-premium
import { royalKit, royalArt, RoyalFrame, RoyalBanner, VipDecor } from '../VipRoyal.jsx'
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Avatar, Sheet } from '../ui.jsx'
import { useAndroidRelease } from '../../androidRelease.js'
import UpdateCard from '../UpdateCard.jsx'
import { needsUpdate } from '../AppUpdate.jsx'
import { nativeApp } from '../../native.js'
import { colorIndex } from '../../rooms.js'
// أرقام لاتيني زي التصميم المرجعي (ID والإحصائيات والمستوى)
const ar = (n) => String(n)
// «نشط منذ: ٥٥ دقيقة» من آخر ظهور (presence.at)
function activeSince(at) {
  const m = Math.max(1, Math.floor((Date.now() - at) / 60000))
  if (m < 60) return `${ar(m)} دقيقة`
  const h = Math.floor(m / 60)
  if (h < 24) return `${ar(h)} ساعة`
  const d = Math.floor(h / 24)
  if (d < 30) return `${ar(d)} يوم`
  return `${ar(Math.floor(d / 30))} شهر`
}
import { pb } from '../../pb/client.js'
import { AGENCIES_ON, useProfileAgency } from '../../agencies.js'
import { useAuth, blockUser } from '../../auth.jsx'
import { useUser, reportUser } from '../../dm.js'
import { useVips, vipLevelOf, vipPieceOn, VIP_LEVELS } from '../../vip.js'
import { useCouple, relInfo, useFrame } from '../../perks.js'
import UniversalAvatarFrame from '../UniversalAvatarFrame.jsx'
import MyVip from './MyVip.jsx'
import LevelTracks, { BadgeArtwork, trackLevel, useLevelTracks } from './LevelTracks.jsx'
import { useFollowStats, followUser } from '../../follow.js'
import { useFriends, useNewVisits, recordVisit, friendState, friendAct } from '../../social.js'
import { useUserPresence } from '../../presence.js'
import { isAdminUid } from '../../roles.js'
import { isBot } from '../../bots.js'
import { useMyCoins, WalletSheet, GiftButton } from '../Coins.jsx'
import { RingButton } from '../Perks.jsx'
import { FollowListSheet } from '../Follow.jsx'
import { SupPodium } from '../Supporters.jsx'
import { useProfileSong } from '../ProfileSong.jsx'
import { useIsGuest, SignupSheet } from '../Signup.jsx'
import { GiftWall } from './GiftWall.jsx'
import { ProfileExtras } from './ProfileExtras.jsx'
import { AdminTools } from './AdminTools.jsx'
import { AdminShortcut, MemberAdminLink } from './AdminShortcut.jsx'
import { A, coverStyle, coverUrl, coverVideoUrl, hasCover } from './assets.js'
import { CoverMedia } from './CoverMedia.jsx'
import './unified-profile.css'
import { cv } from '../../cu.js'

// 👑 التاج: للفرعون (VIP ٦ — «تاج جنب اسمك في كل حتة») والأدمن بس
const crownOf = (admin) => admin
// وحدة المقاس (بكسل لكل بكسل في المرجع) — من عرض البروفايل الحقيقي (الصفحة أو الشيت)
const UnitCtx = createContext(390 / 1092)
function useUnit(ref) {
  const [u, setU] = useState(() => Math.min(typeof window !== 'undefined' ? window.innerWidth : 390, 560) / 1092)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return undefined
    const set = () => { const w = el.clientWidth; if (w) setU(w / 1092) }
    set()
    if (typeof ResizeObserver === 'undefined') { window.addEventListener('resize', set); return () => window.removeEventListener('resize', set) }
    const ro = new ResizeObserver(set); ro.observe(el)
    return () => ro.disconnect()
  }, [ref])
  return u
}
// طول الشاشة: التصميم المرجعي نسبته ١٠٩٢×١٤٤٠، والموبايل أطول من كده — فبنكبّر الرأس ونوزّع المسافات علشان الصفحة تملا الشاشة
const big = (n) => (n >= 1e6 ? `${ar(Math.round(n / 1e5) / 10)}M` : n >= 1e4 ? `${ar(Math.round(n / 1e3))}k` : ar(n))

/**
 * @param uid       صاحب البروفايل
 * @param publicView «بروفايلي زي ما الناس شايفاه» (من الإعدادات): بروفايلي بشكل الزائر
 * @param embedded  جوه شيت (الغرفة الصوتية)
 * @param roomTag   شارة في الغرفة (صاحب الحفلة / مشرف)
 * @param roomActions زراير الغرفة (كتم، تنزيل، إشراف...) — بتظهر في البروفايل نفسه
 */
// 📌 البروفايل ثابت: بيتصغّر شوية لحد ما يدخل في الشاشة كله، فمفيش سكرول ولا هزّة لما تسحب.
// لو المحتوى كتير أوي (صور كتير مثلًا) بيقف التصغير عند ٧٢٪ والسكرول بيرجع علشان مانضيعش حاجة.
const MIN_FIT = 0.72
function useFitProfile(ref, off) {
  const [fit, setFit] = useState({ z: 1, lock: !off })
  useLayoutEffect(() => {
    const el = ref.current
    if (off || !el) return
    let raf = 0
    let lastAvail = 0
    let flips = 0
    let prevZ = 0
    const check = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const [top, bottom] = el.children
        if (!top || !bottom) return
        const z = parseFloat(top.style.zoom) || 1
        const avail = el.clientHeight
        if (!avail) return
        // الطول الطبيعي من غير تصغير (المسافة الأخيرة بتتمط فبنحسبلها ٢٨ بس)
        const end = bottom.querySelector(':scope > .up-gap-end')
        const bt = bottom.getBoundingClientRect().top
        const pad = parseFloat(getComputedStyle(el).paddingBottom) || 0
        const natural = top.getBoundingClientRect().height / z + ((end ? end.getBoundingClientRect().top : bottom.getBoundingClientRect().bottom) - bt) / z + 28 + pad
        const nz = Math.max(MIN_FIT, Math.min(1, Math.floor((avail / natural) * 100) / 100))
        const lock = natural * nz <= avail + 1
        // 🛑 منع الهزّة: التصغير نفسه ممكن يغيّر طول المحتوى (كلام يلف على سطرين أو سطر)، فالحساب يتقلّب بين رقمين ورا بعض.
        // فطول ما مساحة الشاشة زي ما هي، ماكبّرش تاني إلا لو الفرق كبير (٥٪)، وماترجعش تفتح السكرول بسبب فرق صغير.
        const same = Math.abs(avail - lastAvail) < 2
        if (!same) flips = 0
        lastAvail = avail
        setFit((f) => {
          if (Math.abs(f.z - nz) < 0.015 && f.lock === lock) return f
          // (التصغير بيوسّع السطر فالكلام يرجع سطر واحد، فيطلب تكبير، فيلف تاني… وهكذا)
          if (same && nz > f.z && (nz - f.z < 0.05 || Math.abs(nz - prevZ) < 0.015)) return f
          if (same && f.lock !== lock && Math.abs(f.z - nz) < 0.015) {
            // القفل بيفتح ويقفل ورا بعض: بعد مرتين نسيب السكرول مفتوح ونثبت
            flips += 1
            if (flips > 2) return f.lock ? { z: f.z, lock: false } : f
          }
          prevZ = f.z
          return { z: nz, lock }
        })
      })
    }
    check()
    if (typeof ResizeObserver === 'undefined') { window.addEventListener('resize', check); return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', check) } }
    const ro = new ResizeObserver(check)
    ro.observe(el)
    for (const c of el.children) for (const x of c.children) ro.observe(x)
    const mo = new MutationObserver(() => { for (const c of el.children) for (const x of c.children) ro.observe(x); check() })
    mo.observe(el, { childList: true, subtree: true })
    return () => { cancelAnimationFrame(raf); ro.disconnect(); mo.disconnect() }
  }, [ref, off])
  return fit
}

export default function UnifiedProfile({ uid, publicView = false, embedded = false, roomTag, roomActions, showToast: outerToast }) {
  const { user, profile, roles } = useAuth()
  const { wallet } = useMyCoins()
  const own = uid === user.uid
  const song = useProfileSong(uid, !embedded)
  const mine = own && !publicView
  const androidRelease = useAndroidRelease(mine && !embedded)
  const [updateCard, setUpdateCard] = useState(false) // 🚀 كارت التحميل/التحديث
  const fetched = useUser(own ? null : uid)
  const person = own ? profile : fetched
  const [localToast, setLocalToast] = useState(null)
  const showToast = outerToast || ((t) => { setLocalToast(t); setTimeout(() => setLocalToast((x) => (x === t ? null : x)), 2600) })
  const [sheet, setSheet] = useState(null) // followers | following | level | gifts | sups | more | signup
  const [walletTab, setWalletTab] = useState(null)
  // 💎 لينك «أرباحي» القديم (/earnings) بيفتح «محفظتي» على تبويب الماس
  const loc = useLocation()
  const nav = useNavigate()
  useEffect(() => {
    if (!mine || !new URLSearchParams(loc.search).get('wallet')) return
    setWalletTab('earn'); nav(loc.pathname, { replace: true })
  }, [mine, loc.search])
  const guest = useIsGuest()
  const levelTracks = useLevelTracks(!guest, own ? undefined : uid)
  const box = useRef(null)
  const inner = useRef(null)
  const u = useUnit(box)
  const k = embedded ? 1 : .82
  const fit = useFitProfile(inner, embedded)

  useEffect(() => { if (uid && !own) recordVisit(uid) }, [uid, own])
  useEffect(() => setSheet(null), [uid])
  // 👑 لينك «تحكم في مظهر الـ VIP» من تبويب VIP في المحفظة (/me?vip=1) بيفتح «VIP بتاعي» على طول
  useEffect(() => {
    if (!mine || !new URLSearchParams(loc.search).get('vip')) return
    setWalletTab(null); setSheet('my-vip'); nav(loc.pathname, { replace: true })
  }, [mine, loc.search])

  const name = person?.name || '...'
  const iAdmin = isAdminUid(roles, user.uid)
  const admin = isAdminUid(roles, uid)
  const memberships = useVips()
  const profileVip = vipLevelOf(memberships, uid)
  const themeOn = vipPieceOn(memberships, uid, 'theme')
  // 👑 الطقم الملكي: غلافه بيبقى خلفية البروفايل لو العضو مالوش غلاف خاص (والأطقم القديمة بثيماتها لو المفتاح مقفول)
  const royal = !!royalKit(profileVip)
  const royalCover = royal && !embedded && themeOn ? royalArt(profileVip, 'profile_cover', true) : ''
  const pearl = !royal && (profileVip === 1 || profileVip === 2) && !embedded && !guest && themeOn
  const darkKit = !royal && (profileVip === 3 || profileVip === 4) && !embedded && !guest && themeOn
  const darkKitClass = profileVip === 4 ? ' up-dragon-vip' : ' up-wolf-vip'
  const cover = hasCover(person) ? coverUrl(person, { full: true }) : ''
  const coverVideo = coverVideoUrl(person)
  const hasWallpaper = !!(cover || coverVideo)

  if (person === null) return <p ref={box} className="empty">العضو ده مش موجود.</p>

  const openWallet = (tab) => (guest ? setSheet('signup') : setWalletTab(tab))
  const bio = person?.bio && (
    <div className="up-bio"><img src={A.heartSmall} alt="" /><p>{person.bio}</p><img src={A.heartSmall} alt="" /></div>
  )
  const activity = (
    <>
      <StatsPanel uid={uid} mine={mine} own={own} onList={setSheet} />
      {/* 👨‍👩‍👧 كارت العائلة اتشال من البروفايل خالص: العائلة مكانها صفحة الوكالة */}
      {!own && <OtherActions uid={uid} name={name} showToast={showToast} onMore={() => setSheet('more')} />}
    </>
  )

  return (
    <UnitCtx.Provider value={u}>
    <div ref={box} className={`up ${embedded ? 'up-embedded' : 'up-full up-split'}${hasWallpaper ? ' up-with-cover' : ''}${pearl ? ' up-swan-pearl' : ''}${darkKit ? darkKitClass : ''}`}
      style={{ '--u': `${u}px`, '--k': k, ...coverStyle(cover, person) }}>
      {hasWallpaper && <CoverMedia video={coverVideo} />}
      <div className={`up-in${fit.lock ? ' up-in-fixed' : ''}`} ref={inner}>
        <div className="up-profile-top" style={fit.z < 1 ? { zoom: fit.z } : undefined}>
          <ProfileHeader royalCover={hasWallpaper ? '' : royalCover} uid={uid} points={levelTracks.points} person={person} mine={mine} embedded={embedded} admin={admin} cover={hasWallpaper} pearl={pearl}
            onSignup={guest ? () => setSheet('signup') : undefined}
            showToast={showToast} />
          {!embedded && activity}
          {bio}
          <i className="up-gap" aria-hidden="true" />
          <CoupleCard uid={uid} person={person} mine={mine} />
          <i className="up-gap" aria-hidden="true" />
          {embedded && activity}

          {mine && guest && <button type="button" className="up-wide" onClick={() => setSheet('signup')}><span>🔓 سجّل حسابك ببلاش</span></button>}
          {roomTag && <p className="up-roomtag">{roomTag}</p>}
          {roomActions && <div className="up-room-acts">{roomActions}</div>}

          {mine && !guest && (
            <div className="up-pair profile-rank-cards" dir="ltr">
              <button type="button" className="profile-rank-card profile-rank-level" onClick={() => setSheet('level')}>
                {levelTracks.points && <span className="profile-rank-values" aria-hidden="true">
                  <span><BadgeArtwork track="charm" level={(levelTracks.points.charmLevel ?? trackLevel(levelTracks.points.charm, 150, 'charm'))} /> {(levelTracks.points.charmLevel ?? trackLevel(levelTracks.points.charm, 150, 'charm'))}</span>
                  <span><BadgeArtwork track="wealth" level={(levelTracks.points.wealthLevel ?? trackLevel(levelTracks.points.wealth))} /> {(levelTracks.points.wealthLevel ?? trackLevel(levelTracks.points.wealth))}</span>
                </span>}
                <b dir="ltr">LV {levelTracks.points ? levelTracks.points.wealthLevel ?? trackLevel(levelTracks.points.wealth) : '–'}</b>
              </button>
              <button type="button" className="profile-rank-card profile-rank-vip" onClick={() => setSheet('my-vip')}>
                {vipPieceOn(memberships, uid, 'badge') && <SwanArt level={profileVip} name="badge" motion alt={`VIP ${profileVip}`} />}
                <span className="profile-vip-t"><b>{profileVip > 0 ? `VIP${profileVip}` : 'VIP'}</b>
                  {mine && profileVip > 0 && memberships[uid]?.until > Date.now() && <small dir="rtl">باقي {ar(Math.max(1, Math.ceil((memberships[uid].until - Date.now()) / 864e5)))} يوم</small>}
                  {profileVip === 0 && mine && <small dir="rtl">اشترك دلوقتي</small>}</span>
              </button>
            </div>
          )}
          {mine && !embedded ? (
            <div className="sx-group sx-royal">
              {/* 👑 قايمة صفحتي: سطور قصيرة بدل المربعات الكبيرة */}
              <button type="button" className="sx-row" onClick={() => openWallet('wallet')}>
                <span className="sx-ic sx-gold" aria-hidden="true">💰</span>
                <span className="sx-txt"><b>محفظتي</b></span>
                <span className="sx-val"><WalletValue admin={iAdmin} /></span><i className="sx-chev" aria-hidden="true">‹</i>
              </button>
              <button type="button" className="sx-row" onClick={() => openWallet('frame')}>
                <span className="sx-ic sx-purple" aria-hidden="true">🛍️</span>
                <span className="sx-txt"><b>المتجر</b><small>إطارات، دخلات، VIP</small></span><i className="sx-chev" aria-hidden="true">‹</i>
              </button>
              {!guest && <Link to="/rewards" className="sx-row">
                <span className="sx-ic sx-pink" aria-hidden="true">🎁</span>
                <span className="sx-txt"><b>مكافآتي</b><small>الدخول اليومي، لفّة اليوم، ومكافآت المستوى</small></span><i className="sx-chev" aria-hidden="true">‹</i>
              </Link>}
              <button type="button" className="sx-row" onClick={() => setSheet('gifts')}>
                <span className="sx-ic sx-red" aria-hidden="true">💝</span>
                <span className="sx-txt"><b>الهدايا اللي وصلتني</b></span><i className="sx-chev" aria-hidden="true">‹</i>
              </button>
              <button type="button" className="sx-row" onClick={() => setSheet('sups')}>
                <span className="sx-ic sx-blue" aria-hidden="true">👑</span>
                <span className="sx-txt"><b>الداعمين</b></span><i className="sx-chev" aria-hidden="true">‹</i>
              </button>
              <button type="button" className="sx-row" onClick={() => setUpdateCard(true)} aria-label="حمّل تطبيق شات كيمت للأندرويد">
                <span className="sx-ic sx-green" aria-hidden="true">📲</span>
                <span className="sx-txt"><b>حمّل التطبيق</b>{androidRelease && <small>أندرويد · <bdi>v{androidRelease.version}</bdi></small>}</span><i className="sx-chev" aria-hidden="true">‹</i>
              </button>
              <Link to="/settings" className="sx-row">
                <span className="sx-ic sx-gray" aria-hidden="true">⚙️</span>
                <span className="sx-txt"><b>الإعدادات</b></span><i className="sx-chev" aria-hidden="true">‹</i>
              </Link>
            </div>
          ) : (<>
          {mine && (
              <div className="up-pair">
                <button type="button" className="up-tile up-tile-wallet" onClick={() => openWallet('wallet')}>
                  <span className="up-tile-t"><b>محفظتي</b><WalletValue admin={iAdmin} /></span>
                </button>
                <button type="button" className="up-tile up-tile-store" onClick={() => openWallet('frame')}>
                  <span className="up-tile-t"><small>إطارات، دخلات، VIP</small><b>المتجر</b></span>
                </button>
              </div>
            )}
            {mine && !guest && !embedded && (
              <Link to="/rewards" className="up-rewards">
                <span aria-hidden="true">🎁</span><b>مكافآتي</b><small>الدخول اليومي، لفّة اليوم، ومكافآت المستوى</small><i aria-hidden="true">‹</i>
              </Link>
            )}
          </>)}
        </div>
        <div className="up-profile-bottom" style={fit.z < 1 ? { zoom: fit.z } : undefined}>
          <i className="up-gap" aria-hidden="true" />
          {!(mine && !embedded) && <div className={`up-pair up-pair-btn${embedded ? '' : ' up-profile-download-row'}`}>
            <button type="button" className="up-btn up-btn-gifts" onClick={() => setSheet('gifts')}><span>الهدايا</span></button>
            {!embedded && own && (
              <button type="button" className="up-btn up-btn-apk" aria-label="حمّل تطبيق شات كيمت للأندرويد" onClick={() => setUpdateCard(true)}>
                <span aria-hidden="true">📲</span><span>حمّل التطبيق{androidRelease && <small>أندرويد · <bdi>v{androidRelease.version}</bdi></small>}</span>
              </button>
            )}
            <button type="button" className="up-btn up-btn-sups" onClick={() => setSheet('sups')}><span>الداعمين</span></button>
          </div>}

          {updateCard && <UpdateCard release={androidRelease} onClose={() => setUpdateCard(false)}
            mode={androidRelease && needsUpdate(androidRelease.versionCode) ? 'update' : nativeApp() ? 'latest' : 'download'} />}
          <ProfileExtras uid={uid} mine={mine} onPhoto={(src) => setSheet({ photo: src })} />
          <i className="up-gap up-gap-end" aria-hidden="true" />
        </div>
      </div>

      {(sheet === 'followers' || sheet === 'following') && <FollowListSheet uid={uid} kind={sheet} name={name} onClose={() => setSheet(null)} />}
      {sheet === 'level' && mine && !guest && <LevelTracks person={person} {...levelTracks} onClose={() => setSheet(null)} />}
      {sheet === 'my-vip' && mine && !guest && <MyVip uid={uid} person={person} onClose={() => setSheet(null)} onRenew={() => { setSheet(null); openWallet('vip') }} />}
      {sheet === 'gifts' && <Sheet onClose={() => setSheet(null)}><span className="grabber" aria-hidden="true" /><GiftWall uid={uid} name={name} mine={mine} /></Sheet>}
      {sheet === 'sups' && <Sheet onClose={() => setSheet(null)}><span className="grabber" aria-hidden="true" /><h2 className="sheet-title">👑 الداعمين</h2><div className="pv3-card pv3-sups"><SupPodium uid={uid} mine={mine} /></div></Sheet>}
      {sheet === 'signup' && <SignupSheet onClose={() => setSheet(null)} showToast={showToast} icon="🔒" title="سجّل حسابك ببلاش" why="علشان تشتري من المتجر، وتلبس إطارات، وتاخد ID، وتتابع الناس" />}
      {sheet === 'more' && (
        <Sheet className="up-profile-menu" onClose={() => setSheet(null)}>
          <span className="grabber" aria-hidden="true" />
          <div className="pv3-more">
            <h2 className="sr-only">{name}</h2>
            {song && (
              <button type="button" className="up-profile-song" onClick={song.toggle}
                aria-label={song.on ? 'إيقاف الأغنية' : 'تشغيل الأغنية'}>
                <i aria-hidden="true">{song.on ? '❚❚' : '▶'}</i>
                <span><b>{song.on ? 'إيقاف الأغنية' : 'تشغيل الأغنية'}</b><small>أغنية البروفايل</small></span>
              </button>
            )}
            <FriendButton uid={uid} name={name} showToast={showToast} />
            <RingButton uid={uid} name={name} showToast={showToast} />
            {iAdmin && <GiftButton uid={uid} name={name} showToast={showToast} />}
            <ReportBlock uid={uid} name={name} me={user.uid} showToast={showToast} onDone={() => setSheet(null)} />
            {iAdmin && !own && <AdminTools uid={uid} name={name} person={person} admin={admin} showToast={showToast} />}
            {!own && <MemberAdminLink uid={uid} />}
          </div>
        </Sheet>
      )}
      {sheet?.photo && <div className="viewer" role="dialog" onClick={() => setSheet(null)}><img src={sheet.photo} alt="صورة" /></div>}
      {walletTab && <WalletSheet uid={user.uid} wallet={wallet} admin={iAdmin} onClose={() => setWalletTab(null)} showToast={showToast} start={walletTab} />}
      {localToast && <div className="toast" role="status">{localToast}</div>}
      {embedded && <span className="up-embedded-end" />}
      {!embedded && <span className="up-nav-space" />}
    </div>
    </UnitCtx.Provider>
  )
}

function WalletValue({ admin }) {
  const { wallet } = useMyCoins()
  // ∞ بس للأدمن (رصيده مش بيخلص فعلًا في السيرفر) — غير كده الرصيد الحقيقي
  return <em>{admin ? '∞' : wallet ? big(cv(wallet.coins)) : '…'}</em>
}

// ===== الرأس: الخلفية، الترس، الصورة والتاج، الاسم، الـ ID =====
function EditPencil() {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 5 4 4M4 20l4-.8L20 7l-4-4L4 15z" /></svg>
}

function VoiceFollowButton({ uid, showToast }) {
  const navigate = useNavigate()
  const [destination, setDestination] = useState(null)
  const [joining, setJoining] = useState(false)
  const endpoint = `/api/kemet/voice/follow?uid=${encodeURIComponent(uid)}`
  useEffect(() => {
    let active = true
    let timer
    const refresh = async () => {
      // لو النت قطع لحظة: الزرار يفضل زي ما هو (مايختفيش غير لما السيرفر يقول إن العضو خرج)
      let result
      try { if (document.visibilityState === 'visible' && pb.authStore.isValid) result = await pb.send(endpoint, { method: 'GET', requestKey: null }) } catch { /* Retry while open. */ }
      if (!active) return
      if (result) setDestination(result.room ? result : null)
      timer = setTimeout(refresh, 5000)
    }
    refresh()
    return () => { active = false; clearTimeout(timer) }
  }, [endpoint])
  async function join() {
    setJoining(true)
    try {
      const { room } = await pb.send(endpoint, { method: 'GET', requestKey: null })
      if (room) navigate(`/voice/${encodeURIComponent(room)}`)
      else {
        setDestination(null)
        showToast?.('العضو خرج من الغرفة')
      }
    } catch {
      showToast?.('تعذّر فتح الغرفة، جرّب تاني')
    } finally {
      setJoining(false)
    }
  }
  if (!destination) return null
  return <button type="button" className="up-voice-follow" data-theme={destination.theme} disabled={joining} onClick={join} aria-label="تتبّع العضو إلى الغرفة الصوتية">
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 14v-2a9 9 0 0 1 18 0v2M3 14h4v6H5a2 2 0 0 1-2-2zm18 0h-4v6h2a2 2 0 0 0 2-2z" /></svg>
    تتبّع
  </button>
}

function ProfileHeader({ uid, points, person, mine, embedded, admin, cover, pearl, onSignup, showToast, royalCover }) {
  const name = person?.name || '...'
  const memberships = useVips()
  const vip = vipLevelOf(memberships, uid)
  const presence = useUserPresence(uid)
  const crown = crownOf(admin)
  const charmLevel = points ? points.charmLevel ?? trackLevel(points.charm, 150, 'charm') : null
  const wealthLevel = points ? points.wealthLevel ?? trackLevel(points.wealth) : null
  const vipBadge = vipPieceOn(memberships, uid, 'badge') && VIP_LEVELS[vip - 1]?.badge
  // 🖼 الإطار اللي العضو لابسه من المتجر بيكسب (زي الغرفة بالظبط)، ولو مش لابس حاجة → إطار VIP
  const worn = useFrame(uid)
  const frame = !worn && hasVipKit(vip) && vipPieceOn(memberships, uid, 'round')
  const agency = useProfileAgency(embedded ? null : uid)
  const copy = () => { try { navigator.clipboard?.writeText(String(person?.num)); showToast?.('📋 اتنسخ الرقم') } catch { /* مش مهم */ } }
  // 🚫 شريط الاسم الملكي (name_banner) اتشال من البروفايل بطلب صاحب المشروع:
  // الاسم رجع مكانه العادي، وشارة الـVIP في صف الـID زي الأول
  const royalName = false
  return (
    <header className={`up-head ${cover || royalCover ? 'up-head-cover' : ''}${royalCover || royalName ? ' up-head-royal' : ''}`}>
      {royalCover && <img className="up-royal-cover" src={royalCover} alt="" aria-hidden="true" />}
      {!embedded && (presence.online || presence.at > 0) && (
        <span className={`up-last-active${presence.online ? ' on' : ''}`}>
          {presence.online ? 'نشط الآن' : `نشط منذ: ${activeSince(presence.at)}`}
        </span>
      )}
      {/* جوه الغرفة الصوتية مفيش ترس: الإعدادات صفحة تانية وتطلّعه من الغرفة */}
      {mine && !embedded && (
        <div className="up-header-actions">
          <Link to="/settings" className="up-gear" aria-label="الإعدادات"><img src={A.settings} alt="" /></Link>
          {onSignup
            ? <button type="button" className="up-avatar-edit" onClick={onSignup} aria-label="تغيير الصورة"><EditPencil /></button>
            : <Link to="/profile" className="up-avatar-edit" aria-label="تغيير الصورة"><EditPencil /></Link>}
        </div>
      )}

      {/* قلب الرأس: بيكبر كله مع بعض (--k) في الشاشات الطويلة */}
      <div className="up-core">
      {!pearl && <span className="up-halo" aria-hidden="true" />}
      <span className={`up-face${frame || worn ? " up-face-vip" : ""}${frame && !worn && royalKit(vip)?.tallFrame ? " up-face-tall" : ""}`}>
        {worn ? <WornFrame uid={uid} name={name} frameId={worn} /> : <span className="up-face-photo">
          {person?.avatar ? <img src={person.avatar} alt="" /> : <i>{name.charAt(0)}</i>}
        </span>}
        {frame && (royalKit(vip) ? <RoyalFrame level={vip} uid={uid} photo={0.77} className="up-royal-frame" /> : <SwanArt level={vip} name="round" className="up-swan-frame" />)}
        {vip > 0 && royalKit(vip) && <VipDecor level={vip} uid={uid} place="profile" />}
        {presence.online && <span className="up-online" aria-label="متصل" />}
      </span>
      {crown && !cover && <img className="up-crown" src={A.crown} alt="" aria-hidden="true" />}

      {royalName
        ? <h1 className="up-name up-name-royal"><RoyalBanner level={vip} uid={uid}>{name}</RoyalBanner></h1>
        : <h1 className="up-name">{crown && <img src={A.crownSmall} alt="" />}<span>{name}</span></h1>}
      <MemberChips person={person} />
      {(person?.num || points || vip > 0) && (
        <div className="up-identity" dir="ltr">
          {person?.num && (
            <button type="button" className={`up-id ${person?.numVip ? 'up-id-vip' : ''}`} onClick={copy} aria-label={`نسخ رقم العضو ${person.num}`}>
              <span>{person?.numVip ? '👑' : 'ID:'} {person.num}</span><i aria-hidden="true">⧉</i>
            </button>
          )}
          {points && <div className="up-identity-ranks">
            <span className="up-identity-badge up-identity-wealth" title="مستوى الثروة"><BadgeArtwork track="wealth" level={wealthLevel} /> Lv {wealthLevel}</span>
            <span className="up-identity-badge up-identity-charm" title="مستوى السحر"><BadgeArtwork track="charm" level={charmLevel} /> S {charmLevel}</span>
          </div>}
          {vipBadge && hasVipKit(vip) ? <SwanArt level={vip} name="badge" motion className="up-identity-vip-art" alt={`VIP ${vip}`} /> : vipBadge && <img className="up-identity-vip-art" src={vipBadge} alt={`VIP ${vip}`} title="رتبة VIP" />}
        </div>
      )}
      </div>
      {!mine && !embedded && <VoiceFollowButton key={uid} uid={uid} showToast={showToast} />}
      {agency && <Link className="up-agency-badge" to={`/agencies/${agency.id}`} aria-label={`${agency.name}${agency.rank ? `، المركز ${agency.rank} هذا الشهر` : ''}`}>
        {agency.rank > 0 && <b className="up-agency-rank" dir="ltr">TOP {agency.rank}</b>}
        <span className="up-agency-logo" aria-hidden="true">{agency.logo ? <img src={agency.logo} alt="" /> : '☥'}</span>
        <span className="up-agency-name">{agency.name}</span>
      </Link>}
      {AGENCIES_ON && mine && !embedded && !agency && <Link className="up-agency-discover" to="/agencies">الوكالات</Link>}
      {mine && !embedded && <AdminShortcut />}
      {/* 💎 «أرباحي» اتنقل لصفحة الوكالة (زرار «أرباحي وسحب الأرباح») */}
    </header>
  )
}


// ===== بطاقة الكابل (واحدة بس) =====
function CoupleCard({ uid, person, mine }) {
  const navigate = useNavigate()
  const couple = useCouple(uid)
  const partner = useUser(couple?.partner || null)
  const [meter, setMeter] = useState(null)
  useEffect(() => {
    setMeter(null)
    if (!couple?.partner) return
    pb.send(`/api/kemet/couple/meter?uid=${encodeURIComponent(uid)}`, { method: 'GET', requestKey: null }).then((r) => setMeter(r?.level ? r : null)).catch(() => {})
  }, [uid, couple?.partner])
  const name = person?.name || ''
  const pName = partner?.name || couple?.partnerName || ''
  const rel = relInfo(couple?.rel)
  const days = couple?.since ? Math.floor((Date.now() - couple.since) / 86400000) : null
  const u = useContext(UnitCtx)
  const face = (id, n, src, size) => <Avatar text={(n || '؟').charAt(0)} c={colorIndex(id)} size={size} round src={src} />
  return (
    <section className={`up-couple ${couple ? '' : 'up-couple-off'}`} aria-label="الكابل">
      <div className="up-couple-main">
        <div className="up-couple-side up-couple-r">
          <b>الكابل</b>
          <small>{couple ? `${rel.icon} ${rel.name}` : mine ? 'لسه مش مرتبط' : 'مش مرتبط'}</small>
          {couple && <span className="up-cbar"><i style={{ width: `${meter ? Math.min(100, meter.pct) : 0}%` }} /><em>{big(cv(meter?.n || 0))}</em></span>}
        </div>
        {couple ? (
          <div className="up-couple-neon">
            <span className={`up-couple-neon-photo ${person?.gender === 'female' ? 'up-couple-neon-pink' : 'up-couple-neon-blue'}`}>
              {face(uid, name, person?.avatar, Math.round(190 * u))}
            </span>
            <button type="button" className={`up-couple-neon-photo ${person?.gender === 'female' ? 'up-couple-neon-blue' : 'up-couple-neon-pink'}`}
              onClick={() => navigate(`/u/${couple.partner}`)} aria-label={`بروفايل ${pName}`}>
              {face(couple.partner, pName, partner?.avatar, Math.round(190 * u))}
            </button>
            <img className="up-couple-neon-art" src={`${import.meta.env.BASE_URL}assets/profile-premium/couple-neon-original.webp`}
              width="424" height="234" decoding="async" alt="" />
          </div>
        ) : (
          <>
            <span className="up-couple-face up-couple-me">{face(uid, name, person?.avatar, Math.round(112 * u))}</span>
            <span className="up-couple-face up-couple-them"><i className="up-couple-q">?</i></span>
          </>
        )}
        <div className="up-couple-side up-couple-l">
          <b>الكابل</b>
          <small>{couple ? (meter?.name || 'بداية الحكاية') : mine ? 'ادخل بروفايل حد واطلب الارتباط' : ''}</small>
          {couple && <span className="up-cbar"><i style={{ width: `${meter ? Math.min(100, meter.pct) : 0}%` }} /><em>{ar(meter ? meter.pct : 0)}%</em></span>}
        </div>
      </div>
      {couple && (
        <div className="up-pill up-couple-status">
          <b>{rel.label(person?.gender === 'female')} · {pName}</b>
          <img src={A.link} alt="" />
          {days !== null && <small>{days >= 1 ? `منذ ${ar(days)} يوم` : 'من النهارده'}</small>}
        </div>
      )}
    </section>
  )
}

// ===== الأرقام (من اليمين: المتابعين، يتابع، أصحابي، زوار جدد) =====
function StatsPanel({ uid, mine, own, onList }) {
  const navigate = useNavigate()
  const [fs] = useFollowStats({ u: uid })
  // الأصحاب والزوار: بيانات خاصة بصاحب الحساب بس (السيرفر مش بيديها لحد تاني)
  const friends = useFriends(own ? uid : null)
  const visits = useNewVisits(mine ? uid : null)
  const [gifts, setGifts] = useState(null)
  useEffect(() => {
    if (own) return
    pb.send(`/api/kemet/giftwall?uid=${encodeURIComponent(uid)}`, { method: 'GET', requestKey: null }).then((l) => setGifts((l || []).reduce((a, x) => a + x.n, 0))).catch(() => setGifts(0))
  }, [uid, own])
  const cells = [
    [fs ? big(fs.followers) : '…', 'المتابعين', () => onList('followers')],
    [fs ? big(fs.following) : '…', mine ? 'بتتابع' : 'يتابع', () => onList('following')],
    own ? [friends ? big(friends.filter((f) => f.status === 'ok').length) : '…', 'أصحابي', mine ? () => navigate('/messages?t=friends') : null]
      : [gifts === null ? '…' : big(gifts), 'هدايا', () => onList('gifts')],
    mine ? [big(visits || 0), 'زوار جداد', () => navigate('/visitors'), visits > 0] : null,
  ].filter(Boolean)
  return (
    <div className={`up-stats up-stats-${cells.length}`}>
      {cells.map(([n, label, go, dot]) => (
        <button key={label} type="button" onClick={go || undefined} disabled={!go}><b>{n}{dot && <i className="me-dot" />}</b><small>{label}</small></button>
      ))}
    </div>
  )
}

// ===== بروفايل حد تاني: رسالة، متابعة، أكتر =====
function OtherActions({ uid, name, showToast, onMore }) {
  const [fs, setFs, reload] = useFollowStats({ u: uid })
  const [busy, setBusy] = useState(false)
  const toggle = async () => {
    const on = !fs?.me
    setBusy(true)
    setFs((s) => s && { ...s, me: on, followers: s.followers + (on ? 1 : -1) })
    try { await followUser(uid, on); showToast(on ? `👥 بقيت متابع ${name}` : 'لغيت المتابعة') } catch (e) { showToast(e?.response?.message || 'حصلت مشكلة'); reload() }
    setBusy(false)
  }
  return (
    <div className="up-acts">
      <Link to={`/dm/${uid}`} className="up-act up-act-main"><span>💬 رسالة</span></Link>
      {fs && !isBot(uid) && <button type="button" className={`up-act ${fs.me ? 'on' : ''}`} disabled={busy} onClick={toggle}><span>{fs.me ? '✓ بتتابعه' : '➕ متابعة'}</span></button>}
      {!isBot(uid) && <WelcomeGift uid={uid} name={name} showToast={showToast} />}
      <button type="button" className="up-act up-act-sq" aria-label="أكتر" onClick={onMore}><span>⋯</span></button>
    </div>
  )
}

function FriendButton({ uid, name, showToast }) {
  const { user } = useAuth()
  const friends = useFriends(user.uid)
  const st = friendState(friends, uid)
  const [busy, setBusy] = useState(false)
  if (isBot(uid)) return null
  const act = (a, ok) => { setBusy(true); friendAct(uid, a).then(() => ok && showToast(ok)).catch((e) => showToast(e?.response?.message || 'حصلت مشكلة، جرب تاني')).finally(() => setBusy(false)) }
  if (st === 'ok') return <button type="button" className="btn-outline profile-btn" disabled={busy} onClick={() => { if (window.confirm(`تشيل ${name} من أصحابك؟`)) act('remove', 'اتشال من أصحابك') }}>✅ صاحبك</button>
  if (st === 'sent') return <button type="button" className="btn-outline profile-btn" disabled={busy} onClick={() => act('remove', 'اتلغى الطلب')}>⏳ إلغاء طلب الصداقة</button>
  if (st === 'got') return <button type="button" className="btn-primary profile-btn" disabled={busy} onClick={() => act('accept', `🎉 بقيت صاحب ${name}`)}>🤝 قبول الصداقة</button>
  return <button type="button" className="btn-outline profile-btn" disabled={busy} onClick={() => act('add', '🤝 بعتنا طلب الصداقة')}>🤝 أضف صديق</button>
}

// بلاغ وحظر (نفس اللي في الخاص والغرفة الصوتية)
function ReportBlock({ uid, name, me, showToast, onDone }) {
  const { privacy } = useAuth()
  const blocked = !!privacy?.blocked?.[uid]
  if (isBot(uid)) return null
  const report = () => {
    if (!window.confirm(`تبلّغ عن ${name}؟ الأدمن هيشوف البلاغ`)) return
    reportUser({ me, other: uid, otherName: name, reason: '👤 من البروفايل', chatId: '' }).then(() => showToast('✅ البلاغ وصل للأدمن')).catch(() => showToast('مقدرناش نبعت البلاغ'))
    onDone?.()
  }
  return (
    <>
      <button type="button" className="btn-outline profile-btn" onClick={report}>⚠️ بلاغ</button>
      {!blocked && <button type="button" className="btn-outline profile-btn danger-text" onClick={() => { if (!window.confirm(`تحظر ${name}؟ مش هيقدر يبعتلك رسايل`)) return; blockUser(me, uid, name).then(() => showToast(`⛔ حظرت ${name}`)).catch(() => showToast('حصلت مشكلة')); onDone?.() }}>⛔ حظر</button>}
    </>
  )
}

// 🖼 إطار المتجر في البروفايل: نفس محرك إطارات الغرفة، والصورة ٧٧٪ من المساحة زي إطار VIP
function WornFrame({ uid, name, frameId }) {
  const ref = useRef(null)
  const [w, setW] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current?.parentElement
    if (!el) return
    const up = () => setW(el.clientWidth)
    up()
    const o = new ResizeObserver(up); o.observe(el)
    return () => o.disconnect()
  }, [])
  return <span ref={ref} className="up-worn-frame">{w > 0 && <UniversalAvatarFrame uid={uid} name={name} size={Math.round(w * 0.77)} frameId={frameId} limits={null} />}</span>
}
