// VIP كيمت: صفحة الشراء (جوه المحفظة) وشريط «منوّر» لما VIP يدخل الغرفة الصوتية
import { useEffect, useRef, useState } from 'react'
import { VIP_LEVELS, vipVars, buyVip, useVips, vipLevelOf, vipPieceOn } from '../vip.js'
import { ar } from '../utils.js'
import { hasVipKit, SwanArt, VIP_KITS } from './SwanVip.jsx'
import { VipBadge } from './ui.jsx'
import { usePerks, entryOf } from '../perks.js'
import { EntryVideo } from './Entries.jsx'
import { GiftPicker } from './Shop2.jsx'
import Vip6Preview from './Vip6Preview.jsx'

const VIP_ENTRY_NAME_COLORS = ['#ffe0bd', '#7cf5e3', '#e0b1ff', '#80e5ff', '#ffce60', '#ff9eaa']

function VipEntryName({ level, children }) {
  return <span style={{ color: VIP_ENTRY_NAME_COLORS[level - 1], textShadow: '0 1px 3px #170c20, 0 0 4px #170c20' }}><bdi>{children}</bdi></span>
}

const fmt = (n) => Number(n || 0).toLocaleString('ar-EG')
const daysLeft = (until) => Math.max(0, Math.ceil((until - Date.now()) / 86400000))

const PHOENIX_PREVIEW = [
  ['seat', 'كرسي غرفة الصوت'],
  ['round', 'إطار الصورة الشخصية'],
  ['square', 'إطار مالك الغرفة'],
  ['badge', 'شارة العضوية'],
  ['message', 'إطار الدردشة'],
  ['entry', 'شريط دخول الغرفة'],
]

function PhoenixCard({ active, action }) {
  return <article className="vip-phoenix-card" dir="rtl" aria-labelledby="vip-phoenix-title">
    <header>
      <SwanArt level={5} name="emblem" alt="VIP5" />
      <h3 id="vip-phoenix-title">العنقاء الذهبية</h3>
      <small>{active ? 'باقتك الحالية' : 'اشتراك لمدة ٣٠ يوم'}</small>
    </header>
    <section aria-labelledby="vip-phoenix-preview">
      <h4 id="vip-phoenix-preview">معاينة الطقم</h4>
      <ul>{PHOENIX_PREVIEW.map(([art, title]) => (
        <li key={art} className={`vip-phoenix-piece-${art}`}>
          <SwanArt level={5} name={art} />
          <span>{title}</span>
        </li>
      ))}</ul>
    </section>
    <footer>{action}</footer>
  </article>
}

export function VipShop({ uid, wallet, admin, showToast, Coin }) {
  const all = useVips()
  const cur = vipLevelOf(all, uid)
  const until = all[uid]?.until || 0
  const [busy, setBusy] = useState(0)
  const coins = wallet?.coins ?? 0
  async function buy(lv) {
    setBusy(lv)
    try {
      await buyVip(lv)
      showToast?.(`👑 مبروك! بقيت VIP ${VIP_LEVELS[lv - 1].name}`)
    } catch (e) { showToast?.(e?.response?.message || 'مقدرناش نكمّل، جرب تاني') }
    setBusy(0)
  }
  return (
    <div className="vip-shop">
      {Object.entries(VIP_KITS).filter(([level]) => level !== '5').map(([level, { name }]) => (
      <div key={level} className="vip-swan-package">
        <SwanArt level={level} name="emblem" alt={name} />
        <b>VIP{level} · {name}</b>
        <small>شارة وإطارات للبروفايل والروم والرسائل، وكرسي وشريط دخول لمدة ٣٠ يوم.</small>
        <details className="vip-swan-preview">
          <summary>معاينة الطقم</summary>
          <div>
            <SwanArt level={level} name="badge" alt="شارة الطقم" />
            <SwanArt level={level} name="round" alt="إطار صورة العضو" />
            <SwanArt level={level} name="square" alt="إطار صورة صاحب الروم" />
            <SwanArt level={level} name="message" alt="إطار رسالة الروم" />
            <SwanArt level={level} name="seat" alt="كرسي الطقم في الغرف الصوتية" />
            <SwanArt level={level} name="entry" alt="شريط دخول الروم" />
          </div>
        </details>
      </div>
      ))}
      {cur ? (
        <div className="vip-now" style={vipVars(cur)}>
          {VIP_LEVELS[cur - 1].badgeL ? <VipBadge className="vip-now-badge" src={VIP_LEVELS[cur - 1].badgeL} /> : <span className="vip-now-ic">{VIP_LEVELS[cur - 1].icon}</span>}
          <span><b>انت VIP {VIP_LEVELS[cur - 1].name}</b><small>فاضل {ar(daysLeft(until))} يوم</small></span>
        </div>
      ) : <p className="vip-hint">اشترك في VIP بالكوينز لمدة ٣٠ يوم. كل مستوى بياخد مميزات اللي قبله كمان.</p>}
      {VIP_LEVELS.map((l) => {
        const lower = cur > l.level
        const same = cur === l.level
        const poor = !admin && coins < l.price
        const action = (
          <button type="button" className="vip-buy" disabled={busy || lower || poor} onClick={() => buy(l.level)}>
            {busy === l.level ? 'لحظة...' : lower ? 'عندك أعلى' : <>{same ? 'جدّد' : 'اشترك'}<span><Coin size="sm" /> {admin ? 'ببلاش' : fmt(l.price)}</span></>}
          </button>
        )
        if (l.level === 5) return <PhoenixCard key={l.level} active={same} action={action} />
        const card = (
          <div key={l.level} className={`vip-card ${same ? 'on' : ''}`} style={vipVars(l.level)}>
            {l.badgeL ? <VipBadge className="vip-card-badge" src={l.badgeL} /> : <span className="vip-lv">{l.icon}</span>}
            <span className="vip-body">
              <b>{ar(l.level)} · {l.name}</b>
              <small>{l.perk}</small>
            </span>
            {action}
          </div>
        )
        return l.level === 6 ? <div key={l.level}>{card}<Vip6Preview /></div> : card
      })}
      <GiftPicker title="اهدي VIP لحد" items={VIP_LEVELS.map((l) => ({ id: l.level, name: `${l.icon || '👑'} ${l.name}`, price: l.price }))}
        send={(lv, to) => buyVip(lv, to)} wallet={wallet} admin={admin} showToast={showToast} Coin={Coin} />
    </div>
  )
}

// صوت دخول خفيف (الوزير وفوق): نغمتين دهب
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

// شريط «منوّر» لما عضو VIP يدخل الغرفة (٤ ثواني). الفرعون: عربة الفرعون فوقه
export function VipEntry({ people, Face }) {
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
      const fresh = people.filter((p) => !seen.current.has(p.uid) && (vipPieceOn(all, p.uid, 'entry') || entryOf(perks, p.uid)))
      if (fresh.length) setQ((x) => [...x, ...fresh.map((p) => ({ ...p, level: vipPieceOn(all, p.uid, 'entry') ? vipLevelOf(all, p.uid) : 0, ent: entryOf(perks, p.uid), key: `${p.uid}-${Date.now()}` }))])
    }
    seen.current = new Set(ids)
  }, [people, all, perks])
  // اللي عليه الدور في الطابور
  useEffect(() => {
    if (cur || !q.length) return
    const [n, ...rest] = q
    setCur(n); setQ(rest)
    if (n.level >= 4 || n.ent) chime()
  }, [q, cur])
  // كل شريط ٤ ثواني وبعدين يختفي
  useEffect(() => {
    if (!cur) return
    if (cur.ent) return // الدخلة بتقفل نفسها لما الفيديو يخلص
    const t = setTimeout(() => setCur(null), cur.level === 6 ? 4600 : 4000)
    return () => clearTimeout(t)
  }, [cur])
  if (!cur) return null
  const l = VIP_LEVELS[cur.level - 1]
  return (
    <>
      {cur.ent && <EntryVideo key={cur.key + 'e'} id={cur.ent} uid={cur.uid} name={cur.name} onDone={() => setCur(null)} />}
      {cur.level === 6 && !cur.ent && <video key={cur.key} className="vip-chariot" src={`${import.meta.env.BASE_URL}gifts/chariot.mp4`} autoPlay muted playsInline />}
      {hasVipKit(cur.level) && !cur.ent ? <div key={cur.key} className={`vip-entry swan-vip-entry${cur.level >= 3 ? " vip-entry-dark-art" : ""}`} role="status" dir="rtl">
        <SwanArt level={cur.level} name="entry" />
        <b>تم دخول <VipEntryName level={cur.level}>{cur.name}</VipEntryName></b>
      </div> : l && <div key={cur.key} className="vip-entry" style={vipVars(cur.level)}>
        <span className="vip-entry-av"><Face uid={cur.uid} name={cur.name} size={44} /><i>VIP</i></span>
        <span className="vip-entry-tx"><b><VipEntryName level={cur.level}>{cur.name}</VipEntryName></b><small>{l.icon} {l.name} منوّر الغرفة ✨</small></span>
        {vipPieceOn(all, cur.uid, 'badge') && (l.badge ? <VipBadge className="vip-entry-badge" src={l.badgeL} /> : <span className="vip-entry-crown">{cur.level === 6 ? '👑' : l.icon}</span>)}
      </div>}
    </>
  )
}

// شريط الدخول في غرف الدردشة: الـ VIP بس بيظهرله الشريط الدهبي فوق (والفرعون بعربة الفرعون)
// joins: [{ uid, name, at }] الأحدث الأول (من useRoomJoins)
export function RoomEntry({ joins, Face }) {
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
      const level = vipPieceOn(all, j.uid, 'entry') ? vipLevelOf(all, j.uid) : 0
      const ent = entryOf(perks, j.uid)
      if (level || ent) fresh.push({ uid: j.uid, name: j.name, level, ent, key: k })
    }
    if (fresh.length) setQ((x) => [...x, ...fresh].slice(-6))
  }, [joins, all, perks])
  useEffect(() => {
    if (cur || !q.length) return
    const [n, ...rest] = q
    setCur(n); setQ(rest)
    if (n.level >= 4 || n.ent) chime()
  }, [q, cur])
  useEffect(() => {
    if (!cur) return
    if (cur.ent) return // الدخلة بتقفل نفسها لما الفيديو يخلص
    const t = setTimeout(() => setCur(null), cur.level === 6 ? 4600 : 4000)
    return () => clearTimeout(t)
  }, [cur])
  if (!cur) return null
  const l = VIP_LEVELS[cur.level - 1]
  return (
    <>
      {cur.ent && <EntryVideo key={cur.key + 'e'} id={cur.ent} uid={cur.uid} name={cur.name} onDone={() => setCur(null)} />}
      {cur.level === 6 && !cur.ent && <div key={cur.key + 'd'} className="vip-dim" />}
      {cur.level === 6 && !cur.ent && <video key={cur.key + 'v'} className="vip-chariot" src={`${import.meta.env.BASE_URL}gifts/chariot.mp4`} autoPlay muted playsInline />}
      {l && <div key={cur.key} className="vip-entry" style={vipVars(cur.level)}>
        <span className="vip-entry-av"><Face uid={cur.uid} name={cur.name} size={44} /><i>VIP</i></span>
        <span className="vip-entry-tx"><b><VipEntryName level={cur.level}>{cur.name}</VipEntryName></b><small>{l.icon} {l.name} منوّر الغرفة ✨</small></span>
        {vipPieceOn(all, cur.uid, 'badge') && (l.badge ? <VipBadge className="vip-entry-badge" src={l.badgeL} /> : <span className="vip-entry-crown">{cur.level === 6 ? '👑' : l.icon}</span>)}
      </div>}
    </>
  )
}
