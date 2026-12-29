// 🎰 تعريف الألعاب اللي بتستخدم محرك الفيشات المشترك (chiplib.js). كل لعبة: جداول معزولة + كوينز لعبة مجانية خاصة بيها
// (مالهاش أي علاقة بكوينز الشات أو المحفظة أو الهدايا أو الأرباح: مابتتشحنش ولا بتتحول ولا بتتسحب)
// الأوزان مجموعها ١٠٠ ومنشورة للعضو في القواعد، والتعديل من اللوحة بيبدأ من الجولة اللي بعدها
const DEFS = {
  // 🍲 فود رويال: ٨ أكلات، و«سلطة» بتكسّب كل الخضار و«بيتزا» بتكسّب كل البروتين (كل واحدة بمضاعفها)
  food: {
    id: "food-royale", p: "fdc", name: "فود رويال", cfgId: "foodchipcfg", log: "foodchip_log", pickMsg: "اختار أكلة",
    syms: ["steak", "shrimp", "fish", "lobster", "onion", "tomato", "mushroom", "lettuce"],
    mult: { steak: 10, shrimp: 15, fish: 25, lobster: 45, onion: 5, tomato: 5, mushroom: 5, lettuce: 5 },
    groups: { pizza: ["steak", "shrimp", "fish", "lobster"], salad: ["onion", "tomato", "mushroom", "lettuce"] },
    weights: { steak: 8, shrimp: 5, fish: 3, lobster: 1, onion: 19, tomato: 19, mushroom: 19, lettuce: 19, pizza: 2, salad: 5 },
    chips: [1000, 5000, 10000, 50000], start: 100000, refillBelow: 1000,
    def: { sel: 15, reveal: 5, show: 6, refillDay: 20 },
  },
  // 🐉 كنوز التنين: ٨ صناديق حوالين التنين، و«التنين» لو طلع محدش بيكسب
  dragon: {
    id: "dragon-treasure", p: "dgc", name: "كنوز التنين", cfgId: "dragonchipcfg", log: "dragonchip_log", pickMsg: "اختار صندوق",
    syms: ["chest_purple", "chest_legendary", "chest_fire_dragon", "chest_ice_dragon", "chest_royal", "chest_green", "chest_red", "chest_blue"],
    mult: { chest_purple: 5, chest_legendary: 45, chest_fire_dragon: 25, chest_ice_dragon: 15, chest_royal: 10, chest_green: 5, chest_red: 5, chest_blue: 5 },
    extra: ["dragon"],
    weights: { chest_purple: 19, chest_legendary: 2, chest_fire_dragon: 3, chest_ice_dragon: 6, chest_royal: 9, chest_green: 19, chest_red: 19, chest_blue: 19, dragon: 4 },
    chips: [100, 500, 1000, 5000], start: 20000, refillBelow: 100,
    def: { sel: 20, reveal: 6, show: 5, refillDay: 20 },
  },
  // 🎩 كنز الساحر: عجلة، و٣ رهانات: جوهرة ×٢ (أي جوهرة)، تاج ×٥، ٧٧ ×٨. «النجمة» لو طلعت محدش بيكسب
  magic: {
    id: "magic-treasure", p: "mgc", name: "كنز الساحر", cfgId: "magicchipcfg", log: "magicchip_log", pickMsg: "اختار جوهرة أو تاج أو ٧٧",
    syms: ["gem", "crown", "seven"],
    mult: { gem: 2, crown: 5, seven: 8 },
    extra: ["star"],
    weights: { gem: 47, crown: 19, seven: 12, star: 22 },
    chips: [100, 500, 1000, 5000], start: 20000, refillBelow: 100,
    def: { sel: 20, reveal: 6, show: 5, refillDay: 20 },
  },
}
const cache = {}
function get(name) {
  if (!DEFS[name]) require(`${__hooks}/lib.js`).fail("اللعبة دي مش موجودة")
  if (!cache[name]) cache[name] = require(`${__hooks}/chiplib.js`).make(DEFS[name])
  return cache[name]
}
module.exports = { DEFS, get, names: Object.keys(DEFS) }
