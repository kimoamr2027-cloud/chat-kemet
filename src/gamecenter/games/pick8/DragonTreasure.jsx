// 🐉 كنوز التنين (GAME_010) — السيرفر: /api/kemet/dragon/* (server/pb_hooks/dragonlib.js)
import Pick8Frame from './Pick8Frame.jsx'
export default function DragonTreasure({ ctx }) {
  return <Pick8Frame ctx={ctx} id="dragon-treasure" route="dragon" title={ctx?.lang === 'en' ? 'Dragon Treasure' : 'كنوز التنين'} />
}
