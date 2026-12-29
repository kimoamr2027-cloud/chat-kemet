// 🗂 أقسام لوحة الإدارة (مشتركة بين اللوحة وزرار «لوحة الإدارة» في البروفايل)
// التابات اللي ينفع تتدي لفريق الإدارة من مركز القيادة (الباقي للأدمن الكامل بس)
export const ALL_TABS = [['stats', 'الإحصائيات'], ['gameeconomy', 'مكسب وخسارة الألعاب'], ['topups', '💳 الشحن'], ['payouts', '💸 السحب'], ['reports', 'البلاغات'], ['members', '👥 الأعضاء'], ['vrooms', '🎙 الغرف'], ['families', '👨‍👩‍👧 العائلات'], ['live', '🔴 اللايف'], ['stars', '⭐ المشاهير'], ['banners', '🎉 البانرات'], ['bcast', '📣 إشعار للكل'], ['jackpot', '⚡ الجاكبوت'], ['gamecenter', '🎮 مركز الألعاب'], ['gems', '💎 لاكي جيمز'], ['dice', '🎲 ملك النرد'], ['emoji', '🗿 الإيموشنات'], ['vgift', '🦁 إدارة الهدايا'], ['vipart', '👑 مركز VIP'], ['levels', '⭐ المستويات'], ['pk', '⚔️ التحدي PK'], ['shopcat', '🎙 الموجات والخلفيات'], ['welcome', '🎁 الترحيب والمكافآت'], ['mods', 'المشرفين'], ['words', '🛡 كيمت جارد'], ['bans', 'المحظورين'], ['diag', '🐞 سجل الأخطاء']]
// 🗂 الصفحة الرئيسية للوحة: كل قسم في مربع، متقسمين على مجموعات واضحة
export const TAB_GROUPS = [
  ['main', '📌 أهم حاجة', ['stats', 'topups', 'payouts', 'reports']],
  ['people', '👥 الأعضاء', ['members', 'bans', 'mods', 'families', 'stars']],
  ['rooms', '🎙 الغرف واللايف', ['vrooms', 'live', 'pk']],
  ['money', '💰 الفلوس والمكافآت', ['gameeconomy', 'jackpot', 'welcome', 'levels']],
  ['games', '🎮 الألعاب', ['gamecenter', 'gems', 'dice']],
  ['content', '🎨 المحتوى والمتجر', ['vgift', 'emoji', 'vipart', 'shopcat', 'banners', 'bcast']],
  ['safety', '🛡 الأمان', ['words', 'diag']],
]
export const TAB_HINT = { stats: 'أرقام التطبيق النهارده', topups: 'طلبات الشحن المستنية', payouts: 'طلبات سحب الأرباح', reports: 'بلاغات الأعضاء', members: 'دوّر على عضو وعدّل حسابه', bans: 'اللي محظورين من التطبيق', mods: 'المشرفين وصلاحياتهم', families: 'كل العائلات', stars: 'المشاهير والمضيفين', vrooms: 'الغرف الصوتية', live: 'البث المباشر', pk: 'إعدادات التحدي', gameeconomy: 'المكسب والخسارة ونسبة التطبيق', jackpot: 'الجاكبوت ونسبته', welcome: 'هدايا الأعضاء الجداد', levels: 'مستويات الأعضاء', gamecenter: 'افتح واقفل الألعاب', gems: 'إعدادات لاكي جيمز', dice: 'إعدادات ملك النرد', vgift: 'الهدايا وأسعارها', emoji: 'الإيموشنات والملصقات', vipart: 'مستويات VIP', shopcat: 'الموجات والخلفيات في المتجر', banners: 'البانرات اللي فوق', bcast: 'ابعت إشعار لكل الأعضاء', words: 'الكلام الممنوع', diag: 'الأخطاء اللي بتحصل عند الأعضاء' }
export const TAB_PERM = { stats: 'stats', topups: 'topup', payouts: 'payouts', reports: 'reports', bans: 'ban', emoji: 'content', vgift: 'content', centry: 'content', vipart: 'content', shopcat: 'content', diag: 'diag', live: 'live', stars: 'stars', banners: 'banners', words: 'words', gems: 'gamesView', levels: 'stats', pk: 'stats', members: 'ban', vrooms: 'ban', dice: 'gamesView', families: 'ban' }


// الأقسام اللي الشخص ده يقدر يفتحها (نفس قاعدة اللوحة بالظبط، والسيرفر برضه بيتحقق)
export const allowedTabs = (full, perms = []) => (full ? ALL_TABS : ALL_TABS.filter(([k]) => perms.includes(TAB_PERM[k]))).filter(([k]) => k !== 'payouts' || perms.includes('payouts'))
