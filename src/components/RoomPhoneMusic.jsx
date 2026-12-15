// 🎵 أغاني من موبايلك — طريقتين لأي عضو قاعد على كرسي:
// ١) وضع الموسيقى: المايك من غير إلغاء صدى/كتم ضوضاء وبجودة موسيقى، فاللي شغال على سماعة الموبايل (ساوند كلاود، يوتيوب…) يوصل للغرفة
// ٢) بث أغنية من ملفات الموبايل: الأغنية بتتبث ديجيتال مع صوتك (أحسن جودة)
// ⚠️ نسخة معاينة للشكل بس — لسه مش متوصلة بالصوت
import { useRef, useState } from 'react'
import { Sheet } from './ui.jsx'
import './room-phone-music.css'

export function PhoneMusicSheet({ musicMode, setMusicMode, onClose }) {
  const pick = useRef(null)
  const [song, setSong] = useState(null) // { title, paused }
  const [vol, setVol] = useState(0.7)
  return (
    <Sheet className="v-pm-sheet" onClose={onClose}>
      <span className="grabber" aria-hidden="true" />
      <h2 className="sheet-title">🎵 أغاني من موبايلك</h2>
      <p className="sheet-sub">الأعضاء يسمعوا الأغنية وصوتك مع بعض</p>

      <section className={`v-pm-card ${musicMode ? 'on' : ''}`}>
        <div className="v-pm-head">
          <span className="v-pm-ic" aria-hidden="true">🎧</span>
          <span className="v-pm-t"><b>وضع الموسيقى</b><small>شغّل من أي تطبيق: ساوند كلاود، يوتيوب، أنغامي…</small></span>
          <button type="button" role="switch" aria-checked={musicMode} aria-label="وضع الموسيقى" className={`v-pm-switch ${musicMode ? 'on' : ''}`} onClick={() => setMusicMode(!musicMode)}><i /></button>
        </div>
        <ol className="v-pm-steps">
          <li>فعّل <b>وضع الموسيقى</b> وخلي المايك مفتوح</li>
          <li>افتح التطبيق وشغّل الأغنية على <b>سماعة الموبايل</b></li>
          <li>ارجع للغرفة — الأغنية بتوصل للكل وانت بتتكلم</li>
        </ol>
        <small className="v-pm-note">💡 علّي صوت الموبايل، ومن غير سماعة أذن</small>
      </section>

      <section className="v-pm-card">
        <div className="v-pm-head">
          <span className="v-pm-ic" aria-hidden="true">📁</span>
          <span className="v-pm-t"><b>بث أغنية من ملفات موبايلك</b><small>أعلى جودة — الأغنية بتتبث مباشرة مش من السماعة</small></span>
        </div>
        {song ? (
          <div className="v-pm-now">
            <span className="v-pm-eq big" aria-hidden="true"><i /><i /><i /><i /></span>
            <span className="v-pm-song"><b>{song.title}</b><small>{song.paused ? 'واقفة مؤقتًا' : 'بتتبث للغرفة دلوقتي'}</small></span>
            <button type="button" className="v-sbtn" aria-label={song.paused ? 'كمّل' : 'وقّف مؤقتًا'} onClick={() => setSong({ ...song, paused: !song.paused })}>{song.paused ? '▶️' : '⏸'}</button>
            <button type="button" className="v-sbtn" aria-label="وقّف البث" onClick={() => setSong(null)}>⏹</button>
            <label className="v-sound-level v-pm-vol"><span>صوت الأغنية</span><input type="range" min="0" max="1" step="0.05" value={vol} onChange={(e) => setVol(Number(e.target.value))} /></label>
          </div>
        ) : (
          <button type="button" className="pill-btn pill-gold v-pm-pick" onClick={() => pick.current?.click()}>اختار أغنية من موبايلك</button>
        )}
        <input ref={pick} type="file" accept="audio/*,.mp3,.m4a,.aac,.ogg,.wav,.opus" hidden
          onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) setSong({ title: f.name.replace(/\.[^.]+$/, ''), paused: false }) }} />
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
