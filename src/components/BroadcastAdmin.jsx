// 📣 إشعار من اللوحة لكل الأعضاء (للأدمن الكامل): بيوصل في الإشعارات جوه التطبيق + إشعار الموبايل
import { useEffect, useState } from 'react'
import { pb } from '../pb/client.js'
import { ar } from '../utils.js'

const LINKS = [['/', '🏠 الرئيسية'], ['/rooms', '🎙 الغرف'], ['/arena?view=events', '📅 الأحداث'], ['/live', '🔴 اللايف'], ['/games', '🎮 الألعاب'], ['/rewards', '🎁 المكافآت'], ['/me', '👤 بروفايلي']]
const err = (e) => e?.response?.message || e?.message || 'حصلت مشكلة'
const when = (ms) => new Date(ms).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' })

export default function BroadcastAdmin({ showToast }) {
  const [data, setData] = useState(null)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [url, setUrl] = useState('/')
  const [custom, setCustom] = useState(false)
  const [aud, setAud] = useState('all')
  const [ask, setAsk] = useState(false)
  const [busy, setBusy] = useState(false)
  const load = () => pb.send('/api/kemet/admin/bcast', { method: 'GET', requestKey: null }).then(setData).catch((e) => showToast?.(err(e)))
  useEffect(() => { load() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // متابعة البعت وهو شغال
  const running = data?.cur && !data.cur.done
  useEffect(() => {
    if (!running) return
    const t = setInterval(load, 5000)
    return () => clearInterval(t)
  }, [running]) // eslint-disable-line react-hooks/exhaustive-deps
  const cnt = data?.counts?.[aud]
  const ok = title.trim().length >= 2 && body.trim().length >= 2 && url.trim().startsWith('/')
  const send = async () => {
    setBusy(true)
    try {
      await pb.send('/api/kemet/admin/bcast', { method: 'POST', body: { title, body, url, aud }, requestKey: null })
      showToast?.('📣 بدأ البعت')
      setTitle(''); setBody(''); setAsk(false)
      load()
    } catch (e) { showToast?.(err(e)) } finally { setBusy(false) }
  }
  const stop = async () => {
    try { await pb.send('/api/kemet/admin/bcast/stop', { method: 'POST', requestKey: null }); load() } catch (e) { showToast?.(err(e)) }
  }
  if (!data) return <p className="empty">بيحمّل...</p>
  const cur = data.cur
  return (
    <section className="bc">
      <p className="sheet-sub">إشعار بيوصل لكل الأعضاء في صفحة الإشعارات، وكمان على الموبايل للي مفعّل الإشعارات. بيتبعت دفعات كل دقيقة. مسموح إشعار واحد كل ١٠ دقايق.</p>
      {cur && (
        <div className={`bc-cur ${cur.done ? '' : 'on'}`}>
          <b>{cur.done ? (cur.stopped ? '⏹ اتوقف' : '✅ اتبعت') : '⏳ بيتبعت دلوقتي...'} — {cur.title}</b>
          <small>📩 {ar(cur.made || 0)} من {ar(cur.total?.members || 0)} عضو · 📱 {ar(cur.sent || 0)} موبايل · {when(cur.at)}</small>
          {!cur.done && <button type="button" className="btn-ghost" onClick={stop}>⏹ وقّف البعت</button>}
        </div>
      )}
      <label className="bc-l">العنوان <small>{ar(title.length)}/٣٠</small></label>
      <input className="field" maxLength={30} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="مثلاً: مسابقة الليلة 🎉" />
      <label className="bc-l">النص <small>{ar(body.length)}/١٢٠</small></label>
      <textarea className="field" rows={3} maxLength={120} value={body} onChange={(e) => setBody(e.target.value)} placeholder="اكتب الكلام اللي هيوصل للأعضاء" />
      <label className="bc-l">لما العضو يدوس يروح فين؟</label>
      <div className="vgs-row bc-chips">
        {LINKS.map(([k, l]) => <button key={k} type="button" className={`es-chip ${!custom && url === k ? 'on' : ''}`} onClick={() => { setCustom(false); setUrl(k) }}>{l}</button>)}
        <button type="button" className={`es-chip ${custom ? 'on' : ''}`} onClick={() => { setCustom(true); setUrl('/') }}>✏️ لينك تاني</button>
      </div>
      {custom && <input className="field" dir="ltr" value={url} onChange={(e) => setUrl(e.target.value.replace(/^#/, ''))} placeholder="/rooms/xxxx" />}
      <label className="bc-l">يوصل لمين؟</label>
      <div className="vgs-row bc-chips">
        {Object.entries(data.auds || {}).map(([k, l]) => <button key={k} type="button" className={`es-chip ${aud === k ? 'on' : ''}`} onClick={() => setAud(k)}>{l}</button>)}
      </div>
      {cnt && <small className="bc-cnt">👥 {ar(cnt.members)} عضو · 📱 {ar(cnt.devices)} موبايل مفعّل الإشعارات</small>}
      <label className="bc-l">👀 شكله عند العضو</label>
      <div className="bc-prev">
        <span className="bc-ico">📣</span>
        <span><b>الأدمن</b> 📣 {title || 'العنوان'}<small>{body || 'النص هيظهر هنا'}</small></span>
      </div>
      <button type="button" className="btn-primary" disabled={!ok || busy || running} onClick={() => setAsk(true)}>📣 ابعت الإشعار</button>
      {ask && (
        <div className="bc-ask" role="dialog">
          <b>متأكد؟ الإشعار هيوصل لـ {ar(cnt?.members || 0)} عضو ومش هينفع يترجع.</b>
          <div className="vgs-row">
            <button type="button" className="btn-primary" disabled={busy} onClick={send}>{busy ? '...' : 'أيوه ابعت'}</button>
            <button type="button" className="btn-ghost" onClick={() => setAsk(false)}>لأ</button>
          </div>
        </div>
      )}
      {!!data.log?.length && <h3 className="vc-h">🕘 آخر الإشعارات</h3>}
      <div className="bc-log">
        {(data.log || []).map((l) => (
          <div key={l.id} className="bc-row">
            <b>📣 {l.title}</b>
            <small>{l.body}</small>
            <small className="bc-meta">{data.auds?.[l.aud] || l.aud} · {l.url} · {when(l.at)}</small>
          </div>
        ))}
      </div>
    </section>
  )
}
