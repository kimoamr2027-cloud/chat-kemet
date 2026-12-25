// فقاعات الرسايل والارتباط: المتجر، طلب الارتباط، الرد عليه، وإعلان «مبروك»
import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useRoomAnnouncements } from '../roomAnnouncements.js'
import { NAME_COLORS, COLOR_PRICE, colorOf, buyColor, BUBBLES, RINGS, ringInfo, RELS, relInfo, usePerks, bubbleOf, coupleOf, buyBubble, propose, answerProposal, cancelProposal, breakUp, useProposals, useCoupleEvents } from '../perks.js'
import { useAuth } from '../auth.jsx'
import { ar } from '../utils.js'
import { Sheet } from './ui.jsx'
import { Coin } from './Coins.jsx'
import { GiftPicker } from './Shop2.jsx'
import { cv } from '../cu.js'

const fmt = (n) => cv(n).toLocaleString('ar-EG-u-nu-latn') // أسعار بوحدة العرض (cu.js)
const daysLeft = (until) => Math.max(0, Math.ceil((until - Date.now()) / 86400000))
const errMsg = (e) => e?.response?.message || e?.data?.message || 'مقدرناش نكمّل، جرب تاني'

// ===== متجر الفقاعات (جوه المحفظة) =====
export function BubbleShop({ uid, wallet, admin, showToast }) {
  const all = usePerks()
  const cur = bubbleOf(all, uid)
  const until = all[uid]?.bubbleUntil || 0
  const [busy, setBusy] = useState(null)
  const coins = wallet?.coins ?? 0
  async function buy(b) {
    setBusy(b.id)
    try { await buyBubble(b.id); showToast?.(`💬 رسايلك بقت بشكل ${b.name}`) } catch (e) { showToast?.(errMsg(e)) }
    setBusy(null)
  }
  return (
    <div className="bub-shop">
      <p className="vip-hint">{cur ? <>شكل رسايلك دلوقتي: <b>{BUBBLES.find((b) => b.id === cur)?.name}</b> — فاضل {ar(daysLeft(until))} يوم</> : 'شكل رسايلك يبقى مميز في كل الغرف والخاص — لمدة 30 يوم'}</p>
      <div className="bub-grid">
        {BUBBLES.map((b) => {
          const same = cur === b.id
          const poor = !admin && coins < b.price
          return (
            <div key={b.id} className={`bub-item ${same ? 'on' : ''}`}>
              <span className={`bub bub-${b.id} bub-demo`}>أهلًا 👋</span>
              <b>{b.name}{b.shine && ' ✨'}</b>
              <button type="button" className="vip-buy" disabled={!!busy || poor} onClick={() => buy(b)}>
                {busy === b.id ? 'لحظة...' : <>{same ? 'جدّد' : 'اشتري'}<span><Coin size="sm" /> {admin ? 'ببلاش' : fmt(b.price)}</span></>}
              </button>
            </div>
          )
        })}
      </div>
      <GiftPicker title="اهدي فقاعة لحد" items={BUBBLES.map((b) => ({ id: b.id, name: `💬 ${b.name}`, price: b.price }))}
        send={(id, to) => buyBubble(id, to)} wallet={wallet} admin={admin} showToast={showToast} Coin={Coin} />
      <ColorShop uid={uid} coins={coins} admin={admin} showToast={showToast} />
    </div>
  )
}

// لون اسمك في كل حتة ليوم واحد
function ColorShop({ uid, coins, admin, showToast }) {
  const all = usePerks()
  const cur = colorOf(all, uid)
  const [busy, setBusy] = useState(null)
  const poor = !admin && coins < COLOR_PRICE
  const buy = async (c) => {
    setBusy(c.id)
    try { await buyColor(c.id); showToast?.(`🎨 اسمك بقى ${c.name} لمدة يوم`) } catch (e) { showToast?.(errMsg(e)) }
    setBusy(null)
  }
  return (
    <div className="color-shop">
      <p className="vip-hint">🎨 لون اسمك في كل الغرف لمدة يوم — <Coin size="sm" /> {admin ? 'ببلاش' : fmt(COLOR_PRICE)}{cur && <> · لونك دلوقتي <b style={{ color: cur }}>كده</b></>}</p>
      <div className="color-grid">
        {NAME_COLORS.map((c) => (
          <button key={c.id} type="button" className={`color-dot ${cur === c.c ? 'on' : ''}`} style={{ '--cc': c.c }} disabled={!!busy || poor} onClick={() => buy(c)} aria-label={`لون ${c.name}`}>
            <b style={{ color: c.c }}>{busy === c.id ? '...' : c.name}</b>
          </button>
        ))}
      </div>
    </div>
  )
}

// ===== في بروفايل أي عضو: الارتباط =====
export function CoupleLine({ uid }) {
  const all = usePerks()
  const c = coupleOf(all, uid)
  const navigate = useNavigate()
  if (!c) return null
  const r = ringInfo(c.ring)
  const days = Math.max(0, Math.floor((Date.now() - c.since) / 86400000))
  return (
    <button type="button" className={`couple-line ring-${c.ring}`} onClick={() => navigate(`/u/${c.partner}`)}>
      {r?.icon} مرتبط بـ <b>{c.partnerName}</b> · {days ? `من ${ar(days)} يوم` : 'من النهارده'}
    </button>
  )
}

export function RingButton({ uid, name, showToast }) {
  const { user } = useAuth()
  const all = usePerks()
  const props = useProposals(user.uid)
  const [open, setOpen] = useState(false)
  const [pick, setPick] = useState(2)
  const [rel, setRel] = useState('couple')
  const [busy, setBusy] = useState(false)
  const [sure, setSure] = useState(false)
  const mine = coupleOf(all, user.uid)
  const his = coupleOf(all, uid)
  const sent = props.find((p) => p.asker === user.uid && p.target === uid)
  const got = props.find((p) => p.asker === uid && p.target === user.uid)
  const run = async (fn, ok) => { setBusy(true); try { await fn(); if (ok) showToast(ok) } catch (e) { showToast(errMsg(e)) } setBusy(false) }

  if (mine && (mine.partner === uid || uid === user.uid)) {
    return (
      <button type="button" className="btn-outline danger-text" disabled={busy} onClick={() => { if (!sure) { setSure(true); return } setSure(false); run(breakUp, '💔 الارتباط اتفك') }}>
        {sure ? 'متأكد؟ دوس تاني لفك الارتباط' : '💔 فك الارتباط'}
      </button>
    )
  }
  if (uid === user.uid) return null
  if (got) return <ProposalCard p={got} showToast={showToast} />
  if (sent) return <button type="button" className="btn-outline" disabled={busy} onClick={() => run(() => cancelProposal(sent.id), 'اتلغى الطلب والكوينز رجعتلك')}>⏳ مستني رده — إلغاء الطلب</button>
  if (mine || his) return null
  return (
    <>
      <button type="button" className="btn-outline ring-btn" onClick={() => setOpen(true)}>💍 اطلب الارتباط</button>
      {open && (
        <Sheet onClose={() => setOpen(false)}>
          <span className="grabber" aria-hidden="true" />
          <h2 className="sheet-title">💍 اطلب الارتباط بـ {name}</h2>
          <p className="ring-rel-h">نوع العلاقة</p>
          <div className="ring-rels">
            {RELS.map((r) => <button key={r.id} type="button" className={rel === r.id ? 'on' : ''} onClick={() => setRel(r.id)}><span>{r.icon}</span>{r.name}</button>)}
          </div>
          <p className="ring-rel-h">الخاتم</p>
          <div className="ring-list">
            {RINGS.map((r) => (
              <button key={r.ring} type="button" className={`ring-opt ${pick === r.ring ? 'on' : ''}`} onClick={() => setPick(r.ring)}>
                <span className={`ring-ic ring-ic${r.ring}`}>{r.icon}</span>
                <span className="ring-tx"><b>{r.name}</b><small>{r.perk}</small></span>
                <span className="ring-pr"><Coin size="sm" /> {fmt(r.price)}</span>
              </button>
            ))}
          </div>
          <button type="button" className="btn-primary ring-send" disabled={busy} onClick={() => run(async () => { await propose(uid, pick, rel); setOpen(false) }, `💌 الطلب اتبعت لـ ${name}`)}>
            {busy ? 'لحظة...' : `ابعت الطلب لـ ${name} 💌`}
          </button>
          <p className="ring-note">لو رفض أو مردّش خلال يومين، الكوينز بترجعلك كاملة.<br />وأي حد فيكم يقدر يفك الارتباط من البروفايل.</p>
        </Sheet>
      )}
    </>
  )
}

function ProposalCard({ p, showToast, onDone }) {
  const [busy, setBusy] = useState(false)
  const r = ringInfo(p.ring)
  const go = async (ok) => {
    setBusy(true)
    try { await answerProposal(p.id, ok); showToast?.(ok ? `💞 مبروك! انت و${p.askerName} بقيتوا ${relInfo(p.rel).name}` : 'رفضت الطلب'); onDone?.() } catch (e) { showToast?.(errMsg(e)) }
    setBusy(false)
  }
  return (
    <div className="prop-card">
      <div className="prop-big">{r?.icon}💍</div>
      <p><b>{p.askerName}</b> {(p.rel || 'couple') === 'couple' ? `عايز يرتبط بيك ب${r?.name}` : `عايزكم ${relInfo(p.rel).ask} ${relInfo(p.rel).icon} ب${r?.name}`} 💌</p>
      <div className="prop-acts">
        <button type="button" className="prop-ok" disabled={busy} onClick={() => go(true)}>موافقة 💞</button>
        <button type="button" className="prop-no" disabled={busy} onClick={() => go(false)}>لا شكرًا</button>
      </div>
    </div>
  )
}

// ===== في أي حتة في التطبيق: طلب جديدلي + إعلان «مبروك» =====
export function PerksKeeper() {
  const { user } = useAuth()
  if (!user) return null
  return <><IncomingProposal uid={user.uid} /><CoupleCelebration /></>
}

function IncomingProposal({ uid }) {
  const props = useProposals(uid)
  const [hidden, setHidden] = useState({})
  const [toast, setToast] = useState('')
  const p = props.find((x) => x.target === uid && !hidden[x.id])
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 3000); return () => clearTimeout(t) }, [toast])
  return (
    <>
      {p && (
        <div className="prop-shade" onClick={() => setHidden((h) => ({ ...h, [p.id]: true }))}>
          <div onClick={(e) => e.stopPropagation()}>
            <ProposalCard p={p} showToast={setToast} onDone={() => setHidden((h) => ({ ...h, [p.id]: true }))} />
            <button type="button" className="prop-later" onClick={() => setHidden((h) => ({ ...h, [p.id]: true }))}>بعدين (هتلاقيه في بروفايله)</button>
          </div>
        </div>
      )}
      {toast && <div className="prop-toast">{toast}</div>}
    </>
  )
}

function CoupleCelebration() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const announcements = useRoomAnnouncements(user?.uid)
  if (pathname.startsWith('/voice/') && !announcements) return null
  return <CoupleCelebrationBanner />
}

function CoupleCelebrationBanner() {
  const [cur, setCur] = useState(null)
  useCoupleEvents((ev) => setCur({ ...ev, key: ev.id }))
  useEffect(() => {
    if (!cur) return
    const t = setTimeout(() => setCur(null), cur.ring === 3 ? 6000 : 4500)
    return () => clearTimeout(t)
  }, [cur])
  if (!cur) return null
  const r = ringInfo(cur.ring)
  // نوع العلاقة جاي في kind: «couple» أو «couple:sisters»...
  const rl = relInfo(String(cur.kind || '').split(':')[1] || 'couple')
  return (
    <>
      {cur.ring === 3 && (
        <div key={cur.key + 'h'} className="hearts" aria-hidden="true">
          {Array.from({ length: 26 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 9) * 0.35}s`, fontSize: `${18 + (i % 4) * 7}px` }}>{['💖', '💗', '💞', '💕'][i % 4]}</i>)}
        </div>
      )}
      <div key={cur.key} className={`couple-ann ring-${cur.ring}`}>
        <span className="couple-rings">{r?.icon}{rl.icon}{r?.icon}</span>
        <b>{rl.id === 'couple' ? `مبروك! ${cur.aName} و${cur.bName} ارتبطوا 💞` : `مبروك! ${cur.aName} و${cur.bName} بقوا ${rl.name} ${rl.icon}`}</b>
        <small>ب{r?.name}</small>
      </div>
    </>
  )
}
