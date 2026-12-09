// 🛡 أدوات الأدمن على بروفايل أي عضو (VIP ببلاش، منع اللايف، حظر من التطبيق) — نفس اللي كانت في البروفايل القديم
import { useState } from 'react'
import { useAuth } from '../../auth.jsx'
import { isBot } from '../../bots.js'
import { setLiveBan } from '../../live.js'
import { appBan, appUnban, useAdminList } from '../../roles.js'
import { useVip, grantVip, VIP_LEVELS, vipVars } from '../../vip.js'

export function AdminTools({ uid, name, person, admin, showToast }) {
  const { user } = useAuth()
  return (
    <>
      <AdminVip uid={uid} name={name} showToast={showToast} />
      {!isBot(uid) && (
        <button type="button" className="btn-outline profile-btn" onClick={() => {
          const banned = (person?.liveBan || 0) > Date.now()
          setLiveBan(uid, !banned).then(() => showToast(banned ? `✅ ${name} يقدر يفتح لايف تاني` : `⛔ ${name} اتمنع من اللايف`)).catch(() => showToast('حصلت مشكلة'))
        }}>
          {(person?.liveBan || 0) > Date.now() ? '✅ رجّعله اللايف' : '⛔ امنعه من اللايف'}
        </button>
      )}
      {!admin && <AdminBan uid={uid} name={name} me={user.uid} showToast={showToast} />}
    </>
  )
}

// الأدمن يدّي أو يشيل VIP (ببلاش)
function AdminVip({ uid, name, showToast }) {
  const lv = useVip(uid)
  const [open, setOpen] = useState(false)
  const [pick, setPick] = useState(lv || 1)
  const [days, setDays] = useState(30)
  const save = (level) => grantVip(uid, level, days).then(() => { showToast(level ? `👑 ${name} بقى VIP ${VIP_LEVELS[level - 1].name}` : `اتشال الـ VIP من ${name}`); setOpen(false) }).catch(() => showToast('حصلت مشكلة'))
  if (!open) return <button type="button" className="btn-outline" onClick={() => setOpen(true)}>👑 {lv ? `VIP ${VIP_LEVELS[lv - 1].name} — غيّر` : 'خليه VIP'}</button>
  return (
    <div className="vip-admin">
      <div className="vip-admin-lv">{VIP_LEVELS.map((l) => <button key={l.level} type="button" className={pick === l.level ? 'on' : ''} style={vipVars(l.level)} onClick={() => setPick(l.level)}>{l.icon} {l.name}</button>)}</div>
      <div className="vip-admin-days">{[[30, 'شهر'], [90, '٣ شهور'], [3650, 'على طول']].map(([d, t]) => <button key={d} type="button" className={days === d ? 'on' : ''} onClick={() => setDays(d)}>{t}</button>)}</div>
      <div className="vip-admin-act">
        <button type="button" className="btn-primary" onClick={() => save(pick)}>حفظ</button>
        {lv > 0 && <button type="button" className="btn-outline" onClick={() => save(0)}>شيل الـ VIP</button>}
        <button type="button" className="btn-outline" onClick={() => setOpen(false)}>إلغاء</button>
      </div>
    </div>
  )
}

function AdminBan({ uid, name, me, showToast }) {
  const bans = useAdminList('bans')
  const banned = (bans || []).some((b) => b.id === uid)
  return banned
    ? <button type="button" className="btn-outline" onClick={() => appUnban(uid).then(() => showToast(`اتلغى حظر ${name}`)).catch(() => showToast('حصلت مشكلة'))}>إلغاء الحظر من التطبيق</button>
    : <button type="button" className="btn-outline danger-text" onClick={() => appBan(uid, name, '', me).then(() => showToast(`اتحظر ${name} من التطبيق`)).catch(() => showToast('حصلت مشكلة'))}>حظر من التطبيق</button>
}
