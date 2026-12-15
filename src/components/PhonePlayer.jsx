// 🎶 مشغّل أغاني موبايلك في الغرفة الصوتية (زي التطبيقات الكبيرة)
// الأغنية بتتخلط جوه صوت الغرفة نفسه (مش من السماعة للمايك) فمفيش صدى، وبتوطى لوحدها لما حد يتكلم
import { useMemo, useRef, useState } from 'react'
import { Sheet } from './ui.jsx'
import { nativeCapture, nativeCaptureReady, nativeSongs, nativeSongsReady, nativeSongUrl } from '../native.js'
import { supportsRoomAudioFile } from '../voiceRoomAudio.js'
import './phone-player.css'

const mmss = (s) => {
  const t = Math.max(0, Math.floor(Number(s) || 0))
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`
}
const AUDIO_ACCEPT = 'audio/*,.mp3,.wav,.m4a,.aac,.ogg,.opus,.flac'
const fromFiles = (files) => Array.from(files || []).map((file) => ({ file, title: file.name.replace(/\.[^.]+$/, '') }))
const fromNative = (songs) => songs.map((s) => ({ src: nativeSongUrl(s.id), title: s.title, artist: s.artist, dur: s.dur }))

// زرار التشغيل لما المتصفح يطلب لمسة كمان
function useStarter(audio, showToast) {
  const [pending, setPending] = useState(null)
  const run = (fn) => {
    setPending(null)
    return fn().catch((error) => {
      if (error?.name === 'NotAllowedError') { setPending(() => fn); showToast('دوس «ابدأ» علشان الأغاني تشتغل') }
      else showToast(error?.message || 'مقدرناش نشغّل الأغاني')
    })
  }
  return { pending, run }
}

// 📚 قايمة أغاني الموبايل (تطبيق أندرويد)
export function PhoneLibrarySheet({ audio, onClose, showToast, add = false }) {
  const [songs, setSongs] = useState(null)
  const [error, setError] = useState('')
  const [q, setQ] = useState('')
  const [picked, setPicked] = useState([])
  const loaded = useRef(false)
  if (!loaded.current) {
    loaded.current = true
    nativeSongs().then(setSongs).catch((e) => setError(e?.message || 'مقدرناش نجيب أغاني الموبايل'))
  }
  const shown = useMemo(() => {
    const term = q.trim().toLowerCase()
    return (songs || []).filter((s) => !term || s.title.toLowerCase().includes(term) || s.artist.toLowerCase().includes(term))
  }, [songs, q])
  const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  const start = () => {
    const chosen = picked.map((id) => songs.find((s) => s.id === id)).filter(Boolean)
    const items = fromNative(chosen)
    onClose()
    const go = add ? audio.addSongs(items) : audio.playSongs(items)
    go.then(() => showToast(add ? `اتضافت ${chosen.length} أغنية للقايمة` : '🎵 الأغاني شغّالة للغرفة')).catch((e) => showToast(e?.message || 'مقدرناش نشغّل الأغاني'))
  }
  return (
    <Sheet className="v-set pp-lib" onClose={onClose}>
      <h2 className="sheet-title">🎵 أغاني موبايلك</h2>
      <p className="sheet-sub">{add ? 'اختار الأغاني اللي عايز تضيفها للقايمة' : 'اختار الأغاني اللي عايز تشغّلها للغرفة'}</p>
      {error ? <div className="pp-empty" role="status">{error}</div> : songs === null ? <div className="pp-empty" role="status">بنجيب أغانيك…</div> : (
        <>
          <input className="pp-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="🔍 دوّر على أغنية…" aria-label="دوّر على أغنية" />
          <div className="pp-count">كل الأغاني ({songs.length})</div>
          {songs.length === 0 ? <div className="pp-empty">مفيش أغاني متحمّلة على موبايلك</div> : (
            <ul className="pp-list">
              {shown.slice(0, 400).map((s) => {
                const n = picked.indexOf(s.id)
                return (
                  <li key={s.id}>
                    <button type="button" className={`pp-song${n >= 0 ? ' on' : ''}`} aria-pressed={n >= 0} onClick={() => toggle(s.id)}>
                      <span className="pp-cover" aria-hidden="true">🎵</span>
                      <span className="pp-t"><b>{s.title}</b><small>{[s.artist, s.dur ? mmss(s.dur) : ''].filter(Boolean).join(' · ')}</small></span>
                      <span className="pp-ck" aria-hidden="true">{n >= 0 ? n + 1 : ''}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
          <button type="button" className="pp-go" disabled={!picked.length} onClick={start}>
            {picked.length ? (add ? `➕ ضيف ${picked.length} أغنية` : `▶ شغّل ${picked.length} ${picked.length === 1 ? 'أغنية' : 'أغاني'} للغرفة`) : 'اختار أغنية أو أكتر'}
          </button>
        </>
      )}
    </Sheet>
  )
}

// 🎧 المشغّل + أزرار البداية (جوه شيت موسيقى الغرفة)
export function PhonePlayerPanel({ audio, canManage, ready, showToast, openLibrary, allowShare = false }) {
  const pick = useRef(null)
  const addPick = useRef(null)
  const { pending, run } = useStarter(audio, showToast)
  const p = audio.player
  const native = nativeSongsReady()
  const filesOk = supportsRoomAudioFile()

  if (p) {
    const nextUp = p.order.slice(p.pos + 1, p.pos + 4).map((i) => p.queue[i]?.title).filter(Boolean)
    const repeatLabel = p.repeat === 'one' ? 'تكرار الأغنية' : p.repeat === 'all' ? 'تكرار القايمة' : 'من غير تكرار'
    return (
      <div className="pp-player">
        <div className="pp-now">
          <span className={`pp-big${p.paused ? '' : ' on'}`} aria-hidden="true">🎵</span>
          <b>{p.title}</b>
          <small>{p.loading ? 'بتحمّل…' : p.paused ? 'واقفة' : 'بتتشغّل للغرفة كلها · من غير صدى'}</small>
        </div>
        <input className="pp-seek" type="range" min="0" max={Math.max(1, p.dur)} step="1" value={Math.min(p.time, p.dur || p.time)}
          aria-label="مكان الأغنية" onChange={(e) => audio.seek(Number(e.target.value))} />
        <div className="pp-times" dir="ltr"><span>{mmss(p.time)}</span><span>{mmss(p.dur)}</span></div>
        <div className="pp-ctr">
          <button type="button" className={`pp-b${p.shuffle ? ' on' : ''}`} aria-pressed={p.shuffle} aria-label="عشوائي" onClick={audio.toggleShuffle}>🔀</button>
          <button type="button" className="pp-b" aria-label="الأغنية السابقة" onClick={() => run(audio.prev)}>⏮</button>
          <button type="button" className="pp-pp" aria-label={p.paused ? 'تشغيل' : 'إيقاف مؤقت'} onClick={() => run(audio.toggleFilePause)}>{p.paused ? '▶' : '⏸'}</button>
          <button type="button" className="pp-b" aria-label="الأغنية التالية" onClick={() => run(() => audio.next())}>⏭</button>
          <button type="button" className={`pp-b${p.repeat !== 'off' ? ' on' : ''}`} aria-label={repeatLabel} title={repeatLabel} onClick={audio.cycleRepeat}>{p.repeat === 'one' ? '🔂' : '🔁'}</button>
        </div>
        {pending && <button type="button" className="pp-go" onClick={() => run(pending)}>▶️ ابدأ</button>}
        <label className="pp-row"><span>🔈</span>
          <input type="range" min="0" max="1" step="0.05" value={audio.fileVolume} aria-label="صوت الأغنية في الغرفة" onChange={(e) => audio.setFileVolume(Number(e.target.value))} />
          <span>🔊</span></label>
        <div className="pp-row pp-duck"><span>🗣️ صوت اللي بيتكلم بيعلى على الأغنية</span><span className="pp-pill">تلقائي</span></div>
        {nextUp.length > 0 && <div className="pp-next">التالي: {nextUp.join(' · ')}</div>}
        {p.queue.length > 1 && (
          <details className="pp-queue">
            <summary>القايمة ({p.queue.length})</summary>
            <ul>
              {p.order.map((i, pos) => (
                <li key={`${i}-${pos}`}>
                  <button type="button" className={pos === p.pos ? 'on' : ''} onClick={() => run(() => audio.playAt(i))}>
                    {pos === p.pos ? (p.paused ? '⏸ ' : '🔊 ') : `${pos + 1}. `}{p.queue[i].title}
                  </button>
                </li>
              ))}
            </ul>
          </details>
        )}
        <div className="pp-actions">
          {native
            ? <button type="button" className="pp-sec" onClick={() => openLibrary(true)}>➕ ضيف أغاني</button>
            : filesOk && <button type="button" className="pp-sec" onClick={() => addPick.current?.click()}>➕ ضيف أغاني</button>}
          <button type="button" className="pp-stop" onClick={audio.stopPlayer}>⏹ وقّف الأغاني</button>
        </div>
        <input ref={addPick} type="file" accept={AUDIO_ACCEPT} multiple hidden
          onChange={(e) => { const items = fromFiles(e.target.files); e.target.value = ''; if (items.length) audio.addSongs(items).then(() => showToast(`اتضافت ${items.length} أغنية`)) }} />
        {audio.deviceOn && <small className="pp-hint">📱 والأغاني اللي بتشغّلها من البرامج التانية بتتنقل للغرفة برضه</small>}
      </div>
    )
  }

  if (!canManage) return audio.remoteSharing ? <small role="status">فيه أغاني شغّالة في الغرفة</small> : null
  if (!native && !filesOk && !allowShare) return null
  return (
    <div className="pp-start">
      {native
        ? <button type="button" className="pp-go" disabled={!ready || audio.startingShare} onClick={() => openLibrary(false)}>🎵 أغاني موبايلك</button>
        : filesOk && <button type="button" className="pp-go" disabled={!ready || audio.startingShare} onClick={() => pick.current?.click()}>🎵 اختار أغاني من موبايلك</button>}
      <input ref={pick} type="file" accept={AUDIO_ACCEPT} multiple hidden
        onChange={(e) => { const items = fromFiles(e.target.files); e.target.value = ''; if (items.length) run(() => audio.playSongs(items)) }} />
      {pending && <button type="button" className="pp-sec" disabled={!ready} onClick={() => run(pending)}>▶️ ابدأ</button>}
      <small className="pp-hint">الأغاني بتوصل للغرفة كلها صافية من غير صدى، وبتوطى لوحدها لما حد يتكلم</small>
      {nativeCaptureReady() && (audio.deviceOn
        ? <small className="pp-hint">📱 أغاني البرامج التانية (ساوند كلاود…) بتتنقل للغرفة لوحدها</small>
        : <button type="button" className="pp-sec" disabled={!ready || audio.startingShare} onClick={() => nativeCapture(true)}>📱 انقل أغاني البرامج التانية للغرفة</button>)}
      {audio.deviceOn && <button type="button" className="pp-stop" onClick={audio.stopDevice}>⏹ وقّف نقل أغاني البرامج</button>}
      {allowShare && <button type="button" className="pp-sec" disabled={!ready || audio.startingShare}
        onClick={() => audio.share().catch((e) => { if (e?.name !== 'NotAllowedError') showToast(e?.message || 'مقدرناش نبث الموسيقى') })}>مشاركة صوت تبويب أو جهاز الكمبيوتر</button>}
      {audio.startingShare && <small role="status">جاري تجهيز الأغاني…</small>}
      {!ready && <small className="pp-hint">اقعد على مايك واتأكد إن الصوت متصل عشان تشغّل أغاني.</small>}
    </div>
  )
}

// 📣 شريط الأغنية في الغرفة: الكل بيشوف إيه اللي شغّال ومين مشغّله
export function RoomSongBar({ audio, me, nameOf, onOpen }) {
  const p = audio.player
  let song = null
  if (p) song = { mine: true, title: p.title, paused: p.paused, by: 'انت بتشغّل', extra: p.queue.length > 1 ? ` · ${p.pos + 1} من ${p.queue.length}` : '' }
  else if (audio.autoMusic) song = { mine: true, title: 'أغنية من تطبيق تاني', by: 'بتتنقل للغرفة من المايك (التطبيق ده مابيسمحش بسحب الصوت)', auto: true }
  else {
    const remote = [...audio.roomSongs.values()].find((s) => s.uid !== me)
    if (remote) {
      const who = nameOf?.(remote.uid) || remote.name || 'حد'
      song = { title: remote.device ? 'أغنية من تطبيق تاني' : remote.title || 'أغنية', paused: remote.paused, by: `${who} بيشغّل` }
    } else if (audio.deviceOn) return null
  }
  if (!song) return null
  return (
    <div className={`pp-bar${song.paused ? '' : ' on'}`} role="status">
      <button type="button" className="pp-bar-main" onClick={onOpen} aria-label="مشغّل الأغاني">
        <span className="pp-cover" aria-hidden="true">{song.auto ? '📱' : '🎵'}</span>
        <span className="pp-t"><b>{song.title}</b><small>{song.by}{song.extra || ''}</small></span>
        {!song.paused && <span className="v-eq" aria-hidden="true"><i /><i /><i /><i /></span>}
      </button>
      {song.mine && p && <>
        <button type="button" className="pp-mini" aria-label={p.paused ? 'تشغيل' : 'إيقاف مؤقت'} onClick={() => audio.toggleFilePause().catch(() => {})}>{p.paused ? '▶' : '⏸'}</button>
        {p.queue.length > 1 && <button type="button" className="pp-mini" aria-label="الأغنية التالية" onClick={() => audio.next().catch(() => {})}>⏭</button>}
      </>}
    </div>
  )
}
