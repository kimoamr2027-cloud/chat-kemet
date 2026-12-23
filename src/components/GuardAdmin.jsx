// 🛡 CHAT KEMET GUARD — SMART CHAT FILTER V1.0 — لوحة الإدارة
// كل حاجة هنا بتكلم السيرفر (/api/kemet/guard/*)، والسيرفر هو اللي بيفلتر ويعاقب. مفيش أي زرار وهمي.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { pb } from '../pb/client.js'
import { Switch } from './ui.jsx'
import '../guard.css'

const api = (path, body, method) => pb.send('/api/kemet/guard' + path, body ? { method: method || 'POST', body } : { method: 'GET' })
const errMsg = (e) => e?.response?.message || e?.message || 'Error'

const T = {
  ar: {
    title: 'كيمت جارد', sub: 'الفلتر الذكي للشات V1.0', on: 'شغال', off: 'مقفول', ver: 'نسخة ', lang: 'EN',
    tabs: { home: 'نظرة عامة', words: 'الكلمات الممنوعة', allow: 'الاستثناءات', test: 'جرّب الفلتر', cfg: 'الإعدادات', log: 'سجل المخالفات', backup: 'نسخ احتياطي' },
    kWords: 'كلمة ممنوعة', kAllow: 'استثناء', kViol: 'مخالفة (١٤ يوم)', kReview: 'تحت المراجعة',
    days: 'المخالفات آخر ١٤ يوم', blocked: 'اتمنعت', masked: 'اتغطت بنجوم', cats: 'حسب النوع', review: 'أعضاء محتاجين متابعة', noReview: 'مفيش حد محتاج مراجعة دلوقتي ✓',
    mutedTill: 'مكتوم لحد', suspTill: 'موقوف لحد', pts: 'نقاط', pending: 'مستني قرارك', banned: 'محظور',
    unmute: 'فك الكتم', unsuspend: 'فك الإيقاف', dismiss: 'تجاهل وصفّر', ban: 'حظر نهائي', confirmBan: 'متأكد؟ الحظر النهائي هيمنع العضو من التطبيق كله.',
    search: 'دوّر على كلمة…', all: 'الكل', add: 'إضافة', bulkPh: 'اكتب كلمة أو أكتر — افصل بفاصلة أو سطر جديد', bulkAllowPh: 'كلمات مسموحة دايماً (زي أسماء بتتشابه مع كلمة ممنوعة)',
    added: (a, d) => `اتضاف ${a}${d ? ` — ${d} موجودين قبل كده` : ''}`, cat: 'النوع', sev: 'الخطورة', mode: 'المطابقة', modeWord: 'كلمة كاملة', modeContains: 'جوه أي كلام',
    alts: 'أشكال تانية (فرانكو/إملاء)', altsPh: 'مثلاً: 5awal، khawal', save: 'حفظ', cancel: 'إلغاء', edit: 'تعديل', del: 'حذف', confirmDel: 'تحذف', saved: 'اتحفظ ✓', deleted: 'اتمسحت',
    empty: 'مفيش نتايج', prev: 'السابق', next: 'التالي', total: 'الإجمالي', enabled: 'مفعّلة', disabled: 'متوقفة',
    testPh: 'اكتب أي رسالة… النتيجة بتظهر وانت بتكتب', area: 'المكان', would: { block: 'هتتمنع قبل ما توصل', mask: 'هتوصل والكلمة متغطية بنجوم', allow: 'هتتبعت عادي' },
    result: 'شكلها بعد الفلتر', norm: 'شكلها بعد التطبيع (اللي السيرفر بيقارن بيه)', found: 'اللي اتلقط', link: 'فيها لينك ممنوع', offNote: 'الفلتر مقفول — الرسايل بتعدي على الكلمات القديمة بس',
    how: { word: 'كلمة', spaced: 'حروف متفرقة', joined: 'كلمتين لازقين', contains: 'جوه الكلام', masked: 'حروف متغطية' },
    gOn: 'تشغيل الفلتر', gOnHint: 'لو قفلته، السيرفر بيرجع للكلمات القديمة زي الأول (مفيش حاجة بتبوظ)',
    rules: 'قواعد كشف التحايل', rule: { repeats: 'الحروف المكررة (كلللب)', leet: 'الأرقام بدل الحروف (sh1t)', symbols: 'الرموز جوه الكلمة (ك.ل.ب ، f*ck)', spaced: 'المسافات بين الحروف (ك ل ب)', joined: 'كلمتين لازقين (كل ب)', affixes: 'البدايات والنهايات (يا، ال، ـة، ـين)' },
    areasT: 'الأماكن (كل مكان ليه إعداداته)', areas: { room: 'شات الغرف', dm: 'الرسايل الخاصة', live: 'تعليقات اللايف', name: 'أسماء الأعضاء', bio: 'النبذة', roomname: 'أسماء الغرف' },
    aOn: 'شغال هنا', act: 'الإجراء', actBlock: 'منع قبل التوصيل', actMask: 'غطّي الكلمة بنجوم', links: 'منع اللينكات', spam: 'منع السبام', punish: 'عقوبات',
    ladder: 'العقوبات (النقاط = خطورة الكلمة، وبتتحسب خلال فترة)', window: 'الفترة (ساعة)', warn: 'تحذير من', muteAt: 'كتم مؤقت من', muteMin: 'مدة الكتم (دقيقة)', suspendAt: 'إيقاف مؤقت من', suspendH: 'مدة الإيقاف (ساعة)', reviewAt: 'مراجعة الإدارة من',
    ladderNote: 'الحظر النهائي مابيحصلش لوحده أبداً — العضو بيتحول للمراجعة، وانت اللي بتقرر.',
    spamT: 'السبام', rate: 'أقصى رسايل', rateSec: 'خلال (ثانية)', repeat: 'نفس الرسالة كام مرة', repeatSec: 'خلال (ثانية)', run: 'أقصى حرف متكرر ورا بعض',
    domains: 'لينكات مسموحة', domainsPh: 'chatkemet.pages.dev', saveCfg: 'حفظ الإعدادات', unsaved: 'فيه تعديلات ماتحفظتش', hist: 'النسخ السابقة (رجوع)', restore: 'رجّع النسخة دي', confirmRestore: 'ترجع الإعدادات للنسخة دي؟',
    logF: 'فلتر', uidPh: 'رقم العضو (اختياري)', priv: '🔒 رسالة خاصة — النص مش محفوظ', lvl: { warn: 'تحذير', mute: 'كتم', suspend: 'إيقاف', review: 'مراجعة' },
    exp: 'تحميل نسخة (JSON)', imp: 'استيراد نسخة', impMerge: 'دمج مع الموجود', impReplace: 'استبدال كل الكلمات', confirmReplace: 'هيتمسح كل الكلمات الحالية ويتحط مكانها اللي في الملف. متأكد؟', imported: (a) => `اتضاف ${a} كلمة`,
    backupNote: 'النسخة فيها الكلمات والاستثناءات والإعدادات بس (مفيش بيانات أعضاء). خد نسخة قبل أي تعديل كبير.',
    catN: { insult: 'شتيمة', sexual: 'جنسي', religion: 'ديني', racism: 'عنصري', drugs: 'مخدرات', spam: 'سبام', other: 'أخرى', link: 'لينك' },
    sevN: ['', 'خفيفة', 'متوسطة', 'شديدة'], loading: 'بيحمّل…', retry: 'جرب تاني',
  },
  en: {
    title: 'Kemet Guard', sub: 'Smart Chat Filter V1.0', on: 'Active', off: 'Off', ver: 'v', lang: 'ع',
    tabs: { home: 'Overview', words: 'Blocked words', allow: 'Exceptions', test: 'Live test', cfg: 'Settings', log: 'Violations', backup: 'Backup' },
    kWords: 'blocked words', kAllow: 'exceptions', kViol: 'violations (14d)', kReview: 'under review',
    days: 'Violations, last 14 days', blocked: 'Blocked', masked: 'Masked', cats: 'By category', review: 'Members needing attention', noReview: 'Nobody needs review right now ✓',
    mutedTill: 'Muted until', suspTill: 'Suspended until', pts: 'points', pending: 'Awaiting decision', banned: 'Banned',
    unmute: 'Unmute', unsuspend: 'Lift suspension', dismiss: 'Dismiss & reset', ban: 'Permanent ban', confirmBan: 'Are you sure? A permanent ban blocks this member from the whole app.',
    search: 'Search words…', all: 'All', add: 'Add', bulkPh: 'One or more words — separate with commas or new lines', bulkAllowPh: 'Always-allowed words (e.g. names similar to a blocked word)',
    added: (a, d) => `Added ${a}${d ? ` — ${d} already existed` : ''}`, cat: 'Category', sev: 'Severity', mode: 'Match', modeWord: 'Whole word', modeContains: 'Anywhere',
    alts: 'Variants (Franco / spelling)', altsPh: 'e.g. 5awal, khawal', save: 'Save', cancel: 'Cancel', edit: 'Edit', del: 'Delete', confirmDel: 'Delete', saved: 'Saved ✓', deleted: 'Deleted',
    empty: 'No results', prev: 'Prev', next: 'Next', total: 'Total', enabled: 'On', disabled: 'Off',
    testPh: 'Type any message… results update as you type', area: 'Area', would: { block: 'Blocked before delivery', mask: 'Delivered with the word masked', allow: 'Delivered normally' },
    result: 'After filtering', norm: 'Normalized (what the server compares)', found: 'Matches', link: 'Contains a blocked link', offNote: 'Filter is off — messages only go through the legacy word list',
    how: { word: 'word', spaced: 'spaced letters', joined: 'joined words', contains: 'inside text', masked: 'masked letters' },
    gOn: 'Enable filter', gOnHint: 'When off, the server falls back to the legacy word list (nothing breaks)',
    rules: 'Bypass detection rules', rule: { repeats: 'Repeated letters (fuuuck)', leet: 'Numbers for letters (sh1t)', symbols: 'Symbols inside words (f.u.c.k, f*ck)', spaced: 'Spaces between letters (f u c k)', joined: 'Split words (fu ck)', affixes: 'Arabic prefixes & suffixes' },
    areasT: 'Areas (independent settings)', areas: { room: 'Room chat', dm: 'Private messages', live: 'Live comments', name: 'Usernames', bio: 'Bios', roomname: 'Room names' },
    aOn: 'Active here', act: 'Action', actBlock: 'Block before delivery', actMask: 'Mask with asterisks', links: 'Block links', spam: 'Block spam', punish: 'Punishments',
    ladder: 'Punishments (points = word severity, counted within a window)', window: 'Window (hours)', warn: 'Warn at', muteAt: 'Temp mute at', muteMin: 'Mute length (min)', suspendAt: 'Temp suspension at', suspendH: 'Suspension length (h)', reviewAt: 'Admin review at',
    ladderNote: 'A permanent ban never happens automatically — the member is sent to review and you decide.',
    spamT: 'Spam', rate: 'Max messages', rateSec: 'within (s)', repeat: 'Same message times', repeatSec: 'within (s)', run: 'Max repeated character run',
    domains: 'Allowed link domains', domainsPh: 'chatkemet.pages.dev', saveCfg: 'Save settings', unsaved: 'Unsaved changes', hist: 'Previous versions (rollback)', restore: 'Restore', confirmRestore: 'Restore settings to this version?',
    logF: 'Filter', uidPh: 'Member id (optional)', priv: '🔒 Private message — text not stored', lvl: { warn: 'warn', mute: 'mute', suspend: 'suspend', review: 'review' },
    exp: 'Download backup (JSON)', imp: 'Import backup', impMerge: 'Merge', impReplace: 'Replace all words', confirmReplace: 'All current words will be deleted and replaced by the file. Sure?', imported: (a) => `Added ${a} words`,
    backupNote: 'The backup holds words, exceptions and settings only (no member data). Take one before big changes.',
    catN: { insult: 'Insult', sexual: 'Sexual', religion: 'Religious', racism: 'Racism', drugs: 'Drugs', spam: 'Spam', other: 'Other', link: 'Link' },
    sevN: ['', 'Low', 'Medium', 'High'], loading: 'Loading…', retry: 'Retry',
  },
}
const CATS = ['insult', 'sexual', 'religion', 'racism', 'drugs', 'spam', 'other']
const AREAS = ['room', 'dm', 'live', 'name', 'bio', 'roomname']
const CHAT = { room: 1, dm: 1, live: 1 }
const fmt = (lang, t) => { try { return new Date(typeof t === 'number' ? t : String(t).replace(' ', 'T') + (String(t).endsWith('Z') ? '' : 'Z')).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) } catch { return String(t) } }

export default function GuardAdmin({ showToast }) {
  const [lang, setLang] = useState(() => localStorage.getItem('kg-lang') || 'ar')
  const L = T[lang]
  const [tab, setTab] = useState('home')
  const [ov, setOv] = useState(null)
  const [err, setErr] = useState('')
  const load = useCallback(() => api('').then((r) => { setOv(r); setErr('') }).catch((e) => setErr(errMsg(e))), [])
  useEffect(() => { load() }, [load])
  const toast = (m) => showToast?.(m)
  const toggleLang = () => { const n = lang === 'ar' ? 'en' : 'ar'; setLang(n); localStorage.setItem('kg-lang', n) }
  const total = ov ? ov.stats.days.reduce((a, d) => a + d.n, 0) : 0
  const reviewN = ov ? ov.review.filter((u) => u.review === 'pending').length : 0
  async function setOn(on) {
    try { await api('/cfg', { on }); toast(on ? '🛡 ' + L.on : L.off); load() } catch (e) { toast(errMsg(e)) }
  }
  return (
    <section className="kg" dir={lang === 'ar' ? 'rtl' : 'ltr'} lang={lang}>
      <header className="kg-head kg-glass">
        <div className="kg-brand">
          <span className={`kg-shield ${ov?.cfg.on ? 'is-on' : ''}`} aria-hidden="true">🛡</span>
          <div>
            <h2>{L.title}</h2>
            <p>{L.sub}{ov ? ` · ${L.ver}${ov.cfg.v}` : ''}</p>
          </div>
        </div>
        <div className="kg-head-side">
          {ov && (
            <label className={`kg-status ${ov.cfg.on ? 'on' : 'off'}`}>
              <span className="kg-dot" />{ov.cfg.on ? L.on : L.off}
              <Switch on={ov.cfg.on} onToggle={() => setOn(!ov.cfg.on)} label={L.gOn} />
            </label>
          )}
          <button type="button" className="kg-btn kg-ghost kg-lang" onClick={toggleLang} aria-label="language">{L.lang}</button>
        </div>
      </header>
      {err && <div className="kg-glass kg-err">{err} <button type="button" className="kg-btn kg-ghost" onClick={load}>{L.retry}</button></div>}
      {ov && (
        <div className="kg-kpis">
          <Kpi n={ov.counts.block} label={L.kWords} sub={ov.counts.off ? `${ov.counts.off} ${L.disabled}` : ''} />
          <Kpi n={ov.counts.allow} label={L.kAllow} />
          <Kpi n={total} label={L.kViol} />
          <Kpi n={reviewN} label={L.kReview} warn={reviewN > 0} />
        </div>
      )}
      <nav className="kg-tabs" role="tablist">
        {Object.entries(L.tabs).map(([k, v]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} className={`kg-tab ${tab === k ? 'on' : ''}`} onClick={() => setTab(k)}>{v}</button>
        ))}
      </nav>
      {!ov && !err && <div className="kg-glass kg-loading">{L.loading}</div>}
      {ov && (
        <div className="kg-body" key={tab}>
          {tab === 'home' && <Home ov={ov} L={L} lang={lang} toast={toast} reload={load} />}
          {tab === 'words' && <Words kind="block" L={L} toast={toast} reload={load} />}
          {tab === 'allow' && <Words kind="allow" L={L} toast={toast} reload={load} />}
          {tab === 'test' && <Tester L={L} on={ov.cfg.on} />}
          {tab === 'cfg' && <Settings ov={ov} L={L} lang={lang} toast={toast} reload={load} />}
          {tab === 'log' && <Logs L={L} lang={lang} />}
          {tab === 'backup' && <Backup L={L} toast={toast} reload={load} />}
        </div>
      )}
    </section>
  )
}

function Kpi({ n, label, sub, warn }) {
  return (
    <div className={`kg-kpi kg-glass ${warn ? 'warn' : ''}`}>
      <b>{Number(n || 0).toLocaleString()}</b><span>{label}</span>{sub ? <small>{sub}</small> : null}
    </div>
  )
}

function Home({ ov, L, lang, toast, reload }) {
  const days = useMemo(() => {
    const m = {}
    for (const d of ov.stats.days) { m[d.d] = m[d.d] || { block: 0, mask: 0 }; m[d.d][d.act === 'mask' ? 'mask' : 'block'] += d.n }
    const out = []
    for (let i = 13; i >= 0; i--) { const k = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10); out.push({ k, ...(m[k] || { block: 0, mask: 0 }) }) }
    return out
  }, [ov])
  const max = Math.max(1, ...days.map((d) => d.block + d.mask))
  const cmax = Math.max(1, ...ov.stats.cats.map((c) => c.n))
  async function op(uid, o) {
    if (o === 'ban' && !window.confirm(L.confirmBan)) return
    try { await api('/user', { uid, op: o }); toast(L.saved); reload() } catch (e) { toast(errMsg(e)) }
  }
  return (
    <div className="kg-grid">
      <div className="kg-glass kg-card kg-span2">
        <h3>{L.days}</h3>
        <div className="kg-bars" role="img" aria-label={L.days}>
          {days.map((d) => (
            <div key={d.k} className="kg-bar" title={`${d.k}: ${L.blocked} ${d.block} · ${L.masked} ${d.mask}`}>
              <div className="kg-bar-stack" style={{ height: `${((d.block + d.mask) / max) * 100}%` }}>
                {d.mask > 0 && <span className="m" style={{ flexGrow: d.mask }} />}
                {d.block > 0 && <span className="b" style={{ flexGrow: d.block }} />}
              </div>
              <small>{Number(d.k.slice(8))}</small>
            </div>
          ))}
        </div>
        <div className="kg-legend"><span><i className="b" />{L.blocked}</span><span><i className="m" />{L.masked}</span></div>
      </div>
      <div className="kg-glass kg-card">
        <h3>{L.cats}</h3>
        {ov.stats.cats.length ? ov.stats.cats.map((c) => (
          <div key={c.cat} className="kg-hbar"><span>{L.catN[c.cat] || c.cat}</span><div><i style={{ width: `${(c.n / cmax) * 100}%` }} /></div><b>{c.n}</b></div>
        )) : <p className="kg-muted">{L.empty}</p>}
      </div>
      <div className="kg-glass kg-card kg-span3">
        <h3>{L.review}</h3>
        {!ov.review.length && <p className="kg-muted">{L.noReview}</p>}
        <div className="kg-people">
          {ov.review.map((u) => (
            <div key={u.uid} className={`kg-person ${u.review === 'pending' ? 'pending' : ''}`}>
              <div className="kg-person-top">
                <b>{u.name || u.uid}</b>
                <span className="kg-pill">{u.pts} {L.pts}</span>
                {u.review === 'pending' && <span className="kg-pill warn">{L.pending}</span>}
                {u.banned && <span className="kg-pill bad">{L.banned}</span>}
              </div>
              <small className="kg-muted">{u.muted ? `${L.mutedTill} ${fmt(lang, u.muted)} ` : ''}{u.suspended ? `${L.suspTill} ${fmt(lang, u.suspended)}` : ''}</small>
              <div className="kg-actions">
                {u.muted > 0 && <button type="button" className="kg-btn kg-ghost" onClick={() => op(u.uid, 'unmute')}>{L.unmute}</button>}
                {u.suspended > 0 && <button type="button" className="kg-btn kg-ghost" onClick={() => op(u.uid, 'unsuspend')}>{L.unsuspend}</button>}
                <button type="button" className="kg-btn kg-ghost" onClick={() => op(u.uid, 'dismiss')}>{L.dismiss}</button>
                {!u.banned && <button type="button" className="kg-btn kg-danger" onClick={() => op(u.uid, 'ban')}>{L.ban}</button>}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function Words({ kind, L, toast, reload }) {
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('')
  const [page, setPage] = useState(1)
  const [data, setData] = useState(null)
  const [bulk, setBulk] = useState('')
  const [nb, setNb] = useState({ cat: 'insult', sev: 2, mode: 'word' })
  const [busy, setBusy] = useState(false)
  const [edit, setEdit] = useState(null)
  const timer = useRef()
  const fetchList = useCallback((qq, cc, pp) => api(`/words?kind=${kind}&q=${encodeURIComponent(qq)}&cat=${cc}&page=${pp}`).then(setData).catch((e) => toast(errMsg(e))), [kind]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { clearTimeout(timer.current); timer.current = setTimeout(() => fetchList(q, cat, page), q ? 250 : 0); return () => clearTimeout(timer.current) }, [q, cat, page, fetchList])
  async function add(e) {
    e.preventDefault()
    if (!bulk.trim() || busy) return
    setBusy(true)
    try {
      const r = await api('/words', { kind, bulk, ...(kind === 'block' ? nb : {}) })
      toast(L.added(r.added, r.dup)); setBulk(''); setPage(1); fetchList(q, cat, 1); reload()
    } catch (er) { toast(errMsg(er)) } finally { setBusy(false) }
  }
  async function save(w) {
    try { await api('/word', { id: w.id, cat: w.cat, sev: w.sev, mode: w.mode, on: w.on, alts: w.alts, w: w.w }); toast(L.saved); setEdit(null); fetchList(q, cat, page) } catch (er) { toast(errMsg(er)) }
  }
  async function del(w) {
    if (!window.confirm(`${L.confirmDel} «${w.w}»؟`)) return
    try { await api('/word', { id: w.id, del: true }); toast(L.deleted); fetchList(q, cat, page); reload() } catch (er) { toast(errMsg(er)) }
  }
  async function toggle(w) {
    try { await api('/word', { id: w.id, on: !w.on }); fetchList(q, cat, page) } catch (er) { toast(errMsg(er)) }
  }
  const pages = data ? Math.max(1, Math.ceil(data.total / data.per)) : 1
  return (
    <div className="kg-stack">
      <form className="kg-glass kg-card kg-add" onSubmit={add}>
        <textarea className="kg-input" rows={3} value={bulk} onChange={(e) => setBulk(e.target.value)} placeholder={kind === 'block' ? L.bulkPh : L.bulkAllowPh} />
        <div className="kg-row">
          {kind === 'block' && <>
            <Sel label={L.cat} value={nb.cat} onChange={(v) => setNb({ ...nb, cat: v })} opts={CATS.map((c) => [c, L.catN[c]])} />
            <Sel label={L.sev} value={nb.sev} onChange={(v) => setNb({ ...nb, sev: Number(v) })} opts={[1, 2, 3].map((s) => [s, L.sevN[s]])} />
            <Sel label={L.mode} value={nb.mode} onChange={(v) => setNb({ ...nb, mode: v })} opts={[['word', L.modeWord], ['contains', L.modeContains]]} />
          </>}
          <button type="submit" className="kg-btn kg-primary" disabled={busy || !bulk.trim()}>{L.add}</button>
        </div>
      </form>
      <div className="kg-glass kg-card">
        <div className="kg-row kg-filters">
          <input className="kg-input kg-search" value={q} onChange={(e) => { setQ(e.target.value); setPage(1) }} placeholder={L.search} />
          {kind === 'block' && (
            <div className="kg-chips">
              <button type="button" className={`kg-chip ${!cat ? 'on' : ''}`} onClick={() => { setCat(''); setPage(1) }}>{L.all}</button>
              {CATS.map((c) => <button key={c} type="button" className={`kg-chip ${cat === c ? 'on' : ''}`} onClick={() => { setCat(c); setPage(1) }}>{L.catN[c]}</button>)}
            </div>
          )}
        </div>
        <p className="kg-muted">{L.total}: {data ? data.total : '…'}</p>
        {data && !data.items.length && <p className="kg-muted kg-center">{L.empty}</p>}
        <ul className="kg-words">
          {data?.items.map((w) => edit?.id === w.id ? (
            <li key={w.id} className="kg-word editing">
              <input className="kg-input" value={edit.w} onChange={(e) => setEdit({ ...edit, w: e.target.value })} aria-label="word" />
              {kind === 'block' && <>
                <div className="kg-row">
                  <Sel label={L.cat} value={edit.cat} onChange={(v) => setEdit({ ...edit, cat: v })} opts={CATS.map((c) => [c, L.catN[c]])} />
                  <Sel label={L.sev} value={edit.sev} onChange={(v) => setEdit({ ...edit, sev: Number(v) })} opts={[1, 2, 3].map((s) => [s, L.sevN[s]])} />
                  <Sel label={L.mode} value={edit.mode} onChange={(v) => setEdit({ ...edit, mode: v })} opts={[['word', L.modeWord], ['contains', L.modeContains]]} />
                </div>
                <label className="kg-field"><span>{L.alts}</span>
                  <input className="kg-input" value={edit.altsText} onChange={(e) => setEdit({ ...edit, altsText: e.target.value })} placeholder={L.altsPh} /></label>
              </>}
              <div className="kg-actions">
                <button type="button" className="kg-btn kg-primary" onClick={() => save({ ...edit, alts: edit.altsText.split(/[,،\n]/).map((x) => x.trim()).filter(Boolean) })}>{L.save}</button>
                <button type="button" className="kg-btn kg-ghost" onClick={() => setEdit(null)}>{L.cancel}</button>
              </div>
            </li>
          ) : (
            <li key={w.id} className={`kg-word ${w.on ? '' : 'off'}`}>
              <div className="kg-word-main">
                <b dir="auto">{w.w}</b>
                {kind === 'block' && <>
                  <span className={`kg-pill c-${w.cat}`}>{L.catN[w.cat] || w.cat}</span>
                  <span className={`kg-sev s${w.sev}`} title={L.sev}>{'●'.repeat(w.sev)}<i>{'●'.repeat(3 - w.sev)}</i></span>
                  {w.mode === 'contains' && <span className="kg-pill">{L.modeContains}</span>}
                  {w.alts?.length > 0 && <small className="kg-muted" dir="auto">+ {w.alts.join('، ')}</small>}
                </>}
              </div>
              <div className="kg-actions">
                <Switch on={w.on} onToggle={() => toggle(w)} label={w.on ? L.enabled : L.disabled} />
                <button type="button" className="kg-btn kg-ghost" onClick={() => setEdit({ ...w, altsText: (w.alts || []).join('، ') })}>{L.edit}</button>
                <button type="button" className="kg-btn kg-ghost kg-x" onClick={() => del(w)} aria-label={L.del}>✕</button>
              </div>
            </li>
          ))}
        </ul>
        {pages > 1 && (
          <div className="kg-pager">
            <button type="button" className="kg-btn kg-ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>{L.prev}</button>
            <span>{page} / {pages}</span>
            <button type="button" className="kg-btn kg-ghost" disabled={page >= pages} onClick={() => setPage(page + 1)}>{L.next}</button>
          </div>
        )}
      </div>
    </div>
  )
}

function Sel({ label, value, onChange, opts }) {
  return (
    <label className="kg-field kg-sel"><span>{label}</span>
      <select className="kg-input" value={value} onChange={(e) => onChange(e.target.value)}>
        {opts.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
    </label>
  )
}

function Tester({ L, on }) {
  const [text, setText] = useState('')
  const [area, setArea] = useState('room')
  const [r, setR] = useState(null)
  const [busy, setBusy] = useState(false)
  const seq = useRef(0)
  useEffect(() => {
    if (!text.trim()) { setR(null); return undefined }
    const n = ++seq.current
    setBusy(true)
    const id = setTimeout(() => {
      api('/test', { text, area }).then((x) => { if (n === seq.current) setR(x) }).catch((e) => { if (n === seq.current) setR({ error: errMsg(e) }) }).finally(() => { if (n === seq.current) setBusy(false) })
    }, 220)
    return () => clearTimeout(id)
  }, [text, area])
  return (
    <div className="kg-stack">
      <div className="kg-glass kg-card">
        <div className="kg-chips">
          {AREAS.map((a) => <button key={a} type="button" className={`kg-chip ${area === a ? 'on' : ''}`} onClick={() => setArea(a)}>{L.areas[a]}</button>)}
        </div>
        <textarea className="kg-input kg-test" rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder={L.testPh} dir="auto" autoFocus />
        {!on && <p className="kg-note">{L.offNote}</p>}
      </div>
      {r && !r.error && (
        <div className={`kg-glass kg-card kg-verdict v-${r.would} ${busy ? 'busy' : ''}`} aria-live="polite">
          <div className="kg-verdict-top"><span className="kg-vicon">{r.would === 'block' ? '⛔' : r.would === 'mask' ? '✱' : '✓'}</span><b>{L.would[r.would]}</b></div>
          {r.link && <p className="kg-pill bad">{L.link}</p>}
          <label className="kg-field"><span>{L.result}</span><output dir="auto">{r.would === 'block' ? '—' : r.masked}</output></label>
          <label className="kg-field"><span>{L.norm}</span><output dir="auto" className="kg-mono">{r.normalized || '—'}</output></label>
          {r.hits.length > 0 && (
            <div className="kg-field"><span>{L.found}</span>
              <ul className="kg-hits">
                {r.hits.map((h, i) => (
                  <li key={i}><b dir="auto">{h.w}</b><span className={`kg-pill c-${h.cat}`}>{L.catN[h.cat] || h.cat}</span><span className="kg-pill">{L.how[h.how] || h.how}</span>
                    {h.tokens.length > 0 && <small className="kg-muted" dir="auto">«{h.tokens.join(' ')}»</small>}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
      {r?.error && <div className="kg-glass kg-err">{r.error}</div>}
    </div>
  )
}

function Num({ label, value, onChange, min, max }) {
  return (
    <label className="kg-field kg-num"><span>{label}</span>
      <input className="kg-input" type="number" inputMode="numeric" min={min} max={max} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  )
}

function Settings({ ov, L, lang, toast, reload }) {
  const [c, setC] = useState(() => JSON.parse(JSON.stringify(ov.cfg)))
  const [domains, setDomains] = useState(ov.cfg.domains.join('، '))
  const [busy, setBusy] = useState(false)
  useEffect(() => { setC(JSON.parse(JSON.stringify(ov.cfg))); setDomains(ov.cfg.domains.join('، ')) }, [ov.cfg.v]) // eslint-disable-line react-hooks/exhaustive-deps
  const dirty = JSON.stringify({ ...c, domains: null }) !== JSON.stringify({ ...ov.cfg, domains: null }) || domains !== ov.cfg.domains.join('، ')
  const setArea = (a, k, v) => setC({ ...c, areas: { ...c.areas, [a]: { ...c.areas[a], [k]: v } } })
  async function save() {
    setBusy(true)
    try { await api('/cfg', { ...c, domains: domains.split(/[\s,،]+/).filter(Boolean) }); toast(L.saved); reload() } catch (e) { toast(errMsg(e)) } finally { setBusy(false) }
  }
  async function restore(at) {
    if (!window.confirm(L.confirmRestore)) return
    try { await api('/restore', { at }); toast(L.saved); reload() } catch (e) { toast(errMsg(e)) }
  }
  return (
    <div className="kg-stack">
      <div className="kg-glass kg-card kg-toggle-row">
        <div><b>{L.gOn}</b><p className="kg-muted">{L.gOnHint}</p></div>
        <Switch on={c.on} onToggle={() => setC({ ...c, on: !c.on })} label={L.gOn} />
      </div>
      <div className="kg-glass kg-card">
        <h3>{L.rules}</h3>
        <div className="kg-toggles">
          {Object.keys(L.rule).map((k) => (
            <div key={k} className="kg-toggle"><span>{L.rule[k]}</span><Switch on={!!c.rules[k]} onToggle={() => setC({ ...c, rules: { ...c.rules, [k]: !c.rules[k] } })} label={L.rule[k]} /></div>
          ))}
        </div>
      </div>
      <h3 className="kg-h">{L.areasT}</h3>
      <div className="kg-areas">
        {AREAS.map((a) => {
          const A = c.areas[a]
          return (
            <div key={a} className={`kg-glass kg-card kg-area ${A.on ? '' : 'off'}`}>
              <div className="kg-toggle"><b>{L.areas[a]}</b><Switch on={A.on} onToggle={() => setArea(a, 'on', !A.on)} label={L.aOn} /></div>
              <div className="kg-seg" role="radiogroup" aria-label={L.act}>
                <button type="button" role="radio" aria-checked={A.action === 'block'} className={A.action === 'block' ? 'on' : ''} onClick={() => setArea(a, 'action', 'block')}>{L.actBlock}</button>
                {CHAT[a] && <button type="button" role="radio" aria-checked={A.action === 'mask'} className={A.action === 'mask' ? 'on' : ''} onClick={() => setArea(a, 'action', 'mask')}>{L.actMask}</button>}
              </div>
              <div className="kg-toggle"><span>{L.links}</span><Switch on={A.links} onToggle={() => setArea(a, 'links', !A.links)} label={L.links} /></div>
              {CHAT[a] && <div className="kg-toggle"><span>{L.spam}</span><Switch on={A.spam} onToggle={() => setArea(a, 'spam', !A.spam)} label={L.spam} /></div>}
              <div className="kg-toggle"><span>{L.punish}</span><Switch on={A.punish} onToggle={() => setArea(a, 'punish', !A.punish)} label={L.punish} /></div>
            </div>
          )
        })}
      </div>
      <div className="kg-glass kg-card">
        <h3>{L.ladder}</h3>
        <div className="kg-nums">
          {[['window', 1, 720], ['warn', 1, 100], ['muteAt', 1, 1000], ['muteMin', 1, 10080], ['suspendAt', 1, 1000], ['suspendH', 1, 720], ['reviewAt', 1, 1000]].map(([k, mn, mx]) => (
            <Num key={k} label={L[k]} value={c.ladder[k]} min={mn} max={mx} onChange={(v) => setC({ ...c, ladder: { ...c.ladder, [k]: v } })} />
          ))}
        </div>
        <p className="kg-note">{L.ladderNote}</p>
      </div>
      <div className="kg-glass kg-card">
        <h3>{L.spamT}</h3>
        <div className="kg-nums">
          {[['rate', 2, 100], ['rateSec', 1, 120], ['repeat', 2, 20], ['repeatSec', 5, 3600], ['run', 5, 200]].map(([k, mn, mx]) => (
            <Num key={k} label={L[k]} value={c.spam[k]} min={mn} max={mx} onChange={(v) => setC({ ...c, spam: { ...c.spam, [k]: v } })} />
          ))}
        </div>
        <label className="kg-field"><span>{L.domains}</span><input className="kg-input" dir="ltr" value={domains} onChange={(e) => setDomains(e.target.value)} placeholder={L.domainsPh} /></label>
      </div>
      <div className={`kg-savebar ${dirty ? 'show' : ''}`}>
        <span>{L.unsaved}</span>
        <button type="button" className="kg-btn kg-ghost" onClick={() => { setC(JSON.parse(JSON.stringify(ov.cfg))); setDomains(ov.cfg.domains.join('، ')) }}>{L.cancel}</button>
        <button type="button" className="kg-btn kg-primary" disabled={busy} onClick={save}>{L.saveCfg}</button>
      </div>
      {ov.hist.length > 0 && (
        <div className="kg-glass kg-card">
          <h3>{L.hist}</h3>
          <ul className="kg-hist">
            {ov.hist.map((h) => (
              <li key={h.at}><span>{L.ver}{h.v} · {fmt(lang, h.at)} · {h.on ? L.on : L.off}</span>
                <button type="button" className="kg-btn kg-ghost" onClick={() => restore(h.at)}>{L.restore}</button></li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

function Logs({ L, lang }) {
  const [f, setF] = useState({ area: '', act: '', uid: '' })
  const [page, setPage] = useState(1)
  const [data, setData] = useState(null)
  const [err, setErr] = useState('')
  useEffect(() => {
    const id = setTimeout(() => api(`/logs?area=${f.area}&act=${f.act}&uid=${encodeURIComponent(f.uid.trim())}&page=${page}`).then((r) => { setData(r); setErr('') }).catch((e) => setErr(errMsg(e))), f.uid ? 300 : 0)
    return () => clearTimeout(id)
  }, [f, page])
  return (
    <div className="kg-glass kg-card">
      <div className="kg-row kg-filters">
        <Sel label={L.area} value={f.area} onChange={(v) => { setF({ ...f, area: v }); setPage(1) }} opts={[['', L.all], ...AREAS.map((a) => [a, L.areas[a]])]} />
        <Sel label={L.act} value={f.act} onChange={(v) => { setF({ ...f, act: v }); setPage(1) }} opts={[['', L.all], ['block', L.blocked], ['mask', L.masked]]} />
        <label className="kg-field"><span>{L.logF}</span><input className="kg-input" dir="ltr" value={f.uid} onChange={(e) => { setF({ ...f, uid: e.target.value }); setPage(1) }} placeholder={L.uidPh} /></label>
      </div>
      {err && <p className="kg-err">{err}</p>}
      {data && !data.items.length && <p className="kg-muted kg-center">{L.empty}</p>}
      <ul className="kg-log">
        {data?.items.map((x) => (
          <li key={x.id}>
            <div className="kg-log-top">
              <span className={`kg-act a-${x.act}`}>{x.act === 'mask' ? '✱' : '⛔'}</span>
              <b>{x.name || x.uid || '—'}</b>
              <span className="kg-pill">{L.areas[x.area] || x.area}</span>
              <span className={`kg-pill c-${x.cat}`}>{L.catN[x.cat] || x.cat}</span>
              {x.lvl && <span className="kg-pill warn">{L.lvl[x.lvl] || x.lvl}</span>}
              <time className="kg-muted">{fmt(lang, x.at)}</time>
            </div>
            <p className="kg-snip" dir="auto">{x.area === 'dm' ? L.priv : x.sn}</p>
          </li>
        ))}
      </ul>
      {data && (
        <div className="kg-pager">
          <button type="button" className="kg-btn kg-ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>{L.prev}</button>
          <span>{page}</span>
          <button type="button" className="kg-btn kg-ghost" disabled={data.items.length < data.per} onClick={() => setPage(page + 1)}>{L.next}</button>
        </div>
      )}
    </div>
  )
}

function Backup({ L, toast, reload }) {
  const [mode, setMode] = useState('merge')
  const file = useRef()
  async function exp() {
    try {
      const j = await api('/export')
      const url = URL.createObjectURL(new Blob([JSON.stringify(j, null, 2)], { type: 'application/json' }))
      const a = document.createElement('a'); a.href = url; a.download = `kemet-guard-${new Date().toISOString().slice(0, 10)}.json`; a.click()
      setTimeout(() => URL.revokeObjectURL(url), 2000)
    } catch (e) { toast(errMsg(e)) }
  }
  async function imp(e) {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    try {
      const j = JSON.parse(await f.text())
      if (mode === 'replace' && !window.confirm(L.confirmReplace)) return
      const r = await api('/import', { words: j.words || [], cfg: j.cfg, replace: mode === 'replace' })
      toast(L.imported(r.added)); reload()
    } catch (er) { toast(errMsg(er)) }
  }
  return (
    <div className="kg-glass kg-card kg-stack">
      <p className="kg-note">{L.backupNote}</p>
      <button type="button" className="kg-btn kg-primary" onClick={exp}>⬇ {L.exp}</button>
      <div className="kg-seg">
        <button type="button" className={mode === 'merge' ? 'on' : ''} onClick={() => setMode('merge')}>{L.impMerge}</button>
        <button type="button" className={mode === 'replace' ? 'on' : ''} onClick={() => setMode('replace')}>{L.impReplace}</button>
      </div>
      <button type="button" className="kg-btn kg-ghost" onClick={() => file.current?.click()}>⬆ {L.imp}</button>
      <input ref={file} type="file" accept="application/json,.json" hidden onChange={imp} />
    </div>
  )
}
