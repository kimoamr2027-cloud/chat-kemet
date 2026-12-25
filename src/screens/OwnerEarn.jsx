// 💎 مركز القيادة → سياسة الأرباح (المالك بس)
// اختيارات جاهزة لكل إعداد (★ = المقترح) + 3 خطط + قاعدة السبع أيام
import { useCallback, useEffect, useMemo, useState } from 'react'
import { ar } from '../utils.js'

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const n = (x) => (x == null ? '—' : ar(Math.round(x)))
const day = (ms) => new Date(ms).toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' })
// باقات الشحن الحالية: ٥٠ كوين داخلي بالجنيه في كل الباقات (العضو بيشوفها ١٥٠٠)
const COINS_PER_EGP = [50, 50]

// 🏅 بونص التارجت للشهر اللي فات: المالك بيراجع ويصرف (مرة واحدة)
function BonusReview({ call, say, on }) {
  const [b, setB] = useState(null)
  const [skip, setSkip] = useState([])
  const [why, setWhy] = useState('')
  const [busy, setBusy] = useState(false)
  const load = useCallback(() => { call('earn/bonus').then(setB).catch(() => setB(null)) }, [call])
  useEffect(load, [load])
  if (!b || (!on && !b.list.length && !b.history.length)) return null
  const pay = async () => {
    if (skip.length && why.trim().length < 3) { say('اكتب سبب الاستبعاد'); return }
    const total = b.list.filter((x) => x.ok && !x.paid && !skip.includes(x.uid)).reduce((a, x) => a + x.bonus, 0)
    if (!window.confirm(`صرف بونص شهر ${b.month}: ${n(total)} أرباح؟ (مرة واحدة ومش بيترجع)`)) return
    setBusy(true)
    try { const r = await call('earn/bonus/pay', { body: { month: b.month, skip, reason: why } }); say(`✅ اتصرف لـ ${n(r.n)} مضيف — ${n(r.total)} أرباح`); setSkip([]); setWhy(''); load() } catch (e) { say(e?.response?.message || e?.message || 'حصل خطأ') } finally { setBusy(false) }
  }
  return (
    <div className="oc-card oe-bonus">
      <h3>🏅 بونص التارجت — شهر {b.month} {b.done ? <i>اتصرف {new Date(b.done.at).toLocaleDateString('ar-EG')} · {n(b.done.n)} مضيف · {n(b.done.total)} أرباح</i> : <i>مستني مراجعتك</i>}</h3>
      {b.list.length === 0 ? <p className="oc-mu sm">محدش وصل لأول مستوى الشهر ده.</p> : (
        <div className="oe-bl">
          {b.list.map((x) => (
            <label key={x.uid} className={`oe-br ${!x.ok || x.paid ? 'dim' : ''}`}>
              {!b.done && x.ok && !x.paid && <input type="checkbox" checked={!skip.includes(x.uid)} onChange={() => setSkip((s) => (s.includes(x.uid) ? s.filter((u) => u !== x.uid) : [...s, x.uid]))} />}
              <span className="nm">{x.name || x.uid}</span>
              <span>{x.tier} · {ar(x.pct)}%</span>
              <span className="oc-mu sm">{ar(x.days)} يوم · {n(x.gifts)} أرباح</span>
              <b>{x.paid ? `✅ ${n(x.paid)}` : !x.ok ? 'مش مستحق' : n(x.bonus)}</b>
            </label>
          ))}
        </div>
      )}
      {!b.done && b.list.some((x) => x.ok && !x.paid) && <div className="oe-bpay">
        {skip.length > 0 && <input className="oe-in" placeholder={`سبب استبعاد ${ar(skip.length)} (بيتسجل في سجل التدقيق)`} value={why} onChange={(e) => setWhy(e.target.value)} />}
        <button type="button" className="oc-btn" disabled={busy} onClick={pay}>صرف البونص ({n(b.list.filter((x) => x.ok && !x.paid && !skip.includes(x.uid)).reduce((a, x) => a + x.bonus, 0))} أرباح)</button>
      </div>}
    </div>
  )
}

// 💼 رواتب المشرفين (الشهر اللي فات) + 🏪 وكلاء الشحن — مرحلة ٤
function Salaries({ call, say }) {
  const [b, setB] = useState(null)
  const [skip, setSkip] = useState([])
  const [why, setWhy] = useState('')
  const [busy, setBusy] = useState(false)
  const load = useCallback(() => { call('earn/salaries').then(setB).catch(() => setB(null)) }, [call])
  useEffect(load, [load])
  if (!b || (!b.amount && !b.history.length)) return null
  const n2 = b.list.filter((x) => !skip.includes(x.uid)).length
  const pay = async () => {
    if (skip.length && why.trim().length < 3) { say('اكتب سبب الاستبعاد'); return }
    if (!window.confirm(`صرف رواتب شهر ${b.month}: ${n(n2)} × ${n(b.amount)} = ${n(n2 * b.amount)} أرباح؟ (مرة واحدة)`)) return
    setBusy(true)
    try { const r = await call('earn/salaries/pay', { body: { month: b.month, skip, reason: why } }); say(`✅ اتصرف لـ ${n(r.n)} — ${n(r.total)} أرباح`); setSkip([]); setWhy(''); load() } catch (e) { say(e?.response?.message || e?.message || 'حصل خطأ') } finally { setBusy(false) }
  }
  return (
    <div className="oc-card oe-bonus">
      <h3>💼 رواتب المشرفين — شهر {b.month} {b.done ? <i>اتصرفت · {n(b.done.n)} × {n(b.done.amount)}</i> : <i>{b.amount ? `${n(b.amount)} أرباح للفرد` : 'مقفولة'}</i>}</h3>
      {b.list.length === 0 ? <p className="oc-mu sm">مفيش فريق إدارة (ضيفهم من قسم الفريق).</p> : (
        <div className="oe-bl">{b.list.map((x) => (
          <label key={x.uid} className={`oe-br ${b.done ? 'dim' : ''}`}>
            {!b.done && b.amount > 0 && <input type="checkbox" checked={!skip.includes(x.uid)} onChange={() => setSkip((s) => (s.includes(x.uid) ? s.filter((u) => u !== x.uid) : [...s, x.uid]))} />}
            <span className="nm">{x.name || x.uid}</span><span>{x.role}</span><span /><b>{b.done ? '✅' : n(b.amount)}</b>
          </label>
        ))}</div>
      )}
      {!b.done && b.amount > 0 && n2 > 0 && <div className="oe-bpay">
        {skip.length > 0 && <input className="oe-in" placeholder={`سبب استبعاد ${ar(skip.length)}`} value={why} onChange={(e) => setWhy(e.target.value)} />}
        <button type="button" className="oc-btn" disabled={busy} onClick={pay}>صرف الرواتب ({n(n2 * b.amount)} أرباح)</button>
      </div>}
    </div>
  )
}
function Sellers({ call, say, pct }) {
  const [list, setList] = useState(null)
  const [who, setWho] = useState('')
  const load = useCallback(() => { call('earn/sellers').then((x) => setList(x.list)).catch(() => setList([])) }, [call])
  useEffect(load, [load])
  if (!list) return null
  const set = async (w, on) => {
    if (!on && !window.confirm('تشيل الوكيل ده؟')) return
    try { const r = await call('earn/sellers', { body: { who: w, on } }); setList(r.list); setWho(''); say(on ? '✅ اتضاف' : 'اتشال') } catch (e) { say(e?.response?.message || e?.message || 'حصل خطأ') }
  }
  return (
    <div className="oc-card oe-bonus">
      <h3>🏪 وكلاء الشحن <i>خصمهم {ar(pct)}% كوينز زيادة على شحنهم، وبيحوّلوا من رصيدهم المشحون لأعضاء</i></h3>
      <div className="oe-bpay" style={{ justifyContent: 'flex-start', marginTop: 0 }}>
        <input className="oe-in" inputMode="numeric" placeholder="رقم العضو" value={who} onChange={(e) => setWho(e.target.value)} />
        <button type="button" className="oc-btn" disabled={!who.trim()} onClick={() => set(who.trim(), true)}>إضافة وكيل</button>
      </div>
      {list.length === 0 ? <p className="oc-mu sm">مفيش وكلاء شحن لسه.</p> : <div className="oe-bl">{list.map((x) => (
        <div key={x.uid} className="oe-br"><span /><span className="nm">{x.name}</span><span className="oc-mu sm">رقم {x.num || '—'}</span><span /><button type="button" className="oc-btn sm" onClick={() => set(x.uid, false)}>شيل</button></div>
      ))}</div>}
    </div>
  )
}

export default function OwnerEarn({ call, say }) {
  const [d, setD] = useState(null)
  const [err, setErr] = useState(false)
  const [draft, setDraft] = useState(null)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const load = useCallback(() => {
    call('earn').then((x) => { setD(x); setDraft({ ...x.cfg }); setErr(false) }).catch(() => setErr(true))
  }, [call])
  useEffect(load, [load])

  const items = useMemo(() => {
    const m = {}
    for (const g of d?.schema || []) for (const it of g.items) m[it.k] = it
    return m
  }, [d])
  const changes = useMemo(() => {
    if (!d || !draft) return []
    const out = []
    if (!!d.cfg.on !== !!draft.on) out.push({ k: 'on', q: 'نظام الأرباح', to: draft.on ? 'شغال' : 'مقفول', live: true })
    for (const k in items) if (!same(d.cfg[k], draft[k])) out.push({ k, q: items[k].q, to: items[k].opts.find((o) => same(o[0], draft[k]))?.[1], live: items[k].live })
    return out
  }, [d, draft, items])

  if (!d || !draft) return err ? <div className="oc-card oc-empty">مش قادر أحمّل الإعدادات — جرّب تاني</div> : <div className="oc-center" style={{ padding: 40 }}><div className="oc-spin" /></div>

  const live = changes.filter((c) => c.live)
  const onlyOff = changes.length === 1 && changes[0].k === 'on' && !draft.on
  const immediate = !d.cfg.on || !live.length || onlyOff
  const needReason = changes.length > 0 && !immediate
  const plan = Object.entries(d.presets).find(([, p]) => Object.keys(items).every((k) => ['wOn', 'tOn', 'cOn'].includes(k) || same(p.cfg[k], draft[k])))?.[0]
  const realPct = COINS_PER_EGP.map((c) => Math.round((draft.hostPct * c) / draft.rate))
  const kinds = Object.fromEntries((d.stats.byKind || []).map((k) => [k.kind, k]))
  const owed = (d.stats.owed ?? d.stats.all ?? 0) / (d.cfg.rate || 100)
  const po = d.stats.payouts || { pending: 0, pendingEgp: 0, paidEgp: 0 }

  const save = async () => {
    if (needReason && reason.trim().length < 3) { say('اكتب سبب التغيير — بيظهر للمضيفين'); return }
    setBusy(true)
    try {
      const r = await call('earn/save', { body: { cfg: draft, reason } })
      say(r.immediate ? '✅ اتحفظ واتطبق' : `📅 اتجدول — هيبدأ ${day(r.pending.at)}`)
      setReason(''); load()
    } catch (e) { say(e?.response?.message || e?.message || 'حصل خطأ') } finally { setBusy(false) }
  }
  const cancel = async () => { setBusy(true); try { await call('earn/cancel', { body: {} }); say('اتلغى التغيير المتجدول'); load() } finally { setBusy(false) } }

  return (
    <div className="oe">
      <div className="oe-top oc-card">
        <div>
          <h3 style={{ margin: 0 }}>💎 نظام الأرباح <i className={d.cfg.on ? 'ok' : 'oc-mu'}>{d.cfg.on ? '● شغال' : '○ مقفول'}</i></h3>
          <p className="oc-mu sm" style={{ margin: '4px 0 0' }}>الأرباح بتتحسب من الكوينز المدفوعة بس، والمضيف بيسحبها بطلب بيتراجع ويتحوّل يدوي.</p>
        </div>
        <button type="button" className={`oe-sw ${draft.on ? 'on' : ''}`} onClick={() => setDraft({ ...draft, on: !draft.on })} aria-label="تشغيل نظام الأرباح"><i /></button>
      </div>

      {d.pending && (
        <div className="oc-alert oe-pend">
          <div><b>📅 تغيير متجدول — هيبدأ {day(d.pending.at)}</b>
            <div className="sm">{(d.pending.changes || []).map((c) => `${c.q}: ${c.from} ← ${c.to}`).join(' · ')}</div>
            <div className="sm oc-mu">السبب اللي ظاهر للمضيفين: {d.pending.reason}</div></div>
          <button type="button" className="oc-btn gh sm" disabled={busy} onClick={cancel}>إلغاء التغيير</button>
        </div>
      )}

      <div className="oc-kpis">
        <div className="oc-card kpi"><small>أرباح المضيفين الشهر ده</small><b className="gold">{n(kinds.gift?.n)}</b><span>{n(kinds.gift?.c)} مضيف</span></div>
        <div className="oc-card kpi"><small>عمولات الوكلاء الشهر ده</small><b>{n(kinds.agent?.n)}</b><span>{n(kinds.agent?.c)} وكيل</span></div>
        <div className="oc-card kpi"><small>كل الأرباح لحد دلوقتي</small><b>{n(d.stats.all)}</b><span>لسه مع المضيفين ≈ {n(owed)} ج</span></div>
        <div className="oc-card kpi"><small>المضيف بياخد فعلياً</small><b className="sm">{realPct[0] === realPct[1] ? ar(realPct[0]) : `${ar(realPct[0])}–${ar(realPct[1])}`}%</b><span>من فلوس الشحن (بالإعدادات اللي قدامك)</span></div>
      </div>

      <div className="oc-card oe-po">
        <div><b>💸 طلبات السحب</b><span className={po.pending ? 'oe-po-n' : 'oc-mu sm'}>{po.pending ? `${n(po.pending)} طلب مستني · ${n(po.pendingEgp)} ج` : 'مفيش طلبات مستنية'}</span><small className="oc-mu sm">اتحوّل لحد دلوقتي {n(po.paidEgp)} ج · السحب {d.cfg.wOn ? 'مفتوح' : 'مقفول'}</small></div>
        <a className="oc-btn" href="#/admin?tab=payouts">افتح الطلبات</a>
      </div>
      <BonusReview call={call} say={say} on={!!d.cfg.tOn} />
      <Salaries call={call} say={say} />
      {d.cfg.on && d.cfg.cOn && <Sellers call={call} say={say} pct={d.cfg.seller} />}
      <div className="oc-card">
        <h3>⚡ خطط جاهزة <i>دوسة واحدة وكل الإعدادات بتتظبط</i></h3>
        <div className="oe-plans">
          {Object.entries(d.presets).map(([k, p]) => (
            <button type="button" key={k} className={`oe-plan ${plan === k ? 'on' : ''}`} onClick={() => setDraft({ ...p.cfg, on: draft.on, wOn: draft.wOn, tOn: draft.tOn, cOn: draft.cOn })}>
              <b>{p.name}</b><span className={k === 'balanced' ? 'oe-rec' : 'oc-mu sm'}>{k === 'balanced' ? '★ مقترحة' : p.note}</span>
              <small>المضيف {ar(p.cfg.hostPct)}% · {items.agent.opts.find((o) => o[0] === p.cfg.agent)?.[1]} · انتظار {items.holdDays.opts.find((o) => o[0] === p.cfg.holdDays)?.[1]}</small>
            </button>
          ))}
        </div>
        <div className="oe-lock">🔒 أي تغيير في إعداد شغال بيتعلن للمضيفين ويبدأ بعد {ar(d.notice)} أيام — في كل الخطط</div>
      </div>

      <div className="oe-groups">
        {d.schema.map((g) => (
          <div key={g.g} className={`oc-card ${g.items.every((i) => !i.live) ? 'oe-later' : ''}`}>
            <h3>{g.t}{g.items.every((i) => !i.live) && <i>بيتحفظ دلوقتي وبيشتغل في المرحلة الجاية</i>}</h3>
            {g.items.map((it) => (
              <div key={it.k} className="oe-opt">
                <div className="oe-q">{it.q}{it.hint && <small>{it.hint}</small>}</div>
                <div className="oe-chips">
                  {it.opts.map(([v, label]) => (
                    <button type="button" key={String(v)} className={`oe-c ${same(draft[it.k], v) ? 'on' : ''} ${same(it.rec, v) ? 'rec' : ''}`} onClick={() => setDraft({ ...draft, [it.k]: v })}>
                      {same(it.rec, v) && <span className="oe-star">★</span>}{label}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>

      <div className={`oc-card oe-save ${changes.length ? 'dirty' : ''}`}>
        {changes.length === 0 ? <p className="oc-mu" style={{ margin: 0 }}>مفيش تغييرات — اختار من فوق</p> : (
          <>
            <h3>📝 التغييرات ({ar(changes.length)})</h3>
            <div className="sm">{changes.map((c) => `${c.q}: ${c.to}`).join(' · ')}</div>
            <div className={`oe-when ${immediate ? 'now' : ''}`}>{immediate
              ? (d.cfg.on ? (onlyOff ? '⏸ الإيقاف فوري — والأرباح القديمة زي ما هي' : '⚡ هيتطبق فوراً (إعدادات المرحلة الجاية بس)') : '⚡ هيتطبق فوراً — النظام مقفول ومحدش بيكسب لسه')
              : `📅 هيتعلن للمضيفين دلوقتي، ويبدأ ${day(Date.now() + d.notice * 86400000)}`}</div>
            {needReason && <input className="oe-in" maxLength={120} placeholder="سبب التغيير (بيظهر للمضيفين)" value={reason} onChange={(e) => setReason(e.target.value)} />}
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="oc-btn" disabled={busy} onClick={save}>{immediate ? 'حفظ' : 'حفظ وجدولة التغيير'}</button>
              <button type="button" className="oc-btn gh" disabled={busy} onClick={() => { setDraft({ ...d.cfg }); setReason('') }}>تراجع</button>
            </div>
          </>
        )}
      </div>

      <div className="oc-grid2">
        <div className="oc-card"><h3>🏆 أعلى الأرباح الشهر ده</h3>
          {d.stats.top.length === 0 ? <p className="oc-mu">لسه محدش كسب</p> : d.stats.top.map((t, i) => <div key={t.uid} className="oc-row"><span>{ar(i + 1)}. {t.name || '—'}</span><b className="gold">{n(t.n)}</b></div>)}</div>
        <div className="oc-card"><h3>📜 سجل تغييرات السياسة <i>مايتمسحش</i></h3>
          {d.history.length === 0 ? <p className="oc-mu">لسه مفيش تغييرات</p> : d.history.map((h, i) => <div key={i} className="oc-row col"><span><b className="gold">{h.by || '—'}</b> {h.action}</span><small>{new Date(String(h.created).replace(' ', 'T')).toLocaleString('ar-EG')}</small></div>)}</div>
      </div>
    </div>
  )
}
