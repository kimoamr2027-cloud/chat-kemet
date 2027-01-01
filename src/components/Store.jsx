// 🏪 المتجر: 🖼 الإطارات، و🆔 الأرقام المميزة، و🎒 الحقيبة (اللي معاك وتلبس منه)
import { useState } from 'react'
import { useMemberArts, memberArtName } from '../vipArt.js'
import { useAuth } from '../auth.jsx'
import { checkId, buyId, ID_TIERS } from '../memberid.js'
import { fmtCoins } from './Coins.jsx'
import { Avatar } from './ui.jsx'
import { FRAME_DAYS, Framed, frameInfo, innerSize } from './Frames.jsx'
import { useLegends, useFrameCat, RARITIES } from '../legends.js'
import { usePerks, useMyPerks, myFrames, frameOf, buyFrame, wearFrame, bubbleOf, BUBBLES, colorOf, NAME_COLORS } from '../perks.js'
import { useVips, vipLevelOf, VIP_LEVELS, vipPieceOn, setVipPiece } from '../vip.js'
import { royalKit, RoyalFrame } from './VipRoyal.jsx'
import { hasVipKit, SwanArt } from './SwanVip.jsx'
import { isMemberArt } from '../vipArt.js'
import { colorIndex } from '../rooms.js'
import { ar } from '../utils.js'
import { EntryBag } from './Entries.jsx'
import { GiftBox, ItemBag } from './Shop2.jsx'

const daysLeft = (t) => Math.max(1, Math.ceil((t - Date.now()) / 86400000))

// 👑 صورتي جوه إطار الـVIP (للحقيبة): نفس طريقة البروفايل، الصورة ٧٧٪ والإطار حواليها
function VipFace({ level, size = 58 }) {
  const { user, profile } = useAuth()
  const ph = Math.round(size * 0.77)
  return <span className="bag-vipface" style={{ width: size, height: size }}>
    <span className="bag-vipface-photo" style={{ width: ph, height: ph }}><Avatar text={(profile?.name || '؟').charAt(0)} c={colorIndex(user?.uid || '')} size={ph} round src={profile?.avatar} /></span>
    {royalKit(level) ? <RoyalFrame level={level} uid={user?.uid} photo={0.77} /> : <SwanArt level={level} name="round" className="bag-vipface-swan" />}
  </span>
}

// صورتي جوه إطار معيّن (للعرض في المتجر)
export function MyFace({ frame, size = 64 }) {
  const { user, profile } = useAuth()
  const face = (s) => <Avatar text={(profile?.name || '؟').charAt(0)} c={colorIndex(user?.uid || '')} size={s} round src={profile?.avatar} />
  return frame ? <Framed id={frame} size={size}>{face(innerSize(size, frame))}</Framed> : face(size)
}

export function FrameShop({ wallet, admin, showToast, Coin }) {
  const { user } = useAuth()
  const all = usePerks()
  const own = myFrames(all, user.uid)
  const wearing = frameOf(all, user.uid)
  const [pick, setPick] = useState('lg-horus')
  const [busy, setBusy] = useState(false)
  // 👑 أساطير كيمت: الرسومات من الكتالوج، والسعر والمدة والتفعيل من السيرفر
  const legends = useLegends() || {}
  const [cat] = useFrameCat()
  const lg = Object.values(legends).map((x) => ({ ...x, ...(cat?.frames?.[x.id] || {}) })).filter((x) => cat && !x.feat && (x.enabled || admin || own[x.id])) // feat = بيتباع في «⭐ مميز»
  const f = { ...(frameInfo(pick) || {}), ...(cat?.frames?.[pick] || {}) }
  const days = f.days || FRAME_DAYS
  async function buy() {
    if (!f.price) return showToast('الإطار ده مش متاح للبيع دلوقتي')
    if (!admin && (wallet?.coins ?? 0) < f.price) return showToast('رصيدك مش مكفي 🪙')
    setBusy(true)
    try { await buyFrame(pick); showToast(`🎉 لبست إطار «${f.name}» — ${ar(days)} يوم`) } catch (e) { showToast(e?.response?.message || 'حصلت مشكلة، جرب تاني') }
    setBusy(false)
  }
  const Item = ({ x }) => (
    <button type="button" className={`fr-item ${pick === x.id ? 'on' : ''} ${x.rarity ? `rar-${x.rarity}` : ''}`} onClick={() => setPick(x.id)}>
      <MyFace frame={x.id} size={70} />
      <b>{x.name}</b>
      <span><Coin size="sm" /> {fmtCoins(x.price)}</span>
      {wearing === x.id && <i className="fr-on">لابسه</i>}
      {x.rarity ? <i className="fr-rar" style={{ background: RARITIES[x.rarity]?.c }}>{RARITIES[x.rarity]?.name}</i> : x.anim && <i className="fr-anim">✨ متحرك</i>}
      {x.status === 'prototype' && <i className="fr-proto">🧪 نموذج</i>}
    </button>
  )
  return (
    <div className="store">
      <div className="fr-preview">
        <MyFace frame={pick} size={130} />
        <span><small className="fr-try">👀 تجربة على صورتك</small><b>{f.name}</b>{f.rarity && <i className="fr-rar fr-rar-in" style={{ background: RARITIES[f.rarity]?.c }}>{RARITIES[f.rarity]?.name}</i>}<small>{own[pick] ? `معاك — فاضل ${ar(daysLeft(own[pick]))} يوم` : `${ar(days)} يوم`}</small></span>
      </div>
      {lg.length > 0 && <>
        <p className="store-h lg-h">👑 أساطير كيمت — إطارات متحركة</p>
        <div className="fr-grid">{lg.map((x) => <Item key={x.id} x={x} />)}</div>
      </>}
      {/* الإطارات القديمة مابقتش بتتباع — اللي معاه واحد بيلاقيه في الحقيبة لحد ما مدته تخلص */}
      <button type="button" className="btn-primary" disabled={busy} onClick={buy}>{own[pick] ? `جدّده ${ar(days)} يوم` : 'اشتريه'} — <Coin size="sm" /> {admin ? 'ببلاش' : fmtCoins(f.price)}</button>
      <GiftBox kind="frame" item={f.price ? { id: pick, name: f.name, price: f.price } : null} wallet={wallet} admin={admin} showToast={showToast} Coin={Coin} />
      <small className="store-note">الإطار بيظهر حوالين صورتك في كل حتة: الغرف، والحفلات، والبروفايل، والرسايل. اللي بتشتريه بيروح الحقيبة 🎒 وتقدر تبدّل بينهم.</small>
    </div>
  )
}

// 🎒 الحقيبة: اللي معاك (وتلبس أنهي إطار)
export function Bag({ showToast }) {
  const { user, profile } = useAuth()
  const all = useMyPerks(user.uid)
  const own = myFrames(all, user.uid)
  const wearing = frameOf(all, user.uid)
  const bubble = bubbleOf(all, user.uid)
  const arts = useMemberArts()
  // 👑 أساطير كيمت: أساميها من الكتالوج (علشان مفيش إطار يظهر من غير اسم)
  const legends = useLegends() || {}
  const [cat] = useFrameCat()
  const nameOf = (id) => frameInfo(id)?.name || cat?.frames?.[id]?.name || legends[id]?.name || memberArtName(arts, id) || (isMemberArt(id) ? '✨ قطعة خاصة (مش متاحة دلوقتي)' : 'إطار')
  const bub = bubble && (BUBBLES.find((b) => b.id === bubble) || (memberArtName(arts, bubble) && { name: memberArtName(arts, bubble) }))
  const vips = useVips()
  const vip = vipLevelOf(vips, user.uid)
  const color = colorOf(all, user.uid)
  const colorName = color && NAME_COLORS.find((c) => c.c === color)?.name
  const hoursLeft = (t) => Math.max(1, Math.ceil((t - Date.now()) / 3600000))
  const ids = Object.keys(own)
  const wear = (id) => wearFrame(id).then(() => showToast(id ? `🖼 لبست «${nameOf(id)}»` : 'قلعت الإطار')).catch((e) => showToast(e?.response?.message || 'حصلت مشكلة'))
  const [busy, setBusy] = useState(false)
  const vipFrameOk = vip > 0 && hasVipKit(vip)
  const vipRound = vipFrameOk && vipPieceOn(vips, user.uid, 'round')
  const vipFrameOn = vipRound && !wearing
  async function wearVipFrame(on) {
    setBusy(true)
    try {
      if (on) {
        if (wearing) await wearFrame('')
        if (!vipRound) await setVipPiece(user.uid, vip, 'round', true)
        showToast('👑 لبست إطار الـVIP')
      } else {
        await setVipPiece(user.uid, vip, 'round', false)
        showToast('قلعت إطار الـVIP')
      }
    } catch (e) { showToast(e?.response?.message || 'حصلت مشكلة') }
    setBusy(false)
  }
  return (
    <div className="store">
      {vip > 0 && <>
        <p className="store-h">👑 VIP</p>
        <div className="bag-list"><div className="bag-row on"><span className="bag-ic">👑</span><span><b>VIP {ar(vip)}{VIP_LEVELS[vip - 1]?.name ? ` — ${VIP_LEVELS[vip - 1].name}` : ''}</b><small>فاضل {ar(daysLeft(vips[user.uid].until))} يوم</small></span></div></div>
      </>}
      <p className="store-h">🖼 إطاراتي</p>
      {/* 👑 إطار الـVIP في الحقيبة زي أي إطار: تلبسه أو تقلعه. لبس إطار من المتجر بيغطّي عليه، ولبسه بيقلع إطار المتجر */}
      {vipFrameOk && (
        <div className="bag-list"><div className={`bag-row ${vipFrameOn ? 'on' : ''}`}>
          <VipFace level={vip} />
          <span><b>إطار VIP {ar(vip)}</b><small>{vipFrameOn ? 'لابسه دلوقتي' : wearing ? 'إطار المتجر لابسه فوقه' : 'مقلوع'} — مع العضوية</small></span>
          {vipFrameOn
            ? <button type="button" className="pill-btn" disabled={busy} onClick={() => wearVipFrame(false)}>اقلعه</button>
            : <button type="button" className="pill-btn pill-gold" disabled={busy} onClick={() => wearVipFrame(true)}>البسه</button>}
        </div></div>
      )}
      {ids.length === 0 ? <small className="store-note">{vipFrameOk ? 'ومعاك كمان إطارات المتجر لما تشتري — شوفهم في «🖼 إطارات».' : 'لسه ماشتريتش إطارات — شوفهم في «🖼 إطارات».'}</small> : (
        <div className="bag-list">
          {ids.map((id) => (
            <div key={id} className={`bag-row ${wearing === id ? 'on' : ''}`}>
              <MyFace frame={id} size={58} />
              <span><b>{nameOf(id)}</b><small>فاضل {ar(daysLeft(own[id]))} يوم</small></span>
              {wearing === id
                ? <button type="button" className="pill-btn" onClick={() => wear('')}>اقلعه</button>
                : <button type="button" className="pill-btn pill-gold" onClick={() => wear(id)}>البسه</button>}
            </div>
          ))}
        </div>
      )}
      <EntryBag showToast={showToast} />
      <ItemBag kind="wave" title="🎙 موجات الصوت" empty="مفيش — شوفها في «🎙 موجات»." showToast={showToast} />
      <ItemBag kind="theme" title="🏛 خلفيات حفلتي" empty="مفيش — شوفها في «🏛 خلفيات»." showToast={showToast} />
      <p className="store-h">💬 فقاعة الكلام</p>
      {bub ? (
        <div className="bag-list"><div className="bag-row on">
          {BUBBLES.some((b) => b.id === bubble) ? <span className={`bub bub-${bubble} bub-demo bag-bub`}>أهلًا 👋</span> : <span className="bag-ic">💬</span>}
          <span><b>{bub.name}</b><small>فاضل {ar(daysLeft(all[user.uid].bubbleUntil))} يوم — شغّالة على رسايلك</small></span>
        </div></div>
      ) : <small className="store-note">مفيش — شوفها في «💬 فقاعات».</small>}
      {color && <>
        <p className="store-h">🎨 لون اسمك</p>
        <div className="bag-list"><div className="bag-row on"><span className="bag-ic" style={{ color }}>●</span><span><b style={{ color }}>{profile?.name || colorName || 'اسمك'}</b><small>{colorName ? `${colorName} — ` : ''}فاضل {ar(hoursLeft(all[user.uid].colorUntil))} ساعة</small></span></div></div>
      </>}
      <p className="store-h">🆔 رقمي</p>
      <small className="store-note"><b dir="ltr">{profile?.numVip ? '👑 ' : ''}{profile?.num || '—'}</b> {profile?.numVip ? '(رقم مميز — معاك على طول)' : '— تقدر تشتري رقم مميز من «🆔 ID مميز»'}</small>
    </div>
  )
}

export function IdShop({ wallet, admin, showToast, Coin }) {
  const { profile } = useAuth()
  const [n, setN] = useState('')
  const [res, setRes] = useState(null) // { ok, price, kind, why }
  const [busy, setBusy] = useState(false)
  async function check(v = n) {
    if (!/^[1-9][0-9]{2,6}$/.test(v)) return setRes({ ok: false, why: 'اكتب رقم من 3 لـ 7 أرقام ومايبدأش بصفر' })
    setBusy(true)
    try { setRes({ ...(await checkId(v)), n: v }) } catch { setRes({ ok: false, why: 'مقدرناش نتأكد، جرب تاني' }) }
    setBusy(false)
  }
  async function buy() {
    if (!res?.ok) return
    if (!admin && (wallet?.coins ?? 0) < res.price) return showToast('رصيدك مش مكفي 🪙')
    if (!window.confirm(`تشتري الرقم ${res.n} بـ ${fmtCoins(res.price)} كوين؟ رقمك القديم هيتساب.`)) return
    setBusy(true)
    try { await buyId(Number(res.n)); showToast(`🎉 مبروك! رقمك بقى ${res.n}`); setRes(null); setN('') } catch (e) { showToast(e?.response?.message || 'حصلت مشكلة، جرب تاني') }
    setBusy(false)
  }
  return (
    <div className="store">
      <div className="id-now">رقمك دلوقتي: <b dir="ltr" className={profile?.numVip ? 'id-gold' : ''}>{profile?.numVip ? '👑 ' : ''}{profile?.num || '—'}</b></div>
      <form className="id-search" onSubmit={(e) => { e.preventDefault(); check() }}>
        <input className="input" type="tel" inputMode="numeric" dir="ltr" maxLength={7} placeholder="اكتب الرقم اللي نفسك فيه" value={n}
          onChange={(e) => { setN(e.target.value.replace(/[^0-9]/g, '')); setRes(null) }} aria-label="الرقم المميز" />
        <button type="submit" className="pill-btn pill-gold" disabled={busy || n.length < 3}>شوف</button>
      </form>
      {res && (res.ok ? (
        <div className="id-result ok">
          <span><b dir="ltr">👑 {res.n}</b><small>{res.kind} · متاح ✅</small></span>
          <button type="button" className="btn-primary id-buy" disabled={busy} onClick={buy}><Coin size="sm" /> {fmtCoins(res.price)} — اشتريه</button>
        </div>
      ) : <p className="id-result no">❌ {res.why}</p>)}
      <p className="store-h">الأرقام المميزة وأسعارها</p>
      <div className="id-tiers">
        {ID_TIERS.map((t) => (
          <button key={t.ex} type="button" className="id-tier" onClick={() => { setN(t.ex); check(t.ex) }}>
            <b dir="ltr">{t.ex}</b><small>{t.name}</small><span><Coin size="sm" /> {fmtCoins(t.price)}</span>
          </button>
        ))}
      </div>
      <small className="store-note">الرقم المميز بيفضل معاك على طول، وبيظهر دهبي بتاج 👑 في بروفايلك. دوس على أي مثال تشوف هو متاح ولا لأ.</small>
    </div>
  )
}
