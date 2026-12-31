import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Back, Block, User, Logout } from '../components/Icons.jsx'
import { Radio, Sheet, Switch, useToast } from '../components/ui.jsx'
import { PushSetting } from '../components/PushPrompt.jsx'
import { useSettings, SKINS, skinOf } from '../store.js'
import { signOutUser, useAuth, updatePrivacy, unblockUser, deleteMyAccount } from '../auth.jsx'
import { isAdminUid } from '../roles.js'
import { useMyStaff } from '../staff.js'
import { Crown, WhatsAppIcon, WHATSAPP_URL, WHATSAPP_NUMBER } from '../components/ui.jsx'
import { isAndroid, isIOS, isApk, isStandalone } from '../browser.js'
import InstallRow from '../components/InstallPrompt.jsx'
import PasswordLogin from '../components/PasswordLogin.jsx'
import { useIsGuest, SignupSheet } from '../components/Signup.jsx'
import { ar } from '../utils.js'
import { InviteCard } from '../components/Invite.jsx'
import { SongEditor } from '../components/ProfileSong.jsx'
import { fmtC } from '../cu.js'

// صف واحد في القايمة: أيقونة ملونة + عنوان + وصف صغير + قيمة + سهم
const Row = ({ ic, tone, title, sub, value, onClick, to, href, danger }) => {
  const body = <>
    <span className={`sx-ic sx-${tone}`} aria-hidden="true">{ic}</span>
    <span className="sx-txt"><b>{title}</b>{sub && <small>{sub}</small>}</span>
    {value != null && <span className="sx-val">{value}</span>}
    {!danger && <i className="sx-chev" aria-hidden="true">‹</i>}
  </>
  const cls = `sx-row${danger ? ' sx-danger' : ''}`
  if (to) return <Link to={to} className={cls}>{body}</Link>
  if (href) return <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>{body}</a>
  return <button type="button" className={cls} onClick={onClick}>{body}</button>
}
const Page = ({ title, close, children }) => (
  <Sheet onClose={close} className="sx-sheet">
    <span className="grabber" aria-hidden="true" />
    <div className="sx-sheet-head"><h2 className="sheet-title">{title}</h2><button type="button" className="sx-x" aria-label="إغلاق" onClick={close}>×</button></div>
    <div className="sx-sheet-body">{children}</div>
  </Sheet>
)

// 🩹 «صلّح المشاكل»: نمسح النسخة القديمة المتخزنة من الموقع ونحمّله من جديد
// (الدخول والإعدادات والرسايل مش بتتمسح — دي متخزنة في مكان تاني)
async function repairApp() {
  try { if (window.caches) await Promise.all((await caches.keys()).map((k) => caches.delete(k))) } catch { /* مش مهم */ }
  try { if (navigator.serviceWorker) await Promise.all((await navigator.serviceWorker.getRegistrations()).map((r) => r.unregister())) } catch { /* مش مهم */ }
  try { sessionStorage.clear() } catch { /* مش مهم */ }
  window.location.replace(`${window.location.pathname}?r=${Date.now()}${window.location.hash || ''}`)
}

export default function Settings() {
  const navigate = useNavigate()
  const [s, update] = useSettings()
  const [repairing, setRepairing] = useState(false)
  const [page, setPage] = useState(null) // الصفحة الفرعية المفتوحة (شيت)
  const [toast, showToast] = useToast()
  const { user, privacy, roles } = useAuth()
  const guest = useIsGuest()
  const [signup, setSignup] = useState(false)
  const [sureOut, setSureOut] = useState(false)
  const [delOpen, setDelOpen] = useState(false)
  const [delText, setDelText] = useState('')
  const [delBusy, setDelBusy] = useState(false)
  const iAdminHere = isAdminUid(roles, user.uid)
  const staff = useMyStaff(user.uid)
  const flip = (k) => update({ on: { ...s.on, [k]: s.on[k] === false } })
  // إعدادات الخصوصية بتتحفظ على السيرفر علشان تتطبق بجد
  const savePrivacy = (patch) => updatePrivacy(user.uid, patch).catch(() => showToast('مقدرناش نحفظ، جرب تاني'))
  const blockedList = Object.entries(privacy.blocked || {}).map(([uid, v]) => ({ uid, name: v?.name || 'عضو' }))

  const rows = (list) => list.map(([k, label, hint]) => (
    <div key={k} className="set-row">
      <span className="set-label">{label}{hint && <small>{hint}</small>}</span>
      <Switch on={s.on[k] !== false} onToggle={() => flip(k)} label={label} />
    </div>
  ))

  const skinName = skinOf(s).name
  const dmLabel = { all: 'كل الأعضاء', rooms: 'اللي معايا في الغرف', members: 'المسجّلين بس', none: 'محدش' }[privacy.dmWho] || 'كل الأعضاء'
  const showAdmin = isAdminUid(roles, user.uid) || staff.perms.length > 0
  const showApp = (isAndroid() || isIOS()) && !isApk() && !isStandalone()
  const close = () => setPage(null)
  return (
    <main className="screen">
      <header className="head head-row">
        <Link to="/me" aria-label="رجوع" className="icon-btn"><Back /></Link>
        <h1 className="h-mid">الإعدادات</h1>
      </header>

      <div className="scroll settings st2">
        {guest && (
          <div className="guest-card">
            <b>👤 انت داخل كزائر</b>
            <small>سجّل حسابك ببلاش وخد {fmtC(200)} كوين كمان، وتدخل الغرفة الصوتية، ومحدش ياخد اسمك. اسمك ورسايلك هيفضلوا زي ما هم.</small>
            <button type="button" className="btn-primary" onClick={() => setSignup(true)}>سجّل حسابك</button>
          </div>
        )}

        {!guest && (
          <div className="sx-group">
            <Row ic="🤝" tone="gold" title="ادعي صحابك" sub="ابعت اللينك بتاعك واكسبوا كوينز" onClick={() => setPage('invite')} />
            {import.meta.env.VITE_BACKEND === 'pb' && <Row ic="🎵" tone="pink" title="أغنية البروفايل" sub="مقطع بيتكرر لما حد يفتح بروفايلك" onClick={() => setPage('song')} />}
            {showAdmin && <Row ic={<Crown size={18} />} tone="purple" title="لوحة الأدمن" to="/admin" />}
          </div>
        )}

        <h2 className="sx-h">التفضيلات</h2>
        <div className="sx-group">
          <Row ic="🎨" tone="purple" title="المظهر واللغة" value={skinName} onClick={() => setPage('look')} />
          <Row ic="🔔" tone="red" title="الإشعارات والأصوات" onClick={() => setPage('notif')} />
        </div>

        <h2 className="sx-h">الخصوصية والأمان</h2>
        <div className="sx-group">
          <Row ic="🔒" tone="blue" title="الخصوصية" sub={`الرسايل الخاصة: ${dmLabel}`} onClick={() => setPage('privacy')} />
          <Row ic={<Block size={18} />} tone="gray" title="الأعضاء المحظورين" value={ar(blockedList.length)} onClick={() => setPage('blocked')} />
          <Row ic="🔑" tone="green" title="الدخول بالإيميل والباسورد" onClick={() => setPage('login')} />
        </div>

        <h2 className="sx-h">الدعم</h2>
        <div className="sx-group">
          {showApp && <div className="sx-inline"><InstallRow /></div>}
          <Row ic="🩹" tone="gold" title="صلّح المشاكل" sub="لو حاجة مش ظاهرة أو الموقع مش متحدّث" onClick={() => setPage('repair')} />
          <Row ic={<WhatsAppIcon />} tone="wa" title="تواصل معانا واتساب" sub={<span dir="ltr">{WHATSAPP_NUMBER}</span>} href={WHATSAPP_URL} />
        </div>

        <h2 className="sx-h">الحساب</h2>
        <div className="sx-group">
          <Row ic={<User size={18} />} tone="blue" title="تعديل بياناتي" to="/profile" />
          <Row ic="👁" tone="gray" title="بروفايلي زي ما الناس شايفاه" to={`/u/${user.uid}?as=public`} />
        </div>
        <div className="sx-group">
          <Row ic={<Logout />} tone="red" danger title={guest && sureOut ? 'متأكد؟ هتخسر اسمك ورسايلك — دوس تاني للخروج' : 'تسجيل الخروج'} onClick={() => {
            // الزائر لو خرج مش هيقدر يرجع لنفس الحساب
            if (guest && !sureOut) { setSureOut(true); return }
            signOutUser().then(() => navigate('/login', { replace: true }))
          }} />
          {!iAdminHere && <Row ic="🗑" tone="red" danger title="امسح حسابي" onClick={() => setDelOpen(true)} />}
        </div>
        <p className="set-legal"><a href="/privacy/">سياسة الخصوصية</a> · <a href="/terms/">شروط الاستخدام</a></p>
      </div>

      {page === 'invite' && <Page close={close} title="🤝 ادعي صحابك"><InviteCard showToast={showToast} /></Page>}
      {page === 'song' && <Page close={close} title="🎵 أغنية البروفايل"><div className="set-card"><SongEditor uid={user.uid} showToast={showToast} /></div></Page>}
      {page === 'look' && (
        <Page close={close} title="🎨 المظهر واللغة">
          <span className="set-q">شكل الشات</span>
          <div className="skin-grid">
            {SKINS.map((k) => (
              <button key={k.id} type="button" className={`skin-opt ${skinOf(s).id === k.id ? 'on' : ''}`} onClick={() => update({ skin: k.id, dark: k.dark })} aria-pressed={skinOf(s).id === k.id}>
                <span className="skin-sw" style={{ background: k.sw[0] }}><i style={{ background: k.sw[1] }} /></span>
                <small>{k.name}</small>
              </button>
            ))}
          </div>
          <div className="set-card"><div className="set-row">
            <span id="lang-label" className="set-label">اللغة</span>
            <div role="group" aria-labelledby="lang-label" className="segmented">
              {[['ar', 'العربية'], ['en', 'English']].map(([id, label]) => (
                <button key={id} type="button" aria-pressed={s.lang === id} className={s.lang === id ? 'seg-on' : ''}
                  onClick={() => (id === 'en' ? showToast('الإنجليزي جاي قريب') : update({ lang: id }))}>{label}</button>
              ))}
            </div>
          </div></div>
        </Page>
      )}
      {page === 'notif' && (
        <Page close={close} title="🔔 الإشعارات والأصوات">
          <div className="set-card">
            <PushSetting showToast={showToast} />
            {[['dms', 'الرسائل الخاصة'], ['mentions', 'الردود والإشارات والتفاعلات']].map(([k, label]) => (
              <div key={k} className="set-row">
                <span className="set-label">{label}</span>
                <Switch on={privacy.notif?.[k] !== false} label={label}
                  onToggle={() => savePrivacy({ notif: { dms: privacy.notif?.dms !== false, mentions: privacy.notif?.mentions !== false, [k]: privacy.notif?.[k] === false } })} />
              </div>
            ))}
            {rows([['sound', 'صوت الإشعارات والرسايل', 'وانت فاتح التطبيق'], ['joins', 'صوت دخول الأعضاء', 'لما حد يدخل الغرفة اللي انت فيها']])}
          </div>
        </Page>
      )}
      {page === 'privacy' && (
        <Page close={close} title="🔒 الخصوصية">
          <div className="set-card set-card-pad">
            <span id="dm-who" className="set-q">مين يقدر يبعتلك رسائل خاصة؟</span>
            <div role="radiogroup" aria-labelledby="dm-who" className="radio-list">
              {[
                ['all', 'كل الأعضاء', 'أي حد في شات كيمت'],
                ['rooms', 'الأعضاء اللي معايا في الغرف', 'بس الناس اللي في نفس غرفك'],
                ['members', 'الأعضاء المسجّلين بس', 'كل الأعضاء ما عدا الزوار'],
                ['none', 'محدش', 'محدش يقدر يبدأ معاك محادثة خاصة'],
              ].map(([id, label, hint]) => (
                <button key={id} type="button" role="radio" aria-checked={privacy.dmWho === id}
                  className={`choice choice-start choice-tall ${privacy.dmWho === id ? 'choice-on' : ''}`} onClick={() => savePrivacy({ dmWho: id })}>
                  <Radio on={privacy.dmWho === id} />
                  <span className="choice-text"><b>{label}</b><small>{hint}</small></span>
                </button>
              ))}
            </div>
          </div>
          <div className="set-card set-card-pad">
            <span id="call-who" className="set-q">📞 مين يقدر يتصل بيك؟</span>
            <div role="radiogroup" aria-labelledby="call-who" className="radio-list">
              {[
                ['friends', '👫 الأصدقاء', 'أصحابك اللي في قايمة «أصحابي» بس'],
                ['all', 'الكل', 'أي حد بتكلمه في الخاص'],
                ['none', 'محدش', 'محدش يقدر يتصل بيك'],
              ].map(([id, label, hint]) => (
                <button key={id} type="button" role="radio" aria-checked={(privacy.callWho || 'friends') === id}
                  className={`choice choice-start choice-tall ${(privacy.callWho || 'friends') === id ? 'choice-on' : ''}`} onClick={() => savePrivacy({ callWho: id })}>
                  <Radio on={(privacy.callWho || 'friends') === id} />
                  <span className="choice-text"><b>{label}</b><small>{hint}</small></span>
                </button>
              ))}
            </div>
          </div>
          <div className="set-card">
            <div className="set-row">
              <span className="set-label">إظهار إني متصل<small>الناس تشوف النقطة الخضرا و«متصل» جنب اسمك</small></span>
              <Switch on={privacy.showOnline !== false} onToggle={() => savePrivacy({ showOnline: privacy.showOnline === false })} label="إظهار إني متصل" />
            </div>
            <div className="set-row">
              <span className="set-label">علامة القراءة<small>لو قفلتها مش هتشوف علامة قراءة الناس برضه</small></span>
              <Switch on={privacy.receipts !== false} onToggle={() => savePrivacy({ receipts: privacy.receipts === false })} label="علامة القراءة" />
            </div>
          </div>
        </Page>
      )}
      {page === 'blocked' && (
        <Page close={close} title="🚫 الأعضاء المحظورين">
          <div className="set-card">
            {blockedList.map((b) => (
              <div key={b.uid} className="set-row">
                <span className="mini-avatar" aria-hidden="true">{b.name.charAt(0)}</span>
                <span className="set-label">{b.name}</span>
                <button type="button" className="pill-btn" onClick={() => unblockUser(user.uid, b.uid).catch(() => showToast('حصلت مشكلة، جرب تاني'))}>إلغاء الحظر</button>
              </div>
            ))}
            {blockedList.length === 0 && <p className="set-empty">مفيش حد محظور</p>}
          </div>
        </Page>
      )}
      {page === 'repair' && (
        <Page close={close} title="🩹 صلّح المشاكل">
          <p className="sheet-sub">لو فيه حاجة مش ظاهرة عندك، أو الموقع شكله قديم بعد تحديث، أو صفحة مش بتفتح: الزرار ده بيمسح النسخة القديمة المتخزنة على موبايلك ويحمّل الموقع من جديد.</p>
          <p className="sheet-sub">✅ <b>مش هيخرّجك من حسابك</b>، ومش هيمسح رسايلك ولا كوينزك ولا إعداداتك.</p>
          <button type="button" className="btn-primary" disabled={repairing} onClick={() => { setRepairing(true); repairApp() }}>{repairing ? 'بيتصلّح...' : '🩹 صلّح دلوقتي'}</button>
        </Page>
      )}
      {page === 'login' && (
        <Page close={close} title="🔑 الدخول بالإيميل والباسورد">
          {guest ? <p className="pw-hint guest-pw">سجّل حسابك الأول، وبعدها تقدر تدخل بالإيميل والباسورد.</p> : <PasswordLogin showToast={showToast} />}
        </Page>
      )}
      {signup && <SignupSheet onClose={() => setSignup(false)} showToast={showToast} />}
      {delOpen && (
        <Sheet onClose={() => setDelOpen(false)}>
          <span className="grabber" aria-hidden="true" />
          <h2 className="sheet-title">🗑 امسح حسابي</h2>
          <p className="sheet-sub">هيتمسح <b>على طول ومش هيرجع</b>: بياناتك وصورك، ورسايلك في الغرف والخاص، وبوستاتك وكومنتاتك، وأصحابك، والكوينز والـ VIP، وحفلتك. الهدايا اللي بعتّها هتفضل عند اللي استلمها من غير اسمك.</p>
          <p className="sheet-sub">اكتب <b>امسح</b> علشان تأكد:</p>
          <input className="input" value={delText} onChange={(e) => setDelText(e.target.value)} placeholder="امسح" />
          <button type="button" className="btn-primary set-del-btn" disabled={delText.trim() !== 'امسح' || delBusy} onClick={() => {
            setDelBusy(true)
            deleteMyAccount().then(() => navigate('/login', { replace: true })).catch((e) => { setDelBusy(false); showToast(e?.response?.message || 'حصلت مشكلة، جرب تاني') })
          }}>{delBusy ? 'بيتمسح...' : 'امسح حسابي نهائيًا'}</button>
        </Sheet>
      )}
      {toast}
    </main>
  )
}
