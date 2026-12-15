// 🎵 حاجات المشغّل اللي بتتحفظ على الموبايل بس (مش في قاعدة البيانات): آخر ما اشتغل + المفضلة + التوطية
const read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d } catch { return d } }
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* مش مهم */ } }

const RECENT = 'kemet-song-recent'
const FAV = 'kemet-song-fav'
const DUCK = 'kemet-song-duck'

export const recentSongs = () => (Array.isArray(read(RECENT, [])) ? read(RECENT, []) : []).filter((s) => s && s.id)
export function rememberSong(s) {
  if (!s?.id) return
  const item = { id: String(s.id), title: String(s.title || 'أغنية').slice(0, 120), artist: String(s.artist || '').slice(0, 80), dur: Number(s.dur) || 0 }
  write(RECENT, [item, ...recentSongs().filter((x) => x.id !== item.id)].slice(0, 12))
}

export const favSongs = () => new Set((Array.isArray(read(FAV, [])) ? read(FAV, []) : []).map(String))
export function toggleFav(id) {
  const f = favSongs()
  if (f.has(id)) f.delete(id)
  else f.add(id)
  write(FAV, [...f].slice(-500))
  return f
}

export const duckPref = () => read(DUCK, true) !== false
export const saveDuckPref = (on) => write(DUCK, !!on)
