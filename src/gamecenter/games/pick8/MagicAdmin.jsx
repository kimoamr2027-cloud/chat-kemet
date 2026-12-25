import Pick8Admin from './Pick8Admin.jsx'
const N = { blue_diamond: 'ماسة زرقاء', emerald: 'زمرد', ruby_heart: 'قلب الياقوت', purple_gem: 'جوهرة بنفسجية', crown: 'التاج الملكي', golden_77: '٧٧ الذهبي', golden_star: 'النجمة الذهبية', treasure_chest: 'كنز الساحر' }
export default function MagicAdmin(props) { return <Pick8Admin {...props} route="magic" names={N} label="كنز الساحر" /> }
