// لوحة dragon بالفيشات جوه مركز الألعاب (اللوحة المشتركة ChipAdmin.jsx)
import ChipAdmin from './ChipAdmin.jsx'
const N = { chest_purple: 'البنفسجي', chest_legendary: 'الأسطوري', chest_fire_dragon: 'تنين النار', chest_ice_dragon: 'تنين التلج', chest_royal: 'الملكي', chest_green: 'الأخضر', chest_red: 'الأحمر', chest_blue: 'الأزرق', dragon: 'التنين (محدش بيكسب)' }
export default function ChipDragonAdmin(props) { return <ChipAdmin {...props} game="dragon" N={N} /> }
