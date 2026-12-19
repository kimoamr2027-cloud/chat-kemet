// سجل أخطاء صغير: أي غلط بيحصل عند الأعضاء بيتسجّل علشان نعرف نصلّحه
// (من غير أي رسايل أو بيانات شخصية، بس مكان الغلط ونوعه)
import { addDoc, collection, serverTimestamp } from 'firebase/firestore'
import { db, auth } from './firebase.js'
import { pb } from './pb/client.js'

const IS_PB = import.meta.env.VITE_BACKEND === 'pb'

let count = 0
const recent = new Map()
function flush(key) {
  const item = recent.get(key)
  if (!item) return
  clearTimeout(item.timer)
  recent.delete(key)
  if (item.repeats && auth.currentUser?.uid === item.uid) {
    writeDiag(item.where, item.msg, ('تكرار إضافي ×' + item.repeats + ' · ' + item.info).slice(0, 300))
  }
}
window.addEventListener('pagehide', () => recent.forEach((_, key) => flush(key)))
const VER = (document.querySelector('script[type="module"][src*="assets/index-"]')?.src || '').split('/').pop().slice(0, 30)

export function logDiag(where, err, extra) {
  try {
    if (!auth.currentUser || count >= 25) return
    const msg = `${err?.code || ''} ${err?.message || err || ''}`.trim().slice(0, 300)
    const info = extra === undefined ? '' : (typeof extra === 'string' ? extra : JSON.stringify(extra)).slice(0, 300)
    const uid = auth.currentUser.uid
    const key = JSON.stringify([uid, where, msg, info])
    const item = recent.get(key)
    if (item) { item.repeats++; return }
    recent.set(key, { uid, where, msg, info, repeats: 0, timer: setTimeout(() => flush(key), 30000) })
    writeDiag(where, msg, info)
  } catch {}
}

function writeDiag(where, msg, info) {
  try {
    if (count >= 25) return
    count++
    // نسخة سيرفرنا: بيتسجّل على السيرفر (الأدمن بيشوفه في «سجل الأخطاء»)
    if (IS_PB) {
      if (!pb.authStore.isValid) return
      pb.collection('diag').create({ where: String(where).slice(0, 60), msg, info, ua: navigator.userAgent.slice(0, 200), ver: VER }, { requestKey: null }).catch(() => {})
      return
    }
    addDoc(collection(db, 'diag'), {
      uid: auth.currentUser.uid, where: String(where).slice(0, 60), msg, info,
      ua: navigator.userAgent.slice(0, 200), ver: VER, at: serverTimestamp(),
    }).catch(() => {})
  } catch {}
}

// ملخص حالة ترابيزة لودو (من غير بيانات شخصية)
export const ludoInfo = (t, seat) => t && ({ st: t.status, turn: t.turn, ph: t.phase, seat, n: t.seats?.length, pend: t.pending, last: t.last })

if (typeof window !== 'undefined') {
  window.addEventListener('error', (e) => logDiag('window.error', e.error || e.message, `${e.filename || ''}:${e.lineno || ''}`))
  window.addEventListener('unhandledrejection', (e) => {
    const err = e.reason
    const screen = location.hash.replace(/^#\/?/, '').split(/[/?]/, 1)[0] || 'home'
    logDiag('promise', err, { screen, type: err?.name, status: err?.status })
  })
}
