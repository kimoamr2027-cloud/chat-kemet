import Pick8Admin from './Pick8Admin.jsx'
const N = { chest_purple: 'الصندوق البنفسجي', chest_legendary: 'صندوق التنين الأسطوري', chest_fire_dragon: 'صندوق التنين الناري', chest_ice_dragon: 'صندوق التنين الجليدي', chest_royal: 'الصندوق الملكي', chest_green: 'الصندوق الأخضر', chest_red: 'الصندوق الأحمر', chest_blue: 'الصندوق الأزرق' }
export default function DragonAdmin(props) { return <Pick8Admin {...props} route="dragon" names={N} label="كنوز التنين" /> }
