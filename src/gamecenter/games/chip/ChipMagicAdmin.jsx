// لوحة magic بالفيشات جوه مركز الألعاب (اللوحة المشتركة ChipAdmin.jsx)
import ChipAdmin from './ChipAdmin.jsx'
const N = { gem: 'جوهرة', crown: 'تاج', seven: '77', star: 'نجمة (محدش بيكسب)' }
export default function ChipMagicAdmin(props) { return <ChipAdmin {...props} game="magic" N={N} /> }
