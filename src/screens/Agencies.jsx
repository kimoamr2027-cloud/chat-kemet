import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Back, Gear } from '../components/Icons.jsx'
import { useAuth } from '../auth.jsx'
import { compressImage } from '../media.js'
import { agencyAction, getAgencies } from '../agencies.js'
import { useFamilyOf } from '../families.jsx'
import './agencies.css'

// 👨‍👩‍👧 العائلة: اتنقلت هنا من صفحتي (عائلتي لو أنا في عائلة، أو كل العائلات)
function FamilyEntry({ uid }) {
  const f = useFamilyOf(uid)
  return (
    <Link to={f ? `/family/${f.id}` : '/families'} className="agency-row agency-family">
      <span aria-hidden="true">{f ? f.emoji : '👨‍👩‍👧'}</span>
      <b>{f ? `عائلتي: ${f.name}` : 'العائلة'}</b>
      <small>{f ? 'ادخل صفحة عائلتك' : 'ادخل عائلة أو افتح واحدة'}</small>
    </Link>
  )
}

const roles = { owner: 'المالك', deputy: 'نائب', member: 'عضو' }
const pageTitles = { settings: 'إعدادات الوكالة', details: 'بيانات الوكالة', members: 'الأعضاء والدعوات', roles: 'الأدوار والصلاحيات' }

export function AgencyEmblem({ agency }) {
  return <span className="agency-emblem" aria-hidden="true">{agency.logo ? <img src={agency.logo} alt="" /> : '☥'}</span>
}

function AgencyForm({ initial, busy, onSave, onError }) {
  const [name, setName] = useState(initial?.name || '')
  const [description, setDescription] = useState(initial?.description || '')
  const [logo, setLogo] = useState(initial?.logo || '')
  const [imageBusy, setImageBusy] = useState(false)

  async function pickLogo(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setImageBusy(true)
    try {
      const { dataUrl } = await compressImage(file, 240, 75000)
      setLogo(dataUrl)
    } catch {
      onError('الصورة دي مش نافعة، جرب صورة تانية')
    } finally {
      setImageBusy(false)
    }
  }

  return <form className="agency-form" onSubmit={(e) => { e.preventDefault(); onSave({ name, description, logo }) }}>
    <AgencyEmblem agency={{ logo }} />
    <label className="agency-button agency-upload">تغيير الشعار
      <input type="file" accept="image/*" onChange={pickLogo} disabled={imageBusy || busy} />
    </label>
    <label>اسم الوكالة<input required minLength={3} maxLength={36} value={name} onChange={(e) => setName(e.target.value)} /></label>
    <label>وصف الوكالة<textarea maxLength={240} value={description} onChange={(e) => setDescription(e.target.value)} /></label>
    <button className="agency-button agency-primary" disabled={busy || imageBusy}>{initial ? 'حفظ التعديلات' : 'إرسال طلب الإنشاء'}</button>
  </form>
}

function AgencyRank({ agency }) {
  return <div className="agency-rank">
    <span>الترتيب الشهري</span>
    <b>{agency.rank ? `المركز #${agency.rank}` : 'لسه من غير ترتيب'}</b>
    <small>{agency.points} نقطة</small>
  </div>
}

function AgencyList({ data, busy, act, user, setError }) {
  const [creating, setCreating] = useState(false)
  const eligible = user && !data.mine && !data.application
  return <>
    <div className="agency-podium">
      {data.top.slice(0, 3).map((agency) => (
        <Link className="agency-podium-item" key={agency.id} to={`/agencies/${agency.id}`} data-rank={agency.rank}>
          <AgencyEmblem agency={agency} /><b>#{agency.rank}</b><span>{agency.name}</span><small>{agency.points} نقطة</small>
        </Link>
      ))}
    </div>
    {data.top.slice(3).map((agency) => <Link className="agency-row" to={`/agencies/${agency.id}`} key={agency.id}><AgencyEmblem agency={agency} /><b>{agency.name}</b><span>#{agency.rank}</span></Link>)}
    {!data.top.length && <p className="agency-empty">الترتيب هيظهر لما الوكالات تبدأ تجمع نقاط.</p>}
    {data.mine && <Link className="agency-row" to={`/agencies/${data.mine.id}`}>وكالتي <b>{data.mine.name}</b></Link>}
    {data.application && <div className="agency-row"><span>طلب {data.application.name} قيد المراجعة</span><button className="agency-button" disabled={busy} onClick={() => act('withdraw', {})}>سحب الطلب</button></div>}
    {eligible && (creating
      ? <AgencyForm busy={busy} onError={setError} onSave={(fields) => act('apply', fields, () => setCreating(false))} />
      : <button className="agency-button agency-primary" onClick={() => setCreating(true)}>اطلب إنشاء وكالة</button>)}
    {data.invitations.length > 0 && <section><h2>دعوات الوكالات</h2>{data.invitations.map(({ id, agency }) =>
      <div key={id} className="agency-row agency-wrap"><b>{agency.name}</b>
        <button type="button" className="agency-button" disabled={busy || !eligible} onClick={() => act('answer', { id, accept: true })}>قبول</button>
        <button type="button" className="agency-button" disabled={busy} onClick={() => act('answer', { id, accept: false })}>رفض</button>
      </div>)}</section>}
    {data.requests.length > 0 && <section><h2>طلبات إنشاء الوكالات</h2>{data.requests.map((agency) =>
      <div key={agency.id} className="agency-row agency-wrap"><AgencyEmblem agency={agency} /><div><b>{agency.name}</b><small>{agency.description}</small></div>
        <button type="button" className="agency-button" disabled={busy} onClick={() => act('review', { agency: agency.id, accept: true })}>موافقة</button>
        <button type="button" className="agency-button" disabled={busy} onClick={() => act('review', { agency: agency.id, accept: false })}>رفض</button>
      </div>)}</section>}
  </>
}

function AgencyMembers({ data, agency, page, busy, act }) {
  const [num, setNum] = useState('')
  return <>
    {page === 'members' && <form className="agency-invite" onSubmit={(e) => {
      e.preventDefault()
      act('invite', { agency, num: num.replace(/[٠-٩]/g, (digit) => '٠١٢٣٤٥٦٧٨٩'.indexOf(digit)) }, () => setNum(''))
    }}><input aria-label="رقم العضوية" placeholder="رقم العضوية" inputMode="numeric" required maxLength={9} value={num} onChange={(e) => setNum(e.target.value)} /><button className="agency-button agency-primary" disabled={busy}>دعوة</button></form>}
    {data.members.map((member) => <div className="agency-row agency-wrap" key={member.uid}>
      <div><b>{member.name}</b><small>رقم العضوية {member.num}</small></div><span className="agency-role">{roles[member.role]}</span>
      {page === 'roles' && data.role === 'owner' && member.role !== 'owner' && <>
        <button type="button" className="agency-button" disabled={busy} onClick={() => act('role', { agency, uid: member.uid, deputy: member.role !== 'deputy' })}>{member.role === 'deputy' ? 'رجّعه عضو' : 'عيّنه نائب'}</button>
        <button type="button" className="agency-button" disabled={busy} onClick={() => { if (window.confirm(`تشيل ${member.name} من الوكالة؟`)) act('remove', { agency, uid: member.uid }) }}>إزالة</button>
      </>}
    </div>)}
    {page === 'members' && <section><h2>الدعوات المعلّقة</h2>
      {data.invites.length === 0 && <p className="agency-empty">مفيش دعوات معلّقة.</p>}
      {data.invites.map((invite) => <div className="agency-row" key={invite.id}><b>{invite.name}</b><button type="button" className="agency-button" disabled={busy} onClick={() => act('cancel', { agency, id: invite.id })}>إلغاء</button></div>)}
    </section>}
  </>
}

export default function Agencies() {
  const { id } = useParams()
  const { user, profile } = useAuth()
  const [query, setQuery] = useSearchParams()
  const page = query.get('page') || ''
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [refresh, setRefresh] = useState(0)
  const data = result?.id === id ? result?.data : undefined

  useEffect(() => {
    const controller = new AbortController()
    setError('')
    getAgencies(id ? { id } : {}, controller.signal).then((data) => {
      if (!controller.signal.aborted) setResult({ id, data })
    }).catch((e) => {
      if (!controller.signal.aborted) setError(e?.response?.message || 'مقدرناش نفتح الوكالات دلوقتي')
    })
    return () => controller.abort()
  }, [id, refresh])

  async function act(action, fields, onSuccess) {
    if (busy) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await agencyAction(action, fields)
      onSuccess?.()
      setNotice('تم حفظ التغيير')
      setRefresh((n) => n + 1)
    } catch (e) {
      setError(e?.response?.message || 'مقدرناش نكمّل، جرب تاني')
    } finally {
      setBusy(false)
    }
  }

  const agency = data?.agency
  const owner = data?.role === 'owner'
  const manager = owner || data?.role === 'deputy'
  const activePage = manager && pageTitles[page] && (page !== 'details' && page !== 'roles' || owner) ? page : ''
  const title = pageTitles[activePage] || agency?.name || 'ترتيب الوكالات'
  return <main className="screen agency-screen">
    <header className="head head-row"><Link className="icon-btn" to={activePage === 'settings' ? `/agencies/${id}` : activePage ? `/agencies/${id}?page=settings` : id ? '/agencies' : '/me'} aria-label="رجوع"><Back /></Link><h1 className="h-small">{title}</h1>
      {manager && !activePage && <button className="icon-btn" type="button" onClick={() => setQuery({ page: 'settings' })} aria-label="إعدادات الوكالة"><Gear /></button>}
    </header>
    <div className="scroll agency-body">
      {error && <p role="alert" className="agency-error">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {!data && !error && <p role="status">بنحمّل الوكالات…</p>}
      {data && !id && !profile?.guest && user?.uid && <FamilyEntry uid={user.uid} />}
      {data && !id && <AgencyList data={data} busy={busy} act={act} setError={setError} user={!profile?.guest} />}
      {agency && !activePage && <><div className="agency-banner"><AgencyEmblem agency={agency} /><p>{agency.description}</p></div><AgencyRank agency={agency} />
        {!profile?.guest && user?.uid && <FamilyEntry uid={user.uid} />}
        {/* 💎 أعضاء الوكالة: أرباحهم وطلبات السحب في صفحة «أرباحي» */}
        {data.role && <Link className="agency-button agency-primary agency-earn" to="/me?wallet=dia">💎 أرباحي وسحب الأرباح</Link>}
        {data.role && !owner && <button type="button" className="agency-button" disabled={busy} onClick={() => { if (window.confirm('تخرج من الوكالة؟')) act('leave', { agency: id }) }}>مغادرة الوكالة</button>}
      </>}
      {agency && activePage === 'settings' && <>
        <div className="agency-banner"><AgencyEmblem agency={agency} /><b>{agency.name}</b></div>
        {owner && <button type="button" className="agency-row" onClick={() => setQuery({ page: 'details' })}>بيانات الوكالة</button>}
        <button type="button" className="agency-row" onClick={() => setQuery({ page: 'members' })}>الأعضاء والدعوات</button>
        {owner && <button type="button" className="agency-row" onClick={() => setQuery({ page: 'roles' })}>الأدوار والصلاحيات</button>}
        <AgencyRank agency={agency} />
      </>}
      {agency && activePage === 'details' && <AgencyForm key={id} initial={agency} busy={busy} onError={setError} onSave={(fields) => act('edit', { agency: id, ...fields })} />}
      {agency && (activePage === 'members' || activePage === 'roles') && <AgencyMembers data={data} agency={id} page={activePage} act={act} busy={busy} />}
    </div>
  </main>
}
