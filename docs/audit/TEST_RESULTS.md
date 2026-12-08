# نتائج الاختبارات (Test Results)

> **كل الاختبارات اتشغلت على سيرفر PocketBase محلي (127.0.0.1:8098) بنسخة تجريبية من قاعدة البيانات.** ولا اختبار اتشغّل على السيرفر الحقيقي.

## 1) الاختبارات الجديدة (في `server/test/`)

| الاختبار | على main (قبل) | على الفرع (بعد) |
|---|---|---|
| `security.test.mjs` — 45 هجمة صلاحيات | — (اتشغّل على الفرع بس؛ الصلاحيات مااتغيرتش) | **45/45** |
| `client-login.test.mjs` — race تبديل الحساب | **2/4** | **4/4** |
| `topup.test.mjs` — تكرار صورة التحويل | يفشل في اختبار التكرار | **4/4** |
| `voice-seat.test.mjs` — 6 أعضاء على نفس الكرسي × 5 مرات + النقل | **1/6** | **6/6** |
| `media-limit.test.mjs` — حد الرفع | — (الميزة جديدة) | **4/4** |

التشغيل: `DB=<path>/data.db node server/test/<name>.test.mjs`

## 2) الاختبارات القديمة (Regression) — 66 ملف

- **45 ملف عدّوا بالكامل** على كود الفرع:
  army, bg, cap, cards, carrom, celebent, cg, daychest, del, econ, emoji, ent2, entry, et2, extras, fo, gifttext, guest, guests, hide, host, id2, levels, lion, lock, luck, mini, more, mute, names, online, pkrole, pool, ren, rename, sc, self, shop2, social, square, vip3, vipg, vmod, wall, wish.
- **21 ملف فيهم فشل**: bans, cast, cover, fr, fun, growth, id, lg, live, liveopen, livepk, music, myroom, newbie, party, pk, pk2, tribes, vip2, voice, welcome.

### هل الفشل ده بسبب تعديلات الفحص؟ **لا.**
عملنا مقارنة عادلة: نسخة واحدة من قاعدة البيانات، اتشغّل عليها الـ 21 ملف مرة بكود **main** ومرة بكود **الفرع**، من نفس نقطة البداية:

**النتيجة: متطابقة 100% (نفس عدد النجاح والفشل في كل ملف).** يعني الفشل ده موجود من قبل، ومش regression.

أسبابه (ملاحظة، مش إصلاح):
- الاختبارات القديمة بتعتمد على حالة قاعدة البيانات التجريبية (غرف مليانة كراسي من اختبارات سابقة، حدود يومية اتستهلكت، بيانات بتتراكم).
  - **مثال مؤكد:** `voice.test.mjs` فشل 3/6 لأن غرفة `kings` كانت مليانة. بعد تفريغ الكراسي في النسخة التجريبية **عدّى 6/6** على كود الفرع.
- اختبارات اللايف وPK والموسيقى محتاجة LiveKit حقيقي، وهو مش شغال محليًا.
- `welcome` بيعتمد على رد البوت/الوقت.

## 3) البناء (Build)
- `VITE_BACKEND=pb vite build` ✅ (بناء الإنتاج)
- `vite build` (Firebase) ✅

## 4) لم يتم اختباره (بصراحة)
- **iPhone / Safari، Firefox، أجهزة Android حقيقية، تطبيق Android.**
- **صوت LiveKit حقيقي** (مايك فعلي بين جهازين).
- **السيرفر الحقيقي (Oracle)** — ممنوع حسب القواعد.
- **GitHub Actions** بالتعديلات الجديدة (Node 24 و`server-check` الجديد) — هتشتغل بعد الدمج فقط.
- **`migrate down`** آليًا (اتراجع الكود يدويًا).
- **Load test** — لم يُنفَّذ على الإنتاج. محليًا اتختبرت المنافسة (6 طلبات متزامنة × 5) بس.
