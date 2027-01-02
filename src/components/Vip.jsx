// VIP كيمت: صفحة الشراء (جوه المحفظة) وشريط «منوّر» لما VIP يدخل الغرفة الصوتية
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { VIP_LEVELS, vipVars, useVipExtra, vipLevelOpen, buyVip, useVips, vipLevelOf, vipPieceOn, vipOwnedOf, wearVip, hideVip, VIP_ALL_HIDDEN } from '../vip.js'
import { ar } from '../utils.js'
import { SwanArt } from './SwanVip.jsx'
import { VipBadge } from './ui.jsx'
import { usePerks, entryOf } from '../perks.js'
import { EntryVideo } from './Entries.jsx'
import { GiftPicker } from './Shop2.jsx'
import Vip6Preview from './Vip6Preview.jsx'
import { royalKit, royalArt, royalOn, RoyalEntrance, RoyalUpgrade, vipFx } from './VipRoyal.jsx'
import { cv } from '../cu.js'

const VIP_ENTRY_NAME_COLORS = ['#ffe0bd', '#7cf5e3', '#e0b1ff', '#80e5ff', '#ffce60', '#ff9eaa']

function VipEntryName({ level, children }) {
  return <span style={{ color: VIP_ENTRY_NAME_COLORS[level - 1], textShadow: '0 1px 3px #170c20, 0 0 4px #170c20' }}><bdi>{children}</bdi></span>
}

const fmt = (n) => cv(n).toLocaleString('ar-EG-u-nu-latn') // أسعار بوحدة العرض (cu.js)
const daysLeft = (until) => Math.max(0, Math.ceil((until - Date.now()) / 86400000))

const PHOENIX_PREVIEW = [
  ['seat', 'كرسي غرفة الصوت'],
  ['round', 'إطار الصورة الشخصية'],
  ['square', 'إطار مالك الغرفة'],
  ['badge', 'شارة العضوية'],
  ['message', 'إطار الدردشة'],
  ['entry', 'شريط دخول الغرفة'],
]

const ROYAL_PREVIEW = [
  ['round', 'إطار الصورة والمايك'],
  ['square', 'إطار مالك الغرفة'],
  ['badge', 'شارة VIP'],
  ['message', 'فقاعة الرسائل'],
  ['mic_wave', 'موجة الصوت'],
  ['name_banner', 'شريط الاسم'],
  ['info_frame', 'إطار بطاقة العضو'],
  ['profile_cover', 'غلاف البروفايل'],
  ['entry', 'الدخلة الملكية'],
]

function RoyalKitCard({ tier, active, action }) {
  return <article className="vip-phoenix-card vip-royal-card" dir="rtl" style={vipVars(tier.level)} aria-labelledby={`vip-kit-title-${tier.level}`}>
    <header>
      {royalArt(tier.level, 'membership_card', true) && <img className="vip-royal-card-art" src={royalArt(tier.level, 'membership_card', true)} alt={`بطاقة VIP ${tier.level}`} />}
      <h3 id={`vip-kit-title-${tier.level}`}>{tier.name}</h3>
      <small>{active ? 'باقتك الحالية' : 'اشتراك لمدة 30 يوم'}</small>
    </header>
    <section aria-labelledby={`vip-kit-preview-${tier.level}`}>
      <h4 id={`vip-kit-preview-${tier.level}`}>معاينة الطقم</h4>
      <ul>{ROYAL_PREVIEW.filter(([art]) => !['info_frame', 'profile_cover', 'mic_wave', 'name_banner'].includes(art) || royalArt(tier.level, art)).map(([art, title]) => (
        <li key={art}>
          {['mic_wave', 'name_banner', 'info_frame', 'profile_cover'].includes(art)
            ? <img src={royalArt(tier.level, art, art !== 'info_frame')} alt="" />
            : <SwanArt level={tier.level} name={art} motion />}
          <span>{title}</span>
        </li>
      ))}</ul>
    </section>
    <footer>{action}</footer>
  </article>
}

function VipKitCard({ tier, active, action }) {
  if (royalKit(tier.level)) return <RoyalKitCard tier={tier} active={active} action={action} />
  return <article className="vip-phoenix-card" dir="rtl" style={vipVars(tier.level)} aria-labelledby={`vip-kit-title-${tier.level}`}>
    <header>
      <SwanArt level={tier.level} name="emblem" alt={`VIP ${tier.level}`} />
      <h3 id={`vip-kit-title-${tier.level}`}>{tier.name}</h3>
      <small>{active ? 'باقتك الحالية' : 'اشتراك لمدة 30 يوم'}</small>
    </header>
    {tier.level === 6 ? <Vip6Preview /> : <section aria-labelledby={`vip-kit-preview-${tier.level}`}>
      <h4 id={`vip-kit-preview-${tier.level}`}>معاينة الطقم</h4>
      <ul>{PHOENIX_PREVIEW.map(([art, title]) => (
        <li key={art} className={`vip-phoenix-piece-${art}`}>
          <SwanArt level={tier.level} name={art} />
          <span>{title}</span>
        </li>
      ))}</ul>
    </section>}
    <footer>{action}</footer>
  </article>
}

// 👑 «البس/اقلع VIP» و«الباقات اللي معاك»: اتنقلوا من المحفظة لـ«VIP بتاعي» في البروفايل
export function VipWear({ uid, showToast }) {
  const all = useVips()
  const cur = vipLevelOf(all, uid)
  const owned = vipOwnedOf(all, uid)
  const [busy, setBusy] = useState(0)
  const [msg, setMsg] = useState('')
  const say = (t) => { if (showToast) showToast(t); else setMsg(t) }
  const hidden = cur > 0 && (all[uid]?.hiddenPieces & VIP_ALL_HIDDEN) === VIP_ALL_HIDDEN
  const run = async (key, fn, ok) => { setBusy(key); try { await fn(); say(ok) } catch (e) { say(e?.response?.message || 'مقدرناش نكمّل، جرب تاني') } setBusy(0) }
  if (!cur) return null
  return (
    <>
        <div className="vip-mine">
          <div className="vip-mine-row">
            <b>{hidden ? '🙈 قالع الـ VIP دلوقتي' : `👑 لابس دلوقتي: VIP ${ar(cur)}`}</b>
            <button type="button" className="pill-btn" disabled={!!busy} onClick={() => run('hide', () => hideVip(uid, !hidden), hidden ? '👑 لبست الـ VIP تاني' : '🙈 قلعت الـ VIP — الاشتراك شغال')}>{hidden ? '👑 البس VIP' : '🙈 اقلع VIP'}</button>
          </div>
          <small>لما تقلعه: الشارة والإطار والفقاعة والدخلة بيختفوا، والاشتراك فاضل زي ما هو وتقدر تلبسه تاني في أي وقت.</small>
          {owned.length > 1 && <>
            <b className="vip-mine-h">🎒 الباقات اللي معاك</b>
            <div className="vip-mine-list">{owned.map((o) => (
              <span key={o.level} className={`vip-mine-chip ${o.level === cur ? 'on' : ''}`} style={vipVars(o.level)}>
                VIP {ar(o.level)} — فاضل {ar(daysLeft(o.until))} يوم
                {o.level === cur ? <i>✓ لابسه</i> : <button type="button" disabled={!!busy} onClick={() => run('w' + o.level, () => wearVip(uid, o.level), `👑 لبست VIP ${ar(o.level)}`)}>البسه</button>}
              </span>
            ))}</div>
          </>}
        </div>
      {msg && <p className="vip-hint" role="status">{msg}</p>}
    </>
  )
}

export function VipShop({ uid, wallet, admin, showToast, Coin }) {
  const all = useVips()
  const navigate = useNavigate()
  const cur = vipLevelOf(all, uid)
  const until = all[uid]?.until || 0
  const [busy, setBusy] = useState(0)
  const [upgraded, setUpgraded] = useState(0)
  const coins = wallet?.coins ?? 0
  const owned = vipOwnedOf(all, uid)
  // 🔒 VIP7 وVIP8 بيظهروا للشراء بس لما الإدارة تفتحهم
  const ex = useVipExtra()
  const shop = VIP_LEVELS.filter((l) => vipLevelOpen(ex, l.level))
  async function buy(lv) {
    setBusy(lv)
    try {
      await buyVip(lv)
      // ✨ الترقية بتظهر بعد ما السيرفر يأكد الشراء بس
      if (royalKit(lv) && lv > cur) setUpgraded(lv)
      showToast?.(cur > lv ? `🎒 VIP ${VIP_LEVELS[lv - 1].name} اتضافت للباقات اللي معاك — تقدر تلبسها في أي وقت` : `👑 مبروك! بقيت VIP ${VIP_LEVELS[lv - 1].name}`)
    } catch (e) { showToast?.(e?.response?.message || 'مقدرناش نكمّل، جرب تاني') }
    setBusy(0)
  }
  return (
    <div className="vip-shop">
      {cur ? (
        <div className="vip-now" style={vipVars(cur)}>
          {VIP_LEVELS[cur - 1].badgeL ? <VipBadge className="vip-now-badge" src={VIP_LEVELS[cur - 1].badgeL} /> : <span className="vip-now-ic">{VIP_LEVELS[cur - 1].icon}</span>}
          <span><b>انت VIP {VIP_LEVELS[cur - 1].name}</b><small>فاضل {ar(daysLeft(until))} يوم</small></span>
        </div>
      ) : <p className="vip-hint">اشترك في VIP بالكوينز لمدة 30 يوم. كل باقة ليها طقمها وتأثيراتها.</p>}
      {shop.map((l) => {
        // 🎒 أي باقة تتشري عادي حتى لو معاك أعلى (بتروح «الباقات اللي معاك» وتقدر تلبسها)
        const have = owned.some((o) => o.level === l.level)
        const same = cur === l.level
        const poor = !admin && coins < l.price
        const action = (
          <button type="button" className="vip-buy" disabled={!!busy || poor} onClick={() => buy(l.level)}>
            {busy === l.level ? 'لحظة...' : <>{have ? 'جدّد' : 'اشترك'}<span><Coin size="sm" /> {admin ? 'ببلاش' : fmt(l.price)}</span></>}
          </button>
        )
        return <VipKitCard key={l.level} tier={l} active={same} action={action} />
      })}
      {(cur > 0 || royalOn()) && (
        // 👑 الشراء هنا بس — التحكم في القطع وإعدادات الدخلات في «VIP بتاعي» في البروفايل
        <button type="button" className="vip-manage-link" onClick={() => navigate('/me?vip=1')}>👑 البس/اقلع الـ VIP وتحكم في مظهره من بروفايلك <i aria-hidden="true">‹</i></button>
      )}
      {upgraded > 0 && <RoyalUpgrade level={upgraded} uid={uid} onDone={() => setUpgraded(0)} />}
      <GiftPicker title="اهدي VIP لحد" items={shop.map((l) => ({ id: l.level, name: `${l.icon || '👑'} ${l.name}`, price: l.price }))}
        send={(lv, to) => buyVip(lv, to)} wallet={wallet} admin={admin} showToast={showToast} Coin={Coin} />
    </div>
  )
}

// صوت الدخول المخصص من المتجر
function chime() {
  try {
    const A = window.AudioContext || window.webkitAudioContext
    const ctx = new A()
    const t = ctx.currentTime
    ;[[880, 0], [1318.5, 0.12], [1760, 0.24]].forEach(([f, d]) => {
      const o = ctx.createOscillator(), g = ctx.createGain()
      o.type = 'sine'; o.frequency.value = f
      g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(0.18, t + d + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + d + 1.2)
      o.connect(g).connect(ctx.destination); o.start(t + d); o.stop(t + d + 1.3)
    })
    setTimeout(() => ctx.close(), 2000)
  } catch { /* مفيش صوت */ }
}

// شريط طقم VIP في الغرف الصوتية
export function VipEntry({ people }) {
  const all = useVips()
  const perks = usePerks()
  const seen = useRef(null)
  const [q, setQ] = useState([])
  const [cur, setCur] = useState(null)
  // مين دخل جديد؟ (أول مرة بنسجّل الموجودين من غير ما نعرض حاجة)
  useEffect(() => {
    const ids = people.map((p) => p.uid)
    if (seen.current) {
      // VIP أو عنده دخلة 🎬
      const vipOn = (u) => vipPieceOn(all, u, 'entry') && (vipFx.show() || !royalKit(vipLevelOf(all, u)))
      const fresh = people.filter((p) => !seen.current.has(p.uid) && (vipOn(p.uid) || entryOf(perks, p.uid)))
      if (fresh.length) setQ((x) => [...x, ...fresh.map((p) => ({ ...p, level: vipOn(p.uid) ? vipLevelOf(all, p.uid) : 0, ent: entryOf(perks, p.uid), key: `${p.uid}-${Date.now()}` }))])
    }
    seen.current = new Set(ids)
  }, [people, all, perks])
  // اللي عليه الدور في الطابور
  useEffect(() => {
    if (cur || !q.length) return
    const [n, ...rest] = q
    setCur(n); setQ(rest)
    if (n.ent) chime()
  }, [q, cur])
  // كل شريط ٤ ثواني وبعدين يختفي
  useEffect(() => {
    if (!cur) return
    if (cur.ent || royalKit(cur.level)) return // الدخلة بتقفل نفسها لما الفيديو يخلص
    const t = setTimeout(() => setCur(null), cur.level === 6 ? 6000 : 4000)
    return () => clearTimeout(t)
  }, [cur])
  if (!cur) return null
  if (cur.ent) return <EntryVideo key={cur.key} id={cur.ent} uid={cur.uid} name={cur.name} onDone={() => setCur(null)} />
  if (royalKit(cur.level)) return <RoyalEntrance key={cur.key} level={cur.level} name={cur.name} uid={cur.uid} onDone={() => setCur(null)} />
  return <div key={cur.key} className={`vip-entry swan-vip-entry${cur.level >= 3 ? " vip-entry-dark-art" : ""}${cur.level === 6 ? " vip6-live-entry" : ""}`} role="status" dir="rtl">
    <SwanArt level={cur.level} name="entry" />
    <b>تم دخول <VipEntryName level={cur.level}>{cur.name}</VipEntryName></b>
  </div>
}

// شريط طقم VIP في غرف الدردشة
// joins: [{ uid, name, at }] الأحدث الأول (من useRoomJoins)
export function RoomEntry({ joins }) {
  const all = useVips()
  const perks = usePerks()
  const seen = useRef(new Set())
  const [q, setQ] = useState([])
  const [cur, setCur] = useState(null)
  useEffect(() => {
    const fresh = []
    for (const j of [...joins].reverse()) {
      const k = j.uid + '|' + (j.at?.getTime?.() || 0)
      if (seen.current.has(k)) continue
      seen.current.add(k)
      // العضو العادي: الجملة الصغيرة اللي جوه الرسايل كفاية — الشريط اللي فوق للـ VIP بس
      const level = vipPieceOn(all, j.uid, 'entry') && (vipFx.show() || !royalKit(vipLevelOf(all, j.uid))) ? vipLevelOf(all, j.uid) : 0
      const ent = entryOf(perks, j.uid)
      if (level || ent) fresh.push({ uid: j.uid, name: j.name, level, ent, key: k })
    }
    if (fresh.length) setQ((x) => [...x, ...fresh].slice(-6))
  }, [joins, all, perks])
  useEffect(() => {
    if (cur || !q.length) return
    const [n, ...rest] = q
    setCur(n); setQ(rest)
    if (n.ent) chime()
  }, [q, cur])
  useEffect(() => {
    if (!cur) return
    if (cur.ent || royalKit(cur.level)) return // الدخلة بتقفل نفسها لما الفيديو يخلص
    const t = setTimeout(() => setCur(null), cur.level === 6 ? 6000 : 4000)
    return () => clearTimeout(t)
  }, [cur])
  if (!cur) return null
  if (cur.ent) return <EntryVideo key={cur.key} id={cur.ent} uid={cur.uid} name={cur.name} onDone={() => setCur(null)} />
  if (royalKit(cur.level)) return <RoyalEntrance key={cur.key} level={cur.level} name={cur.name} uid={cur.uid} onDone={() => setCur(null)} />
  return <div key={cur.key} className={`vip-entry swan-vip-entry${cur.level >= 3 ? " vip-entry-dark-art" : ""}${cur.level === 6 ? " vip6-live-entry" : ""}`} role="status" dir="rtl">
    <SwanArt level={cur.level} name="entry" />
    <b>تم دخول <VipEntryName level={cur.level}>{cur.name}</VipEntryName></b>
  </div>
}
