// شحن الكوينز: العضو بيختار الباقة وطريقة الدفع (محافظ + إنستاباي) ولنفسه أو لصاحبه، والأدمن بيراجع
// الأسعار والباقات ثابتة على السيرفر (topup.pb.js) — الواجهة دي مابتغيّرش فيها حاجة
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { PACKS, bonusOf, usdOf, getPay, sendTopup, adminTopups, decideTopup, useMyTopups, getEarnings, payAdmin, savePay, whoIs, orderNo } from '../topup.js'
import { compressImage } from '../media.js'
import { pb } from '../pb/client.js'
import { ar } from '../utils.js'
import { fmtWhen } from '../rooms.js'
import { cv, inC } from '../cu.js'
import { vipInfo } from '../vip.js'

const fmt = (n) => Number(n || 0).toLocaleString('ar-EG-u-nu-latn') // جنيهات وأعداد
const fmtK = (n) => fmt(cv(n)) // كوينز: داخلي ← عرض (cu.js)
const STATUS = { pending: ['⏳', 'بيتراجع'], approved: ['✅', 'الكوينز نزلت'], rejected: ['❌', 'اترفض'] }
const MNAME = { vodafone: 'فودافون كاش', etisalat: 'اتصالات كاش', orange: 'أورنج كاش', we: 'وي باي', instapay: 'إنستاباي' }
const METHOD_COLOR = { vodafone: '#e60000', etisalat: '#3fa535', orange: '#ff7900', we: '#5b2c91', instapay: '#3b2a8f' }
const LATE = 30 * 60000 // بعد نص ساعة الطلب بيبان متأخر
const ageMs = (s) => { try { return Date.now() - new Date(String(s).replace(' ', 'T')).getTime() } catch { return 0 } }
const toDigits = (s) => String(s || '').replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))

// مراحل الطلب: اتبعت ← بيتراجع ← نزلت (أو اترفض)
function Timeline({ status }) {
  const steps = status === 'rejected' ? [['اتبعت', 1], ['اتراجع', 1], ['اترفض', 1]] : [['اتبعت', 1], ['بيتراجع', 1], ['نزلت الكوينز', status === 'approved']]
  return (
    <ol className={`tp-tl tp-tl-${status}`} aria-label="مراحل الطلب">
      {steps.map(([t, on], i) => <li key={i} className={on ? 'on' : ''}><i aria-hidden="true" />{t}</li>)}
    </ol>
  )
}
const when = (s) => { try { return fmtWhen(new Date(String(s).replace(' ', 'T'))) } catch { return '' } }

// ===== وكيل الشحن: بيحوّل من رصيده المشحون لأعضاء برقم العضو =====
function SellerCard({ Coin, showToast }) {
  const [d, setD] = useState(null)
  const [to, setTo] = useState('')
  const [coins, setCoins] = useState('')
  const [busy, setBusy] = useState(false)
  const load = () => pb.send('/api/kemet/seller/me', { method: 'GET' }).then((x) => setD(x.seller)).catch(() => setD(null))
  useEffect(() => { load() }, [])
  if (!d) return null
  const c = inC(coins) // العضو بيكتب بوحدة العرض
  const send = async () => {
    if (!to.trim()) return showToast('اكتب رقم العضو')
    if (c < 100) return showToast(`أقل تحويل ${fmtK(100)} كوين`)
    if (!window.confirm(`تحويل ${fmtK(c)} كوين للعضو رقم ${to}؟ التحويل مابيرجعش.`)) return
    setBusy(true)
    try { const r = await pb.send('/api/kemet/seller/send', { method: 'POST', body: { to: to.trim(), coins: c } }); showToast(`✅ اتحوّل ${fmtK(r.coins)} كوين لـ ${r.to.name}`); setCoins(''); load() } catch (e) { showToast(e?.response?.message || 'حصلت مشكلة') }
    setBusy(false)
  }
  return (
    <div className="tp-seller">
      <b>🏪 وكيل شحن {d.pct > 0 && <span className="tp-tag">خصم {ar(d.pct)}% على شحنك</span>}</b>
      <span className="tp-sub">رصيدك المشحون: <Coin size="sm" /> {fmtK(d.paid)} (ده اللي تقدر تحوّله)</span>
      <input className="input" inputMode="numeric" dir="ltr" placeholder="رقم العضو" value={to} onChange={(e) => setTo(e.target.value)} />
      <input className="input" inputMode="numeric" dir="ltr" placeholder="عدد الكوينز" value={coins} onChange={(e) => setCoins(e.target.value)} />
      <button type="button" className="btn-primary" disabled={busy || c < 100 || c > d.paid} onClick={send}>{busy ? 'لحظة...' : 'حوّل للعضو'}</button>
      {d.recent.length > 0 && <div className="tp-mine">{d.recent.map((r, i) => (
        <div key={i} className="tp-row tp-approved"><span>➡️</span><span className="tp-row-b"><b>{fmtK(r.coins)} كوين</b><small>{r.note} · {when(r.created)}</small></span></div>
      ))}</div>}
    </div>
  )
}

// ===== العضو =====
export function TopupPanel({ uid, Coin, showToast }) {
  const [pay, setPay] = useState(null)
  const [pick, setPick] = useState(2)
  const [step, setStep] = useState('pick')
  const [method, setMethod] = useState('')
  const [forOther, setForOther] = useState(false)
  const [toQ, setToQ] = useState('')
  const [toWho, setToWho] = useState(null)
  const [sender, setSender] = useState('')
  const [proof, setProof] = useState(null)
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(null)
  const [open, setOpen] = useState('')
  const [cur, setCur] = useState('egp') // جنيه أو دولار
  const fileRef = useRef(null)
  const mine = useMyTopups(uid)
  // 💵 لو الدولار شغال: الشحن بيفتح على الدولار الأول (وبعده الجنيه)
  useEffect(() => { getPay().then((p) => {
    setPay(p); setMethod((m) => m || p.methods?.[0]?.k || '')
    if (p.usd > 0) { setCur('usd'); setPick((i) => (usdOf(PACKS[i][0], p.usd) ? i : Math.max(0, PACKS.findIndex((x) => usdOf(x[0], p.usd))))) }
  }).catch(() => setPay({ methods: [] })) }, [])
  const [egp, coins] = PACKS[pick]
  const usd = (e) => usdOf(e, pay?.usd)
  const VIP6 = vipInfo(6)?.price || 12000 // أول باقة تكفي VIP6
  const m = pay?.methods?.find((x) => x.k === method)
  const ipa = method === 'instapay'

  async function onFile(ev) {
    const f = ev.target.files?.[0]
    ev.target.value = ''
    if (!f) return
    try { setProof((await compressImage(f, 1100, 440000)).dataUrl) } catch { showToast('الصورة دي مش نافعة، جرب صورة تانية') }
  }
  async function findFriend() {
    const q = toDigits(toQ).trim()
    if (!q) return showToast('اكتب رقم ID صاحبك')
    try { setToWho(await whoIs(q)) } catch (e) { setToWho(null); showToast(e?.response?.message || 'مفيش عضو بالرقم ده') }
  }
  async function submit() {
    if (forOther && !toWho) return showToast('اكتب رقم صاحبك ودوس «دوّر»، أو اقفل «لحد تاني»')
    const s = toDigits(sender).trim()
    if (!ipa && !/^01[0125]\d{8}$/.test(s.replace(/\D/g, ''))) return showToast('اكتب الرقم اللي حوّلت منه صح (11 رقم)')
    if (ipa && s.length < 2) return showToast('اكتب رقمك أو اسمك على إنستاباي')
    if (!proof) return showToast('ارفع صورة رسالة التحويل')
    setBusy(true)
    try {
      const r = await sendTopup(pick, ipa ? s : s.replace(/\D/g, ''), proof, method, forOther && toWho ? String(toWho.num || toWho.uid) : '')
      setSent({ id: r.id, egp, coins, method, forName: forOther && toWho ? toWho.name : '' })
      setStep('sent'); setSender(''); setProof(null)
    } catch (e) { showToast(e?.response?.message || 'مقدرناش نبعت الطلب، جرب تاني') }
    setBusy(false)
  }
  function copy(v) {
    navigator.clipboard?.writeText(v).then(() => showToast('اتنسخ 📋')).catch(() => {})
  }
  const support = pay?.support
  const Support = () => support ? <Link className="tp-help" to={`/dm/${support.uid}`}>💬 كلّم الدعم</Link> : null

  if (pay === null) return <p className="game-hint">بيحمّل...</p>
  if (pay.off) return <><SellerCard Coin={Coin} showToast={showToast} /><p className="game-hint tp-off">⏸ الشحن متوقف مؤقتاً — جرّب كمان شوية 🙏</p></>
  if (!pay.methods?.length) return <><SellerCard Coin={Coin} showToast={showToast} /><p className="game-hint">الشحن مش متاح دلوقتي — استنى الأدمن يفعّله 🙏</p></>
  return (
    <div className="tp">
      <SellerCard Coin={Coin} showToast={showToast} />
      {step === 'sent' && sent ? (
        <div className="tp-done">
          <b>⏳ الطلب اتبعت!</b>
          <span>{sent.forName ? `الكوينز هتنزل لـ ${sent.forName} أول ما الأدمن يتأكد.` : 'الكوينز هتنزلك أول ما الأدمن يتأكد، ويجيلك إشعار.'}</span>
          <button type="button" className="btn-outline" onClick={() => setStep('pick')}>اشحن تاني</button>
        </div>
      ) : (
        <>
          {pay.usd > 0 && (
            <div className="tp-cur" role="radiogroup" aria-label="العملة">
              {[['usd', 'دولار'], ['egp', 'جنيه مصري']].map(([k, t]) => (
                <button key={k} type="button" role="radio" aria-checked={cur === k} className={cur === k ? 'on' : ''} onClick={() => { setCur(k); if (k === 'usd' && !usd(PACKS[pick][0])) setPick(PACKS.findIndex((x) => usd(x[0]))) }}>{t}</button>
              ))}
            </div>
          )}
          {pay.first && cur === 'egp' && (
            <div className="tp-first" role="note">
              <b>🎁 عرض أول شحنة</b>
              <span>اشحن لنفسك لأول مرة وخد <b>+{ar(pay.first.pct)}%</b> كوينز هدية (لحد {fmtK(pay.first.max)} كوين).</span>
            </div>
          )}
          <div className="tp-packs">
            {PACKS.map((p, i) => (
              (cur === 'egp' || usd(p[0])) ? <button key={i} type="button" className={`tp-pk ${pick === i ? 'on' : ''} ${i === PACKS.length - 1 ? 'wide' : ''}`} onClick={() => setPick(i)}>
                {i === 2 && <span className="tp-tag">الأكتر طلبًا</span>}
                {p[1] >= VIP6 && (PACKS[i - 1]?.[1] || 0) < VIP6 && <span className="tp-tag tp-tag-red">👑 تكفي VIP6 التنين الأحمر</span>}
                {i === PACKS.length - 1 && <span className="tp-tag tp-tag-red">💎 أكبر باقة</span>}
                <span className="tp-c"><Coin size="sm" />{fmtK(p[1])}</span>
                <span className="tp-bonus">{pay.first && cur === 'egp' ? `🎁 +${fmtK(Math.min(Math.floor((p[1] * pay.first.pct) / 100), pay.first.max))} أول شحنة` : bonusOf(p) ? `+${fmtK(bonusOf(p))} هدية` : ' '}</span>
                <span className="tp-egp">{cur === 'usd' ? <bdi dir="ltr">${usd(p[0])}</bdi> : `${ar(p[0])} جنيه`}</span>
              </button> : null
            ))}
          </div>
          {cur === 'usd' ? (
            <div className="tp-usd">
              <span>💵 للشحن بالدولار من برّه مصر كلّم الدعم وقوله الباقة ورقم ID بتاعك.</span>
              <Support />
            </div>
          ) : <>
          {pay.methods.length > 1 && (
            <div className="tp-methods" role="radiogroup" aria-label="طريقة الدفع">
              {pay.methods.map((x) => (
                <button key={x.k} type="button" role="radio" aria-checked={method === x.k} className={`tp-m ${method === x.k ? 'on' : ''}`} style={{ '--mc': x.color }} onClick={() => { setMethod(x.k); setSender('') }}>
                  <i aria-hidden="true" />{x.name}
                </button>
              ))}
            </div>
          )}
          {m && (
            <>
              <span className="tp-label">حوّل <b>{ar(egp)} جنيه</b> بـ{m.name} على:</span>
              <button type="button" className="tp-vf" style={{ '--mc': m.color }} onClick={() => copy(m.to)}><span>{m.to}</span><i>نسخ</i></button>
              <input className="input tp-inp" inputMode={ipa ? 'text' : 'numeric'} dir="ltr" maxLength={ipa ? 40 : 14} placeholder={ipa ? 'رقمك أو اسمك على إنستاباي' : 'رقمك اللي حوّلت منه'} value={sender} onChange={(e) => setSender(e.target.value)} />
              <input ref={fileRef} type="file" accept="image/*" className="file-hidden" onChange={onFile} />
              <button type="button" className={`tp-up ${proof ? 'ok' : ''}`} onClick={() => fileRef.current?.click()}>
                {proof ? <><img src={proof} alt="" /> صورة التحويل ✔</> : '📷 صورة رسالة التحويل'}
              </button>
              {!forOther ? (
                <button type="button" className="tp-back" onClick={() => setForOther(true)}>🎁 اشحن لحد تاني؟</button>
              ) : (
                <div className="tp-friend">
                  <span className="tpa-edit">
                    <input className="input" inputMode="numeric" dir="ltr" placeholder="رقم ID صاحبك" value={toQ} onChange={(e) => { setToQ(e.target.value); setToWho(null) }} />
                    <button type="button" className="btn-outline" onClick={findFriend}>دوّر</button>
                    <button type="button" className="btn-outline" aria-label="إلغاء" onClick={() => { setForOther(false); setToQ(''); setToWho(null) }}>✕</button>
                  </span>
                  {toWho && <span className="tp-who">✔ الكوينز هتنزل لـ <b>{toWho.name}</b></span>}
                </div>
              )}
              <button type="button" className="btn-primary tp-send" disabled={busy} onClick={submit}>{busy ? 'لحظة...' : `ابعت الطلب — ${fmtK(coins)} كوين`}</button>
            </>
          )}
          </>}
        </>
      )}
      {mine?.length > 0 && (
        <div className="tp-mine">
          <p className="tp-sub">طلباتك</p>
          {mine.map((r) => {
            const late = r.status === 'pending' && ageMs(r.created) > LATE
            return (
              <div key={r.id} className={`tp-row tp-${r.status} tp-row-col`}>
                <button type="button" className="tp-row-h" aria-expanded={open === r.id} onClick={() => setOpen(open === r.id ? '' : r.id)}>
                  <span>{STATUS[r.status]?.[0]}</span>
                  <span className="tp-row-b"><b>{ar(r.egp)} جنيه — {late ? 'متأخر شوية ⏰' : STATUS[r.status]?.[1]}</b></span>
                  <small className="tp-chev">{when(r.created)}</small>
                </button>
                {open === r.id && (
                  <div className="tp-rcpt">
                    <Timeline status={r.status} />
                    <dl>
                      <div><dt>رقم الطلب</dt><dd dir="ltr">{orderNo(r.id)}</dd></div>
                      <div><dt>المبلغ</dt><dd>{ar(r.egp)} جنيه</dd></div>
                      <div><dt>الكوينز</dt><dd>{fmtK(r.coins)}</dd></div>
                      <div><dt>طريقة الدفع</dt><dd>{MNAME[r.method || 'vodafone']}</dd></div>
                      {r.forName && <div><dt>لـ</dt><dd>{r.forName}</dd></div>}
                      <div><dt>الوقت</dt><dd>{when(r.created)}</dd></div>
                      {r.note && <div><dt>ملاحظة</dt><dd>{r.note}</dd></div>}
                    </dl>
                    {(late || r.status === 'rejected') && <Support />}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

// ===== الأدمن =====
// أرقام الاستلام لكل طريقة دفع + عضو الدعم (للأدمن بس)
function PayMethodsAdmin({ showToast }) {
  const [d, setD] = useState(null)
  const [f, setF] = useState({})
  const [sup, setSup] = useState('')
  const [usd, setUsd] = useState('')
  const [fp, setFp] = useState(0)
  const [fm, setFm] = useState(2500)
  const [edit, setEdit] = useState(false)
  const [busy, setBusy] = useState(false)
  const load = () => payAdmin().then((x) => { setD(x); setF(Object.fromEntries(x.methods.map((m) => [m.k, m.to]))); setSup(x.support?.num ? String(x.support.num) : ''); setUsd(String(x.usd || '')); setFp(x.firstPct || 0); setFm(x.firstMax || 2500); if (!x.methods.some((m) => m.to)) setEdit(true) }).catch(() => setD(false))
  useEffect(() => { load() }, [])
  async function save() {
    setBusy(true)
    try { await savePay({ methods: f, support: sup, usd, firstPct: fp, firstMax: fm }); showToast('اتحفظ ✅'); setEdit(false); await load() } catch (e) { showToast(e?.response?.message || 'حصلت مشكلة') }
    setBusy(false)
  }
  if (d === null) return <p className="game-hint">بيحمّل...</p>
  if (!d) return null
  const on = d.methods.filter((m) => m.to)
  return (
    <div className="tpa-num">
      <span className="tpa-row"><b>💳 طرق الدفع</b>{!edit && <button type="button" className="pill-btn" onClick={() => setEdit(true)}>✏️ تعديل</button>}</span>
      {!edit && (on.length ? (
        <div className="tpa-methods">{on.map((m) => <span key={m.k} className="tp-m on" style={{ '--mc': m.color }}><i aria-hidden="true" />{m.name}: <bdi dir="ltr">{m.to}</bdi></span>)}</div>
      ) : <span className="game-hint">مفيش ولا طريقة — الشحن مقفول للأعضاء</span>)}
      {!edit && <small className="tp-sub">الدعم: {d.support ? `${d.support.name} (ID ${d.support.num})` : 'مفيش'}</small>}
      {!edit && <small className="tp-sub">🎁 عرض أول شحنة: {d.firstPct ? `+${d.firstPct}% (لحد ${fmtK(d.firstMax)} كوين)` : 'مقفول'}</small>}
      {!edit && <small className="tp-sub">💵 سعر الدولار: {d.usd} جنيه — باقة ١٠٠٠ جنيه = ${usdOf(1000, d.usd)}</small>}
      {edit && (
        <div className="tpa-form">
          {d.methods.map((m) => (
            <label key={m.k}><span><i className="tpa-dot" style={{ background: m.color }} aria-hidden="true" /> {m.name}</span>
              <input className="input" dir="ltr" inputMode={m.k === 'instapay' ? 'text' : 'numeric'} placeholder={m.k === 'instapay' ? '01xxxxxxxxx أو name@instapay' : '01xxxxxxxxx (فاضي = مقفول)'} value={f[m.k] || ''} onChange={(e) => setF({ ...f, [m.k]: e.target.value })} />
            </label>
          ))}
          <label><span>💬 رقم ID عضو الدعم (فاضي = أول أدمن)</span>
            <input className="input" dir="ltr" inputMode="numeric" value={sup} onChange={(e) => setSup(e.target.value)} /></label>
          <label><span>💵 سعر الدولار بالجنيه (للعرض بس)</span>
            <input className="input" dir="ltr" inputMode="decimal" value={usd} onChange={(e) => setUsd(e.target.value)} /></label>
          <label><span>🎁 عرض أول شحنة (كوينز مجانية على أول شحنة للعضو لنفسه)</span>
            <select className="input" value={fp} onChange={(e) => setFp(Number(e.target.value))}>
              {(d.firstPcts || [0, 20, 50, 100]).map((v) => <option key={v} value={v}>{v ? `+${v}%` : 'مقفول'}</option>)}
            </select></label>
          {fp > 0 && <label><span>الحد الأقصى للهدية</span>
            <select className="input" value={fm} onChange={(e) => setFm(Number(e.target.value))}>
              {(d.firstMaxes || [1250, 2500, 5000]).map((v) => <option key={v} value={v}>{fmtK(v)} كوين (= {ar(v / 50)} جنيه)</option>)}
            </select></label>}
          <span className="tpa-acts">
            <button type="button" className="tpa-ok" disabled={busy} onClick={save}>💾 حفظ</button>
            <button type="button" className="tpa-no" onClick={() => { setEdit(false); load() }}>إلغاء</button>
          </span>
          <small className="tp-sub">اللي تسيبه فاضي مش هيظهر للأعضاء. سعر الدولار بيغيّر الرقم اللي بيظهر بالدولار بس.</small>
        </div>
      )}
    </div>
  )
}

export function TopupAdmin({ showToast }) {
  const [data, setData] = useState(null)
  const [big, setBig] = useState(null)
  const [busy, setBusy] = useState('')
  const [, tick] = useState(0)
  const load = () => adminTopups().then(setData).catch(() => setData({ pending: [], done: [] }))
  useEffect(() => {
    load()
    const t = setInterval(() => { load(); tick((x) => x + 1) }, 20000)
    return () => clearInterval(t)
  }, [])
  async function decide(r, ok, quick) {
    let note = ''
    if (!ok) { note = window.prompt('سبب الرفض (هيوصل للعضو):', 'التحويل ماوصلش') ?? null; if (note === null) return }
    else if (!quick && !window.confirm(`اتأكدت إن ${r.egp} جنيه وصلوك بـ${MNAME[r.method] || ''} من ${r.sender}؟`)) return
    setBusy(r.id)
    try { await decideTopup(r.id, ok, note); showToast(ok ? `✅ اتقبل — نزل ${fmtK(r.coins)} كوين لـ ${r.forName || r.name}` : 'اترفض'); await load() } catch (e) { showToast(e?.response?.message || 'حصلت مشكلة') }
    setBusy('')
  }
  const late = (data?.pending || []).filter((r) => ageMs(r.created) > LATE).length
  return (
    <div className="tpa">
      <PayMethodsAdmin showToast={showToast} />
      <h3 className="tpa-h">طلبات مستنية {data?.pending?.length ? <span className="tpa-badge">{ar(data.pending.length)}</span> : ''}{late > 0 && <span className="tpa-badge tpa-late">⏰ {ar(late)} متأخر</span>}</h3>
      {data?.pending?.length > 0 && <p className="tp-sub">الأقدم الأول. قبل ما توافق: افتح التطبيق اللي اتحوّل عليه واتأكد إن المبلغ وصلك فعلًا.</p>}
      {data === null ? <p className="game-hint">بيحمّل...</p> : data.pending.length === 0 ? <p className="game-hint">مفيش طلبات مستنية 👌</p> : data.pending.map((r) => (
        <div key={r.id} className={`tpa-req ${ageMs(r.created) > LATE ? 'tpa-req-late' : ''}`}>
          <button type="button" className="tpa-shot" onClick={() => setBig(r)}><img src={r.proof} alt="صورة التحويل" /></button>
          <div className="tpa-who">
            <b>{r.name} <small dir="ltr">{orderNo(r.id)}</small></b>
            <span className="tpa-amt">لازم يوصلك <b>{ar(r.egp)} جنيه</b> ← {fmtK(r.coins)} كوين</span>
            <span><span className="tp-m on tp-m-sm" style={{ '--mc': METHOD_COLOR[r.method] }}><i aria-hidden="true" />{MNAME[r.method] || r.method}</span> من <b dir="ltr">{r.sender}</b></span>
            {r.forName && <span>🎁 لـ <b>{r.forName}</b></span>}
            <small>{when(r.created)}{ageMs(r.created) > LATE ? ' · ⏰ متأخر' : ''}</small>
            <div className="tpa-acts">
              <button type="button" className="tpa-ok" disabled={busy === r.id} onClick={() => decide(r, true)}>✅ قبول</button>
              <button type="button" className="tpa-no" disabled={busy === r.id} onClick={() => decide(r, false)}>✖ رفض</button>
            </div>
          </div>
        </div>
      ))}
      {data?.done?.length > 0 && (
        <>
          <h3 className="tpa-h">آخر الطلبات</h3>
          {data.done.map((r) => (
            <div key={r.id} className={`tp-row tp-${r.status}`}>
              <span>{STATUS[r.status]?.[0]}</span>
              <span className="tp-row-b"><b>{r.name}: {ar(r.egp)} جنيه → {fmtK(r.coins)} كوين{r.forName ? ` · 🎁 لـ ${r.forName}` : ''}</b><small><bdi dir="ltr">{orderNo(r.id)}</bdi> · {MNAME[r.method] || ''} من <span dir="ltr">{r.sender}</span>{r.note ? ` — ${r.note}` : ''}</small></span>
            </div>
          ))}
        </>
      )}
      {big && (
        <div className="tpa-big" onClick={() => setBig(null)}>
          <div className="tpa-big-box" onClick={(e) => e.stopPropagation()}>
            <img src={big.proof} alt="صورة التحويل" />
            <p>لازم يوصلك <b>{ar(big.egp)} جنيه</b> بـ{MNAME[big.method]} من <b dir="ltr">{big.sender}</b></p>
            <div className="tpa-acts">
              <button type="button" className="tpa-ok" disabled={busy === big.id} onClick={() => { decide(big, true, true); setBig(null) }}>✅ وصل — قبول</button>
              <button type="button" className="tpa-no" disabled={busy === big.id} onClick={() => { setBig(null); decide(big, false) }}>✖ رفض</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ===== الأدمن: مكسب الشات =====
const SPENT = [['vip', '👑 VIP'], ['gift-sent', '🎁 الهدايا'], ['bubble', '💬 الفقاعات'], ['ring', '💍 الخواتم'], ['fee', '🪑 دخولية الترابيزات']]
export function Earnings() {
  const [d, setD] = useState(null)
  const [pick, setPick] = useState(6)
  useEffect(() => { getEarnings().then(setD).catch(() => setD(false)) }, [])
  if (d === null) return <div className="card earn"><p className="game-hint">بيحسب المكسب...</p></div>
  if (!d) return null
  const max = Math.max(1, ...d.days.map((x) => x.egp))
  const spentTotal = SPENT.reduce((a, [k]) => a + (d.spent[k] || 0), 0)
  const dayName = (at, i) => (i === 6 ? 'النهارده' : i === 5 ? 'أمس' : new Date(at + 12 * 3600000).toLocaleDateString('ar-EG-u-nu-latn', { weekday: 'short', timeZone: 'Africa/Cairo' }))
  return (
    <div className="card earn">
      <span className="row-title">💰 المكسب (من الشحن)</span>
      <div className="earn-grid">
        <div><small>النهارده</small><b>{fmt(d.today.egp)} <i>ج</i></b><span>{ar(d.today.n)} عملية</span></div>
        <div><small>الأسبوع ده</small><b>{fmt(d.week.egp)} <i>ج</i></b><span>{ar(d.week.n)} عملية</span></div>
        <div className="earn-main"><small>الشهر ده</small><b>{fmt(d.month.egp)} <i>ج</i></b><span>{ar(d.month.payers)} عضو شحن</span></div>
        <div><small>من الأول</small><b>{fmt(d.all.egp)} <i>ج</i></b><span>{ar(d.all.payers)} عضو شحن</span></div>
      </div>
      {d.pending.n > 0 && <p className="earn-pend">⏳ فيه {ar(d.pending.n)} طلب شحن مستني موافقتك ({fmt(d.pending.egp)} جنيه) — من تبويب «💳 الشحن»</p>}
      <span className="chart-readout">{dayName(d.days[pick].at, pick)}: <b>{fmt(d.days[pick].egp)}</b> جنيه</span>
      <div className="bars" role="img" aria-label="المكسب آخر 7 أيام">
        {d.days.map((x, i) => (
          <button key={i} type="button" className={`bar-col ${pick === i ? 'bar-on' : ''}`} onClick={() => setPick(i)} onMouseEnter={() => setPick(i)}>
            <span className="bar-track"><span className="bar earn-bar" style={{ height: `${Math.max(x.egp ? 4 : 0, (x.egp / max) * 100)}%` }} /></span>
            <span className="bar-day">{dayName(x.at, i)}</span>
          </button>
        ))}
      </div>
      <span className="row-title earn-sub">الكوينز اتصرفت على إيه الشهر ده</span>
      {spentTotal === 0 ? <p className="game-hint">لسه محدش صرف كوينز الشهر ده</p> : SPENT.map(([k, label]) => (
        <div key={k} className="hbar">
          <span className="hbar-name">{label}</span>
          <span className="hbar-track"><span className="hbar-fill earn-fill" style={{ width: `${((d.spent[k] || 0) / spentTotal) * 100}%` }} /></span>
          <span className="hbar-val">{fmtK(d.spent[k] || 0)}</span>
        </div>
      ))}
      <p className="earn-note">الفلوس بتدخل من الشحن بس ({fmtK(50)} كوين بجنيه). الـ VIP والهدايا هما اللي بيخلّوا الناس تشحن.</p>
    </div>
  )
}
