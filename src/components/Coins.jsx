// واجهة الكوينز: الرصيد، مكافأة اليوم، المحفظة، الحصالة، وهدايا الأدمن
import { useEffect, useState } from 'react'
import { Sheet } from './ui.jsx'
import { useAuth, isGuest } from '../auth.jsx'
import { GuestWall } from './Signup.jsx'
import { ar } from '../utils.js'
import { cv, fromCv, fmtC } from '../cu.js'
import { DAILY, dailyState, claimDaily, potOf, giftCoins, useWallet, useAutoRefunds } from '../coins.js'
import { isAdminUid } from '../roles.js'
import { VipShop } from './Vip.jsx'
import { TopupPanel } from './Topup.jsx'
import { isPlay } from '../browser.js'
import { BubbleShop } from './Perks.jsx'
import { IdShop, FrameShop, Bag } from './Store.jsx'
import { EntryShop } from './Entries.jsx'
import { WaveShop, ThemeShop } from './Shop2.jsx'
import { CoupleShop } from './CoupleGifts.jsx'
import { FeaturedShop } from './FeaturedShop.jsx'

// كل أرقام الكوينز اللي بتظهر للعضو بتعدي من هنا (مضروبة في وحدة العرض — شوف cu.js)
export const fmtCoins = fmtC

// الكوين: عملة دهب بقناع توت عنخ آمون (الصورة اللي اختارها الأدمن)
const BASE = import.meta.env.BASE_URL
export function Coin({ size = 'md' }) {
  return <img className={`coin coin-${size}`} src={`${BASE}${size === 'lg' ? 'coin.webp' : 'coin-sm.webp'}`} alt="" aria-hidden="true" draggable="false" />
}

// بيعمل المحفظة أول مرة ويرجّع أي دخولية ليك (بيشتغل في التطبيق كله)
export function CoinKeeper() {
  const { user, profile, roles } = useAuth()
  // الزائر كمان ليه محفظة (١٠٠ كوين يلعب بيها)
  const uid = user && profile ? user.uid : null
  useWallet(uid)
  useAutoRefunds(uid, roles.admins || [], roles.loaded)
  return null
}

export function CoinChip({ wallet, admin, onClick }) {
  return (
    <button type="button" className="coin-chip" onClick={onClick} aria-label="كوينزاتي">
      <Coin />
      <b>{admin ? '∞' : wallet ? fmtCoins(wallet.coins) : '...'}</b>
      <span className="coin-plus">+</span>
    </button>
  )
}

export function DailyPopup({ uid, wallet, onClose, showToast }) {
  const st = dailyState(wallet)
  // 🪙 لو المالك قلّل الكوينز المجانية، الأرقام هنا بتتقلّ زي السيرفر بالظبط
  const [mul, setMul] = useState(1)
  useEffect(() => { if (import.meta.env.VITE_BACKEND === 'pb') import('../pb/client.js').then(({ pb }) => pb.send('/api/kemet/free', { method: 'GET' })).then((r) => setMul(r.mul || 1)).catch(() => {}) }, [])
  const sc = (n) => Math.max(1, Math.round(n * mul))
  const [busy, setBusy] = useState(false)
  if (!st || st.claimed) return null
  const take = async () => {
    setBusy(true)
    try { const n = await claimDaily(uid); showToast(`🎁 خدت ${fmtC(n)} كوين!`) } catch { showToast('مقدرناش نجيب المكافأة، جرب تاني') }
    setBusy(false)
    onClose()
  }
  return (
    <div className="coin-scrim" role="dialog" aria-label="مكافأة اليوم">
      <div className="coin-pop">
        <div className="l-ribbon">🎁 هدية التسجيل</div>
        <h2>{st.streak === 1 ? 'أهلًا بيك في شات كيمت! 👋' : `اليوم ${['', 'الأول', 'التاني', 'التالت', 'الرابع', 'الخامس', 'السادس', 'السابع'][st.streak]} من 7 🔥`}</h2>
        <p>أول 7 أيام من تسجيلك بتنزلك هدية كل يوم، وكل يوم أكبر من اللي قبله. لو فوّت يوم، هديته بتروح.</p>
        <div className="coin-days">
          {DAILY.map((v, i) => (
            <div key={i} className={`coin-day ${i + 1 < st.streak ? 'done' : ''} ${i + 1 === st.streak ? 'today' : ''} ${i === 6 ? 'big' : ''}`}>
              يوم {ar(i + 1)}{i === 6 ? ' 🎉' : ''}<Coin size="sm" /><b>{fmtCoins(sc(v))}</b>
            </div>
          ))}
        </div>
        <button type="button" className="lbtn lbtn-green coin-take" disabled={busy} onClick={take}>{busy ? 'لحظة...' : `خد ${fmtCoins(sc(st.reward))} كوين`}</button>
      </div>
    </div>
  )
}

export function WalletSheet({ uid, wallet, admin, onClose, showToast, start = 'frame' }) {
  const play = isPlay()
  // «السجل» و«أغنى الأعضاء» اتشالوا من المتجر
  // «محفظتي» (start='wallet'): الرصيد والشحن بس — والمتجر لوحده بتبويباته (من غير الشحن)
  const walletOnly = start === 'wallet' || start === 'top'
  const [tab, setTab] = useState(walletOnly ? 'top' : ['log', 'rich', 'top'].includes(start) ? 'frame' : start)
  const { user, profile } = useAuth()
  const guest = isGuest(user, profile)
  // الشحن وVIP والفقاعات للمسجّلين بس
  const locked = guest && (tab === 'top' || tab === 'vip' || tab === 'bub' || tab === 'id' || tab === 'frame' || tab === 'bag' || tab === 'feat')
  return (
    <Sheet onClose={onClose}>
      <span className="grabber" aria-hidden="true" />
      <div className="coin-wallet">
        <small>رصيدك</small>
        <div className="coin-big"><Coin size="lg" />{admin ? '∞' : fmtCoins(wallet?.coins)}</div>
        <small>{admin ? 'انت الأدمن: رصيدك غير محدود، وبتقدر تهادي الأعضاء من بروفايلهم' : 'الكوينز بتتكسب من الألعاب، والغرفة الصوتية، والهدايا اللي بتجيلك'}</small>
      </div>
      {walletOnly ? (locked ? <GuestWall icon="🔒" title="الشحن للأعضاء المسجّلين" why={`سجّل حسابك ببلاش وخد ${fmtC(200)} كوين كمان، وهدايا كل يوم لمدة أسبوع`} /> : !play && <TopupPanel uid={uid} Coin={Coin} showToast={showToast || ((m) => alert(m))} />) : <>
      <div className="coin-tabs">
        <button type="button" className={`coin-tab-vip ${tab === 'vip' ? 'on' : ''}`} onClick={() => setTab('vip')}>👑 VIP</button>
        <button type="button" className={`coin-tab-vip ${tab === 'feat' ? 'on' : ''}`} onClick={() => setTab('feat')}>⭐ مميز</button>
        <button type="button" className={`coin-tab-vip ${tab === 'bub' ? 'on' : ''}`} onClick={() => setTab('bub')}>💬 فقاعات</button>
        <button type="button" className={`coin-tab-vip ${tab === 'frame' ? 'on' : ''}`} onClick={() => setTab('frame')}>🖼 إطارات</button>
        <button type="button" className={`coin-tab-vip ${tab === 'entry' ? 'on' : ''}`} onClick={() => setTab('entry')}>🎬 دخلات</button>
        <button type="button" className={`coin-tab-vip ${tab === 'wave' ? 'on' : ''}`} onClick={() => setTab('wave')}>🎙 موجات</button>
        <button type="button" className={`coin-tab-vip cg-tab ${tab === 'cgift' ? 'on' : ''}`} onClick={() => setTab('cgift')}>💞 هدايا الكابلز</button>
        <button type="button" className={`coin-tab-vip ${tab === 'theme' ? 'on' : ''}`} onClick={() => setTab('theme')}>🏛 خلفيات</button>
        <button type="button" className={`coin-tab-vip ${tab === 'id' ? 'on' : ''}`} onClick={() => setTab('id')}>🆔 ID مميز</button>
        <button type="button" className={`coin-tab-vip ${tab === 'bag' ? 'on' : ''}`} onClick={() => setTab('bag')}>🎒 حقيبتي</button>
      </div>
      {locked ? <GuestWall icon="🔒" title={play ? 'VIP والفقاعات للأعضاء المسجّلين' : 'الشحن وVIP والفقاعات للأعضاء المسجّلين'} why={`سجّل حسابك ببلاش وخد ${fmtC(200)} كوين كمان، وهدايا كل يوم لمدة أسبوع`} /> : tab === 'feat' ? <FeaturedShop wallet={wallet} admin={admin} showToast={showToast || ((m) => alert(m))} Coin={Coin} goEntries={() => setTab('entry')} /> : tab === 'cgift' ? <CoupleShop wallet={wallet} admin={admin} showToast={showToast || ((m) => alert(m))} Coin={Coin} /> : tab === 'wave' ? <WaveShop wallet={wallet} admin={admin} showToast={showToast || ((m) => alert(m))} Coin={Coin} /> : tab === 'theme' ? <ThemeShop wallet={wallet} admin={admin} showToast={showToast || ((m) => alert(m))} Coin={Coin} /> : tab === 'entry' ? <EntryShop wallet={wallet} admin={admin} showToast={showToast || ((m) => alert(m))} Coin={Coin} /> : tab === 'frame' ? <FrameShop wallet={wallet} admin={admin} showToast={showToast || ((m) => alert(m))} Coin={Coin} /> : tab === 'bag' ? <Bag showToast={showToast || ((m) => alert(m))} /> : tab === 'id' ? <IdShop wallet={wallet} admin={admin} showToast={showToast || ((m) => alert(m))} Coin={Coin} /> : tab === 'bub' ? <BubbleShop uid={uid} wallet={wallet} admin={admin} showToast={showToast || ((m) => alert(m))} /> : tab === 'vip' ? <VipShop uid={uid} wallet={wallet} admin={admin} showToast={showToast || ((m) => alert(m))} Coin={Coin} /> : null}
      </>}
    </Sheet>
  )
}

// سطر الحصالة في شاشة الفوز
export function PotLine({ t }) {
  const { roles } = useAuth()
  if (t.local) return <p className="coin-potline">🤖 لعبة تمرين: من غير كوينز ولا ترتيب</p>
  const admins = roles.admins || []
  if (admins.includes(t.winner)) return t.fee ? <p className="coin-potline">↩️ الأدمن كسب، فكل واحد رجعتله دخوليته</p> : null
  return <div className="coin-burst"><Coin size="lg" />+{fmtCoins(potOf(t, admins))}</div>
}

// هدية من الأدمن لعضو
export function GiftButton({ uid, name, showToast }) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [amount, setAmount] = useState('')
  const give = async (n) => {
    // n بالوحدة الداخلية (اللي العضو كتبه ÷ وحدة العرض)
    if (!(n >= 1 && n <= 100000)) return showToast(`اكتب رقم من ${fmtC(1)} لحد ${fmtC(100000)}`)
    setBusy(true)
    try { await giftCoins(uid, n); showToast(`🎁 ${name} خد ${fmtCoins(n)} كوين`); setOpen(false); setAmount('') } catch (e) { showToast(e?.response?.message || 'مقدرناش نبعت الهدية، جرب تاني') }
    setBusy(false)
  }
  // الأرقام العربي (٠-٩) بتتحوّل لإنجليزي علشان الحساب
  const typed = fromCv(String(amount).replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
  return (
    <>
      <button type="button" className="btn-outline profile-btn" onClick={() => setOpen(true)}>🎁 هدية كوينز</button>
      {open && (
        <Sheet onClose={() => setOpen(false)}>
          <span className="grabber" aria-hidden="true" />
          <h2 className="sheet-title">🎁 هدية كوينز لـ {name}</h2>
          <p className="sheet-sub">الكوينز هتتضاف لرصيده على طول، وهتظهرله في السجل «هدية من الأدمن».</p>
          <div className="gift-amount">
            <input className="input" inputMode="numeric" maxLength={9} placeholder="اكتب أي رقم..." value={amount} onChange={(e) => setAmount(e.target.value)} />
            <button type="button" className="btn-primary" disabled={busy || !typed} onClick={() => give(typed)}><Coin size="sm" /> {busy ? 'لحظة...' : typed ? `اهدي ${fmtCoins(typed)}` : 'اهدي'}</button>
          </div>
          <p className="game-label">أو اختار بسرعة</p>
          <div className="game-pick">
            {[100, 500, 1000, 5000].map((n) => (
              <button key={n} type="button" className="game-opt" disabled={busy} onClick={() => setAmount(String(cv(n)))}><Coin size="sm" /> {fmtCoins(n)}</button>
            ))}
          </div>
        </Sheet>
      )}
    </>
  )
}

export function useMyCoins() {
  const { user, roles } = useAuth()
  const wallet = useWallet(user?.uid)
  return { wallet, admin: isAdminUid(roles, user?.uid) }
}
