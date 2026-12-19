// Service worker: بيخلي التطبيق يفتح بسرعة ويشتغل لو النت ضعيف
const CACHE = 'kemet-v31'
const FONTS = 'kemet-fonts-v1'

// الصفحة الرئيسية بتتخزن مع ملفاتها (CSS و JS) مع بعض: مانبدّلش النسخة المتخزنة غير لما ملفاتها كلها تكون اتخزنت
// (لو الصفحة القديمة فضلت من غير ملفاتها، بعد التحديث الملفات القديمة بتختفي من السيرفر والشات يفتح من غير تصميم)
async function storeIndex(res) {
  const html = await res.clone().text()
  const urls = [...new Set((html.match(/[^"'()\s]*assets\/[^"'()\s]+\.(?:css|js)/g) || []))].map((u) => new URL(u, self.registration.scope).href)
  const c = await caches.open(CACHE)
  for (const u of urls) {
    if (await c.match(u)) continue
    const r = await fetch(u)
    if (!okAsset(new Request(u), r)) throw new Error('asset missing ' + u)
    await c.put(u, r)
  }
  await c.put('./', res)
  const keys = await caches.keys()
  await Promise.all(keys.filter((key) => key.startsWith('kemet-v') && key !== CACHE).map((key) => caches.delete(key)))
}

self.addEventListener('install', (e) => {
  self.skipWaiting()
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['./manifest.webmanifest', './icon-192.png']))
    .then(() => fetch('./', { cache: 'no-store' })).then((res) => (res.ok ? Promise.resolve(clean(res)).then(storeIndex) : null)).catch(() => {}))
})

self.addEventListener('activate', (e) => {
  e.waitUntil(self.clients.claim())
})

// Safari بيرفض صفحة جاية من الـ service worker لو كانت متحوّلة (redirect) — Cloudflare بيحوّل /index.html لـ /
// فبنعمل نسخة نضيفة منها
function clean(res) {
  if (!res || !res.redirected) return res
  return res.blob().then((b) => new Response(b, { status: res.status, statusText: res.statusText, headers: res.headers }))
}

// ملف من assets لازم يكون CSS أو JS أو صورة… مش صفحة HTML
// (Cloudflare بيرجّع الصفحة الرئيسية بدل الملفات القديمة اللي اتشالت بعد التحديث — لو اتخزنت الشات بيفتح من غير تصميم)
function okAsset(req, res) {
  if (!res || !res.ok) return false
  const type = (res.headers.get('content-type') || '').toLowerCase()
  if (type.includes('text/html')) return !/\/assets\/|\.(webp|png|jpe?g|gif|svg)$/.test(new URL(req.url).pathname)
  return true
}

function fromNetwork(req, cacheName, timeoutMs) {
  return new Promise((resolve, reject) => {
    let done = false
    const t = timeoutMs && setTimeout(() => {
      caches.match(req).then((r) => { if (r && !done) { done = true; resolve(r) } })
    }, timeoutMs)
    const asset = new URL(req.url).pathname.includes('/assets/')
    fetch(req).then((res) => {
      if (asset && !okAsset(req, res)) throw new Error('missing asset')
      if (okAsset(req, res)) { const copy = res.clone(); caches.open(cacheName).then((c) => c.put(req, copy)) }
      if (!done) { done = true; clearTimeout(t); resolve(res) }
    }).catch(() => {
      clearTimeout(t)
      if (asset) {
        caches.match(req).then(hit => resolve(okAsset(req, hit) ? hit : Response.error()), reject)
        return
      }
      caches.match(req).then((r) => (r ? resolve(r) : caches.match('./').then((i) => (i ? resolve(clean(i)) : reject(new Error('offline'))))))
    })
  })
}

self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)

  // الخطوط: من الكاش على طول، وبتتحدّث في الخلفية
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open(FONTS).then((c) => c.match(req).then((hit) => {
      const net = fetch(req).then((res) => { if (res.ok || res.type === 'opaque') c.put(req, res.clone()); return res }).catch(() => hit)
      return hit || net
    })))
    return
  }
  if (url.origin !== location.origin) return
  // صفحات تسجيل الدخول بجوجل (/__/auth/) لازم تيجي من السيرفر دايمًا
  if (url.pathname.startsWith('/__/')) return
  // صفحة "إيه هو شات كيمت؟" صفحة ثابتة لوحدها: تيجي من السيرفر على طول
  if (url.pathname.includes('/about/')) return
  if (/\/(privacy|terms|delete-account)\//.test(url.pathname)) return
  // النسخة التجريبية (سيرفر PocketBase) ليها ملفاتها لوحدها
  if (url.pathname.includes('/chat-kemet/pb/')) return
  // أي فيديو (الهدايا والإعلان): المتصفح بيحمّله حتة حتة وبيخزنه لوحده، ولينك الفيديو يفتح الفيديو مش الشات
  if (/\.(mp4|webm)$/.test(url.pathname)) return

  // ملفات التطبيق (أساميها فيها بصمة وماتتغيرش): من الكاش على طول
  if (url.pathname.includes('/assets/')) {
    e.respondWith(caches.match(req).then((hit) => (hit && okAsset(req, hit) ? hit : fromNetwork(req, CACHE))))
    return
  }
  // اطلب النسخة الحالية عند الفتح، واحتفظ بالنسخة السابقة للفتح بدون اتصال.
  if (req.mode === 'navigate') {
    const network = fetch(req, { cache: 'no-store' }).then(async (res) => {
      if (!res.ok) throw new Error('app navigation failed')
      return clean(res)
    })
    e.waitUntil(network.then((res) => storeIndex(res.clone())).catch(() => {}))
    e.respondWith(network.catch(async () => {
      const offline = await caches.match('./')
      if (offline) return clean(offline)
      return new Response('افتح شات كيمت بعد الاتصال بالإنترنت.', {
        status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      })
    }))
    return
  }
  e.respondWith(fromNetwork(req, CACHE, 0))
})

// ===== إشعارات الموبايل (حتى والتطبيق مقفول) =====
self.addEventListener('push', (e) => {
  let d = {}
  try { d = e.data ? e.data.json() : {} } catch { d = { body: e.data ? e.data.text() : '' } }
  const url = new URL('./' + (d.url || ''), self.registration.scope).href
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    // التطبيق مفتوح قدامك: الشريط اللي جوه التطبيق كفاية (ماعدا الآيفون لازم يظهر إشعار)
    const ios = /iPhone|iPad|iPod/i.test(self.navigator.userAgent || '')
    if (!ios && list.some((c) => c.visibilityState === 'visible' && c.focused)) return
    return self.registration.showNotification(d.title || 'شات كيمت', {
      body: d.body || '', tag: d.tag || undefined, renotify: !!d.tag, icon: './icon-192.png', badge: './icon-192.png',
      dir: 'rtl', lang: 'ar', data: { url },
    })
  }))
})

// الضغط على الإشعار: يفتح المحادثة أو الغرفة
self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const url = e.notification.data?.url || self.registration.scope
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    const c = list.find((x) => x.url.startsWith(self.registration.scope))
    // التطبيق مفتوح: نروح للمكان من غير ما الصفحة تتحمّل تاني
    if (c) { c.postMessage({ type: 'open', url }); return c.focus().catch(() => self.clients.openWindow(url)) }
    return self.clients.openWindow(url)
  }))
})
