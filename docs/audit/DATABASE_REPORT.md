# تقرير قاعدة البيانات (Database)

## Migrations جديدة (2) — آمنة وقابلة للتراجع

### `server/pb_migrations/1763407200_kemet_topup_proofhash.js`
- **up**: يضيف حقل `proofHash` (Text، max 64، hidden) لجدول `topups` + index `idx_topups_proofhash` (جزئي: `proofHash != ''`).
- **down**: يشيل الـ index والحقل.
- **البيانات القديمة**: الطلبات القديمة قيمتها فاضية فمش هتدخل في الـ index ومش هتتأثر. مفيش حذف أو تعديل لأي صف.

### `server/pb_migrations/1763407300_kemet_media_owner_idx.js`
- **up**: يضيف index `idx_media_owner_created (owner, created)` على `media`.
- **down**: يشيل الـ index.
- **البيانات**: ولا صف بيتغير.

## الاختبار
- اتطبّقوا على **نسخة تجريبية** محلية من قاعدة البيانات (`pb_data` في scratchpad) — مش على قاعدة الإنتاج.
- PocketBase شغّلهم تلقائيًا عند التشغيل ومفيش أخطاء في الـ log.
- اختبار down: لم يُشغَّل آليًا (PocketBase مفيهوش أمر down تلقائي غير `migrate down`)؛ الكود بسيط (حذف index/حقل) ومراجَع يدويًا. **يُنصح** بتشغيل `./pocketbase migrate down 2` على نسخة قبل النشر لو حبيت تتأكد.

## ملاحظات
- لم يتم حذف أي عضو أو رسالة أو رصيد.
- مراجعة صلاحيات الـ collections: انظر SECURITY_REPORT (45 هجمة اتمنعت).
- السيرفر بيعيد التشغيل تلقائيًا لما الـ migrations تتغير — يعني النشر ده **هيعمل restart** للسيرفر (ثواني).
