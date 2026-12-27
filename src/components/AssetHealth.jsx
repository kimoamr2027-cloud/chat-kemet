// 🩺 صحة الأصول (مركز VIP): كل قطع VIP 1–10 — بتتحمّل فعلاً؟ مقاسها؟ سليمة؟ — ومعاينة الفقاعة بنفس طريقة العرض الحقيقية
// قراءة بس: مابيعدّلش ولا يحذف أي أصل. VIP 9 و10 معاينة بس (مش متاحين للأعضاء لحد ما تتحدد أسعارهم وقواعدهم)
import { useEffect, useState } from 'react'
import { ASSET_TYPES, BUBBLE_TESTS, PACK_BUBBLE, bubbleSpec, validateAsset } from '../assetRegistry.js'
import BubbleSkin from './BubbleSkin.jsx'
import { royalArt } from '../vipRoyalKits.js'

const PIECES = [['round_avatar', 'avatar_frame', 'الإطار'], ['mic_wave', 'mic_ring', 'موجة المايك'], ['message_bubble', 'chat_bubble', 'الفقاعة'],
  ['badge', 'vip_badge', 'الشارة'], ['name_banner', 'nameplate', 'شريط الاسم'], ['mic_seat', 'seat_skin', 'الكرسي الفاضي'], ['membership_card', 'profile_card', 'الكارت']]
const LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
const url = (l, n) => (l > 8 ? `${import.meta.env.BASE_URL}vip/royal/${l}/${n}.webp` : royalArt(l, n))

function probe(src) {
  return new Promise((res) => {
    const t0 = performance.now(), im = new Image()
    im.onload = () => res({ ok: true, px: [im.naturalWidth, im.naturalHeight], ms: Math.round(performance.now() - t0) })
    im.onerror = () => res({ ok: false })
    im.src = src
  })
}

export default function AssetHealth() {
  const [rows, setRows] = useState(null)
  const [lv, setLv] = useState(6)
  const [msg, setMsg] = useState('five')
  const [box, setBox] = useState(false)
  useEffect(() => {
    let on = true
    Promise.all(LEVELS.flatMap((l) => PIECES.map(async ([n, type, label]) => {
      const src = url(l, n), r = await probe(src)
      const fmt = src.split('?')[0].split('.').pop()
      const issues = r.ok ? validateAsset({ type, format: fmt, px: r.px, ...(type === 'chat_bubble' ? bubbleSpec(PACK_BUBBLE) : {}) }) : ['الملف مش موجود أو مابيتحمّلش']
      return { l, n, type, label, src, ...r, issues }
    }))).then((x) => { if (on) setRows(x) })
    return () => { on = false }
  }, [])
  const bad = rows?.filter((r) => r.issues.length) || []
  const cur = rows?.filter((r) => r.l === lv) || []
  return (
    <div className="ah">
      <p className="muted">فحص كل قطع VIP من ١ لـ ١٠ (بيتحمّل؟ مقاسه؟ سليم؟). قراءة بس، مفيش أي تعديل.</p>
      {!rows ? <p role="status">بيفحص…</p> : (
        <p className={bad.length ? 'ah-bad' : 'ah-ok'}>{bad.length ? `⚠️ ${bad.length} مشكلة من ${rows.length} قطعة` : `✅ كل القطع سليمة (${rows.length} قطعة)`}</p>
      )}
      <div className="ah-levels">{LEVELS.map((l) => <button key={l} type="button" className={`es-chip ${lv === l ? 'on' : ''}`} onClick={() => setLv(l)}>VIP {l}</button>)}</div>
      {lv > 8 && <p className="ah-note">🔒 VIP {lv} معاينة بس — مش متاح للأعضاء لحد ما تتحدد أسعاره وقواعده.</p>}
      <div className="ah-grid">{cur.map((r) => (
        <figure key={r.n} className={`ah-item ${r.issues.length ? 'bad' : ''}`}>
          <span className="ah-thumb">{r.ok ? <img src={r.src} alt="" /> : '❌'}</span>
          <figcaption><b>{r.label}</b><small dir="ltr">{r.px ? `${r.px[0]}×${r.px[1]}` : '—'} · {ASSET_TYPES[r.type]?.fit || r.type}</small>
            {r.issues.map((x) => <small key={x} className="ah-err">{x}</small>)}</figcaption>
        </figure>
      ))}</div>
      <h4>💬 الفقاعة بطول رسايل مختلفة</h4>
      <div className="ah-levels">{BUBBLE_TESTS.map(([k]) => <button key={k} type="button" className={`es-chip ${msg === k ? 'on' : ''}`} onClick={() => setMsg(k)}>{{ one: 'سطر', en: 'English', long: 'كلمة طويلة', five: '٥ سطور', twenty: '٢٠ سطر' }[k]}</button>)}
        <button type="button" className={`es-chip ${box ? 'on' : ''}`} onClick={() => setBox((x) => !x)}>📐 حدود الكلام</button></div>
      <div className={`ah-chat ${box ? 'ah-box' : ''}`}>
        <BubbleSkin src={url(lv, 'message_bubble')} spec={bubbleSpec(PACK_BUBBLE)} className="royal-msg-kb">{BUBBLE_TESTS.find(([k]) => k === msg)[1]}</BubbleSkin>
      </div>
      <div className="ah-chat ah-narrow"><small>شاشة ٣٢٠</small>
        <BubbleSkin src={url(lv, 'message_bubble')} spec={bubbleSpec(PACK_BUBBLE)} className="royal-msg-kb">{BUBBLE_TESTS.find(([k]) => k === msg)[1]}</BubbleSkin>
      </div>
    </div>
  )
}
