// هدايا الغرفة الصوتية (الأسعار الحقيقية على السيرفر)
import { useEffect, useRef, useState } from 'react'
import { pb, live } from './pb/client.js'
import { kemetIcon } from './kemetArt.js'

// الأدمن وافق على الهدايا
export const GIFTS_ON = true

// الهدايا اللي اختارها الأدمن، من الأرخص للأغلى. img: صورة صغيرة، video: الفيديو (بالطول لو tall)، ms: مدة العرض
const BASE = import.meta.env.BASE_URL
const V = (id, name, price) => ({ id, name, price, big: true, fx: 'video', tall: true, ms: 6200, img: `${BASE}gifts/${id}.jpg`, video: `${BASE}gifts/${id}.mp4` })
// ✦ أسرار كيميت: حركة بالكود (KemetFX.jsx)، الأيقونة SVG، والسعر من نفس سلّم الأسعار الموجود
const K = (id, e, name, price, anim) => ({ id, e, name, price, big: true, fx: 'kemet', anim, ms: 5800, kemet: true, tag: 'جديد', img: kemetIcon(id) })
// 🍀 هدايا الحظ 3D (إيموجي Fluent من مايكروسوفت، رخصة MIT): بتتبعت محظوظة على طول في الغرفة الصوتية،
// وبتطلع كبيرة في نص الشاشة وبعدين تنزل على مايك اللي استلمها
const L = (id, e, name, price) => ({ id, e, name, price, big: true, fx: 'lucky3d', lucky: true, ms: 3200, tag: 'جديد', img: `${BASE}gifts/lucky/${id.slice(3)}.webp` })
export const LUCKY_GIFTS = ['lk_balloon', 'lk_melon', 'lk_donut', 'lk_juice', 'lk_cat', 'lk_clover', 'lk_box', 'lk_money']
export const GIFTS = [
  { id: 'tea', e: '☕', name: 'شاي بالنعناع', price: 10 },
  { id: 'rose1', e: '🌹', name: 'وردة', price: 20 },
  { id: 'lantern', e: '🏮', name: 'فانوس', price: 30 },
  { id: 'heart', img: `${BASE}gifts/rose.webp`, e: '💝', name: 'قلب الورد', price: 50, big: true, fx: 'heart', ms: 5400 },
  V('ankh', 'مفتاح الحياة', 80),
  V('scarab', 'جعران الشمس', 100),
  V('scale', 'ميزان ماعت', 150),
  V('falcon', 'صقر حورس', 200),
  V('cobra', 'كوبرا التاج', 300),
  V('chest', 'كنز الفرعون', 400),
  V('isis', 'إيزيس', 500),
  V('anubis', 'أنوبيس', 700),
  V('mask', 'قناع الفرعون', 900),
  V('queen', 'عرش الملكة', 1200),
  { id: 'chariot', img: `${BASE}gifts/chariot.webp`, e: '🏇', name: 'عربة الفرعون', price: 2000, big: true, fx: 'video', ms: 6200,
    video: `${BASE}gifts/chariot.mp4` },
  // 🧟 لعنة المومياء: فيديو ١٠ ثواني، بعدها لفايف الكتان بتطير لكل الكراسي المشغولة، والكل يبقى مومياء ٣٠ ثانية
  // 🐺 جيش أنوبيس: فيديو ١٠ ثواني بالصوت، بعدها طاقة بنفسجي/دهبي بتطير لكل الكراسي المشغولة، والكل يبقى حارس أنوبيس ٣٠ ثانية
  { id: 'army', e: '🐺', name: 'جيش أنوبيس', price: 3000, big: true, fx: 'video', tall: true, ms: 10000, curse: true, tag: 'جديد',
    img: `${BASE}gifts/army.webp`, video: `${BASE}gifts/army.mp4` },
  { id: 'mummy', e: '🧟', name: 'لعنة المومياء', price: 2500, big: true, fx: 'video', tall: true, ms: 10000, curse: true,
    img: `${BASE}gifts/mummy.webp`, video: `${BASE}gifts/mummy.mp4` },
  // 💎 هدايا VIP: أي عضو يبعتها لأي حد في كل الغرف (واللي استلم بياخد ٢٠٪ زي باقي الهدايا)
  { id: 'sopdet', e: '🌟', name: 'نجمة سوبدت', price: 300, big: true, vip: true, fx: 'video', tall: true, ms: 6200, img: `${BASE}gifts/sopdet.webp`, video: `${BASE}gifts/sopdet.mp4` },
  { id: 'hathor', e: '🎤', name: 'ميكروفون حتحور', price: 700, big: true, vip: true, fx: 'video', tall: true, ms: 6200, img: `${BASE}gifts/hathor.webp`, video: `${BASE}gifts/hathor.mp4` },
  { id: 'trophy', e: '🏆', name: 'جايزة النجم الذهبية', price: 1500, big: true, vip: true, fx: 'video', tall: true, ms: 6200, img: `${BASE}gifts/trophy.webp`, video: `${BASE}gifts/trophy.mp4` },
  { id: 'nefertiti', e: '👑', name: 'تاج نفرتيتي', price: 3000, big: true, vip: true, fx: 'video', tall: true, ms: 6200, img: `${BASE}gifts/nefertiti.webp`, video: `${BASE}gifts/nefertiti.mp4` },
  { id: 'glion', e: '🦁', name: 'الأسد الذهبي', price: 5000, big: true, vip: true, fx: 'video', tall: true, ms: 6200, tag: 'جديد', img: `${BASE}gifts/glion.webp`, video: `${BASE}gifts/glion.mp4` },
  { id: 'horse', e: '🐎', name: 'الحصان العربي', price: 7000, big: true, vip: true, fx: 'video', tall: true, ms: 6200, tag: 'جديد', img: `${BASE}gifts/horse.webp`, video: `${BASE}gifts/horse.mp4` },
  { id: 'diamond', e: '💎', name: 'كوكب الألماس', price: 10000, big: true, vip: true, fx: 'video', tall: true, ms: 6200, tag: 'جديد', img: `${BASE}gifts/diamond.webp`, video: `${BASE}gifts/diamond.mp4` },
  { id: 'heli', e: '🚁', name: 'الهليكوبتر', price: 15000, big: true, vip: true, fx: 'video', tall: true, ms: 6200, tag: 'جديد', img: `${BASE}gifts/heli.webp`, video: `${BASE}gifts/heli.mp4` },
  { id: 'yacht', e: '🛥️', name: 'اليخت الملكي', price: 20000, big: true, vip: true, fx: 'video', tall: true, ms: 6200, tag: 'جديد', img: `${BASE}gifts/yacht.webp`, video: `${BASE}gifts/yacht.mp4` },
  { id: 'tiger', e: '🐅', name: 'النمر الأبيض', price: 12000, big: true, vip: true, fx: 'video', tall: true, ms: 6200, tag: 'جديد', img: `${BASE}gifts/tiger.webp`, video: `${BASE}gifts/tiger.mp4` },
  { id: 'jet', e: '✈️', name: 'الطيارة الخاصة', price: 25000, big: true, vip: true, fx: 'video', tall: true, ms: 6200, tag: 'جديد', img: `${BASE}gifts/jet.webp`, video: `${BASE}gifts/jet.mp4` },
  L('lk_balloon', '🎈', 'البالونة المحظوظة', 20),
  L('lk_melon', '🍉', 'البطيخة المحظوظة', 20),
  L('lk_donut', '🍩', 'الدونات المحظوظة', 50),
  L('lk_juice', '🧋', 'العصير المحظوظ', 50),
  L('lk_cat', '🐱', 'القطة المحظوظة', 100),
  L('lk_clover', '🍀', 'البرسيمة المحظوظة', 100),
  L('lk_box', '🎁', 'الصندوق المحظوظ', 150),
  L('lk_money', '💰', 'شنطة الفلوس المحظوظة', 200),
  K('k_coffee', '☕', 'قهوة على النيل', 10, 'coffee'),
  K('k_tabla', '🥁', 'طبلة المولد', 20, 'tabla'),
  K('k_lantern', '🏮', 'فانوس خان الخليلي', 30, 'lantern'),
  K('k_horus', '👁️', 'نبضة حورس', 50, 'horus'),
  K('k_ankh', '☥', 'مفتاح الحياة', 80, 'ankh'),
  K('k_aroussa', '🎎', 'عروسة المولد', 100, 'aroussa'),
  K('k_tuktuk', '🛺', 'توك توك فرعوني', 150, 'tuktuk'),
  K('k_khayamiya', '🧵', 'ستارة الخيامية', 200, 'khayamiya'),
  K('k_hantour', '🐴', 'حنطور القاهرة', 300, 'hantour'),
  K('k_map', '🗺️', 'خريطة كيميت', 400, 'map'),
  K('k_saqqara', '✨', 'نجوم سقارة', 500, 'saqqara'),
  K('k_mirror', '🪞', 'المرآة الزمنية', 700, 'mirror'),
  K('k_rams', '🐏', 'موكب الكباش', 900, 'rams'),
  K('k_pyramid', '🔺', 'هرم بيتفتح', 1200, 'pyramid'),
  K('k_rashid', '📜', 'كنز رشيد', 2000, 'rashid'),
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
