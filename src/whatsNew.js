// 🆕 الجديد في كل إصدار من تطبيق الأندرويد (بيظهر في كارت التحديث)
// لما يطلع إصدار جديد فيه حاجة تستاهل، ضيف سطر هنا برقم الإصدار
export const WHATS_NEW = {
  45: ['الأيقونة الجديدة كاملة في شاشة الفتح', 'ثيم «كيمت لايف» الجديد'],
  43: ['«المعرض» جوه اختيار الصور'],
  41: ['أيقونة Kimt LIVE الجديدة'],
}
// آخر 3 حاجات جديدة من الإصدار ده وأقدم منه
export function notesFor(version) {
  const v = Number(version) || 0
  const list = Object.keys(WHATS_NEW).map(Number).filter((k) => k <= v).sort((a, b) => b - a).flatMap((k) => WHATS_NEW[k])
  return [...list.slice(0, 3), 'إصلاحات وتسريع']
}
