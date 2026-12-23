// 🦁 معركة الوحوش (GAME_011) — السيرفر: /api/kemet/beast/* (server/pb_hooks/beastlib.js)
import Pick8Frame from './Pick8Frame.jsx'
export default function BeastRoyale({ ctx }) {
  return <Pick8Frame ctx={ctx} id="beast-royale" route="beast" title={ctx?.lang === 'en' ? 'Beast Royale' : 'معركة الوحوش'} />
}
