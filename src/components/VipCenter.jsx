// 👑 مركز VIP (لوحة الأدمن): كل حاجة خاصة بالـ VIP في مكان واحد
// المستويات (شاشة لكل مستوى بكل قطعه ومعاينة كاملة) · الأقسام · الدخلات · الإطارات · الأعضاء
// مفيش هنا أي تعديل على الأسعار أو الكوينز أو المحفظة: عرض وتعديل قطع بس
import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { pb } from '../pb/client.js'
import { VIP_LEVELS, useVips, useVipExtra, saveVipExtra } from '../vip.js'
import { RoyalFrame, RoyalMicWave, RoyalBubble, RoyalBanner, RoyalEntrance, royalArt } from './VipRoyal.jsx'
import { useVipArt } from '../vipArt.js'
import { useUser, useAvatar } from '../dm.js'
import { ar } from '../utils.js'
import './vip-royal.css'
import { BUBBLE_TESTS } from '../assetRegistry.js'

// 🧪 جرّب الفقاعة بطول رسايل مختلفة (الزخارف لازم تفضل ثابتة)
const MSG_TESTS = [['one', 'سطر'], ['en', 'English'], ['long', 'كلمة طويلة'], ['five', '٥ سطور'], ['twenty', '٢٠ سطر']]

const VipArtStudio = lazy(() => import('./VipArtStudio.jsx'))
const VipManage = lazy(() => import('./VipManage.jsx'))
const CustomEntryAdmin = lazy(() => import('./CustomEntryAdmin.jsx'))
const FrameCatAdmin = lazy(() => import('./FrameCatAdmin.jsx'))

const AssetHealth = lazy(() => import('./AssetHealth.jsx'))
const VIEWS = [['manage', '🛠 مركز الإدارة'], ['levels', '👑 المستويات'], ['pieces', '🧩 الأقسام'], ['entries', '🎬 الدخلات'], ['frames', '🖼️ إطارات المتجر'], ['members', '👥 الأعضاء'], ['health', '🩺 صحة الأصول']]
const PIECES = [['frame', '🖼️', 'الإطار'], ['wave', '🌊', 'موجة المايك'], ['bubble', '💬', 'فقاعة الرسالة'], ['badge', '🏅', 'الشارة']]
const ORIG = { frame: 'round_avatar', wave: 'mic_wave', bubble: 'message_bubble' }
const DAY = 86400000
const err = (e) => e?.response?.message || e?.message || 'حصلت مشكلة'
const wait = <p className="empty">بيحمّل...</p>

// كل قطع اللوحة (منشورة/مسودة/مخفية) — بنجيبها مرة واحدة
function useArtList(showToast) {
  const [list, setList] = useState(null)
  useEffect(() => {
    pb.send('/api/kemet/vipart/all', { method: 'GET', requestKey: null }).then(setList).catch((e) => { setList([]); showToast?.(err(e)) })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return list
}
const artUrl = (r) => (r && (r.poster || r.art) ? pb.files.getURL({ id: r.id, collectionId: r.collectionId, collectionName: 'vip_art' }, r.poster || r.art) : '')

// عدد أعضاء كل مستوى (الـ VIP الشغال بس)
function useLevelCounts() {
  const all = useVips()
  return useMemo(() => {
    const n = VIP_LEVELS.map(() => 0).concat(0), soon = VIP_LEVELS.map(() => 0).concat(0), now = Date.now()
    Object.values(all || {}).forEach((v) => { if (v?.until > now && v.level >= 1 && v.level <= VIP_LEVELS.length) { n[v.level]++; if (v.until - now < 7 * DAY) soon[v.level]++ } })
    return { n, soon }
  }, [all])
}

// 🔒 VIP7 وVIP8: مقفولين لحد ما تفتحهم هنا (ارفع رسوماتهم الأول من «🧩 الأقسام»)
function ExtraLevels({ list, showToast }) {
  const ex = useVipExtra()
  const [busy, setBusy] = useState(0)
  const flip = async (lv) => {
    setBusy(lv)
    try { const d = await saveVipExtra({ ['on' + lv]: !ex['on' + lv] }); showToast?.(d['on' + lv] ? `👑 VIP ${ar(lv)} اتفتح للأعضاء` : `🔒 VIP ${ar(lv)} اتقفل`) } catch (e) { showToast?.(err(e)) }
    setBusy(0)
  }
  return (
    <div className="vc-extra">
      <b>🆕 المستويات الجديدة</b>
      <small>مقفولين لحد ما تفتحهم. رسوماتهم الأصلية جاهزة (الإطار والموجة والفقاعة والشارة)، ولو رفعت غيرها من «🧩 الأقسام» بتظهر بدلها.</small>
      {VIP_LEVELS.filter((v) => v.extra).map((v) => {
        const up = PIECES.filter(([p]) => (list || []).some((x) => x.level === v.level && x.piece === p && x.status === 'published')).length
        const on = !!ex['on' + v.level]
        return (
          <div key={v.level} className="vc-extra-row" style={{ '--vc': v.c, '--vc2': v.c2 }}>
            <span><b>VIP {ar(v.level)} — {v.icon} {v.name}</b><small>🎨 {ar(up)} من {ar(PIECES.length)} قطع اترفعت{up < PIECES.length ? ' (الباقي الأصلية)' : ' ✓'}</small></span>
            <button type="button" className={`es-chip ${on ? 'on' : ''}`} disabled={!!busy} onClick={() => flip(v.level)}>{busy === v.level ? 'لحظة...' : on ? '✅ مفتوح — اقفله' : '🔒 مقفول — افتحه'}</button>
          </div>
        )
      })}
    </div>
  )
}

function LevelCards({ list, onOpen, showToast }) {
  const { n, soon } = useLevelCounts()
  return (
    <>
    <ExtraLevels list={list} showToast={showToast} />
    <div className="vc-levels">
      {VIP_LEVELS.map((v) => {
        const custom = (list || []).filter((x) => x.level === v.level && x.status === 'published').length
        return (
          <button key={v.level} type="button" className="vc-lv" style={{ '--vc': v.c, '--vc2': v.c2, '--vd1': v.d1, '--vd2': v.d2 }} onClick={() => onOpen(v.level)}>
            <img src={v.badge} alt="" />
            <b>VIP {ar(v.level)}</b>
            <span>{v.icon} {v.name}</span>
            <small>👥 {ar(n[v.level])} عضو{soon[v.level] ? ` · ⏳ ${ar(soon[v.level])} هيخلص قريب` : ''}</small>
            <small>{custom ? `✨ ${ar(custom)} قطعة من اللوحة` : 'القطع الأصلية'}</small>
          </button>
        )
      })}
    </div>
    </>
  )
}

// القطعة الشغالة دلوقتي للمستوى (من اللوحة أو الأصلية)
function PieceTile({ level, piece, list, onEdit }) {
  const [, icon, name] = PIECES.find((p) => p[0] === piece)
  const ovr = useVipArt(level, piece)
  const mine = (list || []).filter((x) => x.level === level && x.piece === piece)
  const drafts = mine.filter((x) => x.status === 'draft').length
  const src = ovr ? artUrl(mine.find((x) => x.status === 'published')) : piece === 'badge' ? royalArt(level, 'badge') : `${import.meta.env.BASE_URL}vip/royal/${level}/${ORIG[piece]}.webp`
  return (
    <button type="button" className="vc-piece" onClick={() => onEdit(piece)}>
      <span className="vc-pthumb">{src ? <img src={src} alt="" onError={(e) => { e.currentTarget.style.visibility = 'hidden' }} /> : icon}</span>
      <b>{icon} {name}</b>
      <i className={ovr ? 'vc-st on' : 'vc-st'}>{ovr ? '✨ من اللوحة' : 'الأصلية'}</i>
      {drafts > 0 && <small>📝 {ar(drafts)} مسودة</small>}
      <small className="vc-edit">✏️ تعديل</small>
    </button>
  )
}

// 👀 معاينة المستوى كله: الكرسي والشات والبروفايل والدخلة
function LevelPreview({ level }) {
  const v = VIP_LEVELS[level - 1]
  const [talk, setTalk] = useState(true)
  const [entry, setEntry] = useState(false)
  const [msg, setMsg] = useState('five')
  const name = 'عضو تجريبي'
  return (
    <div className="vc-prev" style={{ '--vc': v.c, '--vc2': v.c2 }}>
      <div className="vc-prev-row">
        <div className="vc-cell">
          <small>🎤 على الكرسي</small>
          <span className={`vc-seat ${talk ? 'vs-talk' : ''}`}>
            {talk && <RoyalMicWave level={level} />}
            <span className="vc-ph">👤</span>
            <RoyalFrame level={level} />
          </span>
          <span className="vc-name"><img src={v.badge} alt="" />{name}</span>
          <button type="button" className={`es-chip ${talk ? 'on' : ''}`} onClick={() => setTalk((x) => !x)}>{talk ? '🔊 بيتكلم' : '🔇 ساكت'}</button>
        </div>
        <div className="vc-cell vc-chat">
          <small>💬 في الشات</small>
          <span className="vc-msgname" style={{ color: v.c2 }}><img src={v.badge} alt="" />{name}</span>
          <RoyalBubble level={level}>{BUBBLE_TESTS.find(([k]) => k === msg)[1]}</RoyalBubble>
          <span className="vc-msg-tests">{MSG_TESTS.map(([k, label]) => <button key={k} type="button" className={`es-chip ${msg === k ? 'on' : ''}`} onClick={() => setMsg(k)}>{label}</button>)}</span>
        </div>
      </div>
      <div className="vc-cell vc-prof">
        <small>👤 البروفايل</small>
        <RoyalBanner level={level}><b>{name}</b></RoyalBanner>
      </div>
      <button type="button" className="btn-ghost" onClick={() => setEntry(true)}>▶️ شغّل الدخلة</button>
      {entry && <div className="vc-entry"><RoyalEntrance level={level} name={name} onDone={() => setEntry(false)} /></div>}
    </div>
  )
}

function LevelScreen({ level, list, onBack, onEdit }) {
  const v = VIP_LEVELS[level - 1]
  const { n, soon } = useLevelCounts()
  return (
    <>
      <div className="vc-head" style={{ '--vc': v.c, '--vc2': v.c2, '--vd1': v.d1, '--vd2': v.d2 }}>
        <button type="button" className="es-chip" onClick={onBack}>→ كل المستويات</button>
        <img src={v.badge} alt="" />
        <div>
          <b>VIP {ar(level)} — {v.icon} {v.name}</b>
          <small>👥 {ar(n[level])} عضو{soon[level] ? ` · ⏳ ${ar(soon[level])} هيخلص في أسبوع` : ''}</small>
        </div>
      </div>
      <h3 className="vc-h">🧩 قطع المستوى</h3>
      <div className="vc-pieces">{PIECES.map(([p]) => <PieceTile key={p} level={level} piece={p} list={list} onEdit={onEdit} />)}</div>
      <h3 className="vc-h">👀 معاينة كاملة</h3>
      <LevelPreview level={level} />
    </>
  )
}

// 👥 عضو VIP في القايمة
function MemberRow({ uid, v }) {
  const u = useUser(uid)
  const av = useAvatar(uid)
  const left = Math.max(0, Math.ceil((v.until - Date.now()) / DAY))
  const info = VIP_LEVELS[v.level - 1]
  return (
    <Link to={`/u/${uid}`} className="vc-mem">
      <span className="vc-mav">{av ? <img src={av} alt="" /> : '👤'}</span>
      <span className="vc-mtxt"><b>{u?.name || '...'}</b><small>{u?.num ? `ID ${u.num}` : uid.slice(0, 8)}</small></span>
      <span className="vc-mlv" style={{ '--vc': info?.c, '--vc2': info?.c2 }}><img src={info?.badge} alt="" />VIP {ar(v.level)}</span>
      <small className={left <= 7 ? 'vc-soon' : ''}>{left <= 7 ? `⏳ ${ar(left)} يوم` : `${ar(left)} يوم`}</small>
    </Link>
  )
}

function Members() {
  const all = useVips()
  const [lv, setLv] = useState(0)
  const [soonOnly, setSoonOnly] = useState(false)
  const [q, setQ] = useState('')
  const [shown, setShown] = useState(30)
  const [names, setNames] = useState({}) // uid → { name, num } علشان البحث بالاسم والرقم
  const now = Date.now()
  const ids = Object.keys(all || {}).sort().join(',')
  useEffect(() => {
    const list = ids ? ids.split(',') : []
    if (!list.length) return
    let dead = false
    ;(async () => {
      const out = {}
      for (let i = 0; i < list.length; i += 40) {
        const part = list.slice(i, i + 40)
        try {
          const rows = await pb.collection('users').getFullList({ filter: part.map((id) => `id="${id}"`).join('||'), fields: 'id,name,num', requestKey: null })
          rows.forEach((r) => { out[r.id] = { name: r.name || '', num: r.num || '' } })
        } catch { /* لو مش مسموح: البحث بالرقم الداخلي بس */ }
      }
      if (!dead) setNames(out)
    })()
    return () => { dead = true }
  }, [ids])
  const hit = (uid) => {
    const t = q.trim().toLowerCase()
    if (!t) return true
    const n = names[uid]
    return uid.toLowerCase().includes(t) || (n?.name || '').toLowerCase().includes(t) || String(n?.num || '').includes(t)
  }
  const rows = Object.entries(all || {})
    .filter(([, v]) => v?.until > now && v.level >= 1 && (!lv || v.level === lv) && (!soonOnly || v.until - now < 7 * DAY))
    .filter(([uid]) => hit(uid))
    .sort((a, b) => b[1].level - a[1].level || a[1].until - b[1].until)
  return (
    <>
      <p className="sheet-sub">كل اللي عندهم VIP شغال دلوقتي. دوس على العضو تفتح بروفايله (ومنه أدوات الأدمن). مفيش هنا أي تعديل على الكوينز أو الأسعار.</p>
      <div className="vgs-row">
        <button type="button" className={`es-chip ${!lv ? 'on' : ''}`} onClick={() => setLv(0)}>الكل</button>
        {VIP_LEVELS.map((v) => <button key={v.level} type="button" className={`es-chip ${lv === v.level ? 'on' : ''}`} onClick={() => setLv(v.level)}>VIP {ar(v.level)}</button>)}
        <button type="button" className={`es-chip ${soonOnly ? 'on' : ''}`} onClick={() => setSoonOnly((x) => !x)}>⏳ هيخلص في أسبوع</button>
      </div>
      <input className="field" placeholder="🔎 دوّر بالاسم أو رقم الـ ID" value={q} onChange={(e) => setQ(e.target.value)} />
      <small className="vc-count">{ar(rows.length)} عضو</small>
      {!rows.length ? <p className="empty">مفيش أعضاء هنا</p> : (
        <div className="vc-mems">
          {rows.slice(0, shown).map(([uid, v]) => <MemberRow key={uid} uid={uid} v={v} />)}
          {rows.length > shown && <button type="button" className="btn-ghost" onClick={() => setShown((s) => s + 30)}>اعرض أكتر</button>}
        </div>
      )}
    </>
  )
}

export default function VipCenter({ showToast, full = false }) {
  const [view, setView] = useState('manage')
  const [level, setLevel] = useState(null)
  const [edit, setEdit] = useState(null) // { piece, level } → نفتح الأقسام على القطعة دي
  const list = useArtList(showToast)
  const views = VIEWS.filter(([k]) => k !== 'frames' || full)
  const go = (k) => { setView(k); if (k !== 'pieces') setEdit(null) }
  return (
    <section className="vgs vc">
      <div className="vgs-row vc-tabs">{views.map(([k, l]) => <button key={k} type="button" className={`es-chip ${view === k ? 'on' : ''}`} onClick={() => go(k)}>{l}</button>)}</div>
      <Suspense fallback={wait}>
        {view === 'manage' && <VipManage showToast={showToast} />}
        {view === 'levels' && (level
          ? <LevelScreen level={level} list={list} onBack={() => setLevel(null)} onEdit={(piece) => { setEdit({ piece, level }); setView('pieces') }} />
          : list === null ? wait : <LevelCards list={list} onOpen={setLevel} showToast={showToast} />)}
        {view === 'pieces' && <VipArtStudio key={edit ? `${edit.piece}:${edit.level}` : 'all'} showToast={showToast} initialPiece={edit?.piece} initialLevel={edit?.level} />}
        {view === 'entries' && <CustomEntryAdmin showToast={showToast} />}
        {view === 'frames' && full && <FrameCatAdmin showToast={showToast} />}
        {view === 'members' && <Members />}
        {view === 'health' && <AssetHealth />}
      </Suspense>
    </section>
  )
}
