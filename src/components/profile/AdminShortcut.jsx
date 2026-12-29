// 🛠 لوحة الإدارة من البروفايل: كل الأقسام اللي الشخص عنده صلاحية عليها (نفس قاعدة اللوحة، والسيرفر بيتحقق برضه)
import { useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth.jsx'
import { isAdminUid } from '../../roles.js'
import { useMyStaff } from '../../staff.js'
import { TAB_GROUPS, TAB_HINT, allowedTabs } from '../../adminTabs.js'
import { Sheet } from '../ui.jsx'

function useAdminTabs() {
  const { user, roles } = useAuth()
  const staff = useMyStaff(user?.uid)
  const full = roles.loaded && isAdminUid(roles, user?.uid)
  return staff.loaded || full ? allowedTabs(full, staff.perms) : []
}

// على بروفايلي: زرار «لوحة الإدارة» بيفتح كل الأقسام
export function AdminShortcut() {
  const tabs = useAdminTabs()
  const nav = useNavigate()
  const [open, setOpen] = useState(false)
  if (!tabs.length) return null
  const go = (k) => { setOpen(false); nav(`/admin?tab=${k}`) }
  return <>
    <button type="button" className="up-admin-btn" onClick={() => setOpen(true)}>🛠 لوحة الإدارة</button>
    {open && createPortal(<Sheet onClose={() => setOpen(false)} className="up-admin-sheet">
      <h3 className="sheet-title">🛠 لوحة الإدارة</h3>
      {TAB_GROUPS.map(([g, title, keys]) => {
        const items = tabs.filter(([k]) => keys.includes(k))
        if (!items.length) return null
        return <section key={g} className="adm-sec">
          <h2 className="adm-sec-h">{title}</h2>
          <div className="adm-grid">{items.map(([k, l]) => <button key={k} type="button" className="adm-tile" onClick={() => go(k)}><b>{l}</b>{TAB_HINT[k] && <small>{TAB_HINT[k]}</small>}</button>)}</div>
        </section>
      })}
      <button type="button" className="btn-outline" onClick={() => { setOpen(false); nav('/admin') }}>افتح اللوحة كاملة</button>
    </Sheet>, document.body)}
  </>
}

// على بروفايل عضو تاني: كل أدوات العضو اللي في اللوحة (حظر، اسم، صورة، نبذة، غلاف، إطارات، سجل الحركات)
export function MemberAdminLink({ uid }) {
  const tabs = useAdminTabs()
  const nav = useNavigate()
  if (!tabs.some(([k]) => k === 'members')) return null
  return <button type="button" className="btn-outline" onClick={() => nav(`/admin?tab=members&member=${encodeURIComponent(uid)}`)}>🛠 ملف العضو في لوحة الإدارة</button>
}
