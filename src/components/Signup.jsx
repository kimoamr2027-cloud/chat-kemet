// تسجيل الزائر: شيت بيظهر لما يدوس على حاجة للمسجّلين بس (الغرفة الصوتية، الشحن...) أو من رسالة الترحيب
import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Sheet } from './ui.jsx'
import { Google } from './Icons.jsx'
import { useAuth, isGuest, guestToGoogle, guestToEmail, guestToUsername, signupErrorText, passwordErrorText, USERNAME_RE, normalizeUsername } from '../auth.jsx'
import { logDiag } from '../diag.js'
import { fmtC } from '../cu.js'

export function useIsGuest() {
  const { user, profile } = useAuth()
  return isGuest(user, profile)
}

export function SignupSheet({ onClose, title = 'سجّل حسابك ببلاش', why = `وخد ${fmtC(200)} كوين كمان، وتدخل الغرفة الصوتية، ومحدش ياخد اسمك`, icon = '👑', showToast }) {
  const [mode, setMode] = useState(null)
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const done = () => { showToast?.('🎉 اتسجّلت! حسابك واسمك زي ما هم'); onClose?.() }
  async function google() {
    setErr(''); setBusy(true)
    try { await guestToGoogle(); done() } catch (e) { if (e?.code !== 'auth/popup-closed-by-user') { logDiag('signup.google', e); setErr(signupErrorText(e)) } }
    setBusy(false)
  }
  async function byUser(e) {
    e.preventDefault(); setErr('')
    const u = normalizeUsername(email)
    if (!USERNAME_RE.test(u)) return setErr('اسم المستخدم: من 3 لـ 20 حرف إنجليزي صغير أو رقم (ممكن . أو _)')
    if (pw.length < 6) return setErr('الباسورد لازم 6 حروف أو أرقام على الأقل')
    setBusy(true)
    try { await guestToUsername(u, pw); done() } catch (e2) { logDiag('signup.user', e2); setErr(passwordErrorText(e2)) }
    setBusy(false)
  }
  async function byEmail(e) {
    e.preventDefault(); setErr('')
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setErr('اكتب الإيميل صح')
    if (pw.length < 6) return setErr('الباسورد لازم 6 حروف أو أرقام على الأقل')
    setBusy(true)
    try { await guestToEmail(email, pw); done() } catch (e2) { logDiag('signup.email', e2); setErr(signupErrorText(e2)) }
    setBusy(false)
  }
  return (
    <Sheet onClose={onClose}>
      <span className="grabber" aria-hidden="true" />
      <div className="su">
        <div className="su-ic">{icon}</div>
        <h2 className="sheet-title">{title}</h2>
        <p className="su-why">{why}</p>
        {mode === 'user' ? (
          <form className="su-form" onSubmit={byUser}>
            <input className="input" type="text" dir="ltr" placeholder="اسم المستخدم (مثلًا kimo2026)" maxLength={20} autoCapitalize="none" autoCorrect="off" spellCheck="false" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value.toLowerCase().replace(/\s/g, ''))} />
            <input className="input" type="password" dir="ltr" placeholder="الباسورد (6 على الأقل)" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
            {err && <p className="error">{err}</p>}
            <button type="submit" className="btn-primary su-main" disabled={busy}>{busy ? 'لحظة...' : 'سجّل'}</button>
            <small className="su-note">📌 احفظهم — هتدخل بيهم من أي موبايل</small>
            <button type="button" className="su-back" onClick={() => { setMode(null); setErr('') }}>رجوع</button>
          </form>
        ) : mode === 'email' ? (
          <form className="su-form" onSubmit={byEmail}>
            <input className="input" type="email" dir="ltr" placeholder="الإيميل" autoCapitalize="none" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            <input className="input" type="password" dir="ltr" placeholder="الباسورد (6 على الأقل)" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
            {err && <p className="error">{err}</p>}
            <button type="submit" className="btn-primary su-main" disabled={busy}>{busy ? 'لحظة...' : 'سجّل'}</button>
            <button type="button" className="su-back" onClick={() => { setMode(null); setErr('') }}>رجوع</button>
          </form>
        ) : (
          <>
            <button type="button" className="btn-primary su-main" onClick={() => { setMode('user'); setEmail(''); setErr('') }}>📝 سجّل باسم مستخدم وباسورد</button>
            <button type="button" className="btn-outline" disabled={busy} onClick={google}><Google />{busy ? 'لحظة...' : 'أو سجّل بجوجل'}</button>
            {err && <p className="error">{err}</p>}
          </>
        )}
        <small className="su-note">اسمك ورسايلك هيفضلوا زي ما هم</small>
      </div>
    </Sheet>
  )
}

// بدل الصفحة كلها (الألعاب مثلًا) للزائر
export function GuestWall({ icon, title, why }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="guest-wall">
      <div className="su-ic">{icon}</div>
      <h2>{title}</h2>
      <p>{why}</p>
      <button type="button" className="btn-primary" onClick={() => setOpen(true)}>سجّل ببلاش</button>
      {open && <SignupSheet onClose={() => setOpen(false)} icon={icon} title={title} why={why} />}
    </div>
  )
}

// زراير التسجيل جوه رسالة الترحيب (بتختفي لو اتسجّل خلاص)
export function SignupButtons() {
  const guest = useIsGuest()
  const [open, setOpen] = useState(false)
  if (!guest) return <span className="su-done">✅ انت مسجّل خلاص</span>
  return (
    <span className="su-btns" onClick={(e) => e.stopPropagation()}>
      <span role="button" tabIndex={0} className="su-btn su-btn-main" onClick={() => setOpen(true)}>سجّل بجوجل أو بالإيميل</span>
      {open && createPortal(<SignupSheet onClose={() => setOpen(false)} />, document.body)}
    </span>
  )
}
