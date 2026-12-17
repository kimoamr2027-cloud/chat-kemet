// 🖥 للأدمن بس: تفاصيل السيرفر (اللي اتشالت من الصفحة العامة) + حالة النسخة الاحتياطية + مفتاح GitHub
import { useEffect, useState } from 'react'
import { pb } from '../pb/client.js'

export default function ServerAdmin() {
  const [st, setSt] = useState(null)
  const [bk, setBk] = useState(null)
  const [tok, setTok] = useState('')
  const [msg, setMsg] = useState('')
  useEffect(() => {
    pb.send('/api/kemet/status/full', { method: 'GET' }).then(setSt).catch(() => setSt(false))
    pb.send('/api/kemet/backup/status', { method: 'GET' }).then(setBk).catch(() => setBk(false))
  }, [])
  const getToken = (rotate) => {
    if (rotate && !window.confirm('المفتاح القديم هيبطل على طول، ولازم تحط الجديد في GitHub. متأكد؟')) return
    pb.send('/api/kemet/backup/token', { method: 'POST', body: rotate ? { rotate: true } : {} })
      .then((r) => { setTok(r.token); setMsg(rotate ? 'اتعمل مفتاح جديد' : '') })
      .catch(() => setMsg('مقدرناش نجيب المفتاح'))
  }
  const copy = () => { navigator.clipboard?.writeText(tok).then(() => setMsg('اتنسخ ✓')).catch(() => {}) }
  return (
    <div className="card earn">
      <span className="row-title">🖥 السيرفر والنسخة الاحتياطية (للأدمن بس)</span>
      {st === null ? <p className="game-hint">بيحمّل...</p> : !st ? <p className="game-hint">مقدرناش نجيب حالة السيرفر</p> : (
        <p className="game-hint" dir="ltr" style={{ textAlign: 'left', whiteSpace: 'pre-wrap' }}>
          {`voice: ${st.voice}\ncpus: ${st.server?.cpus}  load: ${st.server?.load}\nmem: ${st.server?.mem}\ndisk: ${st.server?.disk}\ncommit: ${(st.commit || '').slice(0, 7)}  collections: ${st.collections}`}
        </p>
      )}
      {bk && <p className="game-hint">{bk.ok ? `آخر نسخة: ${new Date(bk.at).toLocaleString('ar-EG-u-nu-latn', { timeZone: 'Africa/Cairo' })} · ${(bk.size / 1048576).toFixed(1)} MB` : 'لسه مفيش نسخة'}</p>}
      <p className="game-hint">مفتاح GitHub: يتحط في Settings ← Secrets ← Actions باسم <b dir="ltr">KEMET_BACKUP_TOKEN</b>. من غيره GitHub مش هيقدر ياخد النسخة اليومية.</p>
      {tok
        ? <p className="game-hint" dir="ltr" style={{ wordBreak: 'break-all', userSelect: 'all' }}>{tok}</p>
        : null}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {!tok && <button type="button" className="pill-btn" onClick={() => getToken(false)}>🔑 اعرض المفتاح</button>}
        {tok && <button type="button" className="pill-btn" onClick={copy}>📋 انسخ</button>}
        <button type="button" className="pill-btn pill-danger" onClick={() => getToken(true)}>🔄 مفتاح جديد</button>
      </div>
      {msg && <p className="game-hint">{msg}</p>}
    </div>
  )
}
