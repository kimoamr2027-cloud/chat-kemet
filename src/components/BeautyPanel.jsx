// 💄 لوحة التجميل والمؤثرات في اللايف: تجميل، ملامح، ميكب، مؤثرات، خلفية، قوالب
// (الفلاتر نفسها بتظهر تحتها في الصف المعتاد)
import { useState } from 'react'
import { BEAUTY_KEYS, BEAUTY_DEFAULT, BEAUTY_MEN, BEAUTY_OFF, savedPresets, savePreset, SHAPE_KEYS, MAKEUP_KEYS, LIP_COLORS, SHADOW_COLORS, IRIS_COLORS, LOOKS, FUNNY, BG_MODES, FX_DEFAULT } from '../beauty/looks.js'
import { STICKERS, WEATHER, FRAMES } from '../beauty/overlay.js'
import { VOICES } from '../beauty/voice.js'

const TABS = [['beauty', '💄 تجميل'], ['shape', '🙂 الملامح'], ['makeup', '💋 ميكب'], ['fx', '🎭 مؤثرات'], ['bg', '🌄 الخلفية'], ['voice', '🎙 الصوت والكاميرا'], ['presets', '⭐ قوالبي']]

function Sliders({ keys, val, set }) {
  return keys.map(([k, name]) => (
    <label key={k} className="bp-row">
      <span>{name}</span>
      <input type="range" min="0" max="100" value={val[k] || 0} onChange={(e) => set(k, Number(e.target.value))} />
      <b>{val[k] || 0}</b>
    </label>
  ))
}
function Chips({ list, value, onPick }) {
  return (
    <div className="bp-chips">
      {list.map(([id, e, name]) => <button key={id || 'none'} type="button" aria-pressed={value === id} className={value === id ? 'on' : ''} onClick={() => onPick(id)}><i>{e}</i>{name}</button>)}
    </div>
  )
}

export default function BeautyPanel({ beauty, setBeauty, fx, setFx, onBgImage, filter, strength, power, autoCycle, setAutoCycle, onLoad, fxError, score, voice, setVoice, onVote, cam, zoom, setZoom, torch, setTorch }) {
  const [tab, setTab] = useState('beauty')
  const [presets, setPresets] = useState(savedPresets)
  const set = (k, v) => setBeauty({ ...beauty, [k]: v })
  const setF = (k, v) => setFx({ ...fx, [k]: v })
  return (
    <div className="bp" role="dialog" aria-label="التجميل والمؤثرات">
      <div className="bp-tabs" role="tablist">
        {TABS.map(([k, name]) => <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{name}</button>)}
        <button type="button" aria-pressed={autoCycle} className={autoCycle ? 'on' : ''} onClick={() => setAutoCycle(!autoCycle)}>🔁 فلتر تلقائي</button>
        {power > 0 && <span className="bp-power" title="الموبايل تقيل، خففنا الجودة شوية علشان اللايف مايقطّعش">🔋 موفّر</span>}
      </div>
      {fxError && <p className="bp-note bp-warn">⚠️ المؤثرات دي مش شغالة على الموبايل ده (أو النت قطع وهي بتتحمّل). التجميل والفلاتر شغالين عادي.</p>}
      {tab === 'beauty' && (
        <div className="bp-body">
          <Sliders keys={BEAUTY_KEYS} val={beauty} set={set} />
          <label className="bp-check"><input type="checkbox" checked={!!beauty.light} onChange={(e) => set('light', e.target.checked ? 1 : 0)} /> 💡 إضاءة ذكية (بتنوّر الوش لو المكان ضلمة)</label>
          <div className="bp-quick">
            <button type="button" onClick={() => setBeauty({ ...BEAUTY_DEFAULT })}>✨ طبيعي</button>
            <button type="button" onClick={() => { setBeauty({ ...BEAUTY_MEN }); setFx({ ...fx, lip: 0, blush: 0, liner: 0, shadow: 0, brow: 0, iris: 0, highlight: 0, jaw: Math.max(fx.jaw, 20) }) }}>🧔 رجالي</button>
            <button type="button" onClick={() => setBeauty({ ...BEAUTY_OFF })}>⭕ من غير تجميل</button>
          </div>
        </div>
      )}
      {tab === 'shape' && (
        <div className="bp-body">
          <Sliders keys={SHAPE_KEYS} val={fx} set={setF} />
          <p className="bp-note">بيتعرف على الوش على الموبايل نفسه، ومفيش صورة بتطلع برّه. أول مرة بياخد ثواني يتحمّل.</p>
        </div>
      )}
      {tab === 'makeup' && (
        <div className="bp-body">
          <b className="bp-h">لوك جاهز</b>
          <Chips list={LOOKS.map(([id, e, n]) => [id, e, n])} value="" onPick={(id) => { const l = LOOKS.find((x) => x[0] === id); if (l) setFx({ ...fx, ...l[3] }) }} />
          <Sliders keys={MAKEUP_KEYS} val={fx} set={setF} />
          <b className="bp-h">لون العدسات</b>
          <div className="bp-colors">{IRIS_COLORS.map(([id, color, name]) => <button key={id} type="button" aria-label={`عدسات ${name}`} aria-pressed={fx.irisC === id} className={fx.irisC === id ? 'on' : ''} style={{ background: color }} onClick={() => setF('irisC', id)} />)}</div>
          <b className="bp-h">لون الروج</b>
          <div className="bp-colors">{LIP_COLORS.map(([id, c, n]) => <button key={id} type="button" aria-label={n} aria-pressed={fx.lipC === id} className={fx.lipC === id ? 'on' : ''} style={{ background: c }} onClick={() => setF('lipC', id)} />)}</div>
          <b className="bp-h">لون ظل العين</b>
          <div className="bp-colors">{SHADOW_COLORS.map(([id, c, n]) => <button key={id} type="button" aria-label={n} aria-pressed={fx.shadowC === id} className={fx.shadowC === id ? 'on' : ''} style={{ background: c }} onClick={() => setF('shadowC', id)} />)}</div>
        </div>
      )}
      {tab === 'fx' && (
        <div className="bp-body">
          <b className="bp-h">على الوش</b>
          <Chips list={[['', '⭕', 'من غير'], ...STICKERS]} value={fx.sticker} onPick={(id) => setF('sticker', id)} />
          <label className="bp-check"><input type="checkbox" checked={!!fx.triggers} onChange={(e) => setF('triggers', e.target.checked)} /> 😮 مؤثرات بحركة الوش (افتح بوقك ← قلوب، ارمش ← نجوم، ابتسم ← ورد، بوسة ← قلب كبير)</label>
          <label className="bp-check"><input type="checkbox" checked={!!fx.hands} onChange={(e) => setF('hands', e.target.checked)} /> ✋ مؤثرات بالإيد (إيد مفتوحة ← علم، 🤟 ← قلوب، ✌️ ← نجوم، 👍 ← عملات)</label>
          <b className="bp-h">الجو</b>
          <Chips list={WEATHER} value={fx.weather} onPick={(id) => setF('weather', id)} />
          <b className="bp-h">إطار</b>
          <Chips list={FRAMES} value={fx.frame} onPick={(id) => setF('frame', id)} />
          <b className="bp-h">تشويه للضحك</b>
          <Chips list={FUNNY} value={fx.funny} onPick={(id) => setF('funny', id)} />
          <label className="bp-check"><input type="checkbox" checked={!!fx.game} onChange={(e) => setF('game', e.target.checked)} /> 🎮 لعبة: امسك النجوم بمناخيرك واهرب من القنابل {fx.game ? `· ⭐ ${score}` : ''}</label>
          <label className="bp-check"><input type="checkbox" checked={fx.giftFx !== false} onChange={(e) => setF('giftFx', e.target.checked)} /> 🎁 الهدايا تظهر على وشّي (كل ما الهدية أغلى المؤثر أكبر)</label>
          <button type="button" className="bp-reset" disabled={!onVote} onClick={onVote}>🗳 خلّي المتفرجين يختاروا الفلتر (20 ثانية)</button>
          <button type="button" className="bp-reset" onClick={() => setFx({ ...fx, sticker: '', triggers: false, hands: false, weather: '', frame: '', funny: '', game: false })}>⭕ اقفل كل المؤثرات</button>
        </div>
      )}
      {tab === 'bg' && (
        <div className="bp-body">
          <Chips list={BG_MODES} value={fx.bg} onPick={(id) => { if (id === 'image') document.getElementById('bp-bg-file')?.click(); else setF('bg', id) }} />
          <input id="bp-bg-file" type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) onBgImage(f).then(() => setF('bg', 'image')).catch(() => {}); e.target.value = '' }} />
          <p className="bp-note">بيفصل الشخص عن الخلفية على الموبايل نفسه. الصورة اللي بتختارها مابتترفعش في أي حتة.</p>
        </div>
      )}
      {tab === 'voice' && (
        <div className="bp-body">
          <b className="bp-h">مؤثرات الصوت</b>
          <Chips list={VOICES} value={voice} onPick={setVoice} />
          <p className="bp-note">الصوت بيتعدّل على الموبايل نفسه قبل ما يتبث، ومفيش تسجيل. استخدم سماعة علشان الإيكو مايرجعش.</p>
          <b className="bp-h">الكاميرا</b>
          {cam?.zoom ? (
            <label className="bp-row"><span>🔍 زووم</span>
              <input type="range" min={cam.zoom.min} max={cam.zoom.max} step={cam.zoom.step || 0.1} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} />
              <b>{Number(zoom).toFixed(1)}×</b></label>
          ) : <p className="bp-note">🔍 الزووم مش متاح في الكاميرا دي.</p>}
          {cam?.torch ? <button type="button" className={`bp-reset${torch ? ' on' : ''}`} aria-pressed={torch} onClick={() => setTorch(!torch)}>🔦 {torch ? 'اقفل الفلاش' : 'شغّل الفلاش'}</button>
            : <p className="bp-note">🔦 الفلاش بيشتغل مع الكاميرا الخلفية بس (لو الموبايل بيدعمه).</p>}
        </div>
      )}
      {tab === 'presets' && (
        <div className="bp-body">
          {[0, 1, 2].map((i) => {
            const p = presets[i]
            return (
              <div key={i} className="bp-preset">
                <b>قالب {i + 1}</b>
                <small>{p ? `فلتر: ${p.filter} · تنعيم ${p.beauty?.smooth ?? 0}` : 'فاضي'}</small>
                <button type="button" disabled={!p} onClick={() => onLoad(p)}>استخدمه</button>
                <button type="button" onClick={() => { const { bg, game, ...keep } = fx; void bg; void game; const d = { beauty, filter, strength, fx: keep }; savePreset(i, d); setPresets(savedPresets()) }}>احفظ الحالي</button>
              </div>
            )
          })}
          <button type="button" className="bp-reset" onClick={() => setFx({ ...FX_DEFAULT })}>⭕ رجّع الملامح والميكب والمؤثرات للأصل</button>
          <p className="bp-note">إعداداتك بتتحفظ على الموبايل وبترجع لوحدها في كل لايف.</p>
        </div>
      )}
    </div>
  )
}
