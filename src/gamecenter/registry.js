// 🎮 KEMET GAME CENTER — سجل الألعاب
// علشان تضيف لعبة جديدة: سطر واحد هنا + فولدر في games/. المركز نفسه مش محتاج يتغيّر
// - versions: كل إصدار بيتحمّل لوحده (import) لما العضو يفتح اللعبة بس
// - الأدمن يقدر يختار الإصدار الشغال من اللوحة، يعني يرجع لإصدار قديم في ثانية
// - luck: لعبة حظ (بتتخفي في نسخة جوجل بلاي)
export const GC_CATEGORIES = [
  { id: 'all', ar: 'الكل', en: 'All' },
  { id: 'luck', ar: 'حظ', en: 'Luck' },
  { id: 'skill', ar: 'مهارة ورياضة', en: 'Skill & Sports' },
  { id: 'arcade', ar: 'أركيد جماعي', en: 'Multiplayer Arcade' },
  { id: 'casual', ar: 'تسلية', en: 'Casual' },
  { id: 'cards', ar: 'ورق', en: 'Cards' },
  { id: 'board', ar: 'ترابيزة', en: 'Board' },
  { id: 'social', ar: 'جماعية', en: 'Social' },
]

export const GC_GAMES = [
  {
    id: 'lucky-gems',
    cat: 'luck',
    order: 1,
    name: { ar: 'لاكي جيمز', en: 'Lucky Gems' },
    icon: 'games/lucky-gems/game_icon.webp',
    luck: true,
    latest: '1.0.0',
    versions: {
      '1.0.0': () => import('./games/luckyGems/LuckyGems.jsx'),
    },
  },
  {
    id: 'golden-archer',
    cat: 'skill',
    order: 2,
    name: { ar: 'الرامي الذهبي', en: 'Golden Archer' },
    icon: 'games/golden-archer/game_icon.webp',
    latest: '1.0.0',
    versions: {
      '1.0.0': () => import('./games/goldenArcher/GoldenArcher.jsx'),
    },
    // إعدادات خاصة باللعبة في لوحة مركز الألعاب (مدة، نقاط، سرعة، أوضاع، تحديات، إحصائيات)
    admin: () => import('./games/goldenArcher/ArcherAdmin.jsx'),
  },
  {
    id: 'ice-battle',
    cat: 'arcade',
    order: 3,
    name: { ar: 'معركة الجليد', en: 'Ice Battle' },
    icon: 'games/ice-battle/game_icon.webp',
    latest: '1.0.0',
    versions: {
      '1.0.0': () => import('./games/iceBattle/IceBattle.jsx'),
    },
    admin: () => import('./games/iceBattle/IceAdmin.jsx'),
  },
  {
    id: 'crazy-bomb',
    cat: 'arcade',
    order: 4,
    name: { ar: 'القنبلة المجنونة', en: 'Crazy Bomb' },
    icon: 'games/crazy-bomb/game_icon.webp',
    latest: '1.0.0',
    versions: {
      '1.0.0': () => import('./games/crazyBomb/CrazyBomb.jsx'),
    },
    admin: () => import('./games/crazyBomb/BombAdmin.jsx'),
  },
  {
    id: 'who-is-the-spy',
    cat: 'social',
    order: 5,
    name: { ar: 'مين الجاسوس؟', en: 'Who Is The Spy?' },
    icon: 'games/who-is-the-spy/game_icon.webp',
    latest: '1.0.0',
    versions: {
      '1.0.0': () => import('./games/whoIsTheSpy/WhoIsTheSpy.jsx'),
    },
    admin: () => import('./games/whoIsTheSpy/SpyAdmin.jsx'),
  },
  {
    id: 'fruit-royale',
    cat: 'luck',
    order: 6,
    name: { ar: 'فروت رويال', en: 'Fruit Royale' },
    icon: 'games/fruit-royale/game_icon.webp',
    luck: true,
    latest: '1.0.0',
    versions: {
      '1.0.0': () => import('./games/fruitRoyale/FruitRoyale.jsx'),
    },
    admin: () => import('./games/fruitRoyale/FruitAdmin.jsx'),
  },
  {
    id: 'rocket-galaxy',
    cat: 'luck',
    order: 7,
    name: { ar: 'صاروخ المجرة', en: 'Rocket Galaxy' },
    icon: 'games/rocket-galaxy/game_icon.webp',
    luck: true,
    latest: '1.0.0',
    versions: {
      '1.0.0': () => import('./games/rocketGalaxy/RocketGalaxy.jsx'),
    },
    admin: () => import('./games/rocketGalaxy/RocketAdmin.jsx'),
  },
  {
    id: 'food-royale',
    cat: 'luck',
    order: 8,
    name: { ar: 'فود رويال', en: 'Food Royale' },
    icon: 'games/food-royale/game_icon.webp',
    luck: true,
    latest: '2.0.0',
    versions: {
      '1.0.0': () => import('./games/foodRoyale/FoodRoyale.jsx'),
      '2.0.0': () => import('./games/chip/ChipFood.jsx'), // بالفيشات زي الفيديوهات المرجعية
    },
    admin: () => import('./games/chip/ChipFoodAdmin.jsx'),
  },
  {
    id: 'forest-festival',
    cat: 'luck',
    order: 8.5,
    name: { ar: 'مهرجان الغابة', en: 'Forest Festival' },
    icon: 'games/forest-festival/game_icon.webp',
    luck: true,
    latest: '1.0.0',
    versions: {
      '1.0.0': () => import('./games/forestFestival/ForestFestival.jsx'),
    },
    admin: () => import('./games/forestFestival/ForestAdmin.jsx'),
  },
  {
    id: 'party-stage',
    cat: 'luck',
    order: 8.55,
    name: { ar: 'حفلة المسرح', en: 'Party Stage' },
    icon: 'games/party-stage/game_icon.webp',
    luck: true,
    latest: '1.0.0',
    versions: {
      '1.0.0': () => import('./games/partyStage/PartyStage.jsx'),
    },
    admin: () => import('./games/partyStage/StageAdmin.jsx'),
  },
  {
    id: 'fruit-77',
    cat: 'luck',
    order: 8.6,
    name: { ar: 'فروت 77', en: 'Fruit 77' },
    icon: 'games/fruit-77/game_icon.webp',
    luck: true,
    latest: '1.0.0',
    versions: {
      '1.0.0': () => import('./games/fruit77/Fruit77.jsx'),
    },
    admin: () => import('./games/fruit77/Fruit77Admin.jsx'),
  },
  {
    id: 'magic-treasure',
    cat: 'luck',
    order: 9,
    name: { ar: 'كنز الساحر', en: 'Magic Treasure' },
    icon: 'games/magic-treasure/game_icon.webp',
    luck: true,
    latest: '2.0.0',
    versions: {
      '1.0.0': () => import('./games/pick8/MagicTreasure.jsx'),
      '2.0.0': () => import('./games/chip/ChipMagic.jsx'), // بالفيشات زي الفيديوهات المرجعية
    },
    admin: () => import('./games/chip/ChipMagicAdmin.jsx'),
  },
  {
    id: 'dragon-treasure',
    cat: 'luck',
    order: 10,
    name: { ar: 'كنوز التنين', en: 'Dragon Treasure' },
    icon: 'games/dragon-treasure/game_icon.webp',
    luck: true,
    latest: '2.0.0',
    versions: {
      '1.0.0': () => import('./games/pick8/DragonTreasure.jsx'),
      '2.0.0': () => import('./games/chip/ChipDragon.jsx'), // بالفيشات زي الفيديوهات المرجعية
    },
    admin: () => import('./games/chip/ChipDragonAdmin.jsx'),
  },
  {
    id: 'beast-royale',
    cat: 'luck',
    order: 11,
    name: { ar: 'معركة الوحوش', en: 'Beast Royale' },
    icon: 'games/beast-royale/game_icon.webp',
    luck: true,
    latest: '1.0.0',
    versions: {
      '1.0.0': () => import('./games/pick8/BeastRoyale.jsx'),
    },
    admin: () => import('./games/pick8/BeastAdmin.jsx'),
  },
  {
    // 🎲 ملك النرد: محاكاة على الجهاز بكوينز ترفيهية منفصلة (مش أونلاين ومش مربوطة بالمحفظة)
    id: 'dice-royale',
    cat: 'luck',
    order: 12,
    name: { ar: 'ملك النرد', en: 'Dice Royale' },
    icon: 'games/dice-royale/icon.webp',
    luck: true,
    latest: '1.0.0',
    versions: {
      '1.0.0': () => import('./games/diceRoyale/DiceRoyale.jsx'),
    },
  },
]

const DEF = { on: false, maint: false, order: 100, name: null, icon: '', cat: '', ver: '' }

// بيدمج السجل مع إعدادات الأدمن من السيرفر. اللعبة اللي مش متشغّلة بتظهر للأدمن بس (معاينة)
export function mergeGames(cfg, { admin = false, play = false } = {}) {
  const games = (cfg && cfg.games) || {}
  return GC_GAMES
    .filter((g) => !(play && g.luck))
    .map((g) => {
      const c = { ...DEF, ...(games[g.id] || {}) }
      const ver = c.ver && g.versions[c.ver] ? c.ver : g.latest
      return {
        ...g,
        name: { ar: c.name?.ar || g.name.ar, en: c.name?.en || g.name.en },
        icon: c.icon || g.icon,
        cat: c.cat || g.cat,
        order: games[g.id]?.order != null ? games[g.id].order : g.order,
        ver,
        on: !!c.on,
        maint: !!c.maint,
        preview: !c.on,
      }
    })
    .filter((g) => g.on || admin)
    .sort((a, b) => a.order - b.order)
}

export const iconUrl = (icon) => (/^https:\/\//.test(icon) ? icon : import.meta.env.BASE_URL + icon)
