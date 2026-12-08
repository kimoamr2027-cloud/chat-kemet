# CHANGELOG — audit/full-security-optimization

## Security / Fixes
- **voice.pb.js**: كل عمليات الكراسي جوّه `runInTransaction` (منع قعدة عضوين على نفس الكرسي). إصلاح `wasSeated`. إشعار المتابعين وتحديث LiveKit بقوا بعد الـ commit.
- **topup.pb.js**: `proofHash` (sha256 لصورة التحويل) — رفض تكرار نفس الصورة. فحص الطلبات المعلقة والإنشاء جوّه transaction واحدة.
- **media.pb.js**: حد 150 ملف/ساعة للعضو.
- **securerand.js (جديد)**: رقم عشوائي آمن من crypto/rand. اتستخدم بدل `Math.random` في envlib, funlib, gamelib, lucklib, minilib, pk.pb.js. **النسب والجوائز زي ما هي.**
- **src/pb/client.js + src/auth.jsx**: منع race تسجيل الدخول عند تبديل الحساب، و`pbLogout()` عند الخروج.

## Database
- Migration `1763407200_kemet_topup_proofhash.js`: حقل `proofHash` + index جزئي.
- Migration `1763407300_kemet_media_owner_idx.js`: index `(owner, created)` على `media`.

## CI
- `cloudflare.yml`, `deploy.yml`: Node 20 → 24 (متطلب firebase).
- `server-check.yml`: بقى بيفشل فعلًا لو السيرفر مش ok، أو بيانات خاصة ظاهرة لزائر، أو token مزيف اتقبل. اختلاف الـ commit = تحذير بس.
- `status.pb.js`: إضافة `commit` للاستجابة.

## Tests (جديد)
- `server/test/security.test.mjs`, `client-login.test.mjs`, `topup.test.mjs`, `voice-seat.test.mjs`, `media-limit.test.mjs`.

## Docs
- `docs/audit/*` (9 تقارير).

## لم يتغير
التصميم، الألوان، الصور، الإيموجي، الستيكرات، الإطارات، الأسعار، الأرصدة، قواعد الألعاب، نسب المكافآت.
