// 💄 لوحة التجميل في اللايف: شرايط التجميل + القوالب المحفوظة + فلتر تلقائي
// (الفلاتر نفسها بتظهر تحتها في الصف المعتاد)
import { useState } from 'react'
import { BEAUTY_KEYS, BEAUTY_DEFAULT, BEAUTY_MEN, BEAUTY_OFF, savedPresets, savePreset } from '../beauty/looks.js'

export default function BeautyPanel({ beauty, setBeauty, filter, strength, power, autoCycle, setAutoCycle, onLoad }) {
  const [tab, setTab] = useState('beauty')
  const [presets, setPresets] = useState(savedPresets)
  const set = (k, v) => setBeauty({ ...beauty, [k]: v })
  return (
    <div className="bp" role="dialog" aria-label="التجميل">
      <div className="bp-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'beauty'} className={tab === 'beauty' ? 'on' : ''} onClick={() => setTab('beauty')}>💄 تجميل</button>
        <button type="button" role="tab" aria-selected={tab === 'presets'} className={tab === 'presets' ? 'on' : ''} onClick={() => setTab('presets')}>⭐ قوالبي</button>
        <button type="button" aria-pressed={autoCycle} className={autoCycle ? 'on' : ''} onClick={() => setAutoCycle(!autoCycle)}>🔁 فلتر تلقائي</button>
        {power > 0 && <span className="bp-power" title="الموبايل تقيل، خففنا الجودة شوية علشان اللايف مايقطّعش">🔋 موفّر</span>}
      </div>
      {tab === 'beauty' && (
        <div className="bp-body">
          {BEAUTY_KEYS.map(([k, name]) => (
            <label key={k} className="bp-row">
              <span>{name}</span>
              <input type="range" min="0" max="100" value={beauty[k] || 0} onChange={(e) => set(k, Number(e.target.value))} />
              <b>{beauty[k] || 0}</b>
            </label>
          ))}
          <label className="bp-check"><input type="checkbox" checked={!!beauty.light} onChange={(e) => set('light', e.target.checked ? 1 : 0)} /> 💡 إضاءة ذكية (بتنوّر الوش لو المكان ضلمة)</label>
          <div className="bp-quick">
            <button type="button" onClick={() => setBeauty({ ...BEAUTY_DEFAULT })}>✨ طبيعي</button>
            <button type="button" onClick={() => setBeauty({ ...BEAUTY_MEN })}>🧔 رجالي</button>
            <button type="button" onClick={() => setBeauty({ ...BEAUTY_OFF })}>⭕ من غير تجميل</button>
          </div>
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
                <button type="button" onClick={() => { const d = { beauty, filter, strength }; savePreset(i, d); setPresets(savedPresets()) }}>احفظ الحالي</button>
              </div>
            )
          })}
          <p className="bp-note">إعداداتك بتتحفظ على الموبايل وبترجع لوحدها في كل لايف.</p>
        </div>
      )}
    </div>
  )
}
