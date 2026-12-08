# تقرير الأمان — Chat Kemet

الفرع: `audit/full-security-optimization` (من main عند `aafb6cd`) — **لم يتم النشر.**

## طريقة الفحص
- مراجعة يدوية لكل ملفات `server/pb_hooks` (70 ملف) و`server/pb_migrations` (73 ملف) و`src` (166 ملف JS/JSX) و`public/sw.js` و5 workflows.
- اختبار هجمات حقيقية على سيرفر PocketBase **محلي** (127.0.0.1:8098) بنسخة تجريبية من قاعدة البيانات — مش على السيرفر الحقيقي.
- ملف الاختبار: `server/test/security.test.mjs` (45 هجمة).

## النتائج المؤكدة والمصلحة

| # | الخطورة | الملف | المشكلة | الإصلاح | الدليل |
|---|---|---|---|---|---|
| S1 | **High** | `server/pb_hooks/voice.pb.js:63` | Race على الكراسي: طلبين في نفس اللحظة لنفس الكرسي يقعدوا عضوين على نفس الكرسي (القراءة والحفظ مش في transaction) | كل read→modify→save جوّه `runInTransaction`، والإشعار بيتبعت بعد الـ commit | `voice-seat.test.mjs`: main 1/6 ← audit 6/6 |
| S2 | **High** | `server/pb_hooks/topup.pb.js:39-49` | نفس صورة التحويل ممكن تتبعت أكتر من مرة كطلبات شحن منفصلة (احتمال صرف عملات مرتين لو الأدمن مخدش باله) | `proofHash = sha256(proof)` + رفض لو نفس الـ hash موجود وحالته مش `rejected` + index | `topup.test.mjs`: main يفشل في اختبار التكرار ← audit 4/4 |
| S3 | **Medium** | `envlib.js`, `funlib.js`, `gamelib.js`, `lucklib.js`, `minilib.js`, `pk.pb.js` | `Math.random()` في حساب المكافآت والحظ (مش cryptographic) | `securerand.js` مبني على `$security.randomStringWithAlphabet` (crypto/rand) | كل اختبارات الألعاب عدّت (انظر TEST_RESULTS) |
| S4 | **Medium** | `server/pb_hooks/media.pb.js:13` | مفيش حد لعدد الملفات المرفوعة → ممكن عضو يملا الهارد | حد 150 ملف/ساعة للعضو + index `(owner, created)` | `media-limit.test.mjs` 4/4 |
| S5 | **Medium** | `src/pb/client.js` + `src/auth.jsx` | Race في تسجيل الدخول: لو الحساب اتغير بسرعة (خروج/دخول) ممكن token الحساب القديم يتحفظ للحساب الجديد | توكن جيل (`gen`) + `pbLogout()` يلغي أي طلب معلّق | `client-login.test.mjs`: main 2/4 ← audit 4/4 |

## تم التحقق ولا توجد مشكلة
- **صلاحيات الـ collections**: كل القواعد المفتوحة محمية بـ hooks. 45 هجمة (قراءة محافظ الغير، تعديل رصيد، حذف رسائل الغير، تعديل غرف الغير، رفع رتبة، حذف بوست غيرك…) اتمنعت كلها.
- **XSS**: مفيش `dangerouslySetInnerHTML`/`innerHTML` بمحتوى من المستخدم.
- **Service Worker** (`public/sw.js`): رابط الإشعار بيتبني relative لـ scope الموقع (`new URL('./' + url, scope)`) فمينفعش يفتح موقع خارجي.
- **كل تعديلات العملات** بتمر من `addCoins(tx, …)` جوّه transaction ومفيش استدعاء بـ `e.app` مباشرة.
- **المكتبات المصابة** (`websocket-driver`, `@grpc/grpc-js`): موجودة في شجرة npm بس **مش داخلة في الـ bundle بتاع المتصفح** (اتأكدنا من ملفات البناء).

## محتمل — لم يتم إعادة إنتاجه
- **P1 (Low)** `topup.pb.js:43`: حد الـ 3 طلبات المعلقة — بقى جوّه transaction دلوقتي، فالـ race النظري اتقفل كمان، لكن ماقدرناش نعيد إنتاجه على main أصلًا.

## محتاج قرار من المالك (لم يتم تعديله)
| # | الخطورة | الملف | الموضوع | التوصية |
|---|---|---|---|---|
| O1 | Medium | `server/pb_hooks/backup.pb.js:12` | ملف النسخة الاحتياطية المشفّرة بيتحمّل من غير تسجيل دخول. هو متشفّر بمفتاح عام، فالخطر محدود، بس أي حد يقدر ينزّله | إضافة token سري في GitHub Secrets والـ workflow يبعته — محتاج تعديل في secret بإيدك |
| O2 | Low | `server/pb_hooks/status.pb.js:3` | `/api/kemet/status` بيعرض الحمل والذاكرة والهارد وعدد الـ collections لأي حد | إخفاء التفاصيل أو قصرها على الأدمن (الـ workflow بيستخدم `ok` و`commit` بس) |
| O3 | High (npm) / Low (فعليًا) | `package.json` | `react-router-dom 6.30.x` عليه advisory، والإصلاح ترقية major لـ v7 | ترقية منفصلة مع اختبار كامل — ممنوع ترقية عشوائية حسب القواعد |
| O4 | High (npm) / Low (فعليًا) | `package.json` | `firebase` advisory (grpc-js) — مش في bundle المتصفح | نفس الكلام: ترقية منفصلة |
