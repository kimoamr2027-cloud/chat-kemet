// 💎 أرباحي (للمضيف والوكيل): الرصيد + القواعد + السحب (المحافظ / إنستاباي / بنك — التحويل يدوي من الإدارة)
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { pb } from '../pb/client.js'
import { ar } from '../utils.js'
import '../earnings.css'
import { cv } from '../cu.js'

const n = (x) => ar(Math.round(x || 0))
// الرصيد فوق: بالجنيه والدولار مع بعض دايماً
const both = (d, x) => {
  const egp = (x || 0) / (d.rate || 100)
  return `${ar(egp.toFixed(egp < 10 ? 2 : 0))} ج · $${ar((egp / (d.usdRate || 50)).toFixed(2))}`
}
const day = (ms) => new Date(ms).toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' })
const when = (s) => new Date(String(s).replace(' ', 'T')).toLocaleString('ar-EG', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

export function useEarnings() {
  const [d, setD] = useState(null)
  const [k, setK] = useState(0)
  useEffect(() => { let on = true; pb.send('/api/kemet/earn/me', { method: 'GET' }).then((x) => on && setD(x)).catch(() => on && setD({ show: false })); return () => { on = false } }, [k])
  return [d, () => setK((x) => x + 1)]
}

const ST = { pending: ['⏳ بيتراجع', 'wait'], paid: ['✅ اتحوّل', 'ok'], rejected: ['❌ اترفض', 'no'], cancelled: ['↩️ اتلغى', 'mu'] }
const HINT = {
  vodafone: { ph: 'رقم فودافون كاش (010...)', mode: 'tel' },
  etisalat: { ph: 'رقم اتصالات كاش (011...)', mode: 'tel' },
  orange: { ph: 'رقم أورنج كاش (012...)', mode: 'tel' },
  we: { ph: 'رقم وي باي (015...)', mode: 'tel' },
  instapay: { ph: 'عنوان إنستاباي (name@instapay) أو الرقم', mode: 'email' },
  bank: { ph: 'رقم الحساب أو الـ IBAN (EG...)', mode: 'text' },
}

const WALLET = { vodafone: 1, etisalat: 1, orange: 1, we: 1 }
const MNAME = { vodafone: 'فودافون كاش', etisalat: 'اتصالات كاش', orange: 'أورنج كاش', we: 'وي باي', instapay: 'إنستاباي', bank: 'تحويل بنكي' }
// مراحل طلب السحب: اتبعت ← بيتراجع ← اتحوّل (أو اترفض / اتلغى)
function WdSteps({ status }) {
  const end = status === 'rejected' ? 'اترفض' : status === 'cancelled' ? 'اتلغى' : 'اتحوّل'
  const steps = [['اتبعت', 1], [status === 'pending' ? 'بيتراجع' : 'اتراجع', 1], [end, status !== 'pending']]
  return (
    <ol className={`tp-tl tp-tl-${status === 'paid' ? 'approved' : status === 'pending' ? 'pending' : 'rejected'}`} aria-label="مراحل الطلب">
      {steps.map(([t, on], i) => <li key={i} className={on ? 'on' : ''}><i aria-hidden="true" />{t}</li>)}
    </ol>
  )
}

const hm = (m) => (m >= 60 ? `${ar(Math.floor(m / 60))} س ${m % 60 ? ar(m % 60) + ' د' : ''}` : `${ar(m)} د`)
function Target({ t }) {
  const need = t.validH * 60
  const pctMic = Math.min(100, Math.round((t.today.mic / need) * 100))
  const nx = t.next
  return (
    <div className="card ern-tg">
      <b>🏅 التارجت الشهري</b>
      <div className="ern-tg-today">
        <div className="ern-tg-row"><span>النهارده على المايك</span><span>{hm(t.today.mic)} / {hm(need)}</span></div>
        <div className="ern-bar"><i style={{ width: pctMic + '%' }} /></div>
        <small>{t.today.valid ? '✅ النهارده يوم صالح' : `يبقى يوم صالح لما تكمّل ${hm(need)} على المايك${t.needEarn ? ' وتوصلك هدية مدفوعة' : ''}`}{t.needEarn && !t.today.valid ? (t.today.earn > 0 ? ' · ✓ الهدية وصلت' : '') : ''}</small>
      </div>
      <div className="ern-tg-kpis">
        <div><small>أيام صالحة الشهر ده</small><b>{ar(t.days)}</b></div>
        <div><small>أرباح هدايا الشهر</small><b>{n(t.gifts)}</b></div>
        <div><small>مستواك</small><b>{t.tier ? t.tier.name : '—'}</b></div>
      </div>
      {t.tier && <div className="ern-tg-bonus">🎉 لو الشهر خلص كده: بونص {ar(t.tier.pct)}% ≈ <b>{n(t.bonus)}</b> أرباح</div>}
      {nx && <div className="ern-tg-next">علشان توصل <b>{nx.name}</b> ({ar(nx.pct)}%): {t.days < nx.days ? `${ar(nx.days - t.days)} يوم صالح كمان` : '✓ الأيام'} · {t.gifts < nx.earn ? `${n(nx.earn - t.gifts)} أرباح هدايا كمان` : '✓ الأرباح'}</div>}
      <div className="ern-tg-tiers">
        {t.tiers.map((x) => (
          <div key={x.n} className={t.tier && t.tier.n >= x.n ? 'on' : ''}>
            <b>{x.name}</b><span>{ar(x.pct)}%</span><small>{ar(x.days)} يوم · {n(x.earn)}</small>
          </div>
        ))}
      </div>
      <small className="ern-wd-note">البونص بيتحسب من أرباح هدايا الشهر بعد ما يخلص ({day(Date.parse(t.monthEnd + 'T12:00:00Z'))})، والإدارة بتراجعه وتصرفه. لو مكملتش المستوى مفيش عقوبة.</small>
      {(t.newAmt > 0 || t.invite > 0) && <div className="ern-tg-extra">
        {t.newAmt > 0 && <div>🌱 مضيف جديد؟ {n(t.newAmt)} أرباح لكل يوم صالح في أول {ar(t.newDays)} يوم{t.newbieTotal ? ` — خدت ${n(t.newbieTotal)} لحد دلوقتي` : ''}.</div>}
        {t.invite > 0 && <div>🤝 جبت مضيف؟ {n(t.invite)} أرباح لما يكمّل {ar(t.inviteDays)} أيام صالحة.</div>}
      </div>}
    </div>
  )
}

// 🔄 تبديل الماس بكوينز (بمضاعفات الوحدة، والماس بيتشال من عداد الأسبوع)
function DiaExchange({ s, onDone }) {
  const [v, setV] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const x = s.ex
  const amt = Math.floor(Number(String(v).replace(/[^\d]/g, '')) || 0)
  const okAmt = amt >= x.unit && amt % x.unit === 0 && amt <= s.dia
  const coins = okAmt ? Math.floor(amt * x.pct / 100) : 0
  const go = async () => {
    if (!okAmt || busy) return
    if (!window.confirm(`تبدّل ${big(amt)} ماس بـ ${big(coins)} كوين؟ الماس ده هيتشال من عداد راتب الأسبوع.`)) return
    setBusy(true); setMsg('')
    try { const r = await pb.send('/api/kemet/earn/dia/exchange', { method: 'POST', body: { amount: amt } }); setMsg(`✅ وصلك ${big(r.coins)} كوين`); setV(''); onDone && onDone() } catch (e) { setMsg(e?.response?.message || e?.message || 'حصل خطأ') }
    setBusy(false)
  }
  return (
    <div className="ern-dx">
      <b>🔄 بدّل ماسك بكوينز</b>
      <div className="ern-dx-in"><span>💎</span><input inputMode="numeric" placeholder="اكتب الكمية" value={v} onChange={(e) => setV(e.target.value.replace(/[^\d٠-٩]/g, '').replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)))} /></div>
      <div className="ern-dx-out">🪙 +{big(coins)}</div>
      <small>{big(x.unit)} ماس = {big(x.coins)} كوين · التبديل بمضاعفات {big(x.unit)} بس · {s.carry ? 'الماس اللي تبدّله بيتشال من رصيدك' : 'الماس اللي تبدّله بيتشال من عداد راتب الأسبوع'}</small>
      <div className="ern-dx-quick">{[1, 10, 100].map((k) => k * x.unit).filter((q) => q <= s.dia).map((q) => <button type="button" key={q} onClick={() => setV(String(q))}>{big(q)}</button>)}
        {s.dia >= x.unit && <button type="button" onClick={() => setV(String(Math.floor(s.dia / x.unit) * x.unit))}>الكل</button>}</div>
      <button type="button" className="btn btn-primary" disabled={!okAmt || busy} onClick={go}>استبدال</button>
      {msg && <small className="ern-dx-msg">{msg}</small>}
    </div>
  )
}

// 💎 راتب الماس (أسبوعي): الماس + الأيام + المستوى + جدول الرواتب
const big = (x) => ar(Math.round(x || 0).toLocaleString('en-US'))
function Salary({ s, onDone, roomPct, currency, usdRate }) {
  const usd = currency !== 'egp'
  const ur = usdRate || 50
  const need = s.validH * 60
  const pctMic = Math.min(100, Math.round((s.mic / need) * 100))
  const myEgp = (t) => Math.floor(t.egp * s.hostPct / 100)
  const nx = s.next
  const toNext = nx ? Math.min(100, Math.round((s.dia / nx.dia) * 100)) : 100
  const dd = (x) => new Date(x + 'T12:00:00Z').toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' })
  return (
    <div className="card ern-tg ern-sal">
      <b>💎 راتب الماس <small className="oc-mu">({dd(s.from)} ← {dd(s.to)})</small></b>
      <div className="ern-sal-dia"><small>{s.carry ? 'رصيد ماسك' : 'ماسك الأسبوع ده'}</small><b>💎 {big(s.carry ? s.bal : s.dia)}</b></div>
      {s.carry && s.held > 0 && <div className="ern-tg-bonus">⏳ {big(s.held)} ماس محجوزين لراتب الأسبوع اللي فات لحد ما الإدارة تصرفه</div>}
      <div className="ern-tg-today">
        <div className="ern-tg-row"><span>النهارده على المايك</span><span>{hm(s.mic)} / {hm(need)}</span></div>
        <div className="ern-bar"><i style={{ width: pctMic + '%' }} /></div>
      </div>
      <div className="ern-tg-kpis">
        <div><small>أيام صالحة</small><b>{ar(s.days)}</b></div>
        <div><small>مستواك</small><b>{s.tier ? big(s.tier.dia) : '—'}</b></div>
        <div><small>راتبك المتوقع</small><b>{s.tier ? `${ar(s.pay.host)} ج` : '—'}</b></div>
      </div>
      {s.carry && s.tier && <div className="ern-tg-next">بعد ما تقبض، يفضل في رصيدك <b>{big(s.left)}</b> ماس للأسبوع اللي بعده</div>}
      {s.tier && !s.pay.full && <div className="ern-tg-bonus">⚠️ محتاج {ar(s.tier.days - s.days)} يوم صالح كمان علشان تاخد الراتب كامل — لو مكمّلتش هتاخد {ar(s.missPct)}% بس</div>}
      {nx && <div className="ern-tg-next">
        علشان توصل مستوى <b>{big(nx.dia)}</b>{nx.egp ? ` (راتبك ${ar(myEgp(nx))} ج)` : ''}: فاضل <b>{big(nx.dia - s.dia)}</b> ماس{nx.days > s.days ? ` و${ar(nx.days - s.days)} يوم صالح` : ''}
        <div className="ern-bar"><i style={{ width: toNext + '%' }} /></div>
      </div>}
      {s.see && s.tiers.length > 0 && <div className="ern-sal-grid">
        {s.tiers.map((t) => {
          const egp = myEgp(t)
          return (
            <div key={t.dia} className={`ern-sal-cell ${s.tier && s.tier.dia === t.dia ? 'on' : ''}`}>
              <b>{usd ? `$${(egp / ur).toLocaleString('en-US', { maximumFractionDigits: egp / ur < 100 ? 1 : 0 })}` : `${ar(egp)} ج`}</b>
              {usd && <small>{ar(egp)} ج</small>}
              {(t.days > 0 || t.vip > 0) && <small className="x">{t.days ? `${ar(t.days)} يوم` : ''}{t.days && t.vip ? ' · ' : ''}{t.vip ? `VIP${ar(t.vip)}` : ''}</small>}
              <span>💎 {big(t.dia)}</span>
            </div>
          )
        })}
      </div>}
      {s.ex && <DiaExchange s={s} onDone={onDone} />}
      <small className="ern-wd-note">💎 كل هدية بتديك ماس بعدد كوينزها (هدايا الحظ {ar(s.luckyPct)}%، والكوينز المجانية مابتعملش ماس){roomPct > 0 ? `، ولو الهدية في روم ليها صاحب بتاخد ${ar(100 - roomPct)}% ماس (والـ ${ar(roomPct)}% نصيب صاحب الروم)` : ''}. اليوم الصالح = {hm(need)} على المايك. {s.carry ? 'الماس مابيتمسحش: بيفضل في رصيدك لحد ما توصل مستوى. آخر كل أسبوع (الأحد) بتقبض أعلى مستوى رصيدك وصله، وماس المستوى ده بس بيتشال والباقي يفضل معاك' : 'الراتب بيتحسب كل أسبوع (من الاتنين للأحد) بأعلى مستوى وصلته'}، والإدارة بتراجعه وتصرفه في أرباحك وتقدر تسحبه.</small>
    </div>
  )
}

// 🪙 تحويل الأرباح لكوينز (مرحلة ٤)
function Convert({ d, reload }) {
  const c = d.conv
  const [amt, setAmt] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const ready = Math.max(0, d.available || 0)
  const v = parseInt(String(amt).replace(/[٠-٩]/g, (x) => '٠١٢٣٤٥٦٧٨٩'.indexOf(x)), 10) || 0
  const coins = Math.floor(v / c.rate * c.per)
  // 💵 مبالغ ثابتة: بالدولار لو العملة دولار/الاتنين، وبالجنيه لو جنيه بس (بأسعارنا: الجنيه = rate أرباح)
  const usd = d.currency !== 'egp'
  const ur = d.usdRate || 50
  const tiers = (usd ? [1, 5, 10, 30, 50, 100] : [50, 100, 250, 500, 1000, 2500])
    .map((x) => ({ label: usd ? `$${ar(x)}` : `${ar(x)} ج`, amount: Math.round((usd ? x * ur : x) * c.rate) }))
    .filter((t) => t.amount >= c.min)
  const go = async () => {
    setMsg('')
    if (v < c.min) { setMsg(`أقل تحويل ${n(c.min)} أرباح`); return }
    if (!window.confirm(`تحويل ${n(v)} أرباح إلى ${n(cv(coins))} كوين؟\nالتحويل مابيرجعش.`)) return
    setBusy(true)
    try { const r = await pb.send('/api/kemet/earn/convert', { method: 'POST', body: { amount: v } }); setAmt(''); setMsg(`✅ وصلك ${n(cv(r.coins))} كوين`); reload() } catch (e) { setMsg(e?.response?.message || e?.message || 'حصل خطأ') } finally { setBusy(false) }
  }
  return (
    <div className="card ern-cv">
      <b>🪙 حوّل أرباحك لكوينز {c.mode === 'plus10' && <span className="ern-chip on">+10% زيادة</span>}</b>
      <small className="ern-wd-note">كل {n(c.rate)} أرباح = {n(cv(c.per))} كوين. من الأرباح الجاهزة بس ({n(ready)}).</small>
      <div className="ern-tiers">
        {tiers.map((t) => (
          <button type="button" key={t.amount} className={`ern-tier ${v === t.amount ? 'on' : ''}`} disabled={t.amount > ready} onClick={() => setAmt(String(t.amount))}>
            <b>{t.label}</b>
            <span>🪙 {n(cv(Math.floor(t.amount / c.rate * c.per)))}</span>
          </button>
        ))}
      </div>
      <div className="ern-wd-amt">
        <input inputMode="numeric" placeholder={`عدد الأرباح (أقل حاجة ${n(c.min)})`} value={amt} onChange={(e) => setAmt(e.target.value)} />
        <button type="button" className="ern-chip" disabled={ready < c.min} onClick={() => setAmt(String(ready))}>الكل</button>
      </div>
      {v > 0 && <div className="ern-cv-out">هتاخد <b>{n(cv(coins))}</b> كوين</div>}
      <button type="button" className="btn-primary" disabled={busy || v < c.min || v > ready} onClick={go}>{busy ? 'لحظة...' : 'حوّل'}</button>
      {msg && <small className="ern-wd-msg">{msg}</small>}
    </div>
  )
}

function Withdraw({ d, reload }) {
  const w = d.wd
  const readyEgp = Math.max(0, Math.floor((d.available || 0) / (d.rate || 100)))
  const [f, setF] = useState(() => ({ egp: '', method: w.last?.method && w.methods.some((m) => m[0] === w.last.method) ? w.last.method : w.methods[0]?.[0], account: w.last?.account || '', holder: w.last?.holder || '', bank: w.last?.bank || '' }))
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }))
  const left = w.monthMax ? Math.max(0, w.monthMax - w.monthUsed) : Infinity
  const maxEgp = Math.min(readyEgp, left)
  const send = async () => {
    setMsg('')
    const egp = parseInt(String(f.egp).replace(/[٠-٩]/g, (x) => '٠١٢٣٤٥٦٧٨٩'.indexOf(x)), 10)
    if (!(egp >= w.minW)) { setMsg(`أقل سحب ${ar(w.minW)} جنيه`); return }
    const label = w.methods.find((m) => m[0] === f.method)?.[1]
    if (!window.confirm(`تأكيد طلب سحب ${ar(egp)} جنيه على ${label}\n${f.account}\n\nالمبلغ هيتخصم من أرباحك الجاهزة لحد ما الطلب يتراجع.`)) return
    setBusy(true)
    try { await pb.send('/api/kemet/earn/withdraw', { method: 'POST', body: { ...f, egp } }); setF((x) => ({ ...x, egp: '' })); setMsg('✅ الطلب اتبعت — هيوصلك إشعار لما يتحوّل'); reload() } catch (e) { setMsg(e?.response?.message || e?.message || 'حصل خطأ') } finally { setBusy(false) }
  }
  const [shot, setShot] = useState(null)
  const showProof = async (r) => {
    try { setShot(await pb.send('/api/kemet/earn/withdraw/proof', { method: 'GET', query: { id: r.id } })) } catch { setMsg('مش قادر أفتح صورة التحويل دلوقتي') }
  }
  const Support = () => w.support ? <Link className="tp-help" to={`/dm/${w.support.uid}`}>💬 كلّم الدعم</Link> : null
  const cancel = async (id) => {
    if (!window.confirm('تلغي طلب السحب؟ المبلغ هيرجع لأرباحك الجاهزة.')) return
    setBusy(true)
    try { await pb.send('/api/kemet/earn/withdraw/cancel', { method: 'POST', body: { id } }); reload() } catch (e) { setMsg(e?.response?.message || 'حصل خطأ') } finally { setBusy(false) }
  }
  return (
    <div className="card ern-wd">
      <b>💸 سحب الأرباح</b>
      {w.can ? <>
        <div className="ern-wd-ready">جاهز للسحب: <b>{ar(readyEgp)} ج</b>{w.monthMax ? <small> · باقي الشهر ده {ar(left)} ج</small> : null}</div>
        <div className="ern-wd-amt">
          <input inputMode="numeric" placeholder={`المبلغ بالجنيه (أقل حاجة ${ar(w.minW)})`} value={f.egp} onChange={(e) => set('egp', e.target.value)} />
          <button type="button" className="ern-chip" disabled={maxEgp < w.minW} onClick={() => set('egp', String(maxEgp))}>الكل</button>
        </div>
        <div className="ern-chips">
          {w.methods.map(([k, t]) => <button type="button" key={k} className={`ern-chip ${f.method === k ? 'on' : ''}`} onClick={() => set('method', k)}>{t}</button>)}
        </div>
        <input dir="ltr" inputMode={HINT[f.method]?.mode} placeholder={HINT[f.method]?.ph} value={f.account} onChange={(e) => set('account', e.target.value)} />
        {!WALLET[f.method] && <input placeholder={f.method === 'bank' ? 'اسم صاحب الحساب زي ما هو في البنك' : 'الاسم اللي على حساب إنستاباي'} value={f.holder} onChange={(e) => set('holder', e.target.value)} />}
        {f.method === 'bank' && <input placeholder="اسم البنك" value={f.bank} onChange={(e) => set('bank', e.target.value)} />}
        <button type="button" className="btn btn-primary" disabled={busy || readyEgp < w.minW} onClick={send}>{readyEgp < w.minW ? `محتاج ${ar(w.minW)} ج جاهزين على الأقل` : 'اطلب السحب'}</button>
        <small className="ern-wd-note">التحويل بيتعمل يدوي من الإدارة. السحب {w.freqText}{w.monthMax ? ` · حد أقصى ${ar(w.monthMax)} ج في الشهر` : ''}. بياناتك بتظهر للإدارة بس.</small>
      </> : <div className="ern-wd-why">{w.why}{w.nextAt ? ` — تقدر تطلب تاني ${day(w.nextAt)}` : ''}</div>}
      {msg && <div className="ern-wd-msg">{msg}</div>}
      {w.list.length > 0 && <div className="ern-wd-list">
        {w.list.map((r) => (
          <div key={r.id} className="ern-wd-item">
            <div className="ern-row">
              <span>
                {ar(r.egp)} ج · {MNAME[r.method] || r.method}
                <small>طلب <b dir="ltr">{r.no}</b> · {when(r.created)} · <i dir="ltr">{r.account}</i>{r.ref ? ` · رقم العملية ${r.ref}` : ''}{r.note ? ` · ${r.note}` : ''}</small>
              </span>
              <span className="ern-wd-side">
                <em className={`ern-st ${ST[r.status]?.[1]}`}>{ST[r.status]?.[0]}</em>
                {r.status === 'pending' && <button type="button" className="ern-chip" disabled={busy} onClick={() => cancel(r.id)}>إلغاء</button>}
              </span>
            </div>
            <WdSteps status={r.status} />
            <div className="ern-wd-acts">
              {r.hasProof && <button type="button" className="ern-chip" onClick={() => showProof(r)}>🧾 صورة التحويل</button>}
              {(r.status === 'rejected' || (r.status === 'pending' && Date.now() - new Date(String(r.created).replace(' ', 'T')).getTime() > 2 * 86400000)) && <Support />}
            </div>
          </div>
        ))}
      </div>}
      {w.list.length > 0 && !w.list.some((r) => r.status === 'rejected') && <div className="ern-wd-acts"><Support /></div>}
      {shot && <div className="ern-shot" role="dialog" aria-label="صورة التحويل" onClick={() => setShot(null)}>
        <div onClick={(e) => e.stopPropagation()}>
          <b>🧾 صورة التحويل — طلب <span dir="ltr">{shot.no}</span></b>
          <img src={shot.proof} alt="صورة التحويل" />
          <button type="button" className="btn btn-primary" onClick={() => setShot(null)}>قفل</button>
        </div>
      </div>}
    </div>
  )
}

// 🗂️ تبويبات: التارجت / تحويل لكوينز / سحب
function Tabs({ d, reload, tab, setTab }) {
  const all = [d.sal && ['sal', '💎 الراتب'], !d.sal && d.tgt && ['tgt', '🏅 التارجت'], d.conv && ['conv', '🪙 تحويل لكوينز'], d.wd && ['wd', '💸 السحب']].filter(Boolean)
  if (!all.length) return null
  const cur = all.some((x) => x[0] === tab) ? tab : all[0][0]
  return (
    <>
      {all.length > 1 && <div className="ern-tabs" role="tablist">
        {all.map(([k, t]) => <button type="button" role="tab" key={k} aria-selected={cur === k} className={cur === k ? 'on' : ''} onClick={() => setTab(k)}>{t}</button>)}
      </div>}
      {cur === 'sal' && <Salary s={d.sal} onDone={reload} roomPct={d.roomPct} currency={d.currency} usdRate={d.usdRate} />}
      {cur === 'tgt' && <Target t={d.tgt} />}
      {cur === 'conv' && <Convert d={d} reload={reload} />}
      {cur === 'wd' && <Withdraw d={d} reload={reload} />}
    </>
  )
}

// 💎 أرباحي: بقت تبويب جوه «محفظتي» (جنب الشحن) بدل صفحة لوحدها
export function EarningsPanel() {
  const [d, reload] = useEarnings()
  const [tab, setTab] = useState(null)
  const tabsRef = useRef(null)
  const exchange = () => { setTab('conv'); setTimeout(() => tabsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50) }
  return (
      <div className="list list-tight ern ern-in-wallet">
        {!d && <p className="empty">بيحمّل...</p>}
        {d && !d.show && <p className="empty">نظام الأرباح لسه مش شغال.</p>}
        {d?.show && <>
          {d.pending && (
            <div className="card ern-note">
              <b>📢 تغيير جاي في سياسة الأرباح — يبدأ {day(d.pending.at)}</b>
              {d.pending.changes.map((c, i) => <div key={i}>{c.q}: {c.from} ← <b>{c.to}</b></div>)}
              <small>السبب: {d.pending.reason}. الأرباح اللي كسبتها قبل كده مابتتغيرش.</small>
            </div>
          )}
          {!d.on && <div className="card ern-note">⏸ حساب الأرباح متوقف مؤقتاً. أرباحك القديمة زي ما هي.</div>}
          {d.on && !d.eligible && <div className="card ern-note">الأرباح لأعضاء الوكالات بس. <Link to="/agencies">شوف الوكالات</Link></div>}
          <div className="card ern-hero">
            {/* 💎 نظام الراتب: الماس الحقيقي هو «رصيد ماسك» (كان الكارت ده بيعرض أرباح النظام القديم بس، فبيطلع ٠) */}
            {d.sal ? <>
              <small>{d.sal.carry ? 'رصيد ماسك' : 'ماسك الأسبوع ده'}</small>
              <b>💎 {Math.round((d.sal.carry ? d.sal.bal : d.sal.dia) || 0).toLocaleString('en-US')}</b>
              <span>الماس بيتحسب راتب آخر كل أسبوع</span>
            </> : <>
              <small>رصيد الأرباح</small>
              <b>💎 {n(d.total)}</b>
              <span>≈ {both(d, d.total)}</span>
            </>}
            <div className="ern-split">
              {d.sal ? <div><small>رواتب جاهزة للسحب</small><b>{both(d, d.available).split(' · ')[0]}</b></div>
                : <div><small>جاهزة</small><b>{n(d.available)}</b></div>}
              {(d.holdDays > 0 || d.held > 0) && <div><small>في الانتظار{d.holdDays > 0 ? ` (${ar(d.holdDays)} أيام)` : ''}</small><b>{n(d.held)}</b></div>}
            </div>
            {d.conv && <button type="button" className="btn btn-primary ern-xbtn" onClick={exchange}>🔄 تبادل لكوينز</button>}
          </div>
          <div ref={tabsRef} />
          <Tabs d={d} reload={reload} tab={tab} setTab={setTab} />
          <div className="ern-kpis">
            <div className="card"><small>النهارده</small><b>{n(d.today)}</b></div>
            <div className="card"><small>الأسبوع ده</small><b>{n(d.week)}</b></div>
            <div className="card"><small>الشهر ده</small><b>{n(d.month)}</b></div>
          </div>
          <div className="card ern-rules">
            <b>إزاي بتكسب؟</b>
            {d.sal ? <div>💎 الهدايا بتديك ماس، وراتبك كل أسبوع حسب مستواك في تبويب «💎 الراتب».</div>
              : <div>🎁 {ar(d.hostPct)}% من قيمة أي هدية بتوصلك بكوينز مدفوعة{d.video ? ` (+${ar(d.video)}% لهدايا الفيديو)` : ''}.</div>}
            <div>🆓 الكوينز المجانية {d.free === 'no' ? 'وكوينز الألعاب وهدايا الحظ مابتعملش أرباح' : d.free === 'half' ? 'بتعمل نص النسبة' : 'بتعمل نفس النسبة'}.</div>
            <div>{d.holdDays > 0 ? <>⏳ الأرباح الجديدة بتستنى {ar(d.holdDays)} أيام قبل ما تبقى جاهزة.</> : '⚡ الماس بينزل جاهز على طول أول ما توصلك الهدية.'}</div>
            <div>🏢 عمولة الوكيل من نصيب الشات — مابتتخصمش منك.</div>
          </div>
          <div className="card">
            <b>آخر الأرباح</b>
            {d.recent.length === 0 ? <p className="empty">لسه مفيش أرباح</p> : d.recent.map((r, i) => (
              <div key={i} className="ern-row">
                {r.kind === 'dia' ? <span>{r.base < 0 ? (r.use === 'sal' ? '💎 اتقبض راتب (اتشال من رصيدك)' : '🔄 تبديل ماس بكوينز') : `💎 ماس${r.from ? ' — هدية من ' + r.from : ''}`}<small>{when(r.created)}</small></span>
                  : ['hsal', 'asal'].includes(r.kind) ? <span>{r.kind === 'hsal' ? '💎 راتب الماس' : '🏢 راتب الوكيل (من مضيف في وكالتك)'}<small>{when(r.created)}</small></span>
                  : ['withdraw', 'wd_back', 'newbie', 'invite', 'bonus', 'convert', 'salary'].includes(r.kind)
                  ? <span>{({ withdraw: '💸 طلب سحب', wd_back: '↩️ رجوع طلب سحب', newbie: '🌱 مكافأة مضيف جديد', invite: '🤝 مكافأة جلب مضيف', bonus: '🏅 بونص التارجت', convert: `🪙 تحويل لـ ${n(r.base)} كوين`, salary: '💼 راتب الشهر' })[r.kind]}<small>{when(r.created)}{r.avail > Date.now() ? ' · في الانتظار' : ''}</small></span>
                  : <span>{r.kind === 'agent' ? '🏢 عمولة وكالة' : r.kind === 'room' ? `🏠 نصيب الروم${r.from ? ' — هدية من ' + r.from : ''}` : `🎁 هدية${r.from ? ' من ' + r.from : ''}`}<small>{when(r.created)} · {ar(r.pct)}% من {n(r.base)} كوين{r.avail > Date.now() ? ' · في الانتظار' : ''}</small></span>}
                {r.kind === 'dia' ? <b className={r.base < 0 ? 'neg' : 'dia'}>{r.base < 0 ? '−' : '+'}{big(Math.abs(r.base) * 30)} 💎</b> : <b className={r.amount < 0 ? 'neg' : ''}>{r.amount > 0 ? '+' : ''}{n(r.amount)}</b>}
              </div>
            ))}
          </div>
        </>}
      </div>
  )
}
