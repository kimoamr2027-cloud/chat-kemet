// 🎩🐉 كنز الساحر وكنوز التنين جوه التطبيق: نفس صفحة المعاينة المعتمدة في وضع «live»
// الصفحة (iframe من نفس الموقع) مابتاخدش توكن: بتطلب من هنا بـ postMessage، وإحنا بنكلم السيرفر باتصال التطبيق نفسه
// النقاط مجانية بس — مفيش كوينز ولا محفظة. صوت اللعبة من الصفحة نفسها (Web Audio) ومش بيروح للمايك
import { useEffect, useRef } from 'react'
import { pb } from '../../../pb/client.js'

const OPS = {
  state: (r) => pb.send(`/api/kemet/${r}/state`, { requestKey: null }),
  pick: (r, b, room) => pb.send(`/api/kemet/${r}/pick`, { method: 'POST', body: { f: String(b?.f || ''), k: Number(b?.k), ...(room ? { room } : {}) }, requestKey: null }),
  top: (r, b) => pb.send(`/api/kemet/${r}/top`, { query: { p: ['day', 'week', 'month', 'all'].includes(b?.p) ? b.p : 'day' }, requestKey: null }),
}

export default function Pick8Frame({ ctx, id, route, title }) {
  const ref = useRef(null)
  const { room = '', lang = 'ar', reportError, base = import.meta.env.BASE_URL } = ctx || {}
  const live = useRef({ room, lang })
  live.current = { room, lang }
  const src = `${base}games/${id}/preview/?live=1`

  useEffect(() => {
    const win = () => ref.current?.contentWindow
    const reply = (m) => win()?.postMessage(m, location.origin)
    const onMsg = (e) => {
      if (e.origin !== location.origin || e.source !== win()) return
      const d = e.data || {}
      if (d.t === 'p8hello') reply({ t: 'p8cfg', lang: live.current.lang })
      if (d.t !== 'p8req' || !OPS[d.op]) return
      OPS[d.op](route, d.body, live.current.room)
        .then((body) => reply({ t: 'p8res', id: d.id, ok: true, body }))
        .catch((err) => {
          if (!err?.status) reportError?.(err)
          reply({ t: 'p8res', id: d.id, ok: false, msg: err?.response?.message || (err?.status === 0 ? '' : 'حصلت مشكلة، جرب تاني') })
        })
    }
    window.addEventListener('message', onMsg)
    return () => window.removeEventListener('message', onMsg)
  }, [route, reportError])

  // تغيير اللغة من مركز الألعاب يوصل للصفحة
  useEffect(() => { ref.current?.contentWindow?.postMessage({ t: 'p8cfg', lang }, location.origin) }, [lang])

  return <iframe ref={ref} className="p8-frame" src={src} title={title} allow="autoplay" style={{ width: '100%', height: '100%', minHeight: 520, border: 0, display: 'block', background: '#0b0618' }} />
}
