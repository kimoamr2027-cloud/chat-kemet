import { useCallback, useEffect, useRef, useState } from 'react'
import { pb, live } from '../pb/client.js'
import { ar } from '../utils.js'
import './mora-chat.css'
import { fmtC } from '../cu.js'

const HANDS = { rock: '✊ حجر', paper: '✋ ورقة', scissors: '✌️ مقص' }
const time = (value) => typeof value === 'number' ? value : Date.parse(String(value || '').replace(' ', 'T'))
const limit = 16

export function mergeMoraLines(lines, challenges) {
  if (!challenges.length) return lines
  const pending = challenges.map((mora) => ({ id: 'mora:' + mora.id, at: time(mora.created), mora }))
    .filter((line) => Number.isFinite(line.at)).sort((a, b) => a.at - b.at)
  const result = []
  let next = 0
  for (const line of lines) {
    const at = time(line.at)
    while (next < pending.length && pending[next].at <= at) result.push(pending[next++])
    result.push(line)
  }
  // 🗜 التحديات المقفولة بتختفي من الشات للكل (VoiceRoom)، وصاحب التحدي بس بيشوف سطر إن الكوينز رجعتله
  // ولو كذا واحد ورا بعض = سطر واحد بالعدد (آخر واحد بس بيفضل)
  const merged = result.concat(pending.slice(next))
  const closed = (l) => l?.mora && l.mora.status !== 'open' && l.mora.status !== 'done'
  const out = []
  for (const l of merged) {
    const prev = out[out.length - 1]
    if (closed(l) && closed(prev)) out[out.length - 1] = { ...l, count: (prev.count || 1) + 1 }
    else out.push(l)
  }
  return out
}

export function useRoomMoras(room) {
  const [snapshot, setSnapshot] = useState(null)
  const refresh = useRef(null)
  const reload = useCallback(() => refresh.current?.(), [])
  useEffect(() => {
    if (!room) return
    let active = true, loading = false, pending = false
    const filter = pb.filter('room = {:room}', { room })
    async function fetchRows() {
      if (!active) return
      if (loading) { pending = true; return }
      loading = true
      try {
        const res = await pb.collection('moras').getList(1, limit, {
          filter, sort: '-created,-id', requestKey: null,
          fields: 'id,room,a,aName,b,bName,bet,refundPercent,status,winner,aShow,bh,created',
        })
        if (active) setSnapshot({ room, rows: res.items })
      } catch {
        // Keep the last list through a temporary connection loss.
      } finally {
        loading = false
        if (pending && active) { pending = false; fetchRows() }
      }
    }
    refresh.current = fetchRows
    const unsubscribe = live('moras', '*', fetchRows, { filter })
    const refreshVisible = () => { if (document.visibilityState === 'visible') fetchRows() }
    document.addEventListener('visibilitychange', refreshVisible)
    window.addEventListener('online', fetchRows)
    fetchRows()
    return () => {
      active = false
      refresh.current = null
      unsubscribe()
      document.removeEventListener('visibilitychange', refreshVisible)
      window.removeEventListener('online', fetchRows)
    }
  }, [room])
  return { challenges: room && snapshot?.room === room ? snapshot.rows : [], reload }
}

export function MoraChatCard({ challenge, count = 1, room, me, canAccept, onChange, showToast }) {
  const [choose, setChoose] = useState(false)
  const [hand, setHand] = useState('')
  const [busy, setBusy] = useState(false)
  const submitting = useRef(false)
  const mine = challenge.a === me
  const bet = Number(challenge.bet) || 0
  const percent = Number(challenge.refundPercent) || 0
  const refund = Math.floor(bet * percent / 100)
  const open = challenge.status === 'open'
  const done = challenge.status === 'done'
  const tie = challenge.winner === 'tie'
  const winnerName = challenge.winner === challenge.a ? challenge.aName : challenge.bName
  async function act(action) {
    if (submitting.current || !open || !canAccept || (action === 'accept' && (mine || !hand)) || (action === 'cancel' && !mine)) return
    submitting.current = true
    setBusy(true)
    try {
      await pb.send('/api/kemet/mini/mora', { method: 'POST', body: { action, id: challenge.id, room, bet, refundPercent: percent, hand }, requestKey: null })
      setChoose(false)
    } catch (error) {
      showToast(error?.response?.message || 'تعذّر تحديث التحدّي')
    } finally {
      onChange()
      submitting.current = false
      setBusy(false)
    }
  }
  // 🗜 التحدّي اللي اتلغى أو انتهى وقته: سطر واحد صغير بدل الكارت الكبير
  if (!open && !done) return <p className="mora-chat-line" aria-label="تحدّي حجر ورقة مقص اتقفل">{count > 1
    ? <>✊ {ar(count)} من تحدياتك اتقفلت · الكوينز رجعتلك</>
    : <>✊ تحدّيك اتقفل · {challenge.status === 'expired' ? 'محدش قبله والكوينز رجعتلك' : 'إنت ألغيته'}</>}</p>
  return <article className="mora-chat-card" aria-label="تحدّي حجر ورقة مقص">
    <header><strong>✊ حجر ورقة مقص</strong><span>{open ? 'مستني لاعب تاني' : done ? 'انتهى' : 'اتقفل'}</span></header>
    <span>تحدّي من <bdi>{challenge.aName}</bdi></span>
    {open && <>
      <div className="mora-chat-terms"><span>{fmtC(bet)} كوين لكل لاعب</span>{refund > 0 && <span>الخاسر يسترد {fmtC(refund)} كوين</span>}</div>
      {canAccept && mine && <button type="button" className="pill-btn" disabled={busy} onClick={() => act('cancel')}>إلغاء تحدّيك</button>}
      {canAccept && !mine && !choose && <button type="button" className="pill-btn pill-gold" onClick={() => setChoose(true)}>اقبل التحدّي</button>}
      {canAccept && !mine && choose && <>
        <div className="mora-chat-hands" role="group" aria-label="اختار حركتك">
          {Object.entries(HANDS).map(([id, label]) => <button key={id} type="button" className="pill-btn" aria-pressed={hand === id} disabled={busy} onClick={() => setHand(id)}>{label}</button>)}
        </div>
        <div className="mora-chat-hands">
          <button type="button" className="pill-btn pill-gold" disabled={!hand || busy} onClick={() => act('accept')}>{busy ? 'جاري القبول…' : 'أكد اللعب بـ ' + fmtC(bet) + ' كوين'}</button>
          <button type="button" className="pill-btn" disabled={busy} onClick={() => { setChoose(false); setHand('') }}>رجوع</button>
        </div>
      </>}
    </>}
    {done && <div className="mora-chat-result">
      <span><bdi>{challenge.aName}</bdi> {HANDS[challenge.aShow] || '—'} · <bdi>{challenge.bName}</bdi> {HANDS[challenge.bh] || '—'}</span>
      <strong>{tie ? 'تعادل' : (winnerName || 'الفائز') + ' كسب الجولة'}</strong>
      <span>{tie ? 'كل لاعب استرد ' + fmtC(bet) + ' كوين' : 'الفائز: ' + fmtC(bet * 2 - refund) + ' كوين · استرداد الخاسر: ' + fmtC(refund) + ' كوين'}</span>
    </div>}
    {!open && !done && <small>{challenge.status === 'expired' ? 'محدش قبل التحدّي والكوينز رجعت لصاحبه.' : 'صاحب التحدّي ألغاه.'}</small>}
  </article>
}
