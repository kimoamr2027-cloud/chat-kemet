/// <reference path="../pb_data/types.d.ts" />
// الزوار: يكتبوا في الغرف ويبعتوا خاص ويلعبوا بالـ١٠٠ كوين اللي خدوها، بس من غير الغرفة الصوتية وهدايا التسجيل اليومية والشحن والهدايا وVIP
// الزوار: منع الغرفة الصوتية والشحن وغيرهم بقى جوه كل route (lib.noGuest) بدل middleware عام.
// السبب: الـmiddleware المكتوب بالـJS بيفضل ماسك نسخة من محرك الـhooks طول ما اتصال الرسايل المباشرة
// (realtime) مفتوح، فكل عضو فاتح الشات كان بياخد ~نص ميجا رام زيادة (اتقاس: ٥٠٠٠ عضو = ٢٫٥ جيجا)

// أول ما الجديد (زائر أو عضو لسه عامل حساب) يختار اسمه: رسالة ترحيب في الخاص من «نفرتاري 🤖»
onRecordAfterUpdateSuccess((e) => {
  const r = e.record
  if (r.getBool("welcomed") || !r.getString("name") || r.id === "nefertari" || r.id === "kemetbot") return e.next()
  // الأعضاء القدام مابيوصلهمش ترحيب (بس اللي عامل حسابه من أقل من يوم)
  const created = new Date(r.getString("created").replace(" ", "T")).getTime()
  if (!r.getBool("guest") && !(Date.now() - created < 86400000)) return e.next()
  try {
    const u = e.app.findRecordById("users", r.id)
    u.set("welcomed", true)
    e.app.saveNoValidate(u)
    require(`${__hooks}/hostlib.js`).welcome(e.app, u)
  } catch (err) { console.log("welcome failed", err) }
  return e.next()
}, "users")
