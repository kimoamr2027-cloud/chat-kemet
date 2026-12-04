// 🎁 لوحة الهدايا (واحدة لكل الغرف: الصوتية والحفلات والكتابة واللايف)
// نص الشاشة من تحت · صف «لمين» فوق · تابات · شبكة ٤ · شريط ثابت (رصيدك، اشحن، العدد، ابعت) · كومبو بعد الإرسال
import { useEffect, useRef, useState } from 'react'
import { Avatar } from './ui.jsx'
import { Coin, fmtCoins, useMyCoins, WalletSheet } from './Coins.jsx'
import { CoupleGiftPick } from './CoupleGifts.jsx'
import { useAuth } from '../auth.jsx'
import { useAvatar } from '../dm.js'
import { colorIndex } from '../rooms.js'
import { GIFTS, GIFT_COMBOS, giftOf, sendGift } from '../gifts.js'
import { ar } from '../utils.js'

// التابات: نفس الهدايا ونفس الأسعار، متقسمة بس
const TABS = [
  ['pop', '☕ شعبية', ['tea', 'rose1', 'lantern', 'heart']],
  ['ph', '🏺 فرعونية', ['ankh', 'scarab', 'scale', 'falcon', 'cobra', 'chest']],
  ['royal', '👑 ملكية', ['isis', 'anubis', 'mask', 'queen', 'chariot']],
]
const COMBO_MS = 5000

function Who({ p, on, onPick }) {
  const src = useAvatar(p.uid)
  return (
    <button type="button" className={`gp-p ${on ? 'on' : ''}`} onClick={onPick}>
      <span className="gp-av">
        <Avatar text={(p.name || '؟').charAt(0)} c={colorIndex(p.uid)} size={40} round src={src || undefined} uid={p.uid} />
        {p.seat ? <i className="gp-seat">{p.seat}</i> : null}
      </span>
      <small>{p.name}</small>
    </button>
  )
}

/**
 * room: معرّف الغرفة/الحفلة/اللايف
 * people: [{ uid, name, seat?, self? }] — لو فيه fixedTo مش محتاجينها
 * fixedTo: { uid, name } — اللايف: الهدية لصاحب اللايف بس
 * groups: true = يظهر «الكل» و«الكراسي» (الغرف الصوتية)
 * lucky / anon / couple: مميزات بتظهر لو متاحة في المكان ده
 */
export default function GiftPanel({ room, people = [], to, fixedTo, groups, lucky, anon, couple, onClose, showToast }) {
  const { user } = useAuth()
  const { wallet, admin } = useMyCoins()
  const others = people.filter((p) => !p.self)
  const seated = others.filter((p) => p.seat)
  const [target, setTarget] = useState(fixedTo?.uid || to || others[0]?.uid || people[0]?.uid || '')
  const [all, setAll] = useState(false) // false | 'all' | 'seats'
  const [tab, setTab] = useState('pop')
  const [giftId, setGiftId] = useState('tea')
  const [n, setN] = useState(1)
  const [isAnon, setAnon] = useState(false)
  const [isLucky, setLucky] = useState(false)
  const [busy, setBusy] = useState(false)
  const [topup, setTopup] = useState(false)
  const [combo, setCombo] = useState(null) // { gift, n, targets, count, bump }
  const timer = useRef(null)
  useEffect(() => () => clearTimeout(timer.current), [])

  const targets = fixedTo ? [fixedTo.uid] : all === 'all' ? others.map((p) => p.uid) : all === 'seats' ? seated.map((p) => p.uid) : target ? [target] : []
  const g = giftOf(giftId)
  const total = (g?.price || 0) * n * Math.max(1, targets.length)
  const balance = (wallet?.coins ?? 0) + (wallet?.lucky || 0)
  const toName = fixedTo?.name || (all === 'all' ? `الكل (${ar(others.length)})` : all === 'seats' ? `الكراسي (${ar(seated.length)})` : people.find((p) => p.uid === target)?.name || '')

  async function fire(gift, cnt, list) {
    const one = giftOf(gift)
    if (!list.length) { showToast(all ? 'مفيش حد هنا غيرك' : 'اختار تبعت لمين'); return false }
    if (!admin && balance < one.price * cnt * list.length) { showToast(`رصيدك مش مكفي 🪙 محتاج ${fmtCoins(one.price * cnt * list.length)}`); return false }
    setBusy(true)
    let ok = 0
    for (const uid of list) {
      try {
        const r = await sendGift(room, uid, gift, cnt, anon && isAnon, lucky && isLucky)
        ok++
        if (r?.lucky) showToast(r.lucky.win > 0 ? `🍀 الهدية المحظوظة رجّعتلك ×${ar(r.lucky.x)} = ${fmtCoins(r.lucky.win)} كوينز حظ` : '🍀 المرة دي مارجّعتش حاجة، جرب تاني')
      } catch (e) { showToast(e?.response?.message || 'الهدية ماتبعتتش، جرب تاني'); break }
    }
    setBusy(false)
    return ok > 0
  }
  // الكومبو: دايرة دهبي بعدّاد — كل دوسة تبعت نفس الهدية تاني، ولو سبتها ٥ ثواني بتختفي
  const armCombo = () => { clearTimeout(timer.current); timer.current = setTimeout(() => onClose(), COMBO_MS) }
  async function send() {
    if (busy) return
    const list = targets
    if (await fire(giftId, n, list)) {
      setCombo({ gift: giftId, n, targets: list, count: n, bump: 1 })
      armCombo()
    }
  }
  async function again() {
    if (busy || !combo) return
    armCombo()
    if (await fire(combo.gift, combo.n, combo.targets)) setCombo((c) => ({ ...c, count: c.count + c.n, bump: c.bump + 1 }))
    else { clearTimeout(timer.current); setCombo(null); onClose() }
  }

  if (combo) {
    const cg = giftOf(combo.gift)
    return (
        <div className="gp-combo-wrap">
          <span className="gp-combo-x" key={combo.bump}>×{ar(combo.count)}</span>
          <button type="button" className="gp-combo" key={`c${combo.bump}`} disabled={busy} onClick={again} aria-label={`ابعت ${cg?.name} تاني`}>
            <svg className="gp-ring" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="29" /></svg>
            <span className="gp-combo-ic">{cg?.img ? <img src={cg.img} alt="" /> : cg?.e}</span>
            <b>كومبو</b>
          </button>
        </div>
    )
  }

  return (
    <>
    <div className="gp-back" onClick={onClose}>
      <div className="gp" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="ابعت هدية">
        <span className="gp-grab" aria-hidden="true" />
        {/* لمين؟ */}
        {fixedTo ? (
          <p className="gp-to-fixed">🎁 لـ <b>{fixedTo.name}</b></p>
        ) : people.length === 0 ? <p className="gp-none">لسه مفيش حد في الغرفة</p> : (
          <div className="gp-to">
            {groups && others.length > 1 && (
              <button type="button" className={`gp-p gp-grp ${all === 'all' ? 'on' : ''}`} onClick={() => setAll('all')}>
                <span className="gp-av gp-av-ic">👥</span><small>الكل ({ar(others.length)})</small>
              </button>
            )}
            {groups && seated.length > 1 && seated.length < others.length && (
              <button type="button" className={`gp-p gp-grp ${all === 'seats' ? 'on' : ''}`} onClick={() => setAll('seats')}>
                <span className="gp-av gp-av-ic">🪑</span><small>الكراسي ({ar(seated.length)})</small>
              </button>
            )}
            {people.map((p) => <Who key={p.uid} p={p} on={!all && target === p.uid} onPick={() => { setAll(false); setTarget(p.uid) }} />)}
          </div>
        )}
        {/* التابات */}
        <div className="gp-tabs" role="tablist">
          {TABS.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}
          {couple && <button type="button" role="tab" aria-selected={tab === 'couple'} className={tab === 'couple' ? 'on' : ''} onClick={() => setTab('couple')}>💞 كابلز</button>}
        </div>
        <div className="gp-body">
          {tab === 'couple' ? (
            <CoupleGiftPick room={room} to={!all && target && target !== user?.uid ? target : ''} toName={people.find((p) => p.uid === target)?.name || ''} wallet={wallet} admin={admin} showToast={showToast} Coin={Coin} onSent={onClose} />
          ) : (
            <div className="gp-grid">
              {TABS.find((t) => t[0] === tab)[2].map((id) => giftOf(id)).filter(Boolean).map((x) => (
                <button key={x.id} type="button" className={`gp-g ${giftId === x.id ? 'on' : ''}`} onClick={() => setGiftId(x.id)}>
                  {(x.video || x.fx) && <i className="gp-fx" title="فيها أنيميشن">✨</i>}
                  <span className="gp-ic">{x.img ? <img src={x.img} alt="" loading="lazy" /> : x.e}</span>
                  <b>{x.name}</b>
                  <small><Coin size="sm" /> {fmtCoins(x.price)}</small>
                </button>
              ))}
            </div>
          )}
        </div>
        {/* الشريط الثابت */}
        {tab !== 'couple' && (
          <div className="gp-bar">
            <div className="gp-bal">
              {admin ? <span>👑 ببلاش</span> : <span><Coin size="sm" /> {fmtCoins(wallet?.coins)}{wallet?.lucky > 0 && <em> · 🍀 {fmtCoins(wallet.lucky)}</em>}</span>}
              {!admin && <button type="button" className="gp-top" onClick={() => setTopup(true)}>اشحن ›</button>}
            </div>
            <div className="gp-acts">
              {anon && <button type="button" className={`gp-chip ${isAnon ? 'on' : ''}`} aria-pressed={isAnon} title="ابعتها سرية" onClick={() => setAnon((x) => !x)}>🎭</button>}
              {lucky && !admin && <button type="button" className={`gp-chip ${isLucky ? 'on' : ''}`} aria-pressed={isLucky} title="هدية محظوظة" onClick={() => { setLucky((x) => !x); if (!isLucky) showToast('🍀 هدية محظوظة: ممكن ترجعلك لحد ×١٠ كوينز حظ') }}>🍀</button>}
              <div className="gp-n">
                {GIFT_COMBOS.map((c) => <button key={c} type="button" className={n === c ? 'on' : ''} onClick={() => setN(c)}>×{ar(c)}</button>)}
              </div>
              <button type="button" className="gp-send" disabled={busy || !targets.length} onClick={send}>
                {busy ? '...' : <>ابعت<small>{toName ? `لـ ${toName}` : ''}{total ? ` · ${fmtCoins(total)}` : ''}</small></>}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
    {topup && user && <div className="gp-topup"><WalletSheet uid={user.uid} wallet={wallet} admin={admin} onClose={() => setTopup(false)} showToast={showToast} start="wallet" /></div>}
    </>
  )
}
