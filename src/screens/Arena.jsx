import { useEffect, useState } from 'react'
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
import BottomNav from '../components/BottomNav.jsx'
import './arena.css'
import rf1 from '../assets/rank2/f1.webp'
import rf2 from '../assets/rank2/f2.webp'
import rf3 from '../assets/rank2/f3.webp'
import rHeart from '../assets/rank2/heart.webp'
import rTrophy from '../assets/rank2/trophy.webp'
import rCrown from '../assets/rank2/crown.webp'
import rBg from '../assets/rank2/bg-stairs.webp'
import cpFrame from '../assets/cpev/cp-frame.webp'
import cpHearts from '../assets/cpev/cp-hearts.webp'
import cpRings from '../assets/cpev/cp-rings.webp'
import cpArch from '../assets/cpev/cp-arch.webp'
import cpBg from '../assets/cpev/cp-bg.webp'
import evBanner from '../assets/cpev/ev-banner.webp'
import evTrophy from '../assets/cpev/ev-trophy.webp'
import evMedal from '../assets/cpev/ev-medal.webp'
import evPodium from '../assets/cpev/ev-podium.webp'
import evConfetti from '../assets/cpev/ev-confetti.webp'
import evBg from '../assets/cpev/ev-bg.webp'
import { fmtC } from '../cu.js'

const base = import.meta.env.BASE_URL
const art = (path) => base + path
const periods = [['day', 'يومي'], ['week', 'أسبوعي'], ['month', 'شهري'], ['last-month', 'الشهر الماضي']]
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
    pb.send('/api/kemet/arena/' + path, { query: Object.fromEntries(new URLSearchParams(query)), requestKey: null })
      .then((data) => { if (active) setRequest({ query, data }) })
      .catch(() => { if (active) setRequest({ query, error: true }) })
    return () => { active = false }
  }, [path, query, retry])
  return { state: request?.query === query ? request : null, reload: () => { setRequest(null); setRetry((n) => n + 1) } }
}

function Wait({ state, reload }) {
  return state?.error
    ? <p role="alert" className="arena-notice">تعذّر تحميل البيانات. <button type="button" onClick={reload}>جرّب تاني</button></p>
    : <p role="status" className="arena-notice">بيحمّل…</p>
}

// plain: من غير إطار العضو (لما الصورة جوه إطار المركز، علشان مايبقاش إطار فوق إطار والصورة تصغر)
function Face({ uid, name, size, plain = false, fill = false }) {
  const photo = useAvatar(uid || null)
  return <Avatar size={size} text={name?.slice(0, 1) || '؟'} c={3} round src={photo || undefined} uid={plain ? undefined : uid || undefined} fillFrame={fill} />
}

function RankIdentity({ row, kind, size, plain = false, fill = false }) {
  return <span className="arena-faces"><Face uid={kind === 'rooms' ? '' : row.id} name={row.name} size={size} plain={plain} fill={fill} />
    {row.partner && <Face uid={row.partner} name={row.partnerName} size={size} plain={plain} fill={fill} />}</span>
}
const titleOf = (row) => row.partner ? [row.name, row.partnerName].join(' و') : row.name
const rowLink = (row, kind) => kind === 'rooms' ? '/voice/' + row.id : '/u/' + row.id
// 🏆 نفس إطارات صفحة الترتيب: نسر دهبي للأول، جناحات فضة للتاني، لهب بنفسجي للتالت
const frames = [rf1, rf2, rf3]

// 💞 صفحة الكابل: قلب كبير بجناحات فيه وشوش أول كابل، وتحته الترتيب كله صفوف بوشين
const cpPeriod = { day: 'النهارده', week: 'الأسبوع', month: 'الشهر' }
function CoupleBoard() {
  const [period, setPeriod] = useState('week')
  const [showRule, setShowRule] = useState(false)
  const { state, reload } = useArenaData('rank', new URLSearchParams({ kind: 'couples', period }).toString())
  const now = useNow(1000)
  const data = state?.data
  const top = data?.rows[0]
  return <>
    <div className="cp-hero" style={{ '--cp-bg': `url(${cpBg})` }}>
      <h2 className="cp-title">كابل {cpPeriod[period]}</h2>
      <img className="cp-arch" src={cpArch} alt="" />
      <div className="cp-frame">
        <Link to={top ? '/u/' + top.id : arena('couples')} className="cp-slot cp-slot-a"><Face uid={top?.id} name={top?.name} size={96} plain /></Link>
        <Link to={top?.partner ? '/u/' + top.partner : arena('couples')} className="cp-slot cp-slot-b"><Face uid={top?.partner} name={top?.partnerName} size={96} plain /></Link>
        <img className="cp-frame-art" src={cpFrame} alt="" />
      </div>
      <p className="cp-names"><span>{top ? titleOf(top) : 'مستني أول كابل'}</span></p>
      {top && <p className="cp-points"><Coin size="sm" /> {fmtC(top.points)}</p>}
    </div>
    <div className="cp-pills">
      <Link to={arena('prizes')}><img src={cpRings} alt="" />مكافأة الكابل</Link>
      <button type="button" aria-expanded={showRule} onClick={() => setShowRule(!showRule)}>تصنيف النقاط</button>
    </div>
    {showRule && <p className="arena-notice">{rules.couples}</p>}
    <Filters options={periods.slice(0, 3)} selected={period} onChange={setPeriod} label="فترة الترتيب" />
    <section className="cp-board">
    <div className="cp-ribbon"><span>ترتيب {cpPeriod[period]}</span></div>
    {!data ? <Wait state={state} reload={reload} /> : <>
      {data.end > now && <Countdown ms={data.end - now} label="باقي على نهاية الفترة" />}
      {!data.rows.length ? <p className="arena-notice">لسه مفيش كابل جمع نقاط في الفترة دي.</p>
        : data.rows.map((row) => <Link className={'cp-row cp-rank-' + Math.min(row.rank, 4)} key={row.id} to={'/u/' + row.id}>
          <span className="cp-num">{number(row.rank)}</span>
          <span className="cp-pair"><Face uid={row.id} name={row.name} size={40} /><img src={cpHearts} alt="" /><Face uid={row.partner} name={row.partnerName} size={40} /></span>
          <b>{titleOf(row)}</b><strong>{fmtC(row.points)}</strong>
        </Link>)}
      <div className="arena-mine">
        <b>{data.mine ? 'مركزكم ' + number(data.mine.rank) : 'معندكش ترتيب في الفترة دي'}</b>
        {data.mine && <span>{fmtC(data.mine.points)} كوين</span>}
      </div>
    </>}
    </section>
  </>
}

function Ranking({ couples = false, initialKind = 'givers' }) {
  const [kind, setKind] = useState(couples ? 'couples' : initialKind)
  const [period, setPeriod] = useState('week')
  const { state, reload } = useArenaData('rank', new URLSearchParams({ kind, period }).toString())
  const now = useNow(1000)
  const data = state?.data
  return <>
    {couples && <div className="arena-hero arena-couple">
      <img src={rHeart} alt="" /><div><h2>ثنائي الأسبوع</h2><p>{data?.rows[0] ? titleOf(data.rows[0]) : 'ترتيب الثنائيات'}</p></div>
      <Link to={arena('prizes')}>الأطقم والهدايا</Link>
    </div>}
    {!couples && <Filters options={kinds} selected={kind} onChange={setKind} label="نوع الترتيب" />}
    <Filters options={couples ? periods.slice(0, 3) : periods} selected={period} onChange={setPeriod} label="فترة الترتيب" />
    <p className="arena-rule">{rules[kind]}</p>
    {!couples && kind !== 'rooms' && period === 'week' && <Link className="arena-prize-link" to={arena('prizes')}>جوائز {kind === 'givers' ? 'الثروة' : 'السحر'} الأسبوعية</Link>}
    {!data ? <Wait state={state} reload={reload} /> : <>
      {data.end > now && <Countdown ms={data.end - now} label="باقي على نهاية الفترة" />}
      {!data.rows.length ? <p className="arena-notice">لسه مفيش نقاط في الفترة دي.</p> : <>
        <div className="arena-podium">
          {[1, 0, 2].map((index) => {
            const row = data.rows[index]
            return row ? <Link key={row.id} to={rowLink(row, kind)} className={'arena-pod arena-place-' + (index + 1)}>
              <span className="arena-portrait"><RankIdentity row={row} kind={kind} size={index === 0 ? 58 : 46} plain={!row.partner} />
                {!row.partner && <img src={frames[index]} alt="" />}{index === 0 && <img className="arena-crown" src={rCrown} alt="" />}</span>
              <span className="arena-medal">{number(row.rank)}</span>
              <b>{titleOf(row)}</b><span>{fmtC(row.points)}</span>
            </Link> : <span key={index} />
          })}
        </div>
        {data.rows.slice(3).map((row) => <Link className="arena-row" key={row.id} to={rowLink(row, kind)}>
          <span>{number(row.rank)}</span><RankIdentity row={row} kind={kind} size={34} fill /><b>{titleOf(row)}</b><strong>{fmtC(row.points)}</strong>
        </Link>)}
      </>}
      {kind !== 'rooms' && <div className="arena-mine">
        <b>{data.mine ? 'مركزك ' + number(data.mine.rank) : 'معندكش ترتيب في الفترة دي'}</b>
        {data.mine && <span>{fmtC(data.mine.points)} كوين</span>}
      </div>}
    </>}
  </>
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

// 🏆 بانر الحدث: العنوان نص فوق اللوحة الزرقا (مش جوه الصورة)
function EvBanner({ title }) {
  return <div className="ev-banner"><img src={evBanner} alt="" /><b>{title}</b></div>
}

function ArenaEvents({ list, selected, now, guest, showToast }) {
  const [filter, setFilter] = useState('live')
  const [category, setCategory] = useState('all')
  const event = list?.find((item) => item.id === selected && item.at && !item.crown)
  const events = list?.filter((item) => item.at && !item.crown && evState(item, now) === filter && (category === 'all' || (item.category || 'general') === category))
  if (selected && list !== null) {
    if (!event) return <p className="arena-notice">الحدث مش متاح دلوقتي. <Link to={arena('events')}>ارجع للأحداث</Link></p>
    const status = evState(event, now)
    return <section className="arena-panel">
      <EvBanner title={event.title || 'حدث كيمت'} />
      <div className="ev-head"><img src={evTrophy} alt="" />{event.sub && <p>{event.sub}</p>}</div>
      {status === 'upcoming' && <Countdown ms={event.at - now} label="يبدأ بعد" />}
      {status === 'live' && <Countdown ms={event.end - now} label="ينتهي بعد" />}
      {status === 'done' && <p>{event.winner ? 'الفائز: ' + event.winner : 'الحدث انتهى.'}</p>}
      <p>{whenText(event.at)} — {whenText(event.end)}</p>
      {event.rules && <div className="arena-event-copy"><h2>القواعد</h2><p>{event.rules}</p></div>}
      {event.prizes && <div className="arena-event-copy"><h2>الجوائز</h2><p>{event.prizes}</p></div>}
      {event.category === 'agency' && <Link to={arena('agencies')}>ترتيب الوكالات</Link>}
      {event.category === 'room-gifts' && event.goal > 0 && <RoomEventProgress id={event.id} />}
      {event.category === 'room-gifts' && <Link to={arena('rank') + '&kind=rooms'}>ترتيب هدايا الغرف</Link>}
      {event.category === 'couples' && <Link to={arena('couples')}>ترتيب الكابل</Link>}
      <div className="arena-actions">
        {status === 'upcoming' && !guest && <RemindBtn b={event} showToast={showToast} />}
        {event.link?.startsWith('/') && !event.link.startsWith('//') && !['/events', '/arena', '/arena?view=events'].includes(event.link) && <Link to={event.link}>افتح الحدث</Link>}
        <Link to={arena('events')}>كل الأحداث</Link>
      </div>
    </section>
  }
  return <>
    <div className="ev-hero"><img className="ev-confetti ev-confetti-a" src={evConfetti} alt="" /><img className="ev-podium" src={evPodium} alt="" /><img className="ev-cup" src={evTrophy} alt="" /><img className="ev-confetti ev-confetti-b" src={evConfetti} alt="" /></div>
    <Filters options={[[ 'live', 'جارية'], ['upcoming', 'القادمة'], ['done', 'انتهت']]} selected={filter} onChange={setFilter} label="حالة الحدث" />
    <Filters options={[[ 'all', 'الكل'], ['agency', 'الوكالات'], ['room-gifts', 'هدايا الغرف'], ['couples', 'الكابل']]} selected={category} onChange={setCategory} label="نوع الحدث" />
    {list === null && <p className="arena-notice" role="status">بيحمّل…</p>}
    {events?.length === 0 && <div className="ev-empty"><img src={evMedal} alt="" /><p>مفيش أحداث في القسم ده دلوقتي.</p></div>}
    {events?.map((item) => <Link className="ev-card" key={item.id} to={arena('events') + '&event=' + encodeURIComponent(item.id)}>
      <EvBanner title={(item.e ? item.e + ' ' : '') + (item.title || 'حدث كيمت')} />
      <div className="ev-meta">{item.sub && <p>{item.sub}</p>}<small>{filter === 'upcoming' ? 'يبدأ ' : filter === 'live' ? 'ينتهي ' : 'انتهى '}{whenText(filter === 'upcoming' ? item.at : item.end)}</small></div>
    </Link>)}
  </>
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
  ['إطار النجوم', 'frames/legends/star-sky/gold-320.webp'], ['دخلة الماس', 'entries/diamond-angel.jpg'], ['إطار التنين الجليدي', frames[1]],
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
  // 🆔 الرقم المميز بقى في المحفظة بس: ?view=id القديمة بتفتح المحفظة على تبويب الـ ID
  const view = params.get('view') === 'id' ? 'home' : params.get('view') || 'home'
  const guest = isGuest(user, profile)
  const [toast, showToast] = useToast()
  const [store, setStore] = useState(() => (params.get('view') === 'id' ? 'id' : false))
  const { wallet, admin } = useMyCoins()
  const { list } = useBanners(false)
  const now = useNow(1000)
  const featured = list?.find((item) => item.at && !item.crown && evState(item, now) === 'live')
  const name = paths.find(([key]) => key === view)?.[1] || 'الميدان'
  return <main className={'screen arena-screen' + (view === 'couples' ? ' arena-cp' : view === 'events' ? ' arena-ev' : '')} dir="rtl" style={{ '--arena-bg': `url(${rBg})`, '--ev-bg': `url(${evBg})` }}>
    <header className="arena-head"><div><small dir="ltr">CHAT KEMET</small><h1>{name}</h1></div><Link to={view === 'home' ? '/rooms' : '/arena'} aria-label="رجوع">›</Link></header>
    <div className="list arena-body" key={view}>
      {view === 'rank' ? <Ranking initialKind={['rooms', 'takers'].includes(params.get('kind')) ? params.get('kind') : 'givers'} /> : view === 'couples' ? <CoupleBoard /> : view === 'events' ? <ArenaEvents list={list} selected={params.get('event')} now={now} guest={guest} showToast={showToast} />
        : view === 'agencies' ? <AgenciesRanking /> : view === 'topups' ? <Charging guest={guest} openWallet={() => setStore('top')} />
        : view === 'prizes' ? <>
          <WeeklyPrizes showToast={showToast} />
          <p className="arena-rule">قطع من متجر شات كيمت تقدر تعاينها. كل مسابقة بتعرض جوائزها لما الإدارة تعتمدها.</p>
          <div className="arena-tiles">{pieces.map(([label, src]) => <div key={label} className="arena-tile"><img src={art(src)} alt="" /><b>{label}</b></div>)}</div>
          <div className="arena-actions"><Link to="/rewards">مكافآتي</Link><button type="button" onClick={() => setStore('frame')}>افتح المتجر</button></div>
        </> : <>
          <Link className="arena-hero" to={featured ? arena('events') + '&event=' + encodeURIComponent(featured.id) : arena('rank')}>
            <img src={rTrophy} alt="" /><div><h2>{featured?.title || 'ترتيب الأسبوع'}</h2><p>{featured?.sub || 'شوف ترتيب الداعمين والغرف'}</p></div>
          </Link>
          <nav className="arena-tiles" aria-label="أقسام الميدان">{paths.map(([key, label, src]) => key === 'id'
            ? <button type="button" className="arena-tile" key={key} onClick={() => setStore('id')}><img src={art(src)} alt="" /><b>{label}</b></button>
            : <Link className="arena-tile" to={arena(key)} key={key}><img src={art(src)} alt="" /><b>{label}</b></Link>)}</nav>
          <div className="arena-actions"><Link to="/square">حالاتي وتحدي الصور</Link><Link to={arena('events')}>صفحة الأحداث</Link></div>
        </>}
    </div>
    {store && <WalletSheet uid={uid} wallet={wallet} admin={admin} start={store} onClose={() => setStore(false)} showToast={showToast} />}
    {toast}<BottomNav />
  </main>
}
