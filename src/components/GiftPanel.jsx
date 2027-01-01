// 🎁 لوحة الهدايا (واحدة لكل الغرف: الصوتية والحفلات والكتابة واللايف)
// نص الشاشة من تحت · صف «لمين» فوق · تابات · شبكة ٤ · شريط ثابت (رصيدك، اشحن، العدد، ابعت) · كومبو بعد الإرسال
import { useEffect, useMemo, useRef, useState } from 'react'
import { Avatar } from './ui.jsx'
import { Coin, fmtCoins, useMyCoins, WalletSheet } from './Coins.jsx'
import { CoupleGiftPick } from './CoupleGifts.jsx'
import { useAuth } from '../auth.jsx'
import { useAvatar } from '../dm.js'
import { colorIndex } from '../rooms.js'
import { GIFTS, GIFT_COMBOS, GIFT_TABS, giftsIn, giftOf, sendGift, giftNonce, useVGifts } from '../gifts.js'
import { ar } from '../utils.js'
import { pb } from '../pb/client.js'
import { useStars } from '../stars.js'

// التابات: عادي · محظوظ · البلد (من GIFT_TABS) + رائج + العلاقة، والفاضي مستخبي
const catTabs = () => GIFT_TABS.map(([k, l]) => [k, l, giftsIn(k)]).filter((t) => t[2].length)
const CAT_TABS = catTabs()
const COMBO_MS = 5000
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

function Who({ p, on, onPick, star, check }) {
  const src = useAvatar(p.uid)
  return (
    <button type="button" className={`gp-p ${on ? 'on' : ''}`} aria-pressed={on} onClick={onPick}>
      <span className="gp-av">
        <Avatar text={(p.name || '؟').charAt(0)} c={colorIndex(p.uid)} size={40} round src={src || undefined} uid={p.uid} />
        {p.seat ? <i className="gp-seat">{p.seat}</i> : null}
        {star ? <i className="gp-star" title="مشهور">⭐</i> : null}
        {check && on ? <i className="gp-check" aria-hidden="true">✓</i> : null}
      </span>
      <small>{p.name}</small>
    </button>
  )
}

/**
 * room: معرّف الغرفة/الحفلة/اللايف
 * people: [{ uid, name, seat?, self? }] — لو فيه fixedTo مش محتاجينها
 * fixedTo: { uid, name } — اللايف: الهدية لصاحب اللايف بس
 * groups: true = الغرف الصوتية: زرار «كل اللي على المايك» + تختار كذا حد (✓)
 * lucky / anon / couple: مميزات بتظهر لو متاحة في المكان ده
 */
export default function GiftPanel({ room, people = [], to, fixedTo, groups, lucky, anon, couple, voiceLayout = false, onClose, showToast }) {
  const { user } = useAuth()
  const { wallet, admin } = useMyCoins()
  const { isStar } = useStars()
  const others = people.filter((p) => !p.self)
  const seated = others.filter((p) => p.seat)
  // «كل المايك» = كل اللي قاعدين على المايك، وانت معاهم لو انت قاعد
  const onMic = people.filter((p) => p.seat)
  // 👥 اللي هتتبعتلهم الهدية: واحد أو أكتر (في الغرف الصوتية تدوس على كذا حد يتعلّموا ✓)
  // «لنفسي» بتتختار مع الباقي عادي
  // ⚠️ مفيش اختيار تلقائي لنفسك (لازم تختار «لنفسي» بإيدك)
  const [sel, setSel] = useState(() => { const t = fixedTo?.uid || to || others[0]?.uid || ''; return t ? [t] : [] })
  // 🎙 اللي متحدد وهو على المايك ونزل من عليه: بيتشال من الاختيار لوحده
  // (ولو «كل المايك» متعلّمة واحد جديد طلع المايك: بيتضاف معاهم)
  const micKey = onMic.map((p) => p.uid).join(',')
  const micPrev = useRef(null)
  useEffect(() => {
    const now = micKey ? micKey.split(',') : []
    const prev = micPrev.current
    micPrev.current = now
    if (!prev || !groups) return
    const left = prev.filter((u) => !now.includes(u))
    const wasAll = prev.length > 1 && prev.every((u) => sel.includes(u)) && sel.length === prev.length
    if (wasAll) { if (now.length) setSel(now) ; return }
    // اللي كان متحدد نزل من على المايك: الاختيار بيفضى (مش بيتحول لحد تاني أو لنفسك من غير ما تاخد بالك)
    if (left.length && sel.some((u) => left.includes(u))) {
      const next = sel.filter((u) => !left.includes(u))
      setSel(next)
      if (!next.length) showToast?.('اللي كنت هتبعتله نزل من على المايك — اختار تبعت لمين')
    }
  }, [micKey]) // eslint-disable-line react-hooks/exhaustive-deps
  const micAll = onMic.length > 1 && sel.length === onMic.length && onMic.every((p) => sel.includes(p.uid))
  const tap = (uid) => {
    if (!groups) { setSel([uid]); return }
    setSel((old) => (old.includes(uid) ? old.filter((u) => u !== uid) : [...old, uid]))
  }
  const target = sel.length === 1 ? sel[0] : ''
  const last0 = giftOf(load(LAST_KEY, '')) ? load(LAST_KEY, '') : ''
  const [last, setLast] = useState(last0)
  const [tab, setTab] = useState(() => (last0 && giftOf(last0)?.cat) || CAT_TABS[0]?.[0] || 'none')
  const [giftId, setGiftId] = useState(last0 || CAT_TABS[0]?.[2][0] || '')
  const [n, setN] = useState(1)
  const [typing, setTyping] = useState(false) // ✏️ عدد مخصص
  const [menu, setMenu] = useState(false) // قايمة العدد
  const [nDraft, setNDraft] = useState('')
  const [sound, setSound] = useState(load(SND_KEY, '1') === '1')
  const [board, setBoard] = useState(null) // { top, hot }
  useEffect(() => {
    pb.send(`/api/kemet/gifts/board?room=${encodeURIComponent(room || '')}`, { method: 'GET', requestKey: null })
      .then((r) => setBoard(r)).catch(() => setBoard({ top: [], hot: [] }))
  }, [room])
  const hot = (board?.hot || []).filter((id) => giftOf(id) && !giftOf(id).off).slice(0, 8)
  const luckTab = lucky && !admin
  // الترتيب: عادي · محظوظ · رائج · البلد · العلاقة (ولو مفيش هدايا خالص: «الهدايا» فاضي ومكتوب جاية قريب)
  // 🦁 تاب «مميز» بيظهر أول ما هدايا الفيديو تتحمّل
  const vgv = useVGifts()
  const live0 = useMemo(() => catTabs(), [vgv]) // eslint-disable-line react-hooks/exhaustive-deps
  const cats = live0.length ? live0 : [['none', 'الهدايا', []]]
  const tabs = [...cats.slice(0, 2), ...(hot.length >= 2 ? [['hot', 'رائج', hot]] : []), ...cats.slice(2),
    ...(couple ? [['couple', 'العلاقة', []]] : [])]
  const pick = (id) => { setGiftId(id); if (sound) beep('tick') }
  const [isAnon, setAnon] = useState(false)
  const [busy, setBusy] = useState(false)
  const [topup, setTopup] = useState(false)
  const [combo, setCombo] = useState(null) // { gift, n, targets, count, bump }
  const timer = useRef(null)
  useEffect(() => () => clearTimeout(timer.current), [])

  const picked = fixedTo ? [fixedTo.uid] : sel.filter((u) => people.some((p) => p.uid === u))
  const g = giftOf(giftId)
  const targets = picked
  const total = (g?.price || 0) * n * Math.max(1, targets.length)
  const balance = (wallet?.coins ?? 0) + (wallet?.lucky || 0)
  const toName = fixedTo?.name || (picked.length > 1 ? (micAll ? `كل اللي على المايك (${ar(picked.length)})` : `${ar(picked.length)} أشخاص`) : people.find((p) => p.uid === picked[0])?.name || '')

  async function fire(gift, cnt, list, lk) {
    const one = giftOf(gift)
    if (!list.length) { showToast('اختار تبعت لمين'); return false }
    // 🎁 لنفسك بس: تأكيد، علشان هدية لنفسك مابتعملش ماس
    if (list.length === 1 && user?.uid && list[0] === user.uid && !window.confirm('الهدية دي لنفسك — ومابتعملش ماس لحد. تبعتها؟')) return false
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
    const lk = !!(lucky && !admin && giftOf(giftId)?.lucky)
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
        {/* ⏳ لوحة الجاكبوت اتشالت من الهدايا: الجاكبوت بقى جوه الكاس 🏆 في الغرفة بس */}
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
            {groups && onMic.length > 1 && (
              <button type="button" className={`gp-p gp-grp ${micAll ? 'on' : ''}`} aria-pressed={micAll} onClick={() => setSel(micAll ? [(seated[0] || onMic[0]).uid] : onMic.map((p) => p.uid))}>
                <span className="gp-av gp-av-ic">🎙</span><small>كل المايك ({ar(onMic.length)})</small>
              </button>
            )}
            {people.map((p) => <Who key={p.uid} p={p} star={isStar(p.uid)} check={groups} on={picked.includes(p.uid)} onPick={() => tap(p.uid)} />)}
          </div>
        )}
        {/* التابات */}
        <div className="gp-tabs" role="tablist">
          {tabs.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}
        </div>
        <div className="gp-body">
          {tab === 'couple' ? (
            <CoupleGiftPick room={room} to={target && target !== user?.uid ? target : ''} toName={people.find((p) => p.uid === target)?.name || ''} wallet={wallet} admin={admin} showToast={showToast} Coin={Coin} onSent={onClose} />
          ) : (
            <>
            {!GIFTS.length && <p className="gp-soon">🎁 هدايا جديدة جاية قريب ✨</p>}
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
        {/* الشريط الثابت: سطر واحد — الرصيد · إعادة الشحن · (🎭) · [العدد ⌃ | إرسال] */}
        {tab !== 'couple' && tab !== 'celeb' && picked.length > 1 && g && (
          <p className="gp-multi">🎁 لـ <b>{toName}</b> · الإجمالي <Coin size="sm" /> {fmtCoins(total)}</p>
        )}
        {/* 🎁 مستلم واحد: اسمه باين قدام زرار الإرسال (كان tooltip بس ومش بيبان على الموبايل) */}
        {tab !== 'couple' && tab !== 'celeb' && picked.length === 1 && g && (
          <p className="gp-multi">🎁 لـ <b>{picked[0] === user?.uid ? 'نفسك (مابتعملش ماس)' : toName}</b></p>
        )}
        {tab !== 'couple' && tab !== 'celeb' && (
          <div className="gp-bar2">
            <span className="gp-bal2" title={wallet?.lucky > 0 ? `🍀 ${fmtCoins(wallet.lucky)} كوينز حظ` : undefined}>{admin ? '👑 ببلاش' : <><Coin size="sm" /> {fmtCoins(balance)}</>}</span>
            {!admin && <button type="button" className="gp-top2" onClick={() => setTopup(true)}>إعادة الشحن</button>}
            {anon && <button type="button" className={`gp-anon2 ${isAnon ? 'on' : ''}`} aria-pressed={isAnon} title="ابعتها سرية" onClick={() => setAnon((x) => !x)}>🎭</button>}
            <div className="gp-sendbox">
              {typing ? (
                <form className="gp-cnt gp-cnt-in" onSubmit={(e) => { e.preventDefault(); const v = parseInt(nDraft, 10); if (v >= 1 && v <= 999) { setN(v); setTyping(false) } else showToast('اكتب عدد من 1 لـ 999') }}>
                  <input type="number" inputMode="numeric" min="1" max="999" autoFocus placeholder="العدد" value={nDraft} onChange={(e) => setNDraft(e.target.value.replace(/\D/g, '').slice(0, 3))} onBlur={() => setTyping(false)} />
                </form>
              ) : (
                <button type="button" className="gp-cnt" aria-haspopup="listbox" aria-expanded={menu} aria-label="العدد" onClick={() => setMenu((x) => !x)}>{ar(n)}<i aria-hidden="true">{menu ? '⌄' : '⌃'}</i></button>
              )}
              <button type="button" className="gp-send2" disabled={busy || !targets.length || !g} onClick={send} title={toName ? `لـ ${toName}${total ? ` · ${fmtCoins(total)}` : ''}` : ''}>{busy ? '...' : 'إرسال'}</button>
              {menu && (
                <ul className="gp-cnt-menu" role="listbox" aria-label="العدد">
                  {GIFT_COMBOS.map((c) => <li key={c}><button type="button" role="option" aria-selected={n === c} className={n === c ? 'on' : ''} onClick={() => { setN(c); setMenu(false) }}>{ar(c)}</button></li>)}
                  <li><button type="button" onClick={() => { setNDraft(''); setTyping(true); setMenu(false) }}>✏️</button></li>
                </ul>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
    {topup && user && <div className="gp-topup"><WalletSheet uid={user.uid} wallet={wallet} admin={admin} onClose={() => setTopup(false)} showToast={showToast} start="wallet" /></div>}
    </>
  )
}
