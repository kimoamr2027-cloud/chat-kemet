import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const tokens = Object.fromEntries([...readFileSync('src/tokens.css', 'utf8').matchAll(/(--z-[a-z-]+):\s*(\d+)/g)].map((m) => [m[1], +m[2]]))
const css = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? css(p) : p.endsWith('.css') ? [p] : [] })

test('every layer token used in CSS is defined', () => {
  for (const f of css('src')) for (const m of readFileSync(f, 'utf8').matchAll(/var\((--z-[a-z-]+)/g)) assert.ok(m[1] in tokens, `${f}: ${m[1]}`)
})

test('room layer order: ribbons < gifts < entrance < announce < room modal < float < app modal < call < confirm', () => {
  const order = ['--z-fab', '--z-toast', '--z-mini', '--z-ribbon', '--z-gift', '--z-chariot', '--z-entrance', '--z-announce', '--z-shade', '--z-modal', '--z-result', '--z-float', '--z-welcome', '--z-app-modal', '--z-call', '--z-confirm']
  for (let i = 1; i < order.length; i++) assert.ok(tokens[order[i - 1]] < tokens[order[i]], `${order[i - 1]} < ${order[i]}`)
})

test('full-screen effects never block taps', () => {
  const s = readFileSync('src/styles.css', 'utf8') + readFileSync('src/components/vip-royal.css', 'utf8')
  for (const sel of ['.gx {', '.royal-entrance {', '.hearts {', '.vip-dim {']) {
    const line = s.split('\n').find((l) => l.trimStart().startsWith(sel))
    assert.ok(line && /pointer-events:\s*none/.test(line), sel)
  }
})
