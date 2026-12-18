// 🎁 لوحة الهدايا (واحدة لكل الغرف: الصوتية والحفلات والكتابة واللايف)
// نص الشاشة من تحت · صف «لمين» فوق · تابات · شبكة ٤ · شريط ثابت (رصيدك، اشحن، العدد، ابعت) · كومبو بعد الإرسال
import { useEffect, useRef, useState } from 'react'
import { Avatar } from './ui.jsx'
import { Coin, fmtCoins, useMyCoins, WalletSheet } from './Coins.jsx'
import { CoupleGiftPick } from './CoupleGifts.jsx'
import { useAuth } from '../auth.jsx'
import { useAvatar } from '../dm.js'
import { colorIndex } from '../rooms.js'
import { GIFT_COMBOS, giftOf, sendGift, giftNonce } from '../gifts.js'
import { ar } from '../utils.js'
import { pb } from '../pb/client.js'
import { useStars } from '../stars.js'

// التابات: نفس الهدايا ونفس الأسعار، متقسمة بس
const TABS = [
  ['pop', '☕ شعبية', ['tea', 'rose1', 'lantern', 'heart']],
  ['ph', '🏺 فرعونية', ['ankh', 'scarab', 'scale', 'falcon', 'cobra', 'chest']],
  ['royal', '👑 ملكية', ['army', 'mummy', 'isis', 'anubis', 'mask', 'queen', 'chariot']],
  ['kemet', '✦ أسرار كيميت', ['k_coffee', 'k_tabla', 'k_lantern', 'k_horus', 'k_ankh', 'k_aroussa', 'k_tuktuk', 'k_khayamiya', 'k_hantour', 'k_map', 'k_saqqara', 'k_mirror', 'k_rams', 'k_pyramid', 'k_rashid']],
  ['star', '💎 VIP', ['sopdet', 'hathor', 'trophy', 'nefertiti', 'glion', 'horse', 'diamond', 'tiger', 'heli', 'yacht', 'jet']],
  // ⭐ المشاهير: فاضية لحد ما نجهّز هداياها
  ['celeb', '⭐ المشاهير', []],
]
// 🍀 تبويب «محظوظ»: نفس الهدايا ونفس الأسعار، بس بتتبعت محظوظة على طول (وبتدخلك الجاكبوت)
const LUCK_TAB = ['luck', '🍀 محظوظ', ['tea', 'rose1', 'lantern', 'heart', 'ankh', 'scarab', 'scale', 'falcon', 'k_coffee', 'k_tabla', 'k_horus', 'k_aroussa']]
const COMBO_MS = 5000
const tabOf = (id) => (TABS.find((t) => t[2].includes(id)) || TABS[0])[0]
// 🕘 آخر هدية بعتها + 🔊 الصوت (بيتحفظوا على الموبايل)
const LAST_KEY = 'kemet.lastGift'
const SND_KEY = 'kemet.giftSound'
const load = (k, d) => { try { return localStorage.getItem(k) ?? d } catch { return d } }
const save = (k, v) => { try { localStorage.setItem(k, v) } catch { /* مش مهم */ } }

// 🔊 أصوات خفيفة متولّدة (من غير ملفات): «تك» لما تختار، و«رنّة» لما تبعت
let actx = null
function beep(kind) {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)()
    const t = actx.currentTime
    const notes = kind === 'send' ? [[880, 0], [1320, 0.07], [1760, 0.14]] : [[1200, 0]]
    for (const [f, d] of notes) {
      const o = actx.createOscillator(); const gn = actx.createGain()
      o.type = 'sine'; o.frequency.value = f
      gn.gain.setValueAtTime(0.0001, t + d); gn.gain.exponentialRampToValueAtTime(kind === 'send' ? 0.12 : 0.06, t + d + 0.01); gn.gain.exponentialRampToValueAtTime(0.0001, t + d + (kind === 'send' ? 0.25 : 0.06))
      o.connect(gn); gn.connect(actx.destination); o.start(t + d); o.stop(t + d + 0.3)
    }
  } catch { /* المتصفح مش بيدعم الصوت */ }
}

// 🏆 أكبر ٣ داعمين النهارده في المكان ده
function TopSup({ list }) {
  if (!list?.length) return null
  return (
    <div className="gp-sup">
      <span className="gp-sup-t">🏆 داعمين النهارده</span>
      {list.map((x, i) => <SupFace key={x.uid} x={x} medal={['🥇', '🥈', '🥉'][i]} />)}
    </div>
  )
}
function SupFace({ x, medal }) {
  const src = useAvatar(x.uid)
  return (
    <span className="gp-sup-p">
      <i>{medal}</i><Avatar text={(x.name || '؟').charAt(0)} c={colorIndex(x.uid)} size={24} round src={src || undefined} uid={x.uid} />
      <b>{x.name}</b><small>{fmtCoins(x.n)}</small>
    </span>
  )
}

function Who({ p, on, onPick, star }) {
  const src = useAvatar(p.uid)
  return (
    <button type="button" className={`gp-p ${on ? 'on' : ''}`} onClick={onPick}>
      <span className="gp-av">
        <Avatar text={(p.name || '؟').charAt(0)} c={colorIndex(p.uid)} size={40} round src={src || undefined} uid={p.uid} />
        {p.seat ? <i className="gp-seat">{p.seat}</i> : null}
        {star ? <i className="gp-star" title="مشهور">⭐</i> : null}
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
export default function GiftPanel({ room, people = [], to, fixedTo, groups, lucky, anon, couple, voiceLayout = false, onClose, showToast }) {
  const { user } = useAuth()
  const { wallet, admin } = useMyCoins()
  const { isStar } = useStars()
  const others = people.filter((p) => !p.self)
  const seated = others.filter((p) => p.seat)
  const [target, setTarget] = useState(fixedTo?.uid || to || others[0]?.uid || people[0]?.uid || '')
  const [all, setAll] = useState(false) // false | 'all' | 'seats'
  const last0 = giftOf(load(LAST_KEY, '')) ? load(LAST_KEY, '') : ''
  const [last, setLast] = useState(last0)
  const [tab, setTab] = useState(last0 ? tabOf(last0) : 'pop')
  const [giftId, setGiftId] = useState(last0 || 'tea')
  const [n, setN] = useState(1)
  const [typing, setTyping] = useState(false) // ✏️ عدد مخصص
  const [nDraft, setNDraft] = useState('')
  const [sound, setSound] = useState(load(SND_KEY, '1') === '1')
  const [board, setBoard] = useState(null) // { top, hot }
  useEffect(() => {
    pb.send(`/api/kemet/gifts/board?room=${encodeURIComponent(room || '')}`, { method: 'GET', requestKey: null })
      .then((r) => setBoard(r)).catch(() => setBoard({ top: [], hot: [] }))
  }, [room])
  const hot = (board?.hot || []).filter((id) => giftOf(id)).slice(0, 8)
  const luckTab = lucky && !admin
  const tabs = [...(luckTab ? [LUCK_TAB] : []), ...(hot.length >= 2 ? [['hot', '🔥 الأكثر', hot]] : []), ...TABS]
  const pick = (id) => { setGiftId(id); if (sound) beep('tick') }
  const [isAnon, setAnon] = useState(false)
  const [isLucky, setLucky] = useState(false)
  const [busy, setBusy] = useState(false)
  const [topup, setTopup] = useState(false)
  const [combo, setCombo] = useState(null) // { gift, n, targets, count, bump }
  const timer = useRef(null)
  useEffect(() => () => clearTimeout(timer.current), [])

  const picked = fixedTo ? [fixedTo.uid] : all === 'all' ? others.map((p) => p.uid) : all === 'seats' ? seated.map((p) => p.uid) : target ? [target] : []
  const g = giftOf(giftId)
  const targets = picked
  const total = (g?.price || 0) * n * Math.max(1, targets.length)
  const balance = (wallet?.coins ?? 0) + (wallet?.lucky || 0)
  const toName = fixedTo?.name || (all === 'all' ? `الكل (${ar(others.length)})` : all === 'seats' ? `الكراسي (${ar(seated.length)})` : people.find((p) => p.uid === target)?.name || '')

  async function fire(gift, cnt, list, lk) {
    const one = giftOf(gift)
    if (!list.length) { showToast(all ? 'مفيش حد هنا غيرك' : 'اختار تبعت لمين'); return false }
    if (!admin && balance < one.price * cnt * list.length) { showToast(`رصيدك مش مكفي 🪙 محتاج ${fmtCoins(one.price * cnt * list.length)}`); return false }
    setBusy(true)
    let ok = 0
    for (const uid of list) {
      try {
        // لو النت فصل قبل الرد: نعيد مرة بنفس الـ nonce (السيرفر مش هيخصم مرتين)
        const nonce = giftNonce()
        const r = await sendGift(room, uid, gift, cnt, anon && isAnon, lk, nonce)
          .catch((e) => (e?.status === 0 ? sendGift(room, uid, gift, cnt, anon && isAnon, lk, nonce) : Promise.reject(e)))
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
    const lk = !!(lucky && !admin && (isLucky || tab === 'luck'))
    if (await fire(giftId, n, list, lk)) {
      save(LAST_KEY, giftId); setLast(giftId)
      if (sound) beep('send')
      setCombo({ gift: giftId, n, targets: list, lk, count: n, bump: 1 })
      armCombo()
    }
  }
  async function again() {
    if (busy || !combo) return
    armCombo()
    if (await fire(combo.gift, combo.n, combo.targets, combo.lk)) { if (sound) beep('send') } else { clearTimeout(timer.current); setCombo(null); onClose(); return }
    setCombo((c) => ({ ...c, count: c.count + c.n, bump: c.bump + 1 }))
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
      <div className={`gp${voiceLayout ? ' gp-voice-depth' : ''}`} onClick={(e) => e.stopPropagation()} role="dialog" aria-label="ابعت هدية">
        <span className="gp-grab" aria-hidden="true" />
        {voiceLayout && (
          <div className="gp-voice-head">
            <h2>هدايا الروم</h2>
            <button type="button" className="gp-voice-close" aria-label="إغلاق الهدايا" onClick={onClose}>×</button>
          </div>
        )}
        <button type="button" className="gp-snd" aria-label={sound ? 'اقفل الصوت' : 'شغّل الصوت'} aria-pressed={sound} onClick={() => { const v = !sound; setSound(v); save(SND_KEY, v ? '1' : '0'); if (v) beep('tick') }}>{sound ? '🔊' : '🔇'}</button>
        <TopSup list={board?.top} />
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
            {people.map((p) => <Who key={p.uid} p={p} star={isStar(p.uid)} on={!all && target === p.uid} onPick={() => { setAll(false); setTarget(p.uid) }} />)}
          </div>
        )}
        {/* التابات */}
        <div className="gp-tabs" role="tablist">
          {tabs.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}
          {couple && <button type="button" role="tab" aria-selected={tab === 'couple'} className={tab === 'couple' ? 'on' : ''} onClick={() => setTab('couple')}>💞 كابلز</button>}
        </div>
        <div className="gp-body">
          {tab === 'couple' ? (
            <CoupleGiftPick room={room} to={!all && target && target !== user?.uid ? target : ''} toName={people.find((p) => p.uid === target)?.name || ''} wallet={wallet} admin={admin} showToast={showToast} Coin={Coin} onSent={onClose} />
          ) : (
            <>
            {tab === 'celeb' && <p className="gp-soon">⭐ هدايا المشاهير جاية قريب ✨</p>}
            {tab === 'luck' && <p className="gp-luck-note">🍀 ممكن ترجعلك لحد ×10 كوينز حظ · ⚡ وكل هدية بتدخلك الجاكبوت</p>}
            <div className="gp-grid">
              {(tabs.find((t) => t[0] === tab) || tabs[0])[2].map((id) => giftOf(id)).filter(Boolean).map((x, i) => (
                <button key={x.id} type="button" className={`gp-g ${giftId === x.id ? 'on' : ''} ${x.vip ? 'gp-g-star' : ''}`} onClick={() => pick(x.id)}>
                  {(x.video || x.fx) && <i className="gp-fx" title="فيها أنيميشن">✨</i>}
                  {x.tag ? <i className="gp-tag">{x.tag}</i> : tab === 'hot' && i < 3 ? <i className="gp-tag gp-tag-hot">#{ar(i + 1)}</i> : last === x.id ? <i className="gp-tag gp-tag-last">🕘 آخر مرة</i> : null}
                  <span className="gp-ic">{x.img ? <img src={x.img} alt="" loading="lazy" /> : x.e}</span>
                  <b>{x.name}</b>
                  <small><Coin size="sm" /> {fmtCoins(x.price)}</small>
                </button>
              ))}
            </div>
            </>
          )}
        </div>
        {voiceLayout && tab !== 'couple' && tab !== 'celeb' && (
          <div className="gp-voice-total">
            <span>{toName ? `إرسال إلى ${toName}` : 'اختار المستلم'}</span>
            <b>الإجمالي <Coin size="sm" /> {fmtCoins(targets.length ? total : 0)}</b>
          </div>
        )}
        {/* الشريط الثابت */}
        {tab !== 'couple' && tab !== 'celeb' && (
          <div className="gp-bar">
            <div className="gp-bal">
              {admin ? <span>👑 ببلاش</span> : <span><Coin size="sm" /> {fmtCoins(wallet?.coins)}{wallet?.lucky > 0 && <em> · 🍀 {fmtCoins(wallet.lucky)}</em>}</span>}
              {!admin && <button type="button" className="gp-top" onClick={() => setTopup(true)}>اشحن ›</button>}
            </div>
            <div className="gp-acts">
              {anon && <button type="button" className={`gp-chip ${isAnon ? 'on' : ''}`} aria-pressed={isAnon} title="ابعتها سرية" onClick={() => setAnon((x) => !x)}>🎭</button>}
              {lucky && !admin && <button type="button" className={`gp-chip ${isLucky || tab === 'luck' ? 'on' : ''}`} aria-pressed={isLucky || tab === 'luck'} disabled={tab === 'luck'} title="هدية محظوظة" onClick={() => { setLucky((x) => !x); if (!isLucky) showToast('🍀 هدية محظوظة: ممكن ترجعلك لحد ×10 كوينز حظ') }}>🍀</button>}
              {typing ? (
                <form className="gp-n gp-n-in" onSubmit={(e) => { e.preventDefault(); const v = parseInt(nDraft, 10); if (v >= 1 && v <= 999) { setN(v); setTyping(false) } else showToast('اكتب عدد من 1 لـ 999') }}>
                  <input type="number" inputMode="numeric" min="1" max="999" autoFocus placeholder="العدد" value={nDraft} onChange={(e) => setNDraft(e.target.value.replace(/\D/g, '').slice(0, 3))} />
                  <button type="submit" className="on">تم</button>
                </form>
              ) : (
                <div className="gp-n">
                  {GIFT_COMBOS.map((c) => <button key={c} type="button" className={n === c ? 'on' : ''} onClick={() => setN(c)}>×{ar(c)}</button>)}
                  <button type="button" className={GIFT_COMBOS.includes(n) ? '' : 'on'} aria-label="عدد تاني" onClick={() => { setNDraft(GIFT_COMBOS.includes(n) ? '' : String(n)); setTyping(true) }}>{GIFT_COMBOS.includes(n) ? '✏️' : `×${ar(n)}`}</button>
                </div>
              )}
              <button type="button" className="gp-send" disabled={busy || !targets.length} onClick={send}>
                {busy ? '...' : <>ابعت<small>{toName ? `لـ ${toName}` : ''}{!voiceLayout && total ? ` · ${fmtCoins(total)}` : ''}</small></>}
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
