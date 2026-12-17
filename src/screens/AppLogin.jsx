// 🔑 الدخول بجوجل لتطبيق أندرويد
// جوجل بيمنع الدخول من جوه تطبيقات الـ WebView، فالتطبيق بيفتح الصفحة دي في متصفح الموبايل،
// العضو يدخل بجوجل هنا، وبعدين نرجّع «تذكرة الدخول» للتطبيق (لتطبيقنا بالاسم بس) والتطبيق يدخل بيها.
// الدخول هنا في نسخة منفصلة من Firebase ومش بيتحفظ، فحساب المتصفح نفسه مايتأثرش.
import { useEffect, useState } from 'react'
import { initializeApp, getApps } from 'firebase/app'
import {
  initializeAuth, browserSessionPersistence, browserPopupRedirectResolver,
  GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, signOut,
} from 'firebase/auth'
import { firebaseConfig } from '../firebase-config.js'

const PKG = 'com.kemet.chat'
const KEY = 'kemet-app-login-state'

let authInstance = null
function getAuthOnce() {
  if (authInstance) return authInstance
  const app = getApps().find((a) => a.name === 'app-login') || initializeApp(firebaseConfig, 'app-login')
  authInstance = initializeAuth(app, { persistence: browserSessionPersistence, popupRedirectResolver: browserPopupRedirectResolver })
  authInstance.languageCode = 'ar'
  return authInstance
}

// الـ state جاي من التطبيق: حروف وأرقام بس
const cleanState = (s) => (/^[a-f0-9]{16,64}$/i.test(s || '') ? s : '')

function readState() {
  const q = new URLSearchParams((location.hash.split('?')[1] || ''))
  const s = cleanState(q.get('state'))
  try {
    if (s) sessionStorage.setItem(KEY, s)
    return s || cleanState(sessionStorage.getItem(KEY))
  } catch { return s }
}

export function appIntent(state, idToken, accessToken) {
  const enc = encodeURIComponent
  return `intent://google#Intent;scheme=kemetauth;package=${PKG};S.state=${enc(state)};S.idt=${enc(idToken)}${accessToken ? `;S.at=${enc(accessToken)}` : ''};end`
}

export default function AppLogin() {
  const [state] = useState(readState)
  const [phase, setPhase] = useState('check') // check | ready | going | back | error
  const [link, setLink] = useState('')
  const [err, setErr] = useState('')

  useEffect(() => {
    if (!state) { setPhase('error'); setErr('افتح الصفحة دي من تطبيق شات كيمت'); return }
    const auth = getAuthOnce()
    getRedirectResult(auth).then((r) => (r ? finish(r) : setPhase('ready')))
      .catch((e) => fail(e))
  }, [state]) // eslint-disable-line react-hooks/exhaustive-deps

  function finish(r) {
    const cred = GoogleAuthProvider.credentialFromResult(r)
    if (!cred?.idToken) { setPhase('error'); setErr('جوجل مارجّعش بيانات الدخول، جرّب تاني'); return }
    const href = appIntent(state, cred.idToken, cred.accessToken)
    signOut(getAuthOnce()).catch(() => {})
    try { sessionStorage.removeItem(KEY) } catch { /* مش مهم */ }
    setLink(href)
    setPhase('back')
    location.href = href
  }
  function fail(e) {
    setPhase('error')
    setErr('حصلت مشكلة في الدخول' + (e?.code ? ` (${String(e.code).replace('auth/', '')})` : ''))
  }

  // لينك التجربة: نافذة جوجل (الدخول هناك على دومين تاني)، ولو اتمنعت نروح لجوجل في نفس الصفحة
  function go() {
    setPhase('going')
    const p = new GoogleAuthProvider()
    p.setCustomParameters({ prompt: 'select_account' })
    const auth = getAuthOnce()
    // على الموقع الرسمي: نروح لجوجل في نفس الصفحة ونرجع (متصفح سامسونج بيفتح النافذة في تاب منفصل فجوجل مابيعرفش يرجّع النتيجة)
    if (location.hostname === 'chatkemet.pages.dev') { signInWithRedirect(auth, p).catch(fail); return }
    signInWithPopup(auth, p).then(finish).catch((e) => {
      const c = e?.code || ''
      if (c.includes('popup-blocked') || c.includes('operation-not-supported')) {
        signInWithRedirect(auth, p).catch(fail)
      } else if (c.includes('popup-closed') || c.includes('cancelled-popup')) setPhase('ready')
      else fail(e)
    })
  }

  return (
    <div dir="rtl" style={{ minHeight: '100vh', background: '#0d0b12', color: '#f1e3cc', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 18, padding: 24, textAlign: 'center', fontFamily: 'inherit' }}>
      <div style={{ fontSize: 54 }}>𓂀</div>
      <h2 style={{ margin: 0 }}>الدخول لتطبيق شات كيمت</h2>
      {phase === 'check' && <p>لحظة...</p>}
      {(phase === 'ready' || phase === 'going') && (
        <>
          <p style={{ margin: 0, opacity: 0.85 }}>ادخل بحساب جوجل وهترجع للتطبيق على طول</p>
          <button type="button" onClick={go} disabled={phase === 'going'} style={btn}>{phase === 'going' ? 'بنفتح جوجل...' : 'ادخل بجوجل'}</button>
        </>
      )}
      {phase === 'back' && (
        <>
          <p style={{ margin: 0 }}>✅ تمام! ارجع للتطبيق</p>
          <a href={link} style={btn}>ارجع لشات كيمت</a>
        </>
      )}
      {phase === 'error' && (
        <>
          <p style={{ margin: 0, color: '#ff9b8a' }}>{err}</p>
          {state && <button type="button" onClick={go} style={btn}>جرّب تاني</button>}
        </>
      )}
    </div>
  )
}

const btn = { background: '#c9a45c', color: '#1a1208', border: 0, padding: '14px 34px', borderRadius: 28, fontWeight: 'bold', fontSize: 17, textDecoration: 'none', cursor: 'pointer' }
