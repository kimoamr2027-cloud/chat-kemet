// 👑 قطع VIP بتاعتي (من مركز إدارة VIP): اختيار الدخلة (العربية / العرش...) وأي تصنيف فيه أكتر من قطعة، والتجربة، وشراء المدفوع
// السعر والمدة بيتحسبوا في السيرفر بس، والعرض للعضو ×٣٠ (fmtC)
import { useEffect, useState } from 'react'
import { pb } from '../../pb/client.js'
import { fmtC } from '../../cu.js'
import { useVipItems, itemsOf, mediaUrl, priceNow, setMyPrefs, VIP_CAT_NAME, isManaged } from '../../vipItems.js'
import { RoyalEntrance, RoyalUpgrade } from '../VipRoyal.jsx'

const ORDER = ['entrance', 'frame', 'badge', 'bubble', 'banner', 'wave', 'seat', 'crown', 'mic', 'headphones', 'upgrade', 'emblem', 'card', 'cover', 'info_frame']
const DAY = 86400000

export default function VipItemsPanel({ uid, level, name }) {
  useVipItems()
  const [mine, setMine] = useState(null)
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState('')
  const [tryIt, setTryIt] = useState(null)
  const load = () => pb.send('/api/kemet/vipc/mine', { requestKey: null }).then((m) => { setMine(m); setMyPrefs(uid, m.sel) }).catch(() => setMine({ owned: [], sel: {}, best: level }))
  useEffect(() => { load() }, [uid])
  if (!isManaged(level) || !mine) return null
  const owned = Object.fromEntries((mine.owned || []).map((o) => [o.item, o.until]))
  const best = Math.max(mine.best || 0, level)
  const can = (it) => it.access === 'free' || (it.access === 'included' && best >= it.level) || (it.access === 'paid' && it.id in owned && (it.cfg.needVip === false || best >= it.level))
  // التصنيفات اللي فيها اختيار (أكتر من قطعة) أو حاجة للبيع — من كل المستويات اللي العضو يقدر يوصلها
  const levels = [...new Set([level, ...Array.from({ length: best }, (_, i) => i + 1)])]
  const groups = ORDER.map((cat) => {
    const list = levels.flatMap((l) => itemsOf(l, cat)).filter((it) => can(it) || it.access === 'paid')
    return [cat, list]
  }).filter(([, list]) => list.length > 1 || list.some((it) => it.access === 'paid'))
  if (!groups.length) return null
  const selOf = (cat) => mine.sel?.[cat]?.id || itemsOf(level, cat)[0]?.id
  async function pick(it) {
    setBusy(it.id); setMsg('')
    try { const r = await pb.send('/api/kemet/vipc/select', { method: 'POST', body: { cat: it.cat, id: it.id } }); setMine((m) => ({ ...m, sel: r.sel })); setMyPrefs(uid, r.sel) } catch (e) { setMsg(e?.response?.message || 'مقدرناش نحفظ اختيارك') }
    setBusy('')
  }
  async function buy(it) {
    if (!confirm(`تشتري «${it.name}» بـ ${fmtC(priceNow(it))} كوينز${it.days ? ` لمدة ${it.days} يوم` : ''}؟`)) return
    setBusy(it.id); setMsg('')
    try { const r = await pb.send('/api/kemet/vipc/buy', { method: 'POST', body: { id: it.id } }); setMsg(r.msg || 'تم الشراء'); await load() } catch (e) { setMsg(e?.response?.message || 'الشراء ما تمّش') }
    setBusy('')
  }
  return <section className="vip-items" aria-label="قطع VIP بتاعتي">
    <h4>👑 اختار قطعك</h4>
    {groups.map(([cat, list]) => <div key={cat} className="vip-items-group">
      <h5>{VIP_CAT_NAME[cat]}</h5>
      <ul>{list.map((it) => {
        const mineOk = can(it), on = selOf(cat) === it.id, p = priceNow(it)
        const until = owned[it.id]
        return <li key={it.id} className={`vip-item${on ? ' on' : ''}${mineOk ? '' : ' locked'}`} data-item={it.id}>
          <img src={mediaUrl(it.media.thumb || it.media.still)} alt="" loading="lazy" />
          <b>{it.name}</b>
          <small>{it.access === 'paid' ? (mineOk ? (until ? `معاك لحد ${Math.max(1, Math.ceil((until - Date.now()) / DAY))} يوم` : 'معاك على طول') : <>{p < it.price && <s>{fmtC(it.price)}</s>} {fmtC(p)} كوينز{it.days ? ` · ${it.days} يوم` : ''}{it.offer?.label ? ` · ${it.offer.label}` : ''}</>) : it.access === 'free' ? 'مجانية' : `مع VIP${it.level}`}</small>
          <span className="vip-item-btns">
            {(cat === 'entrance' || cat === 'upgrade') && <button type="button" className="s-btn ghost" onClick={() => setTryIt({ ...it, k: Date.now() })}>▶ جرّب</button>}
            {mineOk ? <button type="button" className="s-btn" disabled={on || !!busy} onClick={() => pick(it)}>{on ? '✓ مختارة' : busy === it.id ? '...' : 'اختار'}</button>
              : <button type="button" className="s-btn" disabled={!!busy || !(p > 0)} onClick={() => buy(it)}>{busy === it.id ? '...' : 'اشتري'}</button>}
          </span>
        </li>
      })}</ul>
    </div>)}
    {msg && <p role="status" className="vip-items-msg">{msg}</p>}
    {tryIt?.cat === 'entrance' && <RoyalEntrance key={tryIt.k} level={tryIt.level} name={name} item={tryIt} onDone={() => setTryIt(null)} />}
    {tryIt?.cat === 'upgrade' && <RoyalUpgrade key={tryIt.k} level={tryIt.level} item={tryIt} onDone={() => setTryIt(null)} />}
  </section>
}
