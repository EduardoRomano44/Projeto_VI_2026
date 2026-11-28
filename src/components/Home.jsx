import fireImage from '../assets/fire.jpg';
import { years } from '../data/aggregate.js';
import { useI18n } from '../i18n.jsx';
import ViewIcon, { VIEW_ICON_KEYS } from './ViewIcon.jsx';
import './home.css';

const FIRST_YEAR = Math.min(...years);
const LAST_YEAR = Math.max(...years);

const ICNF_URL = 'https://www.icnf.pt/';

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
        <img className="home-photo" src={fireImage} alt="" />
      </section>

      <section className="home-views" aria-labelledby="home-views-title">
        <div className="home-views-head">
          <h2 id="home-views-title">{t('home.cardsTitle')}</h2>
          <span>{t('home.cardsHint')}</span>
        </div>
        <div className="home-cards">
          {VIEW_ICON_KEYS.map((view) => (
            <a key={view} className="home-card" href={`#${view}`} onClick={(event) => open(event, view)}>
              <ViewIcon view={view} />
              <h3>{t(`nav.${view}`)}</h3>
              <p>{t(`home.${view}.desc`)}</p>
              <span className="home-card-open">{t('home.open')} →</span>
            </a>
          ))}
          <a className="home-card" href="#docs" onClick={(event) => open(event, 'docs')}>
            <ViewIcon view="docs" />
            <h3>{t('home.docs.title')}</h3>
            <p>{t('home.docs.desc')}</p>
            <span className="home-card-open">{t('home.open')} →</span>
          </a>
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
