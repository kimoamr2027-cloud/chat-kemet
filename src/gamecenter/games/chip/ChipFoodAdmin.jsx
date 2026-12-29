// لوحة food بالفيشات جوه مركز الألعاب (اللوحة المشتركة ChipAdmin.jsx)
import ChipAdmin from './ChipAdmin.jsx'
const N = { steak: 'ستيك', shrimp: 'جمبري', fish: 'سمك', lobster: 'استاكوزا', onion: 'بصل', tomato: 'طماطم', mushroom: 'مشروم', lettuce: 'خس', salad: 'سلطة (كل الخضار)', pizza: 'بيتزا (كل البروتين)' }
export default function ChipFoodAdmin(props) { return <ChipAdmin {...props} game="food" N={N} /> }
