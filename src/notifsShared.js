// حاجات الإشعارات المشتركة بين Firebase وسيرفر PocketBase
import { ar } from './utils.js'

export function notifTarget(n) {
  if (n.type === 'bcast') return n.msgId && n.msgId[0] === '/' ? n.msgId : '/'
  if (n.type === 'sgift' || n.type === 'cgift') return '/me'
  if (n.type === 'friend' || n.type === 'follow') return `/u/${n.from}`
  if (n.type === 'fparty' || n.type === 'flive') return n.roomId || '/rooms'
  // الدعوات بقت للغرف الصوتية (الغرف الكتابية القديمة اتشالت)
  if (n.type === 'invite' && n.roomId) return `/voice/${n.roomId}`
  if (n.type === 'event') return n.roomId || '/arena?view=events'
  if (n.type === 'plike' || n.type === 'pcomment' || n.type === 'pwin' || n.type === 'pnew') return `/p/${n.msgId}`
  // إشعارات الغرف الكتابية القديمة (اتشالت): بتفتح قايمة الغرف
  return n.type === 'dm' || n.type === 'welcome' ? `/dm/${n.from}` : '/rooms'
}

export function notifAction(n) {
  if (n.type === 'bcast') return `📣 ${n.roomName || 'إشعار جديد'}`
  if (n.type === 'event') return '🔔 فكّرتك بالحدث'
  if (n.type === 'dm') return 'بعتلك رسالة خاصة'
  if (n.type === 'reply') return `رد على رسالتك في ${n.roomName}`
  if (n.type === 'mention') return `ذكر اسمك في ${n.roomName}`
  if (n.type === 'react') return `تفاعل بـ ${n.emoji} على رسالتك في ${n.roomName}`
  if (n.type === 'mod') return `خلّاك مشرف في ${n.roomName} 🛡`
  if (n.type === 'invite') return `بيدعوك تدخل ${n.roomName} 🙌`
  if (n.type === 'welcome') return 'بيرحّب بيك في كيمت 👋 — دوس ورد عليه'
  if (n.type === 'friend') return n.text === 'ok' ? 'قبل طلب الصداقة 🎉 بقيتوا أصحاب' : 'بعتلك طلب صداقة 🤝 — دوس علشان تقبله'
  if (n.type === 'plike') return `عمل ❤️ لايك على بوستك في حالاتي${n.text ? ` (${n.text})` : ''}`
  if (n.type === 'pcomment') return 'علّق على بوستك في حالاتي 💬'
  if (n.type === 'pnew') return 'نزّل بوست جديد في حالاتي 🏛'
  if (n.type === 'follow') return 'بدأ يتابعك 👥'
  if (n.type === 'fparty') return 'فتح حفلة 🎙'
  if (n.type === 'flive') return 'بدأ لايف 🔴'
  if (n.type === 'sgift') return 'بعتلك هدية من المتجر 🎁'
  if (n.type === 'cgift') return 'بعتلك هدية كابلز 💞'
  if (n.type === 'pwin') return `🏆 كسبت في تحدي الأسبوع! ${n.text}`
  return ''
}

// "من ٥ دقايق"
export function ago(d) {
  const s = Math.max(0, (Date.now() - d.getTime()) / 1000)
  if (s < 60) return 'دلوقتي'
  const m = Math.floor(s / 60)
  if (m < 60) return m === 1 ? 'من دقيقة' : m === 2 ? 'من دقيقتين' : `من ${ar(m)} دقايق`
  const h = Math.floor(m / 60)
  if (h < 24) return h === 1 ? 'من ساعة' : h === 2 ? 'من ساعتين' : `من ${ar(h)} ساعات`
  const days = Math.floor(h / 24)
  if (days === 1) return 'أمس'
  if (days < 7) return `من ${ar(days)} أيام`
  return d.toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'numeric' })
}

// صوت تنبيه صغير
export { playNotif as beep } from './sound.js'
