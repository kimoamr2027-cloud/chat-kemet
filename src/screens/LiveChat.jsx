import { useEffect, useState } from 'react'
import { pb, live, q } from '../pb/client.js'
import { Sheet } from '../components/ui.jsx'

export const liveComment = (id, data) => pb.send('/api/kemet/live/comment', { method: 'POST', body: { ...data, id } })

export function LiveChatFeed({ id, own, pinned, onModerate }) {
  const [rows, setRows] = useState([])
  useEffect(() => {
    let active = true
    let revision = 0
    const byId = new Map()
    const refresh = () => {
      const before = revision
      pb.collection('live_comments').getList(1, 12, { filter: `liveId=${q(id)} && removed=false`, sort: '-created', skipTotal: true })
        .then(({ items }) => {
          if (!active || before !== revision) return
          byId.clear()
          for (const item of items) byId.set(item.id, item)
          emit()
        }).catch(() => {})
    }
    const emit = () => {
      const ranked = [...byId.values()].sort((a, b) => a.created.localeCompare(b.created))
      for (const old of ranked.slice(0, -12)) byId.delete(old.id)
      setRows(ranked.slice(-8))
    }
    const off = live('live_comments', '*', (event) => {
      if (!active || event.record.liveId !== id) return
      revision += 1
      if (event.action === 'delete' || event.record.removed) byId.delete(event.record.id)
      else byId.set(event.record.id, event.record)
      emit()
    }, { filter: `liveId=${q(id)}` })
    refresh()
    const timer = setInterval(() => { if (!document.hidden) refresh() }, 20000)
    return () => { active = false; clearInterval(timer); off() }
  }, [id])
  return <div className="live-comments live-pro-chat">
    {pinned && <p className="live-pro-pinned" dir="auto"><b>📌 <bdi>{pinned.name}</bdi></b> {pinned.text}</p>}
    {rows.map((row) => <p key={row.id} className={row.author === own ? 'mine' : ''} dir="auto">
      <b><bdi>{row.authorName}</bdi></b> {row.text}
      {onModerate && <button type="button" className="live-pro-comment-menu" aria-label="إدارة التعليق" onClick={() => onModerate(row)}>⋯</button>}
    </p>)}
  </div>
}

export function LiveChatModeration({ id, row, settings, label, onClose, showToast }) {
  const [busy, setBusy] = useState(false)
  const action = async (type, values) => {
    setBusy(true)
    try {
      await liveComment(id, { action: type, comment: row?.id, ...values })
      onClose()
    } catch (err) {
      showToast(err?.response?.message || label('تعذّر حفظ الإجراء', 'Could not save this action'))
    } finally { setBusy(false) }
  }
  return <Sheet onClose={onClose}>
    {row ? <>
      <h2 className="sheet-title"><bdi>{row.authorName}</bdi></h2>
      <p dir="auto">{row.text}</p>
      <button type="button" disabled={busy} onClick={() => action('pin')}>{label('ثبّت التعليق', 'Pin comment')}</button>
      <button type="button" disabled={busy} onClick={() => action('remove')}>{label('احذف التعليق', 'Remove comment')}</button>
      <button type="button" disabled={busy} onClick={() => action('mute')}>{label('اكتم ١٠ دقايق', 'Mute for 10 minutes')}</button>
    </> : <>
      <h2 className="sheet-title">{label('إعدادات التعليقات', 'Chat settings')}</h2>
      <button type="button" disabled={busy} onClick={() => action('settings', { closed: !settings?.closed, slow: !!settings?.slow })}>{settings?.closed ? label('افتح التعليقات', 'Enable comments') : label('اقفل التعليقات', 'Disable comments')}</button>
      <button type="button" disabled={busy} onClick={() => action('settings', { closed: !!settings?.closed, slow: !settings?.slow })}>{settings?.slow ? label('الغِ الوضع البطيء', 'Disable slow mode') : label('فعّل الوضع البطيء', 'Enable slow mode')}</button>
      {settings?.pinned && <button type="button" disabled={busy} onClick={() => action('unpin')}>{label('الغِ تثبيت التعليق', 'Unpin comment')}</button>}
    </>}
  </Sheet>
}
