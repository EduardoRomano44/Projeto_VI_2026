import mapIcon from '../assets/sidebar/mapicon.png';
import rankingsIcon from '../assets/sidebar/rankings-logo.png';
import changesIcon from '../assets/sidebar/changes-logo.png';
import interventionIcon from '../assets/sidebar/intervention-logo.png';
import { useI18n } from '../i18n.jsx';

export default function Sidebar({ view, setView, chartType, rankingsOpen, setChartType, setRankingsOpen, legend, legendFocus, onLegendClick, compactLegend }) {
  const { t } = useI18n();
  return (
    <aside className="sidebar">
      <nav className="sidebar-navigation" aria-label={t('nav.main')}>
        <a className={`nav-link ${view === 'map' ? 'active' : ''}`} href="#map" onClick={() => setView('map')}><img className="nav-icon" src={mapIcon} alt="" /> {t('nav.map')}</a>
        <div className={`chart-picker ${rankingsOpen ? 'open' : ''} ${view === 'rankings' ? 'active' : ''}`} id="rankings">
          <button className="rankings-toggle" onClick={() => setRankingsOpen((isOpen) => !isOpen)} aria-expanded={rankingsOpen}>
            <span className="nav-item-label"><img className="nav-icon" src={rankingsIcon} alt="" /> {t('nav.rankings')}</span>
            <span className="chevron" aria-hidden="true">⌄</span>
          </button>
          <div className="ranking-options">
            <a id="rankings-burned-area" className={view === 'rankings' && chartType === 'burned-area' ? 'active' : ''} href="#rankings-burned-area" onClick={() => { setChartType('burned-area'); setView('rankings'); }}>{t('nav.burnedArea')}</a>
            <a className={view === 'rankings' && chartType === 'fire-count' ? 'active' : ''} href="#rankings-fire-count" onClick={() => { setChartType('fire-count'); setView('rankings'); }}>{t('nav.fireCount')}</a>
          </div>
        </div>
        <a className={`nav-link ${view === 'changes' ? 'active' : ''}`} href="#changes" onClick={() => setView('changes')}><img className="nav-icon" src={changesIcon} alt="" /> {t('nav.changes')}</a>
        <a className={`nav-link ${view === 'analysis' ? 'active' : ''}`} href="#analysis" onClick={() => setView('analysis')}><img className="nav-icon" src={interventionIcon} alt="" /> {t('nav.analysis')}</a>
        <a className={`nav-link ${view === 'weekday' ? 'active' : ''}`} href="#weekday" onClick={() => setView('weekday')}><img className="nav-icon" src={rankingsIcon} alt="" /> {t('nav.weekday')}</a>
      </nav>
      {(view === 'rankings' || view === 'changes') && (
        <div className="sidebar-legend">
          {legend.map((item) => (
            <div className="legend-item" key={item.key}>
              <span className="legend-swatch" style={{ backgroundColor: item.color }} />
              {item.label}
            </div>
          ))}
        </div>
      )}
      {view === 'analysis' && (
        <div className={`sidebar-legend ${compactLegend ? 'compact' : ''}`}>
          {legend.map((item) => (
            <button
              type="button"
              className={`legend-item legend-button ${legendFocus !== null && legendFocus !== item.key ? 'dimmed' : ''}`}
              key={item.key}
              aria-pressed={legendFocus === item.key}
              onClick={() => onLegendClick(item.key)}
            >
              <span className="legend-swatch" style={{ backgroundColor: item.color }} />
              {item.label}
            </button>
          ))}
        </div>
      )}
      <p className="sidebar-credit">{t('sidebar.credit')}</p>
    </aside>
  );
}
