import { useI18n } from '../i18n.jsx';
import ViewIcon from './ViewIcon.jsx';

export default function Sidebar({ view, setView, chartType, rankingsOpen, setChartType, setRankingsOpen, legend, legendPinned = [], onLegendClick, compactLegend }) {
  const { t } = useI18n();
  return (
    <aside className="sidebar">
      <nav className="sidebar-navigation" aria-label={t('nav.main')}>
        <a className={`nav-link ${view === 'map' ? 'active' : ''}`} href="#map" onClick={() => setView('map')}><ViewIcon className="nav-icon" view="map" /> {t('nav.map')}</a>
        <div className={`chart-picker ${rankingsOpen ? 'open' : ''} ${view === 'rankings' ? 'active' : ''}`} id="rankings">
          <button className="rankings-toggle" onClick={() => setRankingsOpen((isOpen) => !isOpen)} aria-expanded={rankingsOpen}>
            <span className="nav-item-label"><ViewIcon className="nav-icon" view="rankings" /> {t('nav.rankings')}</span>
            <svg className="chevron" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3.5 6l4.5 4.5L12.5 6" /></svg>
          </button>
          <div className="ranking-options">
            <a id="rankings-burned-area" className={view === 'rankings' && chartType === 'burned-area' ? 'active' : ''} href="#rankings-burned-area" onClick={() => { setChartType('burned-area'); setView('rankings'); }}>{t('nav.burnedArea')}</a>
            <a className={view === 'rankings' && chartType === 'fire-count' ? 'active' : ''} href="#rankings-fire-count" onClick={() => { setChartType('fire-count'); setView('rankings'); }}>{t('nav.fireCount')}</a>
          </div>
        </div>
        <a className={`nav-link ${view === 'changes' ? 'active' : ''}`} href="#changes" onClick={() => setView('changes')}><ViewIcon className="nav-icon" view="changes" /> {t('nav.changes')}</a>
        <a className={`nav-link ${view === 'analysis' ? 'active' : ''}`} href="#analysis" onClick={() => setView('analysis')}><ViewIcon className="nav-icon" view="analysis" /> {t('nav.analysis')}</a>
        <a className={`nav-link ${view === 'weekday' ? 'active' : ''}`} href="#weekday" onClick={() => setView('weekday')}><ViewIcon className="nav-icon" view="weekday" /> {t('nav.weekday')}</a>
      </nav>
      {view === 'changes' && (
        <div className="sidebar-legend">
          {legend.map((item) => (
            <div className="legend-item" key={item.key}>
              <span className="legend-swatch" style={{ backgroundColor: item.color }} />
              {item.label}
            </div>
          ))}
        </div>
      )}
      {(view === 'analysis' || view === 'rankings') && (
        <div className={`sidebar-legend ${compactLegend ? 'compact' : ''}`}>
          <p className="legend-hint" id="legend-hint">
            <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M5 1.5v8.2L3.3 8.1a1.2 1.2 0 0 0-1.8 1.6L5.4 14h6.1l1.4-5.5a1.3 1.3 0 0 0-1-1.6L8 6.3V1.5a1.5 1.5 0 0 0-3 0Z" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" /></svg>
            {view === 'rankings'
              ? t(legendPinned.length > 0 ? 'legend.priorityClearHint' : 'legend.priorityHint')
              : t(legendPinned.length > 0 ? 'legend.removeHint' : 'legend.filterHint')}
          </p>
          {legend.map((item) => (
            <button
              type="button"
              className={`legend-item legend-button ${legendPinned.length > 0 && !legendPinned.includes(item.key) ? 'dimmed' : ''}`}
              key={item.key}
              aria-pressed={legendPinned.includes(item.key)}
              aria-describedby="legend-hint"
              onClick={() => onLegendClick(item.key)}
            >
              <span className="legend-swatch" style={{ backgroundColor: item.color }} />
              {item.label}
            </button>
          ))}
        </div>
      )}
      <a className="sidebar-credit" href="https://www.icnf.pt/" target="_blank" rel="noopener noreferrer" title={t('sidebar.creditTitle')}>{t('sidebar.credit')} <span aria-hidden="true">↗</span></a>
    </aside>
  );
}
