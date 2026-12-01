// 🪪 كارت العضو في الغرفة الصوتية: صورته بإطاره، ورقمه، والمتابعين، وأكتر هدايا جاتله، وزراير سريعة
import { useEffect, useState } from 'react'
import { ProfileHero, CoupleDuo } from './ProfileHero.jsx'
import { useUser, reportUser } from '../dm.js'
import { useFollowStats, followUser } from '../follow.js'
import { giftOf } from '../gifts.js'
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
      <ProfileHero uid={uid} person={u || { name }} showToast={showToast} onFace={onProfile} size={96} className="mcard-hero"
        top={!me && <>
          <button type="button" className="me-set" aria-label="منشن" onClick={onMention}><span>@</span>منشن</button>
          <button type="button" className="me-set" aria-label="بلاغ" onClick={report}><span>⚠️</span>بلاغ</button>
        </>}
        chips={tag && <span className="v-modtag">{tag}</span>}
        stats={[
          [fs ? ar(fs.followers) : '…', 'المتابعين'],
          [fs ? ar(fs.following) : '…', 'بيتابع'],
          [gifts ? ar(total) : '…', 'هدية جاتله'],
        ]}
      />
      {top.length > 0 && (
        <button type="button" className="mcard-gifts" onClick={onProfile}>
          <small>🎁 جدار الهدايا</small>
          <span>{top.map((x) => { const g = giftOf(x.gift); return <i key={x.gift}>{g.img ? <img src={g.img} alt="" /> : g.e}<b>×{ar(x.n)}</b></i> })}</span>
          <em aria-hidden="true">‹</em>
        </button>
      )}
      <CoupleDuo uid={uid} person={u || { name }} mine={me} />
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
