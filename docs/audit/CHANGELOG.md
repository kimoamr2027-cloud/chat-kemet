# CHANGELOG — audit/full-security-optimization

> الفرع ده مبني على main عند `aafb6cd`. **مش متدمج ومش منشور.**

## `0f62995` — أداة تقرير الملفات غير المرتبطة
- `server/tools/orphan-files-report.py`: للقراءة بس (`mode=ro`)، مابتمسحش أي حاجة.

## `f8f3725` — React Router 6.30.6 → 7.18.7
- ثغرات open-redirect وغيرها. مفيش تعديل في الكود.

## `0c80710` — Firebase 13.3.0 → 13.4.0
- `overrides` لنسخ مصلّحة من `@grpc/grpc-js` (1.14.7) و`websocket-driver` (0.8.3).

## `027eb52` — إصلاح تبديل الحساب في نفس التبويب
- `src/pb/client.js`: إعادة فتح الـ realtime لما العضو يتغير.
- `src/auth.jsx`: `window.__kemetSignOut` في وضع الاختبار بس. **مش موجود في نسخة الموقع الحقيقية** (اتأكدنا من ملفات البناء).
- `server/test/e2e-app.mjs`: اختبار المتصفح الكامل.

## `d624d5a` — قفل النسخة الاحتياطية وتفاصيل السيرفر
- `backup.pb.js` و`backuplib.js` (جديد): أدمن أو مفتاح سري، ومقارنة constant-time، وسجل لكل محاولة، والمفتاح بيتعمل ويتغيّر من لوحة الأدمن.
- `status.pb.js`: العام بيرجّع `ok` و`voice` بس، والتفاصيل في `/api/kemet/status/full`.
- `backup.yml`: بيبعت `KEMET_BACKUP_TOKEN`.
- `server-check.yml`: بيفشل لو التفاصيل أو النسخة رجعوا علنيين.
- `src/components/ServerAdmin.jsx` (جديد) + سطرين في `Admin.jsx`: كارت للأدمن بس.
- `server/test/backup-access.test.mjs`.

## `f071309` — توقيت مصر (Africa/Cairo) بدل +2 الثابت
- `server/pb_hooks/cairo.js` و`src/cairoTime.js` (نفس الكود).
- 14 ملف اتعدّل (الجدول في BUG_FIX_REPORT).
- `server/test/cairo.test.mjs`.

## `28ac20b` — الفحص الأول
- `voice.pb.js`: كراسي جوّه transaction، وإصلاح `wasSeated`.
- `topup.pb.js`: `proofHash`.
- `media.pb.js`: حد الرفع.
- `securerand.js`.
- `src/pb/client.js` و`auth.jsx`: race الدخول.
- CI: Node 24، و`server-check` بقى بيفشل فعلًا.
- `status.pb.js`: `commit`.
- Migrations: `1763407200` (proofHash) و`1763407300` (media index).
- 5 اختبارات + `docs/audit`.

## لم يتغير
التصميم، والألوان، والصور، والإيموجي، والستيكرات، والإطارات، والأسعار، والأرصدة، وقواعد الألعاب، ونسب المكافآت، ومسارات الصفحات، ونظام تسجيل الدخول.
