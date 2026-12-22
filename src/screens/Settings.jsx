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

export default function Settings() {
  const navigate = useNavigate()
  const [s, update] = useSettings()
  const [showBlocked, setShowBlocked] = useState(false)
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

  return (
    <main className="screen">
      <header className="head head-row">
        <Link to="/me" aria-label="رجوع" className="icon-btn"><Back /></Link>
        <h1 className="h-mid">الإعدادات</h1>
      </header>

      <div className="scroll settings">
        <InviteCard showToast={showToast} />
        {guest && (
          <div className="guest-card">
            <b>👤 انت داخل كزائر</b>
            <small>سجّل حسابك ببلاش وخد 200 كوين كمان، وتدخل الغرفة الصوتية، ومحدش ياخد اسمك. اسمك ورسايلك هيفضلوا زي ما هم.</small>
            <button type="button" className="btn-primary" onClick={() => setSignup(true)}>سجّل حسابك</button>
          </div>
        )}
        {!guest && import.meta.env.VITE_BACKEND === 'pb' && (
          <section aria-label="أغنية البروفايل">
            <div className="set-card"><SongEditor uid={user.uid} showToast={showToast} /></div>
          </section>
        )}
        {/* لوحة الأدمن: المالك، أو اللي المالك إداله صلاحية من مركز القيادة */}
        {(staff.full || staff.perms.length > 0) && (
          <section>
            <h2>الأدمن</h2>
            <div className="set-card">
              <Link to="/admin" className="set-row set-link"><Crown size={20} />لوحة الأدمن</Link>
            </div>
          </section>
        )}

        <section>
          <h2>المظهر</h2>
          <div className="set-card">
            <div className="set-row set-col">
              <span className="set-label">🎨 شكل الشات</span>
              <div className="skin-grid">
                {SKINS.map((k) => (
                  <button key={k.id} type="button" className={`skin-opt ${skinOf(s).id === k.id ? 'on' : ''}`} onClick={() => update({ skin: k.id, dark: k.dark })} aria-pressed={skinOf(s).id === k.id}>
                    <span className="skin-sw" style={{ background: k.sw[0] }}><i style={{ background: k.sw[1] }} /></span>
                    <small>{k.name}</small>
                  </button>
                ))}
              </div>
            </div>
            <div className="set-row">
              <span id="lang-label" className="set-label">اللغة</span>
              <div role="group" aria-labelledby="lang-label" className="segmented">
                {[['ar', 'العربية'], ['en', 'English']].map(([id, label]) => (
                  <button key={id} type="button" aria-pressed={s.lang === id} className={s.lang === id ? 'seg-on' : ''}
                    onClick={() => (id === 'en' ? showToast('الإنجليزي جاي قريب') : update({ lang: id }))}>{label}</button>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section>
          <h2>الإشعارات</h2>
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
        </section>

        <section>
          <h2>الخصوصية</h2>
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
                ['all', 'الكل', 'أي حد بتكلمه في الخاص'],
                ['follow', 'اللي أنا متابعهم بس', 'الناس اللي انت عامل لهم متابعة'],
                ['none', 'محدش', 'محدش يقدر يتصل بيك'],
              ].map(([id, label, hint]) => (
                <button key={id} type="button" role="radio" aria-checked={(privacy.callWho || 'follow') === id}
                  className={`choice choice-start choice-tall ${(privacy.callWho || 'follow') === id ? 'choice-on' : ''}`} onClick={() => savePrivacy({ callWho: id })}>
                  <Radio on={(privacy.callWho || 'follow') === id} />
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
        </section>

        <section>
          <h2>الحظر</h2>
          <div className="set-card">
            <button type="button" aria-expanded={showBlocked} className="set-row set-btn" onClick={() => setShowBlocked(!showBlocked)}>
              <Block size={20} className="danger-ic" />
              <span className="set-label">الأعضاء المحظورين</span>
              <span className="row-time">{ar(blockedList.length)}</span>
            </button>
            {showBlocked && blockedList.map((b) => (
              <div key={b.uid} className="set-row">
                <span className="mini-avatar" aria-hidden="true">{b.name.charAt(0)}</span>
                <span className="set-label">{b.name}</span>
                <button type="button" className="pill-btn" onClick={() => unblockUser(user.uid, b.uid).catch(() => showToast('حصلت مشكلة، جرب تاني'))}>إلغاء الحظر</button>
              </div>
            ))}
            {showBlocked && blockedList.length === 0 && <p className="set-empty">مفيش حد محظور</p>}
          </div>
        </section>

        {(isAndroid() || isIOS()) && !isApk() && !isStandalone() && (
          <section>
            <h2>التطبيق</h2>
            <div className="set-card">
              <InstallRow />
            </div>
          </section>
        )}

        <section>
          <h2>المساعدة</h2>
          <div className="set-card">
            <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="set-row set-link">
              <WhatsAppIcon />
              <span className="set-label">تواصل معانا واتساب<small dir="ltr" style={{ textAlign: 'right' }}>{WHATSAPP_NUMBER}</small></span>
            </a>
          </div>
        </section>

        <section>
          <h2>الدخول</h2>
          {guest ? <p className="pw-hint guest-pw">سجّل حسابك الأول (من فوق)، وبعدها تقدر تدخل بالإيميل والباسورد.</p> : <PasswordLogin showToast={showToast} />}
        </section>

        <section>
          <h2>الحساب</h2>
          <div className="set-card">
            <Link to="/profile" className="set-row set-link"><User size={20} />تعديل بياناتي</Link>
            <Link to={`/u/${user.uid}?as=public`} className="set-row set-link"><span aria-hidden="true">👁</span>بروفايلي زي ما الناس شايفاه</Link>
            <button type="button" className="set-row set-link set-danger" onClick={() => {
              // الزائر لو خرج مش هيقدر يرجع لنفس الحساب
              if (guest && !sureOut) { setSureOut(true); return }
              signOutUser().then(() => navigate('/login', { replace: true }))
            }}>
              <Logout />{guest && sureOut ? 'متأكد؟ هتخسر اسمك ورسايلك — دوس تاني للخروج' : 'تسجيل الخروج'}
            </button>
            {!iAdminHere && <button type="button" className="set-row set-link set-danger" onClick={() => setDelOpen(true)}>🗑 امسح حسابي</button>}
          </div>
          <p className="set-legal"><a href="/privacy/">سياسة الخصوصية</a> · <a href="/terms/">شروط الاستخدام</a></p>
        </section>
      </div>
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
