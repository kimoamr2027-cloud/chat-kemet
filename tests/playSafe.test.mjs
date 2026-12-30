import test from 'node:test'
import assert from 'node:assert/strict'
const { playSafe, HIDDEN_MSG } = await import('../src/playSafe.js')

test('web/apk: text untouched', () => {
  assert.equal(playSafe('كلمني ٠١٠١٢٣٤٥٦٧٨', false), 'كلمني ٠١٠١٢٣٤٥٦٧٨')
})
test('play: phones masked (latin, arabic, spaced, intl)', () => {
  assert.equal(playSafe('كلمني 01012345678', true), 'كلمني •••')
  assert.equal(playSafe('رقمي ٠١١٢٣٤٥٦٧٨٩ تمام', true), 'رقمي ••• تمام')
  assert.equal(playSafe('010 1234 5678', true), '•••')
  assert.equal(playSafe('+20 101 234 5678', true), '•••')
})
test('play: member IDs and normal numbers stay', () => {
  assert.equal(playSafe('الاي دي بتاعي 1000004', true), 'الاي دي بتاعي 1000004')
  assert.equal(playSafe('كسبت 45000 كوين', true), 'كسبت 45000 كوين')
})
test('play: top-up ads hidden', () => {
  assert.equal(playSafe('الشحن متاح فودافون كاش', true), HIDDEN_MSG)
  assert.equal(playSafe('اشحن من عندي كلمني واتس', true), HIDDEN_MSG)
  assert.equal(playSafe('وكيل شحن 01212345678', true), HIDDEN_MSG)
  assert.equal(playSafe('instapay available', true), HIDDEN_MSG)
})
test('play: normal talk about charging stays', () => {
  assert.equal(playSafe('الموبايل محتاج شحن', true), 'الموبايل محتاج شحن')
  assert.equal(playSafe('نورت الغرفة 🌹', true), 'نورت الغرفة 🌹')
})
