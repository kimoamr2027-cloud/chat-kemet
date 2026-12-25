// 🎩 كنز الساحر (GAME_009) — السيرفر: /api/kemet/magic/* (server/pb_hooks/magiclib.js)
import Pick8Frame from './Pick8Frame.jsx'
export default function MagicTreasure({ ctx }) {
  return <Pick8Frame ctx={ctx} id="magic-treasure" route="magic" title={ctx?.lang === 'en' ? 'Magic Treasure' : 'كنز الساحر'} />
}
