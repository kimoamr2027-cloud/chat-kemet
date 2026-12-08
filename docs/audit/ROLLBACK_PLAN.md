# خطة التراجع (Rollback Plan)

**نقطة الرجوع:** main عند commit `aafb6cd` (آخر نسخة شغالة قبل الفحص).

## لو الـ PR لسه مش متدمج
مفيش حاجة تتعمل — الفرع `audit/full-security-optimization` منفصل والموقع مش متأثر.

## لو اتدمج واتنشر وظهرت مشكلة
1. **رجوع الكود** (الواجهة + hooks):
   ```bash
   git revert -m 1 <merge-commit>   # أو revert للـ commit نفسه
   git push origin main
   ```
   Cloudflare/GitHub Pages هيعيدوا البناء تلقائيًا، وسيرفر Oracle هيسحب خلال ~2 دقيقة.
2. **الـ Migrations**: الحقل والـ indexes **مش بيضروا** الكود القديم، فممكن تسيبهم. لو عايز تشيلهم:
   ```bash
   # على السيرفر، بعد نسخة احتياطية:
   ./pocketbase migrate down 2
   ```
   ده بيشيل `idx_media_owner_created` و`proofHash` + `idx_topups_proofhash` بس. مفيش بيانات أعضاء بتتمسح.
3. **اتأكد**: افتح `/api/kemet/status` → `ok: true`، وجرّب: دخول، رسالة، كرسي صوتي، طلب شحن.

## قبل النشر
- خد نسخة احتياطية من `pb_data` على السيرفر (النسخة اليومية المشفّرة موجودة كمان).
