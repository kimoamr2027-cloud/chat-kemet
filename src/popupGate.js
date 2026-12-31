// 🎁 نافذة ترحيب/مكافأة واحدة بس على الشاشة: لو فيه واحدة مفتوحة، التانية بتستنى لحد ما تتقفل
import { useEffect, useSyncExternalStore } from 'react'

let owner = null
const subs = new Set()
const emit = () => subs.forEach((f) => f())
const sub = (f) => { subs.add(f); return () => subs.delete(f) }
const get = () => owner

// want = النافذة عايزة تظهر. بيرجّع true لما يبقى دورها
export function usePopupSlot(name, want) {
  const cur = useSyncExternalStore(sub, get, get)
  useEffect(() => {
    if (want && owner === null) { owner = name; emit() } else if (!want && owner === name) { owner = null; emit() }
  }, [want, cur, name])
  useEffect(() => () => { if (owner === name) { owner = null; emit() } }, [name])
  return !!want && cur === name
}
