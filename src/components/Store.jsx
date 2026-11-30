// 🏪 المتجر: 🆔 الأرقام المميزة (والإطارات والحقيبة بعدين)
import { useState } from 'react'
import { useAuth } from '../auth.jsx'
import { checkId, buyId, ID_TIERS } from '../memberid.js'
import { fmtCoins } from './Coins.jsx'

export function IdShop({ wallet, admin, showToast, Coin }) {
  const { profile } = useAuth()
  const [n, setN] = useState('')
  const [res, setRes] = useState(null) // { ok, price, kind, why }
  const [busy, setBusy] = useState(false)
  async function check(v = n) {
    if (!/^[1-9][0-9]{2,6}$/.test(v)) return setRes({ ok: false, why: 'اكتب رقم من ٣ لـ ٧ أرقام ومايبدأش بصفر' })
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
