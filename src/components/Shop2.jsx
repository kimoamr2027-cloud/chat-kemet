// 🛍 المتجر (الجزء التاني): 🎁 الإهداء، و🎙 موجات الصوت، و🏛 خلفيات الحفلات، والحقيبة بتاعتهم
import { useState } from 'react'
import { useMemberArts, memberArtName, isMemberArt } from '../vipArt.js'
import { MemberWave } from './MemberArt.jsx'
import { useAuth } from '../auth.jsx'
import { Avatar } from './ui.jsx'
import { usePerks, useMyPerks, itemOn, myItems, buyItem, wearItem, findMember } from '../perks.js'
import { WAVES, THEMES, waveInfo, themeInfo, useShopCat, arrange } from '../shop2.js'
import { fmtCoins } from './Coins.jsx'
import { colorIndex } from '../rooms.js'
import { ar } from '../utils.js'

const daysLeft = (t) => Math.max(1, Math.ceil((t - Date.now()) / 86400000))
const errMsg = (e) => e?.response?.message || 'حصلت مشكلة، جرب تاني'

// 🎁 اهديها لعضو تاني: تكتب رقمه، نتأكد من اسمه، وتبعت
export function GiftBox({ kind, item, wallet, admin, showToast, Coin, send: sendFn, startOpen = false }) {
  const [open, setOpen] = useState(startOpen)
  const [n, setN] = useState('')
  const [who, setWho] = useState(null)
  const [busy, setBusy] = useState(false)
  if (!item) return null
  async function look() {
    if (!/^[0-9]{3,9}$/.test(n)) return showToast('اكتب رقم العضو (الـ ID بتاعه)')
    setBusy(true)
    try { setWho(await findMember(n)) } catch (e) { setWho(null); showToast(errMsg(e)) }
    setBusy(false)
  }
  async function send() {
    if (!who) return
    if (!admin && (wallet?.coins ?? 0) < item.price) return showToast('رصيدك مش مكفي 🪙')
    setBusy(true)
    try {
      await (sendFn ? sendFn(item.id, String(n)) : buyItem(kind, item.id, String(n)))
      showToast(`🎁 وصلت هديتك لـ ${who.name}`)
      setOpen(false); setN(''); setWho(null)
    } catch (e) { showToast(errMsg(e)) }
    setBusy(false)
  }
  if (!open) return <button type="button" className="gift-open" onClick={() => setOpen(true)}>🎁 اهديها لحد</button>
  return (
    <div className="gift-box">
      <b>🎁 اهدي «{item.name}» لعضو</b>
      <form className="gift-find" onSubmit={(e) => { e.preventDefault(); look() }}>
        <input className="input" type="tel" inputMode="numeric" dir="ltr" maxLength={9} placeholder="رقم العضو (ID)" value={n}
          onChange={(e) => { setN(e.target.value.replace(/[^0-9]/g, '')); setWho(null) }} aria-label="رقم العضو" />
        <button type="submit" className="pill-btn pill-gold" disabled={busy || n.length < 3}>دوّر</button>
      </form>
      {who && (
        <div className="gift-who">
          <Avatar text={(who.name || '؟').charAt(0)} c={colorIndex(who.id)} size={36} round uid={who.id} />
          <span><b>{who.name}</b><small dir="ltr">ID {who.num}</small></span>
          <button type="button" className="btn-primary gift-send" disabled={busy} onClick={send}>ابعت — <Coin size="sm" /> {admin ? 'ببلاش' : fmtCoins(item.price)}</button>
        </div>
      )}
      <button type="button" className="gift-cancel" onClick={() => { setOpen(false); setWho(null); setN('') }}>إلغاء</button>
    </div>
  )
}

// صورتي بالموجة شغّالة (للتجربة في المتجر)
export function WaveFace({ id, size = 64 }) {
  const { user, profile } = useAuth()
  return (
    <span className={`wave-demo vs-talk ${id ? `vs-w vs-w-${id}` : ''}`} style={{ width: size, height: size }}>
      <span className="vs-av">{isMemberArt(id) && <MemberWave id={id} />}<Avatar text={(profile?.name || '؟').charAt(0)} c={colorIndex(user?.uid || '')} size={size} round src={profile?.avatar} /></span>
    </span>
  )
}

function Shop({ kind, list: base, wallet, admin, showToast, Coin, render, note }) {
  const { user } = useAuth()
  const cat = useShopCat()
  const list = arrange(base, cat?.[kind], admin)
  const all = usePerks()
  const own = myItems(all, user.uid, kind)
  const on = itemOn(all, user.uid, kind)
  const [pick, setPick] = useState(null)
  const [busy, setBusy] = useState(false)
  const it = list.find((x) => x.id === pick) || list[0]
  if (!it) return <p className="empty">مفيش حاجة متاحة هنا دلوقتي</p>
  async function buy() {
    if (!admin && (wallet?.coins ?? 0) < it.price) return showToast('رصيدك مش مكفي 🪙')
    setBusy(true)
    try { await buyItem(kind, it.id); showToast(`🎉 «${it.name}» بقت بتاعتك وشغّالة`) } catch (e) { showToast(errMsg(e)) }
    setBusy(false)
  }
  return (
    <div className="store">
      <div className="fr-preview">{render(it.id, true)}<span><b>{it.name}</b><small>{own[it.id] ? `معاك — فاضل ${ar(daysLeft(own[it.id]))} يوم` : `${ar(it.days)} يوم`}</small></span></div>
      <div className="fr-grid">
        {list.map((x) => (
          <button key={x.id} type="button" className={`fr-item ${it.id === x.id ? 'on' : ''}`} onClick={() => setPick(x.id)}>
            {render(x.id, false)}
            <b>{x.name}</b>
            <span><Coin size="sm" /> {fmtCoins(x.price)}</span>
            {on === x.id && <i className="fr-on">شغّالة</i>}
            {x.hidden && <i className="fr-on fr-hid">🙈 مخفية</i>}
          </button>
        ))}
      </div>
      <button type="button" className="btn-primary" disabled={busy} onClick={buy}>{own[it.id] ? `جدّدها ${ar(it.days)} يوم` : 'اشتريها'} — <Coin size="sm" /> {admin ? 'ببلاش' : fmtCoins(it.price)}</button>
      <GiftBox kind={kind} item={it} wallet={wallet} admin={admin} showToast={showToast} Coin={Coin} />
      <small className="store-note">{note}</small>
    </div>
  )
}

export function WaveShop(p) {
  return <Shop {...p} kind="wave" list={WAVES} render={(id, big) => <WaveFace id={id} size={big ? 110 : 60} />}
    note="الموجة بتظهر حوالين كرسيك في الغرفة الصوتية وانت بتتكلم، والكل بيشوفها. اللي بتشتريه بيروح الحقيبة 🎒." />
}
export function ThemeShop(p) {
  return <Shop {...p} kind="theme" list={THEMES} render={(id, big) => <span className={`th-demo v-theme v-th-${id} ${big ? 'big' : ''}`} />}
    note="الخلفية بتشتغل في حفلتك انت (الحفلة اللي انت فاتحها) والكل بيشوفها وهي بتتحرك. اللي بتشتريه بيروح الحقيبة 🎒." />
}

// 🎒 جوه الحقيبة: الموجات والخلفيات
export function ItemBag({ kind, title, empty, showToast }) {
  const { user } = useAuth()
  const all = useMyPerks(user.uid)
  const own = myItems(all, user.uid, kind)
  const on = itemOn(all, user.uid, kind)
  const arts = useMemberArts()
  const base = kind === 'wave' ? waveInfo : themeInfo
  // 🎁 قطع الأعضاء (هدايا من استوديو القطع) بتظهر هنا كمان
  const info = (id) => base(id) || (memberArtName(arts, id) ? { name: memberArtName(arts, id) } : null)
  const ids = Object.keys(own).filter((id) => info(id))
  const set = (id) => wearItem(kind, id).then(() => showToast(id ? `✅ شغّلت «${info(id).name}»` : 'وقّفتها')).catch((e) => showToast(errMsg(e)))
  return (
    <>
      <p className="store-h">{title}</p>
      {ids.length === 0 ? <small className="store-note">{empty}</small> : (
        <div className="bag-list">
          {ids.map((id) => (
            <div key={id} className={`bag-row ${on === id ? 'on' : ''}`}>
              {kind === 'wave' ? <WaveFace id={id} size={44} /> : <span className={`th-demo v-theme v-th-${id}`} />}
              <span><b>{info(id).name}</b><small>فاضل {ar(daysLeft(own[id]))} يوم</small></span>
              {on === id
                ? <button type="button" className="pill-btn" onClick={() => set('')}>وقّفها</button>
                : <button type="button" className="pill-btn pill-gold" onClick={() => set(id)}>شغّلها</button>}
            </div>
          ))}
        </div>
      )}
    </>
  )
}

// 🎁 اهدي حاجة من قايمة (VIP / الفقاعات): تختار الحاجة الأول وبعدين رقم العضو
export function GiftPicker({ title, items, send, wallet, admin, showToast, Coin }) {
  const [pick, setPick] = useState(null)
  const [open, setOpen] = useState(false)
  if (!open) return <button type="button" className="gift-open" onClick={() => setOpen(true)}>🎁 {title}</button>
  const it = items.find((x) => x.id === pick)
  return (
    <div className="gift-pick">
      <b>🎁 {title}</b>
      <div className="gift-chips">
        {items.map((x) => <button key={x.id} type="button" className={`gift-chip ${pick === x.id ? 'on' : ''}`} onClick={() => setPick(x.id)}>{x.name}</button>)}
      </div>
      {it ? <GiftBox key={it.id} kind="" item={it} send={send} startOpen wallet={wallet} admin={admin} showToast={showToast} Coin={Coin} /> : <small className="store-note">اختار الأول هتهادي إيه</small>}
      <button type="button" className="gift-cancel" onClick={() => { setOpen(false); setPick(null) }}>إلغاء</button>
    </div>
  )
}
