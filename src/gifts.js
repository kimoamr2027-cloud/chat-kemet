// هدايا الغرفة الصوتية (الأسعار الحقيقية على السيرفر)
import { useEffect, useRef, useState } from 'react'
import { pb, live } from './pb/client.js'
import { inWindow, showSec } from './chroma.js'

// الأدمن وافق على الهدايا
export const GIFTS_ON = true

const BASE = import.meta.env.BASE_URL
// 🎁 تبويبات الهدايا (زي التطبيقات المشهورة، من غير طابع فرعوني): كل هدية ليها cat
//   pop = عادي · luck = محظوظ · flag = البلد · star = مميز (هدايا الفيديو الشفافة من لوحة الإدارة)  (والعلاقة من couplegifts.js)
// التبويب الفاضي مش بيظهر للأعضاء لحد ما يبقى فيه هدايا
const BUILTIN_TABS = [['pop', 'عادي'], ['luck', 'محظوظ'], ['flag', 'البلد'], ['star', 'مميز']]
export const GIFT_TABS = [...BUILTIN_TABS]
// هدية عادية: صورة (أو فيديو لو big)
// eslint-disable-next-line no-unused-vars
const N = (id, e, name, price, x = {}) => ({ id, e, name, price, cat: 'pop', img: `${BASE}gifts/${id}.webp`, ...x })
// 🍀 هدية حظ 3D: بتتبعت محظوظة على طول في الغرفة الصوتية، وبتطلع كبيرة في نص الشاشة وبعدين تنزل على مايك اللي استلمها
// eslint-disable-next-line no-unused-vars
const L = (id, e, name, price) => ({ id, e, name, price, cat: 'luck', big: true, fx: 'lucky3d', lucky: true, ms: 3200, tag: 'جديد', img: `${BASE}gifts/lucky/${id.slice(3)}.webp` })
// 🏳️ البلد: علم (5,000) أو معلم البلد (20,000)
// eslint-disable-next-line no-unused-vars
const F = (id, e, name, price, x = {}) => ({ id, e, name, price, cat: 'flag', big: true, img: `${BASE}gifts/flags/${id}.webp`, ...x })
export const GIFTS = [
  N('g_rose', '🌹', 'وردة', 10),
  N('g_coffee', '☕', 'قهوة', 20),
  N('g_icecream', '🍦', 'آيس كريم', 30),
  N('g_heart', '❤️', 'قلب', 50),
  N('g_teddy', '🧸', 'دبدوب', 100),
  N('g_ring', '💍', 'خاتم ألماظ', 250),
  N('g_crown', '👑', 'تاج', 500, { big: true }),
  N('g_bouquet', '💐', 'بوكيه ورد', 1000, { big: true }),
  N('g_car', '🏎️', 'عربية سبور', 2000, { big: true, anim: 'drive' }),
  N('g_rocket', '🚀', 'صاروخ', 5000, { big: true, anim: 'launch' }),
  N('g_yacht', '🛥️', 'يخت', 10000, { big: true, anim: 'sail' }),
  N('g_jet', '✈️', 'طيارة خاصة', 25000, { big: true, anim: 'fly', vip: true }),
  N('g_palace', '🏰', 'قصر الأحلام', 50000, { big: true, anim: 'rise', vip: true, tag: 'أسطوري' }),
  F('fl_eg', '🇪🇬', 'علم مصر', 5000),
  F('fl_sa', '🇸🇦', 'علم السعودية', 5000),
  F('fl_ae', '🇦🇪', 'علم الإمارات', 5000),
  F('fl_kw', '🇰🇼', 'علم الكويت', 5000),
  F('fl_ma', '🇲🇦', 'علم المغرب', 5000),
  F('lm_eg', '🇪🇬', 'الأهرامات', 20000, { anim: 'rise' }),
  F('lm_sa', '🇸🇦', 'برج المملكة', 20000, { anim: 'rise' }),
  F('lm_kw', '🇰🇼', 'أبراج الكويت', 20000, { anim: 'rise' }),
  F('lm_ma', '🇲🇦', 'الباب المغربي', 20000, { anim: 'rise' }),
  L('lk_balloon', '🎈', 'البالونة المحظوظة', 20),
  L('lk_melon', '🍉', 'البطيخة المحظوظة', 20),
  L('lk_donut', '🍩', 'الدونات المحظوظة', 50),
  L('lk_juice', '🧋', 'العصير المحظوظ', 50),
  L('lk_cat', '🐱', 'القطة المحظوظة', 100),
  L('lk_clover', '🍀', 'البرسيمة المحظوظة', 100),
  L('lk_box', '🎁', 'الصندوق المحظوظ', 150),
  L('lk_money', '💰', 'شنطة الفلوس', 200),
]
export const BUILTIN_GIFTS = GIFTS.map((gift) => ({ ...gift }))
export const LUCKY_GIFTS = GIFTS.filter((g) => g.lucky).map((g) => g.id)
export const giftsIn = (cat) => GIFTS.filter((g) => g.cat === cat && !g.off).map((g) => g.id)
export const giftOf = (id) => GIFTS.find((g) => g.id === id)
const giftMs = (id) => { const g = giftOf(id); return g?.ms || (g?.big ? 4600 : 3000) }

// nonce: رقم لكل ضغطة (ولكل عضو بتبعتله)، لو الطلب اتبعت مرتين (نت بطيء/دوسة مزدوجة) السيرفر بيخصم مرة واحدة بس
export const giftNonce = () => (globalThis.crypto?.randomUUID?.() || `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`)
export const sendGift = (room, to, gift, n = 1, anon = false, lucky = false, nonce = giftNonce()) => pb.send('/api/kemet/voice/gift', { method: 'POST', body: { room, to, gift, n, anon, lucky, nonce } }).then((r) => { try { window.dispatchEvent(new Event('kemet-gift-sent')) } catch { /* */ } return r })
// العدد: قايمة بتفتح لفوق (زي التطبيقات المشهورة)، أو اكتب أي رقم لحد ٩٩٩
export const GIFT_COMBOS = [1, 3, 10, 50, 100, 500, 999]

// 🦁 هدايا الفيديو الشفافة (من لوحة الإدارة، جدول vgifts): بتتحمّل مرة وبتنضاف لـ GIFTS
// المخفية (off) بتفضل معروفة لحائط الهدايا والسجل، بس مابتظهرش في اللوحة. السعر الحقيقي على السيرفر
const vgSubs = new Set()
let vgLoad = null, vgAt = 0
// اسم شكله اسم ملف (Lion_roaring_and_releasing_energy_4afe75): بنشيل الشرط والحروف العشوائية اللي في الآخر
const niceName = (n) => { const x = String(n || ''); return /_/.test(x) && !/[\u0600-\u06FF]/.test(x) ? x.replace(/_[0-9a-f]{4,10}$/i, '').replace(/_+/g, ' ').trim() || x : x }
export const vgiftOf = (r) => {
  const f = (name) => (name ? pb.files.getURL(r, name) : '')
  const cfg = r.cfg || {}
  return { id: r.gid, e: '🎁', name: niceName(r.name), price: r.price, cat: r.cat || 'star', big: Boolean(r.video), fx: r.video ? 'chroma' : undefined, video: f(r.video), img: f(r.poster), song: f(r.song), cfg, ms: r.video ? Math.round((showSec(cfg) + 0.6) * 1000) : undefined, off: r.status !== 'published' || !inWindow(cfg), tag: r.video ? 'فيديو' : '' }
}
export function loadVGifts(force = false) {
  if (import.meta.env.VITE_BACKEND !== 'pb') return Promise.resolve()
  if (vgLoad && !force && Date.now() - vgAt < 4000) return vgLoad
  vgAt = Date.now()
  vgLoad = Promise.all([
    pb.collection('vgifts').getFullList({ sort: 'sort,created', requestKey: null }),
    pb.send('/api/kemet/vgift/categories', { method: 'GET', requestKey: null }).catch(() => null),
    pb.send('/api/kemet/vgift/sections', { method: 'GET', requestKey: null }).catch(() => null),
  ]).then(([rows, categories, sections]) => {
    if (Array.isArray(sections)) GIFT_TABS.splice(0, GIFT_TABS.length, ...BUILTIN_TABS, ...sections.map(({ id, label }) => [id, label]))
    const overrides = categories || Object.fromEntries(GIFTS.map((gift) => [gift.id, gift.cat]))
    const hidden = Array.isArray(overrides._off) ? overrides._off : []
    const builtins = BUILTIN_GIFTS.map((gift) => ({ ...gift, cat: GIFT_TABS.some(([cat]) => cat === overrides[gift.id]) ? overrides[gift.id] : gift.cat, off: gift.off || hidden.includes(gift.id) }))
    GIFTS.splice(0, GIFTS.length, ...builtins, ...rows.map(vgiftOf))
    vgSubs.forEach((f) => f())
  }).catch(() => { vgLoad = null })
  return vgLoad
}
// أي شاشة بتعرض هدايا: بتترسم تاني أول ما الفيديوهات تتحمّل
export function useVGifts() {
  const [v, setV] = useState(0)
  useEffect(() => { const f = () => setV((x) => x + 1); vgSubs.add(f); loadVGifts(); return () => { vgSubs.delete(f) } }, [])
  return v
}

// الهدايا اللي بتتبعت دلوقتي في الغرفة (من بعد ما دخلت)
export function useGiftFeed(room, onGift) {
  const cb = useRef(onGift)
  cb.current = onGift
  useEffect(() => {
    if (!room) return
    return live('gifts', '*', (ev) => {
      if (ev.action !== 'create') return
      // هدية فيديو جديدة لسه مانعرفهاش: نحمّل القايمة الأول
      if (/^v_/.test(ev.record.gift) && !giftOf(ev.record.gift)) loadVGifts(true).then(() => cb.current?.(ev.record))
      else cb.current?.(ev.record)
    }, { filter: `room='${room.replace(/'/g, '')}'` })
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
  // 🔁 نفس الحدث مايتعرضش مرتين (إعادة اتصال أو تكرار من السيرفر) — عرض بس، مالوش دعوة بالفلوس
  const seen = useRef(new Set())
  const push = (r) => {
    if (r?.id) {
      if (seen.current.has(r.id)) return
      seen.current.add(r.id)
      if (seen.current.size > 400) seen.current = new Set([...seen.current].slice(-200))
    }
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
    if (!c) return show(item)
    const last = q.current[q.current.length - 1]
    if (last && last.key === key) { last.combo += r.n || 1; last.last = last.combo; if (lk3 && !last.tos.includes(r.to)) last.tos.push(r.to) }
    else q.current.push(item)
    // الزحمة: بنسيب آخر ٤٠ عرض بس (العرض بس، الهدية نفسها متسجلة عادي)
    if (q.current.length > 40) q.current.splice(0, q.current.length - 40)
  }
  // الغرفة اتقفلت/اتغيرت: نفضّي الطابور ونشيل الهدية اللي شغالة
  const clear = () => { clearTimeout(timer.current); q.current = []; seen.current = new Set(); curRef.current = null; setCur(null) }
  return { cur, push, started, clear }
}
