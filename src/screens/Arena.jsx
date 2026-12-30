import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth, isGuest } from '../auth.jsx'
import { useAvatar } from '../dm.js'
import { useBanners } from '../party.js'
import { getAgencies } from '../agencies.js'
import { isPlay } from '../browser.js'
import { ar } from '../utils.js'
import { evState, useNow, whenText } from '../events.js'
import { pb } from '../pb/client.js'
import { Avatar, useToast } from '../components/ui.jsx'
import { Coin, useMyCoins, WalletSheet } from '../components/Coins.jsx'
import { Countdown, RemindBtn } from '../components/EventBanners.jsx'
import { IdShop } from '../components/Store.jsx'
import BottomNav from '../components/BottomNav.jsx'
import './arena.css'
import { fmtC } from '../cu.js'

const base = import.meta.env.BASE_URL
const art = (path) => base + path
const periods = [['day', 'يومي'], ['week', 'أسبوعي'], ['month', 'شهري'], ['last-month', 'الشهر الماضي']]
const historyPeriods = [['yesterday', 'أمس'], ['last-week', 'الأسبوع اللي فات'], ['last-month', 'الشهر اللي فات']]
const kinds = [['givers', 'الثروة'], ['takers', 'السحر'], ['rooms', 'الغرف']]
const paths = [['rank', 'الترتيب', 'icons/purple-trophy.webp'], ['couples', 'الكابل', 'couple/heart.webp'], ['events', 'الأحداث', 'gifts/g_crown.webp'], ['agencies', 'الوكالات', 'gifts/g_yacht.webp'], ['prizes', 'المكافآت', 'games/chest.webp'], ['topups', 'نشاط الشحن', 'coin.webp'], ['id', 'الرقم المميز', 'assets/profile-premium/plate-id.webp']]
const rules = {
  givers: 'إجمالي قيمة الهدايا الظاهرة باسم مرسلها خلال الفترة.',
  takers: 'إجمالي قيمة الهدايا اللي وصلتك خلال الفترة.',
  rooms: 'إجمالي قيمة الهدايا في الغرف الصوتية المفتوحة خلال الفترة.',
  couples: 'إجمالي الهدايا العلنية المتبادلة بين شريكين خلال ارتباطهم الحالي.',
}
const number = (value) => Number(value).toLocaleString('ar-EG')
const arena = (view) => '/arena?view=' + view

function Filters({ options, selected, onChange, label }) {
  return <div className="arena-filters" role="group" aria-label={label}>
    {options.map(([key, name]) => <button key={key} type="button" aria-pressed={selected === key} onClick={() => onChange(key)}>{name}</button>)}
  </div>
}

function useArenaData(path, query) {
  const [request, setRequest] = useState(null)
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    let active = true
    let loading = false
    function load() {
      if (loading || document.visibilityState === 'hidden') return
      loading = true
      pb.send('/api/kemet/arena/' + path, { query: Object.fromEntries(new URLSearchParams(query)), requestKey: null })
        .then((data) => {
          if (!active) return
          setRequest((previous) => ({
            query, data,
            previousRanks: path === 'rank' && previous?.query === query && previous.data?.start === data.start
              ? new Map(previous.data.rows.map((row) => [row.id, row.rank])) : null,
          }))
        })
        .catch(() => {
          if (active) setRequest((previous) => previous?.query === query && previous.data ? previous : { query, error: true })
        })
        .finally(() => { loading = false })
    }
    load()
    const interval = path === 'rank' ? setInterval(load, 60000) : null
    document.addEventListener('visibilitychange', load)
    return () => {
      active = false
      if (interval) clearInterval(interval)
      document.removeEventListener('visibilitychange', load)
    }
  }, [path, query, retry])
  return { state: request?.query === query ? request : null, reload: () => { setRequest(null); setRetry((n) => n + 1) } }
}

function Wait({ state, reload }) {
  return state?.error
    ? <p role="alert" className="arena-notice">تعذّر تحميل البيانات. <button type="button" onClick={reload}>جرّب تاني</button></p>
    : <p role="status" className="arena-notice">بيحمّل…</p>
}

function Face({ uid, name, size }) {
  const photo = useAvatar(uid || null)
  return <Avatar size={size} text={name?.slice(0, 1) || '؟'} c={3} round src={photo || undefined} uid={uid || undefined} />
}

function RankIdentity({ row, kind, size }) {
  return <span className="arena-faces"><Face uid={kind === 'rooms' ? '' : row.id} name={row.name} size={size} />
    {row.partner && <Face uid={row.partner} name={row.partnerName} size={size} />}</span>
}
const titleOf = (row) => row.partner ? [row.name, row.partnerName].join(' و') : row.name
const rowLink = (row, kind) => kind === 'rooms' ? '/voice/' + row.id : '/u/' + row.id
const frames = ['frames/legends/star-sky/gold-320.webp', 'frames/legends/ice-dragon/static-320.webp', 'frames/legends/amethyst-queen/static-320.webp']

function RankMovement({ row, previous }) {
  const prior = previous?.get(row.id)
  if (!prior || prior === row.rank) return null
  const improved = prior > row.rank
  return <small className="arena-rank-move" aria-label={(improved ? 'صعد ' : 'نزل ') + number(Math.abs(prior - row.rank))}>
    {improved ? '↑' : '↓'}{number(Math.abs(prior - row.rank))}
  </small>
}

async function shareStanding(row, kind, period) {
  const labels = { givers: 'الدعم', takers: 'السحر', couples: 'دعم الكابلز' }
  const title = 'شات كيمت · ترتيب ' + labels[kind]
  const rank = 'المركز ' + number(row.rank)
  const value = fmtC(row.points) + ' كوين'
  const periodName = [...periods, ...historyPeriods].find(([key]) => key === period)?.[1] || ''
  const text = [title, titleOf(row), rank, value, periodName].join(' · ')
  const canvas = document.createElement('canvas')
  canvas.width = 960
  canvas.height = 560
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.fillStyle = '#171124'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.strokeStyle = '#dfb16b'
    ctx.lineWidth = 4
    ctx.strokeRect(20, 20, 920, 520)
    ctx.textAlign = 'center'
    ctx.direction = 'rtl'
    for (const [line, y, size, color] of [
      [title, 112, 36, '#dfb16b'], [titleOf(row), 238, 68, '#fff5e4'],
      [rank, 356, 46, '#dfb16b'], [value + ' · ' + periodName, 448, 34, '#fff5e4'],
    ]) {
      ctx.fillStyle = color
      ctx.font = 'bold ' + size + 'px system-ui'
      ctx.fillText(line, 480, y, 840)
    }
    const image = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
    if (image) {
      const file = new File([image], 'chat-kemet-ranking.png', { type: 'image/png' })
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title, text })
        return
      }
      const url = URL.createObjectURL(file)
      const link = document.createElement('a')
      link.href = url
      link.download = file.name
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      return
    }
  }
  if (navigator.share) await navigator.share({ title, text })
  else await navigator.clipboard.writeText(text)
}

function Ranking({ couples = false, initialKind = 'givers', embedded = false }) {
  const [kind, setKind] = useState(couples ? 'couples' : initialKind)
  const [period, setPeriod] = useState('week')
  const [history, setHistory] = useState(false)
  const { state, reload } = useArenaData('rank', new URLSearchParams({ kind, period }).toString())
  const now = useNow(1000)
  const data = state?.data
  const [shareError, setShareError] = useState('')
  const myRow = useRef(null)
  const mine = data?.mine
  const mineOutsideBoard = mine && !data.rows.some((row) => row.id === mine.id)
  const above = data?.mine && (data.above || data.rows.find((row) => row.rank === data.mine.rank - 1))
  const gap = above ? Math.max(0, above.points - data.mine.points) : null
  const share = () => {
    setShareError('')
    shareStanding(data.mine, kind, period).catch((error) => {
      if (error?.name !== 'AbortError') setShareError('تعذّرت مشاركة البطاقة.')
    })
  }
  return <div className={embedded ? 'ranking-sheet-layout' : 'ranking-page-contents'}>
    <div className={embedded ? 'ranking-sheet-scroll' : 'ranking-page-contents'}>
    {couples && !embedded && <div className="arena-hero arena-couple">
      <img src={art('assets/profile-premium/couple-neon-original.webp')} alt="" /><div><h2>الثنائي المتصدر</h2><p>{data?.rows[0] ? titleOf(data.rows[0]) : 'ترتيب الثنائيات'}</p></div>
      <Link to={arena('prizes')}>الأطقم والهدايا</Link>
    </div>}
    {!couples && !embedded && <Filters options={kinds} selected={kind} onChange={setKind} label="نوع الترتيب" />}
    {!couples && !embedded && <Filters options={[[false, 'الترتيب الحالي'], [true, 'الفترات السابقة']]} selected={history}
      onChange={(value) => { setHistory(value); setPeriod(value ? 'last-month' : 'week') }} label="عرض الترتيب" />}
    <Filters options={history ? historyPeriods : periods.slice(0, 3)} selected={period} onChange={setPeriod} label="فترة الترتيب" />
    {history && <p className="arena-rule">النتائج محسوبة من الهدايا المسجلة للفترة. <Link to={arena('prizes')}>الفائزون بجوائز آخر أسبوع</Link></p>}
    <p className="arena-rule">{rules[kind]}</p>
    {!embedded && !couples && kind !== 'rooms' && period === 'week' && <Link className="arena-prize-link" to={arena('prizes')}>جوائز {kind === 'givers' ? 'الثروة' : 'السحر'} الأسبوعية</Link>}
    {!data ? <Wait state={state} reload={reload} /> : <>
      {data.end > now ? <Countdown ms={data.end - now} label="باقي على نهاية الفترة" /> : <p className="arena-rule">الفترة انتهت · {whenText(data.end)}</p>}
      {!data.rows.length ? <p className="arena-notice">لسه مفيش نقاط في الفترة دي.</p> : <>
        <div className="arena-podium">
          {[1, 0, 2].map((index) => {
            const row = data.rows[index]
            return row ? <Link key={row.id} ref={row.id === mine?.id ? myRow : null} to={rowLink(row, kind)} className={'arena-pod arena-place-' + (index + 1)}>
              <span className="arena-portrait"><RankIdentity row={row} kind={kind} size={index === 0 ? 56 : 44} />
                {!row.partner && <img src={art(frames[index])} alt="" />}</span>
              <span className="arena-medal">{number(row.rank)}</span><RankMovement row={row} previous={state.previousRanks} />
              <b>{titleOf(row)}</b><span>{fmtC(row.points)}</span>
            </Link> : <span key={index} />
          })}
        </div>
        {data.rows.slice(3).map((row) => <Link className="arena-row" key={row.id} ref={row.id === mine?.id ? myRow : null} to={rowLink(row, kind)}>
          <span>{number(row.rank)}</span><RankIdentity row={row} kind={kind} size={34} /><b>{titleOf(row)}</b><strong>{fmtC(row.points)} <RankMovement row={row} previous={state.previousRanks} /></strong>
        </Link>)}
      </>}
      {embedded && mineOutsideBoard && <Link ref={myRow} className="arena-row" to={rowLink(mine, kind)} aria-label="مركزك خارج القائمة">
        <span>{number(mine.rank)}</span><RankIdentity row={mine} kind={kind} size={34} /><b>{titleOf(mine)}</b><strong>{fmtC(mine.points)}</strong>
      </Link>}
    </>}
    </div>
    {data && kind !== 'rooms' && <div className="arena-mine">
        {embedded && mine && <button type="button" className="pill-btn" onClick={() => {
          myRow.current?.scrollIntoView({ block: 'center' })
          myRow.current?.focus({ preventScroll: true })
        }}>روح لمركزي</button>}
        <b>{data.mine ? 'مركزك ' + number(data.mine.rank) : 'معندكش ترتيب في الفترة دي'}</b>
        {data.mine && <span>{fmtC(data.mine.points)} كوين</span>}
        {gap != null && <small>{gap ? 'فرق المركز الأعلى ' + fmtC(gap) + ' كوين' : 'نفس نقاط المركز الأعلى'}</small>}
        {data.mine && <button type="button" className="pill-btn" onClick={share}>مشاركة ترتيبي</button>}
        {shareError && <small role="alert">{shareError}</small>}
    </div>}
  </div>
}

function RoomEventProgress({ id }) {
  const { state, reload } = useArenaData('room-event', new URLSearchParams({ id }).toString())
  if (!state?.data) return <Wait state={state} reload={reload} />
  const { goal, rooms } = state.data
  return <div className="arena-room-progress">
    <h2>تقدّم غرفك</h2>
    {!rooms.length && <p className="arena-rule">مفيش غرف مفتوحة باسمك مشاركة في الحدث.</p>}
    {rooms.map((room) => <div key={room.id}>
      <Link to={'/voice/' + room.id}>{room.name}</Link>
      <span>{fmtC(room.points)} من {fmtC(goal)} كوين</span>
      <progress max={goal} value={Math.min(room.points, goal)} aria-label={'تقدّم ' + room.name} />
    </div>)}
  </div>
}

function ArenaEvents({ list, selected, now, guest, showToast, onSelect }) {
  const [filter, setFilter] = useState('live')
  const [category, setCategory] = useState('all')
  const event = list?.find((item) => item.id === selected && item.at && !item.crown)
  const events = list?.filter((item) => item.at && !item.crown && evState(item, now) === filter && (category === 'all' || (item.category || 'general') === category))
  if (selected && list !== null) {
    if (!event) return <p className="arena-notice">الحدث مش متاح دلوقتي. {onSelect ? <button type="button" onClick={() => onSelect('')}>ارجع للأحداث</button> : <Link to={arena('events')}>ارجع للأحداث</Link>}</p>
    const status = evState(event, now)
    return <section className="arena-panel">
      <div className="arena-hero"><img src={art('icons/purple-trophy.webp')} alt="" /><div><h2>{event.title || 'حدث كيمت'}</h2>{event.sub && <p>{event.sub}</p>}</div></div>
      {status === 'upcoming' && <Countdown ms={event.at - now} label="يبدأ بعد" />}
      {status === 'live' && <Countdown ms={event.end - now} label="ينتهي بعد" />}
      {status === 'done' && (event.winner ? <div className="arena-row ranking-event-winner">
        <span><Face uid={event.winnerUid} name={event.winner} size={44} /></span>
        <b>الفائز: {event.winner}</b>
      </div> : <p>الحدث انتهى، والنتيجة لسه ما اتعلنتش.</p>)}
      <p>{whenText(event.at)} — {whenText(event.end)}</p>
      {event.rules && <div className="arena-event-copy"><h2>القواعد</h2><p>{event.rules}</p></div>}
      {event.prizes && <div className="arena-event-copy"><h2>الجوائز</h2><p>{event.prizes}</p></div>}
      {event.category === 'agency' && <Link to={arena('agencies')}>ترتيب الوكالات</Link>}
      {event.category === 'room-gifts' && event.goal > 0 && <RoomEventProgress id={event.id} />}
      {event.category === 'room-gifts' && <Link to={arena('rank') + '&kind=rooms'}>ترتيب هدايا الغرف</Link>}
      {event.category === 'couples' && <Link to={arena('couples')}>ترتيب الكابل</Link>}
      <div className="arena-actions">
        {status === 'upcoming' && !guest && <RemindBtn b={event} showToast={showToast} />}
        {event.link?.startsWith('/') && !event.link.startsWith('//') && !['/events', '/arena'].includes(event.link) && <Link to={event.link}>افتح الحدث</Link>}
        {onSelect ? <button type="button" onClick={() => onSelect('')}>كل الأحداث</button> : <Link to={arena('events')}>كل الأحداث</Link>}
      </div>
    </section>
  }
  return <>
    <Filters options={[[ 'live', 'جارية'], ['upcoming', 'القادمة'], ['done', 'انتهت']]} selected={filter} onChange={setFilter} label="حالة الحدث" />
    <Filters options={[[ 'all', 'الكل'], ['agency', 'الوكالات'], ['room-gifts', 'هدايا الغرف'], ['couples', 'الكابل']]} selected={category} onChange={setCategory} label="نوع الحدث" />
    {list === null && <p className="arena-notice" role="status">بيحمّل…</p>}
    {events?.length === 0 && <p className="arena-notice">مفيش أحداث في القسم ده دلوقتي.</p>}
    {events?.map((item) => {
      const info = <><span>{item.e || '✦'}</span><div><b>{item.title || 'حدث كيمت'}</b>{item.sub && <p>{item.sub}</p>}</div>
        <small>{whenText(filter === 'upcoming' ? item.at : item.end)}</small></>
      return onSelect
        ? <button className="arena-row arena-event" type="button" key={item.id} onClick={() => onSelect(item.id)}>{info}</button>
        : <Link className="arena-row arena-event" key={item.id} to={arena('events') + '&event=' + encodeURIComponent(item.id)}>{info}</Link>
    })}
  </>
}

export function PodiumRankDetails({ tab, events, featuredId, showToast }) {
  const { user, profile } = useAuth()
  const now = useNow(1000)
  const [selectedEvent, selectEvent] = useState(null)
  if (tab !== 'event') return <Ranking key={tab} couples={tab === 'couples'} embedded />
  return <div className="ranking-sheet-scroll">
    <ArenaEvents list={events} selected={selectedEvent ?? featuredId} onSelect={selectEvent} now={now}
      guest={isGuest(user, profile)} showToast={showToast} />
  </div>
}

function Charging({ guest, openWallet }) {
  const [period, setPeriod] = useState('week')
  const { state, reload } = useArenaData('topups', 'period=' + period)
  const data = state?.data
  return <>
    <Filters options={periods.slice(0, 3)} selected={period} onChange={setPeriod} label="فترة الشحن" />
    {data ? <div className="arena-panel arena-charge"><div><b>{number(data.egp)} جنيه</b><span>إجمالي الشحن المعتمد</span></div><div><b>{fmtC(data.coins)} كوين</b><span>{number(data.count)} طلب معتمد</span></div></div> : <Wait state={state} reload={reload} />}
    {guest ? <p className="arena-notice">سجّل حسابك الأول علشان تشحن.</p> : !isPlay() && <div className="arena-actions"><button type="button" onClick={openWallet}>افتح الشحن</button></div>}
  </>
}

function AgenciesRanking() {
  const [state, setState] = useState(null)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    getAgencies().then((data) => { if (active) setState({ data }) }).catch(() => { if (active) setState({ error: true }) })
    return () => { active = false }
  }, [attempt])
  if (!state?.data) return <Wait state={state} reload={() => { setState(null); setAttempt((value) => value + 1) }} />
  return <>
    <p className="arena-rule">ترتيب الشهر الحالي حسب نقاط نشاط الوكالات.</p>
    {!state.data.top.length && <p className="arena-notice">لسه مفيش وكالة سجلت نقاط الشهر ده.</p>}
    {state.data.top.map((agency, index) => <Link className="arena-row" key={agency.id} to={'/agencies/' + agency.id}>
      <span>{number(index + 1)}</span><b>{agency.name}</b><strong>{fmtC(agency.points)}</strong>
    </Link>)}
    <div className="arena-actions"><Link to="/agencies">صفحة الوكالات</Link><Link to={arena('events')}>فعاليات الميدان</Link></div>
  </>
}

const pieces = [
  ['إطار النجوم', frames[0]], ['دخلة الماس', 'entries/diamond-angel.jpg'], ['إطار التنين الجليدي', frames[1]],
]

const prizeBoards = [['givers', 'الثروة'], ['takers', 'السحر']]
const prizeKinds = [['frame', 'إطار'], ['entry', 'دخلة'], ['theme', 'خلفية غرفة']]

function PrizeSettings({ data, reload, showToast }) {
  const [enabled, setEnabled] = useState(data.enabled)
  const [prizes, setPrizes] = useState(data.prizes)
  const [busy, setBusy] = useState(false)
  const update = (kind, index, row) => setPrizes((current) => ({
    ...current, [kind]: current[kind].map((items, place) => place === index ? row : items),
  }))
  async function save(event) {
    event.preventDefault()
    setBusy(true)
    try {
      await pb.send('/api/kemet/arena/prizes', { method: 'POST', body: { enabled, prizes } })
      showToast('إعدادات الجوائز اتحفظت')
      reload()
    } catch (error) { showToast(error?.response?.message || 'تعذّر حفظ الجوائز') }
    finally { setBusy(false) }
  }
  return <details className="arena-panel arena-prize-admin">
    <summary>إعدادات توزيع الجوائز</summary>
    <form onSubmit={save}>
      <label><input type="checkbox" checked={enabled} onChange={(event) => setEnabled(event.target.checked)} /> التوزيع الأسبوعي التلقائي</label>
      {prizeBoards.map(([kind, label]) => <fieldset key={kind} disabled={busy}>
        <legend>{label}</legend>
        {prizes[kind].map((row, index) => <div className="arena-prize-place" key={index}>
          <b>المركز {number(index + 1)}</b>
          {row.map((item, itemIndex) => <div className="arena-prize-edit" key={itemIndex}>
            <select aria-label="نوع الجايزة" value={item.kind} onChange={(event) => {
              const next = event.target.value
              update(kind, index, row.map((value, i) => i === itemIndex ? { ...value, kind: next, id: data.catalog[next][0]?.id || '' } : value))
            }}>{prizeKinds.map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select>
            <select required aria-label="القطعة" value={item.id} onChange={(event) => update(kind, index, row.map((value, i) => i === itemIndex ? { ...value, id: event.target.value } : value))}>
              <option value="" disabled>اختار القطعة</option>
              {data.catalog[item.kind].map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}
            </select>
            <input required aria-label="المدة بالأيام" type="number" min={1} max={30} value={item.days} onChange={(event) => update(kind, index, row.map((value, i) => i === itemIndex ? { ...value, days: Number(event.target.value) || '' } : value))} />
            {row.length > 1 && <button type="button" aria-label="إزالة القطعة" onClick={() => update(kind, index, row.filter((_, i) => i !== itemIndex))}>×</button>}
          </div>)}
          {row.length < 2 && <button type="button" onClick={() => update(kind, index, [...row, { kind: 'frame', id: '', days: 7 }])}>＋ إضافة قطعة</button>}
        </div>)}
      </fieldset>)}
      <button type="submit" disabled={busy}>حفظ الجوائز</button>
    </form>
  </details>
}

function WeeklyPrizes({ showToast }) {
  const [kind, setKind] = useState('givers')
  const { state, reload } = useArenaData('prizes', '')
  const data = state?.data
  if (!data) return <Wait state={state} reload={reload} />
  const last = data.last?.winners[kind]
  return <>
    <h2 className="arena-section-title">الجوائز الأسبوعية</h2>
    <Filters options={prizeBoards} selected={kind} onChange={setKind} label="ترتيب الجوائز" />
    <p className="arena-rule">{data.enabled ? 'الجوائز بتنزل في الحقيبة بعد نهاية الأسبوع بتوقيت مصر. لو كسبت نفس القطعة مرتين، المدة بتتضاف.' : 'التوزيع الأسبوعي متوقف حاليًا.'}</p>
    <p className="arena-rule">هدايا الأدمن والهدايا لنفسك خارج احتساب الجوائز. الجوائز للأعضاء المسجّلين المتاحين.</p>
    {data.prizes[kind].map((items, index) => <section className="arena-panel arena-prize-place" key={index}>
      <h2>المركز {number(index + 1)}</h2>
      <ul>{items.map((item) => <li key={item.kind + item.id}>{item.name} <b>{number(item.days)} يوم</b></li>)}</ul>
    </section>)}
    {last?.length > 0 && <section className="arena-panel arena-prize-place">
      <h2>آخر فائزين</h2>
      <ul>{last.map((winner) => <li key={winner.id}><Link to={'/u/' + winner.id}>{number(winner.rank)}. {winner.name}</Link><b>{fmtC(winner.points)}</b></li>)}</ul>
    </section>}
    {data.catalog && <PrizeSettings data={data} reload={reload} showToast={showToast} />}
  </>
}

export default function Arena() {
  const { user, profile } = useAuth()
  const uid = user?.uid
  const [params] = useSearchParams()
  const view = params.get('view') || 'home'
  const guest = isGuest(user, profile)
  const [toast, showToast] = useToast()
  const [store, setStore] = useState(false)
  const { wallet, admin } = useMyCoins()
  const { list } = useBanners(false)
  const now = useNow(1000)
  const featured = list?.find((item) => item.at && !item.crown && evState(item, now) === 'live')
  const name = paths.find(([key]) => key === view)?.[1] || 'الميدان'
  return <main className="screen arena-screen" dir="rtl">
    <header className="arena-head"><div><small dir="ltr">CHAT KEMET</small><h1>{name}</h1></div><Link to={view === 'home' ? '/rooms' : '/arena'} aria-label="رجوع">›</Link></header>
    <div className="list arena-body" key={view}>
      {view === 'rank' ? <Ranking initialKind={params.get('kind') === 'rooms' ? 'rooms' : 'givers'} /> : view === 'couples' ? <Ranking couples /> : view === 'events' ? <ArenaEvents list={list} selected={params.get('event')} now={now} guest={guest} showToast={showToast} />
        : view === 'agencies' ? <AgenciesRanking /> : view === 'topups' ? <Charging guest={guest} openWallet={() => setStore('top')} /> : view === 'id' ? <section className="arena-panel">{guest ? <p>سجّل حسابك الأول علشان تشتري رقم مميز.</p> : <IdShop wallet={wallet} admin={admin} showToast={showToast} Coin={Coin} />}</section>
        : view === 'prizes' ? <>
          <WeeklyPrizes showToast={showToast} />
          <p className="arena-rule">قطع من متجر شات كيمت تقدر تعاينها. كل مسابقة بتعرض جوائزها لما الإدارة تعتمدها.</p>
          <div className="arena-tiles">{pieces.map(([label, src]) => <div key={label} className="arena-tile"><img src={art(src)} alt="" /><b>{label}</b></div>)}</div>
          <div className="arena-actions"><Link to="/rewards">مكافآتي</Link><button type="button" onClick={() => setStore('frame')}>افتح المتجر</button></div>
        </> : <>
          <Link className="arena-hero" to={featured ? arena('events') + '&event=' + encodeURIComponent(featured.id) : arena('rank')}>
            <img src={art('icons/purple-trophy.webp')} alt="" /><div><h2>{featured?.title || 'ترتيب الأسبوع'}</h2><p>{featured?.sub || 'شوف ترتيب الداعمين والغرف'}</p></div>
          </Link>
          <nav className="arena-tiles" aria-label="أقسام الميدان">{paths.map(([key, label, src]) => <Link className="arena-tile" to={arena(key)} key={key}><img src={art(src)} alt="" /><b>{label}</b></Link>)}</nav>
          <div className="arena-actions"><Link to="/square">حالاتي وتحدي الصور</Link><Link to="/events">صفحة الأحداث</Link></div>
        </>}
    </div>
    {store && <WalletSheet uid={uid} wallet={wallet} admin={admin} start={store} onClose={() => setStore(false)} showToast={showToast} />}
    {toast}<BottomNav />
  </main>
}
