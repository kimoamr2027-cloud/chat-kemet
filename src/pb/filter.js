// فلتر الشتايم من سيرفر PocketBase
// 🛡 Kemet Guard (config/guard = {on, v}): لما يكون شغال، السيرفر هو اللي بيفلتر (عربي/إنجليزي/فرانكو + التحايل)،
// فالفحص السريع في التطبيق بيتقفل علشان مايمنعش كلام السيرفر سامح بيه (استثناءات، كلمات اتشالت...).
// لو اتقفل، بيرجع للكلمات القديمة في config/filter زي الأول.
import { useEffect, useState } from 'react'
import { pb, live } from './client.js'
import { rulesPattern } from '../filterCore.js'
export { hasBadWord, normalizeWord } from '../filterCore.js'

export function useGuard() {
  const [g, setG] = useState(null)
  useEffect(() => {
    const set = (r) => setG(r?.data || { on: false })
    pb.collection('config').getOne('guard').then(set).catch(() => set(null))
    return live('config', 'guard', (ev) => set(ev.record))
  }, [])
  return g
}

export function useFilter() {
  const [words, setWords] = useState([])
  const guard = useGuard()
  useEffect(() => {
    const set = (r) => setWords(r?.data?.words || [])
    pb.collection('config').getOne('filter').then(set).catch(() => set(null))
    return live('config', 'filter', (ev) => set(ev.record))
  }, [])
  return guard?.on ? [] : words
}

export function saveFilter(words) {
  const list = [...new Set(words.map((w) => w.trim()).filter(Boolean))].slice(0, 300)
  return pb.collection('config').update('filter', { data: { words: list, pattern: rulesPattern(list) } })
}
