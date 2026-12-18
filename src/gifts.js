// هدايا الغرفة الصوتية (الأسعار الحقيقية على السيرفر)
import { useEffect, useRef, useState } from 'react'
import { pb, live } from './pb/client.js'

// الأدمن وافق على الهدايا
export const GIFTS_ON = true

const BASE = import.meta.env.BASE_URL
// 🍀 هدايا الحظ 3D (إيموجي Fluent من مايكروسوفت، رخصة MIT): بتتبعت محظوظة على طول في الغرفة الصوتية،
// وبتطلع كبيرة في نص الشاشة وبعدين تنزل على مايك اللي استلمها
const L = (id, e, name, price) => ({ id, e, name, price, big: true, fx: 'lucky3d', lucky: true, ms: 3200, tag: 'جديد', img: `${BASE}gifts/lucky/${id.slice(3)}.webp` })
export const LUCKY_GIFTS = ['lk_balloon', 'lk_melon', 'lk_donut', 'lk_juice', 'lk_cat', 'lk_clover', 'lk_box', 'lk_money']
// 🍀 الهدايا الحالية: هدايا الحظ 3D بس (الهدايا القديمة اتشالت بقرار صاحب المشروع)
export const GIFTS = [
  L('lk_balloon', '🎈', 'البالونة المحظوظة', 20),
  L('lk_melon', '🍉', 'البطيخة المحظوظة', 20),
  L('lk_donut', '🍩', 'الدونات المحظوظة', 50),
  L('lk_juice', '🧋', 'العصير المحظوظ', 50),
  L('lk_cat', '🐱', 'القطة المحظوظة', 100),
  L('lk_clover', '🍀', 'البرسيمة المحظوظة', 100),
  L('lk_box', '🎁', 'الصندوق المحظوظ', 150),
  L('lk_money', '💰', 'شنطة الفلوس المحظوظة', 200),
]
export const giftOf = (id) => GIFTS.find((g) => g.id === id)
const giftMs = (id) => { const g = giftOf(id); return g?.ms || (g?.big ? 4600 : 3000) }

// nonce: رقم لكل ضغطة (ولكل عضو بتبعتله)، لو الطلب اتبعت مرتين (نت بطيء/دوسة مزدوجة) السيرفر بيخصم مرة واحدة بس
export const giftNonce = () => (globalThis.crypto?.randomUUID?.() || `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`)
export const sendGift = (room, to, gift, n = 1, anon = false, lucky = false, nonce = giftNonce()) => pb.send('/api/kemet/voice/gift', { method: 'POST', body: { room, to, gift, n, anon, lucky, nonce } })
export const GIFT_COMBOS = [1, 10, 99]

// الهدايا اللي بتتبعت دلوقتي في الغرفة (من بعد ما دخلت)
export function useGiftFeed(room, onGift) {
  const cb = useRef(onGift)
  cb.current = onGift
  useEffect(() => {
    if (!room) return
    return live('gifts', '*', (ev) => { if (ev.action === 'create') cb.current?.(ev.record) }, { filter: `room='${room.replace(/'/g, '')}'` })
  }, [room])
}

// طابور العرض: هدية ورا التانية، ونفس الهدية من نفس الشخص ورا بعض = عدّاد x2 x3
// هدايا الفيديو وقتها بيبدأ لما الفيديو يشتغل فعلًا (started)، عشان النت البطيء مايقطعهاش
export function useGiftQueue() {
  const [cur, setCur] = useState(null)
  const q = useRef([])
  const timer = useRef(null)
  const endAt = useRef(0)
  const curRef = useRef(null)
  const arm = (ms) => { clearTimeout(timer.current); endAt.current = Date.now() + ms; timer.current = setTimeout(next, ms) }
  const show = (g) => {
    curRef.current = g
    setCur(g)
    if (!g) return
    // فيديو لسه بيحمّل: نستنى لحد 8 ثواني بالكتير
    arm(giftOf(g.gift)?.video ? 8000 : giftMs(g.gift))
  }
  function next() { show(q.current.shift() || null) }
  const started = (id) => { if (curRef.current?.id === id) arm(giftMs(curRef.current.gift)) }
  useEffect(() => () => clearTimeout(timer.current), [])
  const push = (r) => {
    // 🍀 هدايا الحظ 3D: نفس الهدية من نفس الشخص لأكتر من حد (الكل/الكراسي) = عرض واحد، والنسخ بتتوزع على المايكات
    const lk3 = giftOf(r.gift)?.fx === 'lucky3d'
    const key = lk3 ? `${r.from}|${r.gift}|*` : `${r.from}|${r.gift}|${r.to}`
    const c = curRef.current
    const addTo = (x) => (lk3 && r.to && !(x.tos || []).includes(r.to) ? { tos: [...(x.tos || []), r.to] } : {})
    // نفس الهدية شغالة دلوقتي: نزوّد العدّاد، ولو قربت تخلص نطوّلها شوية
    if (c && c.key === key) {
      const g = { ...c, ...addTo(c), combo: c.combo + (r.n || 1), last: r.n || 1, bump: Date.now() }
      curRef.current = g
      setCur(g)
      if (endAt.current - Date.now() < 2200) arm(2200)
      return
    }
    const item = { ...r, key, combo: r.n || 1, last: r.n || 1, bump: Date.now(), ...(lk3 ? { tos: [r.to] } : {}) }
    // 🧟 اللعنة بتشتغل على طول (علشان الفيديو يبقى متزامن مع الكراسي عند الكل)
    if (!c || giftOf(r.gift)?.curse) return show(item)
    const last = q.current[q.current.length - 1]
    if (last && last.key === key) { last.combo += r.n || 1; last.last = last.combo; if (lk3 && !last.tos.includes(r.to)) last.tos.push(r.to) }
    else q.current.push(item)
  }
  // الغرفة اتقفلت/اتغيرت: نفضّي الطابور ونشيل الهدية اللي شغالة
  const clear = () => { clearTimeout(timer.current); q.current = []; curRef.current = null; setCur(null) }
  return { cur, push, started, clear }
}

// 🧟 لعنات الكراسي (لعنة المومياء + جيش أنوبيس): التوقيت من لحظة وصول الهدية (نفس اللحظة عند كل اللي في الغرفة)
// video: الفيديو الرئيسي · fly: المؤثر بيطير للكراسي المشغولة · face: صور الأعضاء بتتغيّر، وبعدها ترجع لوحدها
// آخر لعنة بتتبعت هي اللي بتشتغل (مفيش اتنين فوق بعض)
export const CURSE = { video: 10000, fly: 2600, face: 30000 }
export const CURSE_GIFTS = ['mummy', 'army']
const CURSE_ALL = CURSE.video + CURSE.fly + CURSE.face
export function cursePhase(at, now) {
  const t = now - at
  if (!at || t < 0 || t >= CURSE_ALL) return null
  return t < CURSE.video ? 'video' : t < CURSE.video + CURSE.fly ? 'fly' : 'face'
}
export function useCurse(room) {
  const [cur, setCur] = useState({ gift: '', at: 0 })
  const [now, setNow] = useState(() => Date.now())
  const at = cur.at
  // اللي دخل الغرفة واللعنة شغالة: يلحق الباقي منها
  useEffect(() => {
    if (!room) return
    const since = new Date(Date.now() - CURSE_ALL).toISOString().replace('T', ' ')
    const gf = CURSE_GIFTS.map((g) => `gift='${g}'`).join(' || ')
    pb.collection('gifts').getList(1, 1, { filter: `room='${room.replace(/'/g, '')}' && (${gf}) && created>='${since}'`, sort: '-created', requestKey: null })
      .then((r) => {
        const x = r.items[0]; if (!x) return
        const t = Math.min(Date.now(), Date.parse(String(x.created).replace(' ', 'T')))
        setCur((c) => (t > c.at ? { gift: x.gift, at: t } : c))
      })
      .catch(() => {})
  }, [room])
  useEffect(() => {
    if (!at) return
    const tick = () => setNow(Date.now())
    tick()
    const h = setInterval(tick, 250)
    const off = setTimeout(() => { clearInterval(h); tick() }, Math.max(0, at + CURSE_ALL - Date.now() + 50))
    return () => { clearInterval(h); clearTimeout(off) }
  }, [at])
  const phase = cursePhase(at, now)
  return { gift: phase ? cur.gift : '', at, phase, trigger: (gift) => setCur({ gift, at: Date.now() }) }
}
