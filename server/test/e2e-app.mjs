// 🌐 اختبار المتصفح الكامل (محلي بس): الدخول بـ Firebase Auth Emulator → توكن → PocketBase المحلي، وبعدين كل صفحات الموقع
// محتاج: Firebase Auth Emulator على 9099، PocketBase محلي على 8098، والموقع مبني بـ
//   VITE_BACKEND=pb VITE_USE_EMULATOR=1 VITE_PB_URL=http://127.0.0.1:8098 ومتشغل على APP (افتراضي http://127.0.0.1:4175/)
// APP=http://127.0.0.1:4175/ node server/test/e2e-app.mjs
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright')
const APP = process.env.APP || 'http://127.0.0.1:4175/'
const ROUTES = ['/', '/rooms', '/rooms/kings', '/voice/kings', '/messages', '/online', '/tribes', '/visitors', '/live', '/square', '/honor', '/profile', '/me', '/notifications', '/settings', '/games', '/admin', '/u/xxxx', '/no-such-page']
let pass = 0, fail = 0
const t = async (name, fn) => { try { await fn(); pass++; console.log('✓', name) } catch (e) { fail++; console.log('✗', name, '-', e.message.split('\n')[0]) } }
const ok = (c, m) => { if (!c) throw new Error(m || 'assert') }
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
const errors = []
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|livekit|ws:\/\/|WebSocket|7880|push/i.test(m.text())) errors.push('console: ' + m.text().slice(0, 200) )})
// أي طلب لسيرفر حقيقي (مش 127.0.0.1) بيتمنع ويتسجل
const external = new Set()
await page.route('**/*', (r) => { const u = new URL(r.request().url()); if (['127.0.0.1', 'localhost'].includes(u.hostname) || u.protocol === 'data:' || u.protocol === 'blob:') return r.continue(); external.add(u.hostname); return r.abort() })
await page.goto(APP, { waitUntil: 'domcontentloaded' })
await page.waitForFunction(() => typeof window.__kemetTestLogin === 'function', null, { timeout: 30000 })
const tag = Date.now().toString(36)
const loginAs = async (email, name) => {
  await page.evaluate(([e, n]) => window.__kemetTestLogin(e, n), [email, name])
  await page.waitForFunction((e) => window.__pb?.authStore?.isValid && window.__pb.authStore.record?.email === e, email, { timeout: 30000 })
  // عضو جديد: خطوة «عرّفنا بنفسك» (الاسم والنوع) زي أي عضو حقيقي
  await page.waitForTimeout(1500)
  if (page.url().includes('#/login')) {
    await page.fill('#name', name)
    await page.click('.ln-gen button:first-child')
    await page.click('form.ln-card button[type="submit"]')
    await page.waitForFunction(() => !location.hash.startsWith('#/login'), null, { timeout: 15000 })
  }
}
await t('login through Firebase Auth emulator → PocketBase token', async () => { await loginAs(`e2ea${tag}@x.com`, 'تجربة أ') })
const firstId = await page.evaluate(() => window.__pb.authStore.record.id)
await t('logout clears the PocketBase session', async () => {
  await page.evaluate(() => window.__kemetSignOut())
  await page.waitForFunction(() => !window.__pb.authStore.isValid, null, { timeout: 10000 })
})
await t('switch to a second account quickly → session is the second account', async () => {
  await loginAs(`e2eb${tag}@x.com`, 'تجربة ب')
  const id = await page.evaluate(() => window.__pb.authStore.record.id)
  ok(id && id !== firstId, 'same id as first account')
})
for (const r of ROUTES) {
  await t(`page ${r} renders without errors`, async () => {
    const before = errors.length
    await page.goto(APP + '#' + r, { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(1800)
    const txt = await page.evaluate(() => document.getElementById('root')?.innerText || '')
    ok(txt.trim().length > 0, 'blank page')
    ok(r === '/no-such-page' || !page.url().includes('#/login'), 'redirected to login (not signed in)')
    ok(!/Something went wrong|حصلت مشكلة في الصفحة|Unexpected Application Error/i.test(txt), 'error screen')
    const added = errors.slice(before)
    ok(added.length === 0, added.join(' | '))
  })
}
await t('back/forward navigation works', async () => {
  await page.goto(APP + '#/rooms'); await page.waitForTimeout(800)
  await page.goto(APP + '#/games'); await page.waitForTimeout(800)
  await page.goBack(); await page.waitForTimeout(800)
  ok(page.url().endsWith('#/rooms'), page.url())
})
await t('clicking an internal link navigates (Link/useNavigate)', async () => {
  await page.goto(APP + '#/'); await page.waitForTimeout(1500)
  const href = await page.evaluate(() => [...document.querySelectorAll('a[href^="#/"]')].map((a) => a.getAttribute('href')).find((h) => h !== '#/'))
  ok(href, 'no internal link found')
  await page.click(`a[href="${href}"]`); await page.waitForTimeout(1200)
  ok(page.url().includes(href), `${page.url()} vs ${href}`)
})
await t('no requests to real servers (production untouched)', async () => {
  const bad = [...external].filter((h) => !/fonts\.(googleapis|gstatic)\.com/.test(h))
  ok(bad.length === 0, bad.join(','))
})
await browser.close()
console.log(`\n${pass} passed, ${fail} failed` + (external.size ? `  (blocked external hosts: ${[...external].join(', ')})` : ''))
process.exit(fail ? 1 : 0)
