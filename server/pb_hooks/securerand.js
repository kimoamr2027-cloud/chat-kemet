// 🎲 عشوائية آمنة للسيرفر (بدل Math.random في أي حاجة ليها علاقة بالكوينز والجوايز)
// $security.randomStringWithAlphabet بيستخدم crypto/rand بتاع Go — مينفعش حد يتوقعه
const HEX = "0123456789abcdef"
const TWO52 = 4503599627370496 // 2^52
// رقم عشري من ٠ لأقل من ١ (٥٢ بت)
function random() { return parseInt($security.randomStringWithAlphabet(13, HEX), 16) / TWO52 }
// رقم صحيح من ٠ لأقل من n
function int(n) { return Math.floor(random() * n) }
module.exports = { random, int }
