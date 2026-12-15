// 🎵 أغاني من موبايلك — طريقتين لأي عضو قاعد على كرسي:
// ١) وضع الموسيقى: المايك من غير إلغاء صدى/كتم ضوضاء وبجودة موسيقى، فاللي شغال على سماعة الموبايل (ساوند كلاود، يوتيوب…) يوصل للغرفة
// ٢) بث أغنية من ملفات الموبايل: الأغنية بتتبث ديجيتال مع صوتك (أحسن جودة)
import { useRef, useState } from 'react'
import { Sheet } from './ui.jsx'
import { supportsRoomAudioFile } from '../voiceRoomAudio.js'
import './room-phone-music.css'

export function PhoneMusicSheet({ musicMode, setMusicMode, musicLevel, setMusicLevel, audio, ready, showToast, onClose }) {
  const pick = useRef(null)
  const [busy, setBusy] = useState(false)
  const canFile = supportsRoomAudioFile()
  const song = audio.fileShare
  const fail = (e) => showToast?.(e?.message || 'حصلت مشكلة، جرب تاني')
  const toggleMode = async () => {
    if (busy) return
    setBusy(true)
    try {
      await setMusicMode(!musicMode)
      showToast?.(!musicMode ? '🎵 وضع الموسيقى اشتغل — شغّل الأغنية على سماعة الموبايل' : 'رجعنا لوضع الكلام العادي')
    } catch (e) { fail(e) } finally { setBusy(false) }
  }
  const startFile = async (file) => {
    if (!ready) { showToast?.('اقعد على كرسي وافتح الاتصال الأول'); return }
    try { await audio.shareFile(file) } catch (e) { fail(e) }
  }
  return (
    <Sheet className="v-pm-sheet" onClose={onClose}>
      <span className="grabber" aria-hidden="true" />
      <h2 className="sheet-title">🎵 أغاني من موبايلك</h2>
      <p className="sheet-sub">الأعضاء يسمعوا الأغنية وصوتك مع بعض</p>

      <section className={`v-pm-card ${musicMode ? 'on' : ''}`}>
        <div className="v-pm-head">
          <span className="v-pm-ic" aria-hidden="true">🎧</span>
          <span className="v-pm-t"><b>وضع الموسيقى</b><small>شغّل من أي تطبيق: ساوند كلاود، يوتيوب، أنغامي…</small></span>
          <button type="button" role="switch" aria-checked={musicMode} aria-label="وضع الموسيقى" disabled={busy} className={`v-pm-switch ${musicMode ? 'on' : ''}`} onClick={toggleMode}><i /></button>
        </div>
        <ol className="v-pm-steps">
          <li>فعّل <b>وضع الموسيقى</b> وخلي المايك مفتوح</li>
          <li>افتح التطبيق وشغّل الأغنية على <b>سماعة الموبايل</b></li>
          <li>ارجع للغرفة — الأغنية بتوصل للكل وانت بتتكلم</li>
        </ol>
        <div className="v-pm-level" role="radiogroup" aria-label="صوت الأغنية في الغرفة">
          <span>صوت الأغنية في الغرفة</span>
          <div className="v-mic-modes-row">
            {[['low', 'واطي'], ['mid', 'متوسط'], ['high', 'عالي']].map(([level, label]) => (
              <button key={level} type="button" role="radio" aria-checked={musicLevel === level} className={`v-mic-mode${musicLevel === level ? ' on' : ''}`} onClick={() => setMusicLevel(level)}><b>{label}</b></button>
            ))}
          </div>
        </div>
        <small className="v-pm-note">💡 لو الأغنية لسه عالية على الناس: اختار «واطي» أو وطّي صوت الموبايل شوية</small>
      </section>

      <section className="v-pm-card">
        <div className="v-pm-head">
          <span className="v-pm-ic" aria-hidden="true">📁</span>
          <span className="v-pm-t"><b>بث أغنية من ملفات موبايلك</b><small>أعلى جودة — الأغنية بتتبث مباشرة مش من السماعة</small></span>
        </div>
        {!canFile ? (
          <small className="v-pm-note">المتصفح ده مش بيدعم بث الملفات — استخدم وضع الموسيقى</small>
        ) : song ? (
          <div className="v-pm-now">
            <span className="v-pm-eq big" aria-hidden="true"><i /><i /><i /><i /></span>
            <span className="v-pm-song"><b>{song.title.replace(/\.[^.]+$/, '')}</b><small>{song.paused ? 'واقفة مؤقتًا' : 'بتتبث للغرفة دلوقتي'}</small></span>
            <button type="button" className="v-sbtn" aria-label={song.paused ? 'كمّل' : 'وقّف مؤقتًا'} onClick={() => audio.toggleFilePause().catch(fail)}>{song.paused ? '▶️' : '⏸'}</button>
            <button type="button" className="v-sbtn" aria-label="وقّف البث" onClick={() => audio.stopShare()}>⏹</button>
            <label className="v-sound-level v-pm-vol"><span>صوت الأغنية</span><input type="range" min="0" max="1" step="0.05" value={audio.fileVolume} onChange={(e) => audio.setFileVolume(Number(e.target.value))} /></label>
          </div>
        ) : audio.sharing || audio.startingShare ? (
          <div className="v-pm-now">
            <span className="v-pm-song"><b>فيه بث شغال منك</b><small>وقّفه الأول علشان تختار أغنية</small></span>
            <button type="button" className="v-sbtn" aria-label="وقّف البث" onClick={() => audio.stopShare()}>⏹</button>
          </div>
        ) : (
          <>
            <button type="button" className="pill-btn pill-gold v-pm-pick" onClick={() => ready ? pick.current?.click() : showToast?.('اقعد على كرسي وافتح الاتصال الأول')}>اختار أغنية من موبايلك</button>
            {!ready && <small className="v-pm-note">لازم تكون قاعد على كرسي علشان تبث</small>}
          </>
        )}
        <input ref={pick} type="file" accept="audio/*,.mp3,.m4a,.aac,.ogg,.wav,.opus" hidden
          onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) startFile(f) }} />
      </section>
    </Sheet>
  )
}

// أيقونة موبايل عليه نوتة — بنفس لون أيقونات إعدادات الغرفة
export function PhoneMusicIcon() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="6" y="2.5" width="12" height="19" rx="2.6" />
      <path d="M10.5 18.5h3" />
      <path d="M13.6 6.6v6.2" />
      <path d="M13.6 6.6l2.2.8" />
      <circle cx="12" cy="13" r="1.7" fill="currentColor" stroke="none" />
    </svg>
  )
}
