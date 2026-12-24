// 🎙🏛 الموجات والخلفيات في المتجر: إظهار/إخفاء وترتيب بس (الأسعار مش بتتغير من هنا)
// المخفي مابيتباعش، واللي اشتراه قبل كده بيفضل يلبسه لحد ما مدته تخلص
import { useEffect, useState } from 'react'
import { pb } from '../pb/client.js'
import { WAVES, THEMES, arrange, setShopCat } from '../shop2.js'
import { WaveFace } from './Shop2.jsx'
import { fmtCoins } from './Coins.jsx'
import { ar } from '../utils.js'

const KINDS = [['wave', '🎙 موجات الصوت', WAVES], ['theme', '🏛 خلفيات الحفلات', THEMES]]
const err = (e) => e?.response?.message || e?.message || 'حصلت مشكلة'

export default function ShopCatAdmin({ showToast }) {
  const [kind, setKind] = useState('wave')
  const [cat, setCat] = useState(null)
  const [owners, setOwners] = useState({})
  const [dirty, setDirty] = useState(false)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    pb.send('/api/kemet/admin/shopcat', { method: 'GET', requestKey: null })
      .then((r) => { setCat(r.cat); setOwners(r.owners || {}) }).catch((e) => showToast?.(err(e)))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  if (!cat) return <p className="empty">بيحمّل...</p>
  const base = KINDS.find((k) => k[0] === kind)[2]
  const list = arrange(base, cat[kind], true)
  const upd = (c) => { setCat((all) => ({ ...all, [kind]: { ...all[kind], ...c } })); setDirty(true) }
  const move = (i, d) => {
    const ids = list.map((x) => x.id)
    const j = i + d
    if (j < 0 || j >= ids.length) return
    ;[ids[i], ids[j]] = [ids[j], ids[i]]
    upd({ order: ids })
  }
  const toggle = (id) => {
    const h = cat[kind].hidden || []
    upd({ hidden: h.includes(id) ? h.filter((x) => x !== id) : [...h, id] })
  }
  const save = async () => {
    setBusy(true)
    try {
      const r = await pb.send('/api/kemet/admin/shopcat', { method: 'POST', body: cat, requestKey: null })
      setCat(r.cat); setShopCat(r.cat); setDirty(false); showToast?.('✅ اتحفظ — المتجر اتحدّث')
    } catch (e) { showToast?.(err(e)) } finally { setBusy(false) }
  }
  return (
    <section className="sca">
      <p className="sheet-sub">رتّب الموجات والخلفيات زي ما تحب تظهر في المتجر، أو اخفي أي واحدة. المخفية مابتتباعش، واللي اشتراها قبل كده بيفضل يلبسها عادي لحد ما مدتها تخلص. الأسعار مش بتتغير من هنا.</p>
      <div className="vgs-row">{KINDS.map(([k, l]) => <button key={k} type="button" className={`es-chip ${kind === k ? 'on' : ''}`} onClick={() => setKind(k)}>{l}</button>)}</div>
      <div className="sca-list">
        {list.map((x, i) => (
          <div key={x.id} className={`sca-row ${x.hidden ? 'off' : ''}`}>
            <span className="sca-n">{ar(i + 1)}</span>
            <span className="sca-face">{kind === 'wave' ? <WaveFace id={x.id} size={46} /> : <span className={`th-demo v-theme v-th-${x.id}`} />}</span>
            <span className="sca-txt">
              <b>{x.name}</b>
              <small>🪙 {fmtCoins(x.price)} · {ar(x.days)} يوم · 👥 {ar(owners[kind]?.[x.id] || 0)} معاه دلوقتي</small>
            </span>
            <span className="sca-act">
              <button type="button" className="es-chip" disabled={i === 0} onClick={() => move(i, -1)} aria-label="لفوق">▲</button>
              <button type="button" className="es-chip" disabled={i === list.length - 1} onClick={() => move(i, 1)} aria-label="لتحت">▼</button>
              <button type="button" className={`es-chip ${x.hidden ? '' : 'on'}`} onClick={() => toggle(x.id)}>{x.hidden ? '🙈 مخفية' : '👁 ظاهرة'}</button>
            </span>
          </div>
        ))}
      </div>
      <button type="button" className="btn-primary" disabled={!dirty || busy} onClick={save}>{busy ? '...' : '💾 احفظ'}</button>
    </section>
  )
}
