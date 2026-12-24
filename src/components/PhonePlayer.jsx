// 🎶 صوت موبايلك في الغرفة: أغاني أي تطبيق + مكتبة أغاني الموبايل
// الأغنية بتتخلط جوه صوت الغرفة نفسه (مش من السماعة للمايك)، ومنع الصدى في المايك شغّال دايمًا
import { useEffect, useMemo, useRef, useState } from 'react'
import { Sheet } from './ui.jsx'
import { onNative, nativeCapture, nativeCaptureReady, nativeHeadphones, nativeMediaKey, nativeMediaKeyReady, nativeSongs, nativeSongsReady, nativeSongUrl } from '../native.js'
import { supportsRoomAudioFile } from '../voiceRoomAudio.js'
import { favSongs, recentSongs, toggleFav } from '../songPrefs.js'
import './phone-player.css'

const mmss = (s) => {
  const t = Math.max(0, Math.floor(Number(s) || 0))
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`
}
const ar = (n) => String(n)
const AUDIO_ACCEPT = 'audio/*,.mp3,.wav,.m4a,.aac,.ogg,.opus,.flac'
const fromFiles = (files) => Array.from(files || []).map((file) => ({ file, title: file.name.replace(/\.[^.]+$/, '') }))
const fromNative = (songs) => songs.map((s) => ({ id: s.id, src: nativeSongUrl(s.id), title: s.title, artist: s.artist, dur: s.dur }))

// زرار التشغيل لما المتصفح يطلب لمسة كمان
function useStarter(showToast) {
  const [pending, setPending] = useState(null)
  const run = (fn) => {
    setPending(null)
    return Promise.resolve().then(fn).catch((error) => {
      if (error?.name === 'NotAllowedError') { setPending(() => fn); showToast('دوس «ابدأ» علشان الأغاني تشتغل') }
      else showToast(error?.message || 'مقدرناش نشغّل الأغاني')
    })
  }
  return { pending, run }
}

// 📶 مستوى الصوت اللي رايح للغرفة (بيتحدّث كل شوية طول ما الكارت مفتوح)
function useLevel(audio, on) {
  const [lv, setLv] = useState(0)
  const fn = useRef(audio.musicLevel)
  fn.current = audio.musicLevel
  useEffect(() => {
    if (!on) { setLv(0); return undefined }
    const t = setInterval(() => setLv(fn.current?.() || 0), 150)
    return () => clearInterval(t)
  }, [on])
  return lv
}

function Eq({ level }) {
  const h = [0.55, 1, 0.7, 0.85].map((k) => Math.max(3, Math.round(16 * Math.min(1, level * k * 1.6))))
  return <span className="pm-eq" aria-hidden="true">{h.map((x, i) => <i key={i} style={{ height: x }} />)}</span>
}

function Switch({ on, label, onChange, disabled }) {
  return <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} className={`pm-sw${on ? ' on' : ''}`} onClick={() => onChange(!on)} />
}

// 🎚 صوت الأغنية للغرفة ٠٪ → ٢٠٠٪
export function SongVolume({ audio, label = 'صوت الأغنية للغرفة' }) {
  const pct = Math.round(audio.fileVolume * 100)
  return (
    <label className="pm-lv"><span>{label}</span>
      <input type="range" min="0" max="2" step="0.05" value={audio.fileVolume} aria-label={label} onChange={(e) => audio.setFileVolume(Number(e.target.value))} />
      <b className={pct > 100 ? 'up' : undefined}>{ar(pct)}٪</b>
    </label>
  )
}

// 📚 أغاني موبايلك: دوّر، عشوائي/تكرار/المفضلة، «دلوقتي والجاي»، وكل الأغاني
export function PhoneLibrarySheet({ audio, onClose, showToast }) {
  const [songs, setSongs] = useState(null)
  const [error, setError] = useState('')
  const [q, setQ] = useState('')
  const [onlyFav, setOnlyFav] = useState(false)
  const [fav, setFav] = useState(favSongs)
  const { pending, run } = useStarter(showToast)
  const loaded = useRef(false)
  if (!loaded.current) {
    loaded.current = true
    nativeSongs().then(setSongs).catch((e) => setError(e?.message || 'مقدرناش نجيب أغاني الموبايل'))
  }
  const shown = useMemo(() => {
    const term = q.trim().toLowerCase()
    return (songs || []).filter((s) => (!onlyFav || fav.has(s.id)) && (!term || s.title.toLowerCase().includes(term) || s.artist.toLowerCase().includes(term)))
  }, [songs, q, onlyFav, fav])
  const p = audio.player
  const modes = p ? { shuffle: p.shuffle, repeat: p.repeat } : audio.modes
  const upNext = p ? p.order.slice(p.pos, p.pos + 6).map((i, k) => ({ i, k, s: p.queue[i] })).filter((x) => x.s) : []
  const playOne = (s) => run(() => audio.playSongs(fromNative([s]))).then(() => {})
  const addOne = (s) => run(() => audio.addSongs(fromNative([s]))).then(() => showToast(p ? `اتضافت «${s.title}»` : '🎵 الأغنية شغّالة للغرفة'))
  const playAll = () => { if (shown.length) run(() => audio.playSongs(fromNative(shown.slice(0, 400)))) }
  const repeatLabel = modes.repeat === 'one' ? 'تكرار الأغنية' : modes.repeat === 'all' ? 'تكرار' : 'تكرار'
  return (
    <Sheet className="pm-lib" onClose={onClose}>
      <span className="grabber" aria-hidden="true" />
      <div className="pm-hd"><h2 className="sheet-title">📂 أغاني موبايلك</h2><button type="button" className="pm-back" onClick={onClose}>رجوع</button></div>
      {error ? <div className="pm-empty" role="status">{error}</div> : songs === null ? <div className="pm-empty" role="status">بنجيب أغانيك…</div> : (
        <>
          <input className="pm-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="🔍 دوّر" aria-label="دوّر على أغنية" />
          <div className="pm-tools">
            <button type="button" className={modes.shuffle ? 'on' : undefined} aria-pressed={modes.shuffle} onClick={audio.toggleShuffle}>🔀 عشوائي</button>
            <button type="button" className={modes.repeat !== 'off' ? 'on' : undefined} aria-pressed={modes.repeat !== 'off'} onClick={audio.cycleRepeat}>{modes.repeat === 'one' ? '🔂' : '🔁'} {repeatLabel}</button>
            <button type="button" className={onlyFav ? 'on' : undefined} aria-pressed={onlyFav} onClick={() => setOnlyFav(!onlyFav)}>⭐ المفضلة</button>
          </div>
          {pending && <button type="button" className="pm-go" onClick={() => run(pending)}>▶️ ابدأ</button>}
          {upNext.length > 0 && <>
            <div className="pm-q">▶ دلوقتي والجاي</div>
            <ul className="pm-list">
              {upNext.map(({ i, k, s }) => (
                <li key={`${i}-${k}`} className={`pm-song${k === 0 ? ' on' : ''}`}>
                  <button type="button" className="pm-song-main" onClick={() => run(() => (k === 0 ? audio.toggleFilePause() : audio.playAt(i)))}>
                    <span className="pm-cv" aria-hidden="true">{k === 0 ? '🎶' : '🎵'}</span>
                    <span className="pm-t"><b>{s.title}</b><small>{s.artist}</small></span>
                  </button>
                  <span className="pm-pl" aria-hidden="true">{k === 0 ? (p.paused ? '▶' : '⏸') : ar(k + 1)}</span>
                </li>
              ))}
            </ul>
          </>}
          <div className="pm-q">{onlyFav ? '⭐ المفضلة' : 'كل الأغاني'} ({ar(shown.length)})</div>
          {shown.length === 0 ? <div className="pm-empty">{onlyFav ? 'دوس ☆ جنب أي أغنية علشان تبقى في المفضلة' : songs.length ? 'مفيش أغاني بالاسم ده' : 'مفيش أغاني متحمّلة على موبايلك'}</div> : (
            <ul className="pm-list">
              {shown.slice(0, 400).map((s) => (
                <li key={s.id} className="pm-song">
                  <button type="button" className="pm-song-main" onClick={() => playOne(s)}>
                    <span className="pm-cv" aria-hidden="true">🎵</span>
                    <span className="pm-t"><b>{s.title}</b><small>{[s.artist, s.dur ? mmss(s.dur) : ''].filter(Boolean).join(' · ')}</small></span>
                  </button>
                  <button type="button" className={`pm-star${fav.has(s.id) ? ' on' : ''}`} aria-pressed={fav.has(s.id)} aria-label="المفضلة" onClick={() => setFav(new Set(toggleFav(s.id)))}>{fav.has(s.id) ? '★' : '☆'}</button>
                  <button type="button" className="pm-pl" aria-label={p ? 'ضيفها للقايمة' : 'شغّلها'} onClick={() => addOne(s)}>{p ? '＋' : '▶'}</button>
                </li>
              ))}
            </ul>
          )}
          <button type="button" className="pm-go pm-all" disabled={!shown.length} onClick={playAll}>▶ شغّل الكل</button>
        </>
      )}
    </Sheet>
  )
}

// 🎵 كارت «انقل صوت موبايلك» جوه إعدادات الصوت
export function PhonePlayerPanel({ audio, canManage, ready, showToast, openLibrary, allowShare = false, mm = null }) {
  const pick = useRef(null)
  const { pending, run } = useStarter(showToast)
  const p = audio.player
  const native = nativeSongsReady()
  const capture = nativeCaptureReady()
  const filesOk = supportsRoomAudioFile()
  const on = !!(p || audio.deviceOn)
  const level = useLevel(audio, on)
  const music = !!mm?.on // 🎤 وضع الموسيقى: المايك بيلقط الأغنية من سماعة الموبايل (من غير أي رسالة من أندرويد)
  const [recent, setRecent] = useState(recentSongs)
  const [phones, setPhones] = useState(nativeHeadphones)
  useEffect(() => { setRecent(recentSongs()) }, [p?.title])
  useEffect(() => {
    const t = setInterval(() => setPhones(nativeHeadphones()), 3000)
    return () => clearInterval(t)
  }, [])
  const toast = useRef(showToast)
  toast.current = showToast
  useEffect(() => onNative(({ action, state }) => {
    if (action !== 'capture') return
    if (state === 'error') toast.current('مقدرناش ننقل صوت الموبايل · جرّب تاني')
    else if (state === 'unsupported') toast.current('نقل صوت الموبايل محتاج أندرويد 10 أو أحدث')
  }), [])

  if (!canManage) return audio.remoteSharing ? <div className="pm-box"><div className="pm-row"><span>🎵 فيه أغاني شغّالة في الغرفة</span><Eq level={0.5} /></div></div> : null
  if (!native && !filesOk && !capture && !allowShare) return null

  const toggleMusic = (want) => {
    if (want && !ready) { showToast('اقعد على مايك واتأكد إن الصوت متصل الأول'); return }
    mm.set(want).then(() => showToast(want ? '🎵 وضع الموسيقى اشتغل · شغّل الأغنية وخلي المايك مفتوح' : 'رجعنا لوضع الكلام'), (e) => showToast(e?.message || 'حصلت مشكلة، جرب تاني'))
  }
  const toggle = (want) => {
    if (!want) { audio.stopPlayer(); audio.stopDevice(); return }
    if (!ready) { showToast('اقعد على مايك واتأكد إن الصوت متصل الأول'); return }
    if (capture) nativeCapture(true)
    else if (native) openLibrary()
    else if (filesOk) pick.current?.click()
  }
  const key = (k) => {
    if (p) run(k === 'prev' ? audio.prev : k === 'next' ? () => audio.next() : audio.toggleFilePause)
    else nativeMediaKey(k)
  }
  const keysOk = !!p || ((audio.deviceOn || music) && nativeMediaKeyReady())
  const now = p
    ? { title: p.title, sub: p.loading ? 'بتحمّل…' : [p.artist, p.paused ? 'واقفة' : 'من أغانيك'].filter(Boolean).join(' · ') }
    : audio.autoMusic
      ? { title: 'التطبيق ده مابيسمحش بنقل صوته', sub: 'شغّلها من «أغاني موبايلك» تحت', warn: true }
      : { title: level > 0.02 ? 'أغنية من تطبيق تاني' : 'شغّل أي أغنية على موبايلك', sub: level > 0.02 ? 'بتتنقل للغرفة دلوقتي' : 'وهي هتتنقل للغرفة لوحدها' }

  return (
    <div className={`pm-box${on || music ? ' on' : ''}`}>
      {mm && <>
        <div className="pm-row pm-main">
          <span>🎵 وضع الموسيقى</span>
          <Switch on={music} label="وضع الموسيقى" onChange={toggleMusic} />
        </div>
        {!music && <small className="pm-hint">شغّله وشغّل الأغنية من أي برنامج على سماعة الموبايل</small>}
        {music && <>
          <small className="pm-hint">{audio.musicAuto ? '🎶 لقينا أغنية شغالة · خلي المايك مفتوح وسماعة الموبايل شغالة' : 'شغّل الأغنية على سماعة الموبايل وخلي المايك مفتوح'}</small>
          <div className="pm-lv"><span>صوت الأغنية في الغرفة</span>
            <div className="pm-lvls" role="radiogroup" aria-label="صوت الأغنية في الغرفة">
              {[['low', 'واطي'], ['mid', 'متوسط'], ['high', 'عالي']].map(([k, t]) => (
                <button key={k} type="button" role="radio" aria-checked={mm.level === k} className={mm.level === k ? 'on' : undefined} onClick={() => mm.setLevel(k)}>{t}</button>
              ))}
            </div>
          </div>
          {!p && !audio.deviceOn && keysOk && (
            <div className="pm-ctr">
              <button type="button" className="pm-b" aria-label="الأغنية السابقة" onClick={() => nativeMediaKey('prev')}>⏮</button>
              <button type="button" className="pm-b pm-p" aria-label="تشغيل أو إيقاف" onClick={() => nativeMediaKey('toggle')}>⏯</button>
              <button type="button" className="pm-b" aria-label="الأغنية التالية" onClick={() => nativeMediaKey('next')}>⏭</button>
            </div>
          )}
        </>}
      </>}
      {(!mm || on) && (
        <div className="pm-row pm-main">
          <span>{p ? '🎶 أغاني موبايلك' : '📱 انقل صوت موبايلك'}</span>
          {on && <Eq level={level} />}
          <Switch on={on} label="انقل صوت موبايلك" disabled={audio.startingShare} onChange={toggle} />
        </div>
      )}
      {on && <>
        <div className="pm-now">
          <span className="pm-cv" aria-hidden="true">{now.warn ? '📱' : '🎶'}</span>
          <span className="pm-t"><b className={now.warn ? 'warn' : undefined}>{now.title}</b><small>{now.sub}</small></span>
        </div>
        {p && p.dur > 0 && <input className="pm-seek" type="range" min="0" max={Math.max(1, p.dur)} step="1" value={Math.min(p.time, p.dur)} aria-label="مكان الأغنية" onChange={(e) => audio.seek(Number(e.target.value))} />}
        <SongVolume audio={audio} />
        {keysOk && (
          <div className="pm-ctr">
            <button type="button" className="pm-b" aria-label="الأغنية السابقة" onClick={() => key('prev')}>⏮</button>
            <button type="button" className="pm-b pm-p" aria-label={p?.paused ? 'تشغيل' : 'إيقاف مؤقت'} onClick={() => key('toggle')}>{p ? (p.paused ? '▶' : '⏸') : '⏯'}</button>
            <button type="button" className="pm-b" aria-label="الأغنية التالية" onClick={() => key('next')}>⏭</button>
          </div>
        )}
      </>}
      {pending && <button type="button" className="pm-go" onClick={() => run(pending)}>▶️ ابدأ</button>}
      {native && recent.length > 0 && <>
        <div className="pm-q">🕘 آخر ما اشتغل</div>
        <div className="pm-rec">
          {recent.slice(0, 8).map((s) => (
            <button type="button" key={s.id} className="pm-rc" disabled={!ready} onClick={() => run(() => audio.playSongs(fromNative([s])))}>
              <span className="pm-cv" aria-hidden="true">🎵</span><b>{s.title}</b><small>{s.artist}</small>
            </button>
          ))}
        </div>
      </>}
      {native
        ? <button type="button" className="pm-row pm-link" disabled={!ready} onClick={() => openLibrary()}><span>📂 {recent.length ? 'كل الأغاني' : 'أغاني موبايلك'}</span><em>›</em></button>
        : filesOk && <button type="button" className="pm-row pm-link" disabled={!ready} onClick={() => pick.current?.click()}><span>📂 اختار أغاني من موبايلك</span><em>›</em></button>}
      <input ref={pick} type="file" accept={AUDIO_ACCEPT} multiple hidden
        onChange={(e) => { const items = fromFiles(e.target.files); e.target.value = ''; if (items.length) run(() => (p ? audio.addSongs(items) : audio.playSongs(items))) }} />
      {music
        ? <div className="pm-row pm-echo"><span>🛡️ منع الصدى</span><b className="off">مقفول في وضع الموسيقى</b></div>
        : <div className="pm-row pm-echo"><span>🛡️ منع الصدى</span><b>● شغّال</b></div>}
      {phones === true && !music && <div className="pm-hp">🎧 سماعة متوصلة · أحسن حاجة ضد الصدى</div>}
      {music && phones !== true && <div className="pm-hp">🎧 من غير سماعة: صوتك بيتقفل للغرفة وأي حد بيتكلم، علشان مايرجعلوش صدى · السماعة أحسن</div>}
      <div className="pm-row pm-echo"><span>🔇 وطّي الأغنية لما حد يتكلم</span><Switch on={audio.duckOn} label="وطّي الأغنية لما حد يتكلم" onChange={audio.setDuckOn} /></div>
      {p && <button type="button" className="pm-stop" onClick={audio.stopPlayer}>⏹ وقّف أغاني المكتبة</button>}
      {/* 📱 نقل الصوت من جوه الموبايل (بإذن أندرويد) اتشال من الشاشة: كل حاجة بتشتغل لوحدها من المايك من غير أذونات */}
      {allowShare && !on && <button type="button" className="pm-sec" disabled={!ready || audio.startingShare}
        onClick={() => audio.share().catch((e) => { if (e?.name !== 'NotAllowedError') showToast(e?.message || 'مقدرناش نبث الموسيقى') })}>مشاركة صوت تبويب أو جهاز الكمبيوتر</button>}
      {!ready && <small className="pm-hint">اقعد على مايك واتأكد إن الصوت متصل عشان تنقل صوت موبايلك.</small>}
    </div>
  )
}

// 📣 شريط صغير في الغرفة: الأغنية اللي شغّالة + 🔉 ⏸ ⏭
export function RoomSongBar({ audio, me, nameOf, onOpen }) {
  const p = audio.player
  const [vol, setVol] = useState(false)
  const [heard, setHeard] = useState(false)
  const lvl = useRef(audio.musicLevel)
  lvl.current = audio.musicLevel
  // أغاني البرامج التانية: الشريط يظهر بس لما فيه صوت فعلًا
  useEffect(() => {
    if (!audio.deviceOn || p) { setHeard(false); return undefined }
    let last = 0
    const t = setInterval(() => {
      const now = Date.now()
      if ((lvl.current?.() || 0) > 0.02) last = now
      setHeard(now - last < 5000)
    }, 500)
    return () => clearInterval(t)
  }, [audio.deviceOn, !!p]) // eslint-disable-line react-hooks/exhaustive-deps

  let song = null
  if (p) song = { mine: true, title: [p.title, p.artist].filter(Boolean).join(' · '), paused: p.paused }
  else if (audio.deviceOn && heard) song = { mine: true, device: true, title: 'صوت موبايلك بيتنقل للغرفة' }
  else if (!audio.deviceOn) {
    const remote = [...audio.roomSongs.values()].find((s) => s.uid !== me)
    if (remote) {
      const who = nameOf?.(remote.uid) || remote.name || 'حد'
      song = { title: remote.device ? `${who} بيشغّل أغنية` : `${remote.title || 'أغنية'} · ${who}`, paused: remote.paused }
    }
  }
  if (!song) return null
  const key = (k) => {
    if (p) (k === 'next' ? audio.next() : audio.toggleFilePause()).catch(() => {})
    else nativeMediaKey(k)
  }
  return (
    <div className={`pm-bar${song.paused ? '' : ' on'}`} role="status">
      <button type="button" className="pm-bar-main" onClick={onOpen} aria-label="صوت موبايلك">
        <span className="pm-cv" aria-hidden="true">🎶</span>
        <b>{song.title}</b>
      </button>
      {song.mine && <>
        <button type="button" className={`pm-mb g${vol ? ' on' : ''}`} aria-label="صوت الأغنية للغرفة" aria-expanded={vol} onClick={() => setVol(!vol)}>🔉</button>
        {(p || nativeMediaKeyReady()) && <button type="button" className="pm-mb" aria-label={p?.paused ? 'تشغيل' : 'إيقاف مؤقت'} onClick={() => key('toggle')}>{p ? (p.paused ? '▶' : '⏸') : '⏯'}</button>}
        {(p ? p.queue.length > 1 : nativeMediaKeyReady()) && <button type="button" className="pm-mb" aria-label="الأغنية التالية" onClick={() => key('next')}>⏭</button>}
      </>}
      {vol && song.mine && <div className="pm-bar-vol"><SongVolume audio={audio} label="للغرفة" /></div>}
    </div>
  )
}
