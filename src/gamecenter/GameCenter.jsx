// 🎮 KEMET GAME CENTER: قايمة الألعاب (شبكة ٣ أعمدة) + نافذة اللعبة السفلية (تتصغّر وتكبر وتتقفل)
// كل لعبة معزولة: بتتحمّل لوحدها، ولو وقعت بيقع الجزء بتاعها بس والروم والصوت شغالين عادي
import { Component, Suspense, lazy, useMemo, useState } from 'react'
import { Sheet } from '../components/ui.jsx'
import { isPlay } from '../browser.js'
import { GC_CATEGORIES, mergeGames, iconUrl } from './registry.js'
import { gcReport, useGcConfig, useGcLang } from './api.js'
import './gamecenter.css'

const T = {
  ar: { title: 'مركز الألعاب', maint: 'صيانة', preview: 'معاينة', empty: 'مفيش ألعاب هنا لسه', crash: 'حصلت مشكلة في اللعبة', retry: 'جرب تاني', min: 'تصغير', max: 'تكبير', shrink: 'نص الشاشة', close: 'إغلاق', loading: 'بنحمّل…', maintMsg: 'اللعبة في صيانة دلوقتي، جرب كمان شوية 🛠' },
  en: { title: 'Game Center', maint: 'Maintenance', preview: 'Preview', empty: 'No games here yet', crash: 'The game ran into a problem', retry: 'Try again', min: 'Minimize', max: 'Expand', shrink: 'Half screen', close: 'Close', loading: 'Loading…', maintMsg: 'This game is under maintenance, try again later 🛠' },
}

// كل إصدار بيتحمّل مرة واحدة بس
const lazyCache = new Map()
function loaderFor(game) {
  const key = game.id + '@' + game.ver
  if (!lazyCache.has(key)) lazyCache.set(key, lazy(game.versions[game.ver]))
  return lazyCache.get(key)
}

class GameBoundary extends Component {
  constructor(p) { super(p); this.state = { err: null } }
  static getDerivedStateFromError(err) { return { err } }
  componentDidCatch(err) { gcReport(this.props.game.id, this.props.game.ver, err) }
  render() {
    const t = T[this.props.lang] || T.ar
    if (this.state.err) {
      return (
        <div className="gc-crash">
          <p>{t.crash}</p>
          <button type="button" onClick={() => { lazyCache.delete(this.props.game.id + '@' + this.props.game.ver); this.setState({ err: null }) }}>{t.retry}</button>
        </div>
      )
    }
    return this.props.children
  }
}

export function GameCenterSheet({ onClose, onOpen, showToast }) {
  const cfg = useGcConfig()
  const [lang, setLang] = useGcLang()
  const [cat, setCat] = useState('all')
  const t = T[lang] || T.ar
  const games = useMemo(() => (cfg ? mergeGames(cfg, { admin: cfg.admin, play: isPlay() }) : null), [cfg])
  const cats = GC_CATEGORIES.filter((c) => c.id === 'all' || games?.some((g) => g.cat === c.id))
  const list = games ? games.filter((g) => cat === 'all' || g.cat === cat) : null
  const open = (g) => {
    if (g.maint && !cfg.admin) { showToast?.(t.maintMsg); return }
    onOpen(g)
  }
  return (
    <Sheet onClose={onClose} className="gc-sheet">
      <div dir={lang === 'en' ? 'ltr' : 'rtl'}>
        <span className="grabber" aria-hidden="true" />
        <div className="gc-head">
          <h2 className="gc-title">🎮 {t.title}</h2>
          <div className="gc-lang" role="group" aria-label="Language">
            <button type="button" className={lang === 'ar' ? 'on' : ''} onClick={() => setLang('ar')}>ع</button>
            <button type="button" className={lang === 'en' ? 'on' : ''} onClick={() => setLang('en')}>EN</button>
          </div>
        </div>
        {cats.length > 2 && (
          <div className="gc-cats" role="tablist">
            {cats.map((c) => <button key={c.id} type="button" role="tab" aria-selected={cat === c.id} className={cat === c.id ? 'on' : ''} onClick={() => setCat(c.id)}>{c[lang] || c.ar}</button>)}
          </div>
        )}
        {!list ? <div className="gc-grid">{[0, 1, 2].map((i) => <span key={i} className="gc-tile gc-skel" />)}</div>
          : !list.length ? <p className="gc-empty">{t.empty}</p>
          : (
            <div className="gc-grid">
              {list.map((g) => (
                <button key={g.id} type="button" className={`gc-tile ${g.maint ? 'is-maint' : ''}`} onClick={() => open(g)}>
                  <span className="gc-ic"><img src={iconUrl(g.icon)} alt="" loading="lazy" decoding="async" /></span>
                  <b>{g.name[lang] || g.name.ar}</b>
                  {g.maint ? <i className="gc-badge maint">{t.maint}</i> : g.preview ? <i className="gc-badge prev">{t.preview}</i> : null}
                </button>
              ))}
            </div>
          )}
      </div>
    </Sheet>
  )
}

// النافذة السفلية: half (نص الشاشة علشان المايكات تفضل باينة) / full / mini (فقاعة صغيرة)
export function GameDock({ game, room = '', onClose, onBack }) {
  const [lang] = useGcLang()
  const [mode, setMode] = useState('half')
  const t = T[lang] || T.ar
  const Game = loaderFor(game)
  const name = game.name[lang] || game.name.ar
  // ctx للعبة: close يقفل النافذة، back يرجع لقايمة مركز الألعاب، expand يكبّر النافذة (لعبة طولية مثلاً)
  const ctx = useMemo(() => ({
    room, lang, active: mode !== 'mini', mode, preview: !!game.preview, openLobby: !!game.openLobby,
    reportError: (e) => gcReport(game.id, game.ver, e),
    close: onClose, back: onBack || onClose, expand: () => setMode('full'),
  }), [room, lang, mode, game.id, game.ver, game.preview, game.openLobby, onClose, onBack])
  return (
    <div className={`gc-dock gc-${mode}`} dir={lang === 'en' ? 'ltr' : 'rtl'} role="dialog" aria-label={name}>
      {mode === 'mini' ? (
        <button type="button" className="gc-bubble" onClick={() => setMode('half')} aria-label={name}>
          <img src={iconUrl(game.icon)} alt="" />
        </button>
      ) : (
        <div className="gc-bar">
          <img className="gc-bar-ic" src={iconUrl(game.icon)} alt="" />
          <b>{name}</b>
          {game.preview && <i className="gc-badge prev">{t.preview}</i>}
          <span className="gc-bar-sp" />
          <button type="button" onClick={() => setMode('mini')} aria-label={t.min} title={t.min}>—</button>
          <button type="button" onClick={() => setMode(mode === 'full' ? 'half' : 'full')} aria-label={mode === 'full' ? t.shrink : t.max} title={mode === 'full' ? t.shrink : t.max}>{mode === 'full' ? '▾' : '▴'}</button>
          <button type="button" onClick={onClose} aria-label={t.close} title={t.close}>✕</button>
        </div>
      )}
      {/* اللعبة بتفضل شغالة وهي متصغّرة (مستخبية بس) علشان اللفة ماتضيعش */}
      <div className="gc-body" hidden={mode === 'mini'}>
        <GameBoundary game={game} lang={lang}>
          <Suspense fallback={<div className="gc-loading">{t.loading}</div>}>
            <Game ctx={ctx} />
          </Suspense>
        </GameBoundary>
      </div>
    </div>
  )
}
