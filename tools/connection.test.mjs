import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import PocketBase from 'pocketbase'
import { subscribe } from '../src/pb/recover.js'

const source = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')

test('one fresh SSE connection recovers concurrent failures without duplicate listeners', async t => {
  let stream, opens = 0, hits = 0
  const old = globalThis.EventSource
  t.after(() => { globalThis.EventSource = old })
  globalThis.EventSource = class extends EventTarget {
    constructor() {
      super()
      stream = this
      const lastEventId = String(++opens)
      queueMicrotask(() => this.dispatchEvent(new MessageEvent('PB_CONNECT', { lastEventId })))
    }
    close() {}
  }
  const pb = new PocketBase('http://127.0.0.1:8098')
  pb.send = async (_, { body }) => {
    if (body.clientId === '1' && body.subscriptions.length > 1)
      throw Object.assign(new Error('Missing or invalid client id.'), { status: 404 })
  }
  const listen = name => subscribe(pb.realtime, name, () => hits++)
  const first = await listen('rooms/*')
  const stops = await Promise.all(['scores/*', 'tables/*'].map(listen))
  assert.equal(opens, 2)
  for (const topic of ['rooms/*','scores/*','tables/*']) stream.dispatchEvent(new MessageEvent(topic))
  assert.equal(hits, 3)
  await Promise.all([first(), ...stops.map(stop => stop())])
  assert.equal(pb.realtime.hasSubscriptionListeners(), false)
})

test('missing JS never gets the HTML fallback', async () => {
  const ctx = vm.createContext({ self: { addEventListener() {} }, URL, Response, clearTimeout,
    caches: { match: async key => key === './' ? new Response('index') : undefined },
    fetch: async () => new Response('index', { headers: { 'Content-Type': 'text/html' } }) })
  vm.runInContext(source('public/sw.js'), ctx)
  const req = { url: 'https://example.org/assets/test.js' }
  assert.equal((await ctx.fromNetwork(req)).type, 'error')
  ctx.fetch = async () => { throw Error('offline') }
  assert.equal((await ctx.fromNetwork(req)).type, 'error')
})

test('diagnostic burst keeps first event and reports extra count', () => {
  const rows = []
  let flush
  const ctx = vm.createContext({ document: {querySelector() {}}, window: {addEventListener() {}},
    auth: { currentUser: { uid: 'test' } }, navigator: {userAgent: 'test'},
    pb: {authStore: {isValid:true}, collection: () => ({create: async row => rows.push(row)})},
    setTimeout: fn => { flush = fn }, clearTimeout })
  vm.runInContext(source('src/diag.js').replace(/^import .*$/gm, '').replaceAll('export ', '').replace('import.meta.env.VITE_BACKEND', "'pb'"), ctx)
  for (let i = 0; i < 8; i++) ctx.logDiag('voice.join', 'timeout')
  assert.equal(rows.length, 1)
  flush()
  assert.match(rows[1].info, /×7/)
})

test('permission errors leave no leaked listener or reconnect loop', async () => {
  const pb = new PocketBase('http://127.0.0.1:8098')
  const rt = pb.realtime
  let attempts = 0
  rt.connect = async () => {
    attempts++
    throw Object.assign(new Error('forbidden'), { status: 403 })
  }
  await assert.rejects(subscribe(rt, 'rooms/*', () => {}), { status: 403 })
  assert.equal(attempts, 1)
  assert.equal(rt.hasSubscriptionListeners(), false)
})
