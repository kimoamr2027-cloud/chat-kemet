// 🪪 كارت العضو في الغرفة الصوتية: صورته بإطاره، ورقمه، والمتابعين، وأكتر هدايا جاتله، وزراير سريعة
import { useEffect, useState } from 'react'
import { Avatar, IdChip } from './ui.jsx'
import { useUser, reportUser } from '../dm.js'
import { colorIndex } from '../rooms.js'
import { useFollowStats, followUser } from '../follow.js'
import { giftOf } from '../gifts.js'
import { useVip, vipInfo } from '../vip.js'
import { pb } from '../pb/client.js'
import { ar } from '../utils.js'

function useTopGifts(uid) {
  const [g, setG] = useState(null)
  useEffect(() => { pb.send(`/api/kemet/giftwall?uid=${encodeURIComponent(uid)}`, { requestKey: null }).then(setG).catch(() => setG([])) }, [uid])
  return g
}

export function MemberCard({ uid, name, me, tag, showToast, onGift, onMention, onProfile, onDm }) {
  const u = useUser(uid)
  const [fs, setFs] = useFollowStats({ u: uid })
  const gifts = useTopGifts(uid)
  const vip = vipInfo(useVip(uid))
  const total = (gifts || []).reduce((a, x) => a + x.n, 0)
  const top = (gifts || []).filter((x) => giftOf(x.gift)).slice(0, 5)
  const follow = () => {
    const on = !fs?.me
    setFs((s) => s && { ...s, me: on, followers: s.followers + (on ? 1 : -1) })
    followUser(uid, on).then(() => showToast(on ? `👥 بقيت متابع ${name}` : 'لغيت المتابعة')).catch((e) => showToast(e?.response?.message || 'حصلت مشكلة'))
  }
  const report = () => {
    if (!window.confirm(`تبلّغ عن ${name}؟ الأدمن هيشوف البلاغ`)) return
    reportUser({ other: uid, otherName: name, reason: '🎙 غرفة صوتية: إزعاج أو كلام مش لائق', chatId: '' }).then(() => showToast('✅ البلاغ وصل للأدمن')).catch(() => showToast('مقدرناش نبعت البلاغ'))
  }
  return (
    <div className="mcard">
      {!me && (
        <div className="mcard-top">
          <button type="button" aria-label="منشن" onClick={onMention}>@</button>
          <button type="button" aria-label="بلاغ" onClick={report}>⚠️</button>
        </div>
      )}
      <button type="button" className="mcard-face" onClick={onProfile} aria-label="البروفايل">
        <Avatar text={(name || '؟').charAt(0)} c={colorIndex(uid)} size={84} round src={u?.avatar} uid={uid} />
      </button>
      <b className="mcard-name">{name}</b>
      <div className="mcard-tags">
        {vip && <span className="mcard-vip" style={{ background: vip.c }}>👑 VIP {ar(vip.level)}</span>}
        {tag && <span className="v-modtag">{tag}</span>}
        <IdChip num={u?.num} vip={u?.numVip} onCopied={() => showToast('📋 اتنسخ الرقم')} />
      </div>
      <div className="mcard-stats">
        <span><b>{fs ? ar(fs.followers) : '…'}</b><small>المتابعين</small></span>
        <span><b>{fs ? ar(fs.following) : '…'}</b><small>بيتابع</small></span>
        <span><b>{gifts ? ar(total) : '…'}</b><small>هدية جاتله</small></span>
      </div>
      {top.length > 0 && (
        <button type="button" className="mcard-gifts" onClick={onProfile}>
          <small>🎁 جدار الهدايا</small>
          <span>{top.map((x) => { const g = giftOf(x.gift); return <i key={x.gift}>{g.img ? <img src={g.img} alt="" /> : g.e}<b>×{ar(x.n)}</b></i> })}</span>
          <em aria-hidden="true">‹</em>
        </button>
      )}
      {!me && (
        <div className="mcard-acts">
          <button type="button" className={`mcard-fol ${fs?.me ? 'on' : ''}`} onClick={follow} disabled={!fs}>{fs?.me ? '✓ متابَع' : '➕ تابِع'}</button>
          {onGift && <button type="button" onClick={onGift}>🎁 هدية</button>}
          <button type="button" onClick={onDm}>💬 رسالة</button>
        </div>
      )}
    </div>
  )
}
