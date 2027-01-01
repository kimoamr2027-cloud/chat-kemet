// ⭐ مميز: قطع الأعضاء اللي الأدمن حط لها سعر في استوديو «قطع VIP» (إطارات، موجات، فقاعات) — بتتشري بالكوينز
// السعر والمدة بييجوا من السيرفر وقت الشراء (مش من المتصفح)، والقطعة بتتلبس على طول وتروح الحقيبة
import { useState } from 'react'
import { pb } from '../pb/client.js'
import { useAuth } from '../auth.jsx'
import { useMemberArts } from '../vipArt.js'
import { usePerks } from '../perks.js'
import { fmtCoins } from './Coins.jsx'
import { MyFace } from './Store.jsx'
import { ar } from '../utils.js'
import { useLegends, useFrameCat } from '../legends.js'
import { buyFrame } from '../perks.js'

const KINDS = [['frame', '🖼 إطارات'], ['wave', '🎙 موجات'], ['bubble', '💬 فقاعات']]
const daysLeft = (t) => Math.max(1, Math.ceil((t - Date.now()) / 86400000))

export function FeaturedShop({ wallet, admin, showToast, Coin, goEntries }) {
  const { user } = useAuth()
  const arts = useMemberArts()
  const all = usePerks()
  const me = all?.[user?.uid] || {}
  // 👑 إطارات الأساطير اللي عليها feat في الكتالوج بتتباع هنا (السعر من السيرفر)
  const legends = useLegends() || {}
  const [fcat] = useFrameCat()
  const lgFeat = Object.values(legends).filter((x) => x.feat).map((x) => ({ ...x, ...(fcat?.frames?.[x.id] || {}) }))
    .filter((x) => x.enabled && x.price > 0).map((x) => ({ id: x.id, lg: true, piece: 'frame', name: x.name, cfg: { shop: { price: x.price, days: x.days || 30 } } }))
  const items = [...lgFeat, ...Object.values(arts).filter((a) => a.cfg?.shop?.price > 0)]
  const kinds = KINDS.filter(([k]) => items.some((a) => a.piece === k))
  const [kind, setKind] = useState(null)
  const k = kind && kinds.some(([x]) => x === kind) ? kind : kinds[0]?.[0]
  const list = items.filter((a) => a.piece === k)
  const [pick, setPick] = useState(null)
  const cur = list.find((a) => a.id === pick) || list[0]
  const [busy, setBusy] = useState(false)
  const id = cur ? (cur.lg ? cur.id : `ca-${cur.id}`) : ''
  const until = !cur ? 0 : k === 'bubble' ? (me.bubble === id ? me.bubbleUntil || 0 : 0) : ((k === 'frame' ? me.frames : me.waves) || {})[id] || 0
  const owned = until > Date.now()
  async function buy() {
    if (!cur) return
    const price = cur.cfg.shop.price
    if (!admin && (wallet?.coins ?? 0) < price) return showToast('رصيدك مش مكفي 🪙')
    setBusy(true)
    try { if (cur.lg) await buyFrame(cur.id); else await pb.send('/api/kemet/memberart/buy', { method: 'POST', body: { id } }); showToast(`🎉 «${cur.name || 'قطعة مميزة'}» بقت معاك — ${ar(cur.cfg.shop.days)} يوم`) } catch (e) { showToast(e?.response?.message || 'حصلت مشكلة، جرب تاني') }
    setBusy(false)
  }
  const thumb = (a, size) => (a.piece === 'frame' ? <MyFace frame={a.lg ? a.id : `ca-${a.id}`} size={size} /> : <img className="feat-img" src={a.poster || a.url} alt="" style={{ width: size, height: size }} />)
  return (
    <div className="store">
      {kinds.length > 1 && <div className="vgs-row">{kinds.map(([x, l]) => <button key={x} type="button" className={`es-chip ${k === x ? 'on' : ''}`} onClick={() => { setKind(x); setPick(null) }}>{l}</button>)}</div>}
      {!cur ? <p className="empty">لسه مفيش قطع مميزة — قريب ✨</p> : <>
        <div className="fr-preview">
          {thumb(cur, 130)}
          <span><small className="fr-try">⭐ مميز</small><b>{cur.name || 'قطعة مميزة'}</b><small>{owned ? `معاك — فاضل ${ar(daysLeft(until))} يوم` : `${ar(cur.cfg.shop.days)} يوم`}</small></span>
        </div>
        <div className="fr-grid">{list.map((a) => (
          <button key={a.id} type="button" className={`fr-item ${cur.id === a.id ? 'on' : ''}`} onClick={() => setPick(a.id)}>
            {thumb(a, 70)}
            <b>{a.name || 'قطعة مميزة'}</b>
            <span><Coin size="sm" /> {fmtCoins(a.cfg.shop.price)}</span>
          </button>
        ))}</div>
        <button type="button" className="btn-primary" disabled={busy} onClick={buy}>{owned ? `جدّدها ${ar(cur.cfg.shop.days)} يوم` : 'اشتريها'} — <Coin size="sm" /> {admin ? 'ببلاش' : fmtCoins(cur.cfg.shop.price)}</button>
      </>}
      {goEntries && <button type="button" className="pill-btn" onClick={goEntries}>🎬 الدخلات المميزة</button>}
      <small className="store-note">القطعة بتتلبس أول ما تشتريها وبتروح الحقيبة 🎒. لو عندك نفس القطعة، المدة بتتزوّد.</small>
    </div>
  )
}
