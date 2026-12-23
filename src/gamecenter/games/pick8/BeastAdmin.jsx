import Pick8Admin from './Pick8Admin.jsx'
const N = { golden_lion: 'الأسد الذهبي', ice_wolf: 'ذئب الجليد', fire_phoenix: 'طائر العنقاء', emerald_serpent: 'ثعبان الزمرد', lightning_tiger: 'نمر البرق', shadow_panther: 'فهد الظل', stone_minotaur: 'ثور الصخر', black_dragon: 'التنين الأسود' }
export default function BeastAdmin(props) { return <Pick8Admin {...props} route="beast" names={N} label="معركة الوحوش" /> }
