import { years } from '../data/aggregate.js';
import { useI18n } from '../i18n.jsx';
import './home.css';

const FIRST_YEAR = Math.min(...years);
const LAST_YEAR = Math.max(...years);

const ICNF_URL = 'https://www.icnf.pt/';

const VIEW_CARDS = [
  { view: 'map', icon: <><path d="M3 7l7-3 8 3 7-3v17l-7 3-8-3-7 3Z" /><path d="M10 4v17M18 7v17" /></> },
  { view: 'rankings', icon: <path d="M4 22V12M11 22V5M18 22V9M25 22V15" /> },
  { view: 'changes', icon: <><path d="M4 8c6 0 6 12 12 12h8M4 20c6 0 6-12 12-12h8" /><circle cx="24" cy="8" r="2" /><circle cx="24" cy="20" r="2" /></> },
  { view: 'analysis', icon: <><circle cx="8" cy="19" r="2" /><circle cx="14" cy="12" r="2" /><circle cx="21" cy="7" r="2" /><circle cx="19" cy="18" r="2" /><path d="M4 4v20h20" /></> },
  { view: 'weekday', icon: <><rect x="4" y="6" width="20" height="18" rx="2" /><path d="M4 12h20M10 3v6M18 3v6" /></> },
];

const CONTOURS = [90, 130, 170, 210, 250, 290, 330, 370];
const FIRE_DOTS = [[248, 150, 3], [270, 168, 2.5], [226, 176, 2], [292, 140, 2], [150, 230, 2.5], [120, 260, 2]];

function HeroArt() {
  return (
    <svg className="home-art" viewBox="0 0 400 400" aria-hidden="true">
      <defs>
        <radialGradient id="home-glow" cx="62%" cy="40%" r="40%">
          <stop offset="0" stopColor="#d9622f" stopOpacity=".9" />
          <stop offset="1" stopColor="#d9622f" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="400" height="400" fill="var(--moss-900)" />
      <rect width="400" height="400" fill="url(#home-glow)" />
      <g fill="none" stroke="var(--moss-300)" strokeOpacity=".5" strokeWidth="1.2">
        {CONTOURS.map((y) => (
          <path key={y} d={`M-10 ${y}C60 ${y - 30} 120 ${y + 30} 190 ${y}S320 ${y - 50} 410 ${y - 10}`} />
        ))}
      </g>
      <g fill="var(--beige-300)">
        {FIRE_DOTS.map(([cx, cy, r]) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} />)}
      </g>
      <text x="24" y="376" className="home-art-years">{FIRST_YEAR} — {LAST_YEAR}</text>
    </svg>
  );
}

export default function Home({ onOpen }) {
  const { t } = useI18n();
  const range = { from: FIRST_YEAR, to: LAST_YEAR };

  const open = (event, view) => {
    event.preventDefault();
    onOpen(view);
  };

  return (
    <div className="home">
      <section className="home-hero">
        <div className="home-hero-copy">
          <span className="home-eyebrow">{t('home.eyebrow', range)}</span>
          <h1 className="home-title">{t('home.title', range)}</h1>
          <p className="home-lede">{t('home.lede', range)}</p>
          <div className="home-actions">
            <a className="home-btn primary" href="#map" onClick={(event) => open(event, 'map')}>{t('home.ctaMap')} <span aria-hidden="true">→</span></a>
            <a className="home-btn secondary" href="#rankings" onClick={(event) => open(event, 'rankings')}>{t('home.ctaRankings')}</a>
          </div>
        </div>
        <HeroArt />
      </section>

      <section className="home-views" aria-labelledby="home-views-title">
        <div className="home-views-head">
          <h2 id="home-views-title">{t('home.cardsTitle')}</h2>
          <span>{t('home.cardsHint')}</span>
        </div>
        <div className="home-cards">
          {VIEW_CARDS.map(({ view, icon }) => (
            <a key={view} className="home-card" href={`#${view}`} onClick={(event) => open(event, view)}>
              <svg viewBox="0 0 28 28" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">{icon}</svg>
              <h3>{t(`nav.${view}`)}</h3>
              <p>{t(`home.${view}.desc`)}</p>
              <span className="home-card-open">{t('home.open')} →</span>
            </a>
          ))}
          <aside className="home-about">
            <span className="home-about-label">{t('home.aboutTitle')}</span>
            <p>{t('home.aboutText')}</p>
            <a href={ICNF_URL} target="_blank" rel="noopener noreferrer">{t('home.aboutLink')} ↗</a>
          </aside>
        </div>
      </section>

      <footer className="home-footer">
        <span>{t('home.footer')}</span>
        <span><a href="https://github.com/EduardoRomano44" target="_blank" rel="noopener noreferrer">Eduardo Romano</a> · <a href="https://github.com/samuelvinhas" target="_blank" rel="noopener noreferrer">Samuel Vinhas</a></span>
      </footer>
    </div>
  );
}
