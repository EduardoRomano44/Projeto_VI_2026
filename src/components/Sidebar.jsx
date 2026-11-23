import mapIcon from '../assets/sidebar/mapicon.png';
import rankingsIcon from '../assets/sidebar/rankings-logo.png';
import changesIcon from '../assets/sidebar/changes-logo.png';
import interventionIcon from '../assets/sidebar/intervention-logo.png';

export default function Sidebar({ view, setView, chartType, rankingsOpen, setChartType, setRankingsOpen, coverages }) {
  return (
    <aside className="sidebar">
      <nav className="sidebar-navigation" aria-label="Navegação principal">
        <a className={`nav-link ${view === 'map' ? 'active' : ''}`} href="#map" onClick={() => setView('map')}><img className="nav-icon" src={mapIcon} alt="" /> Map Explorer</a>
        <div className={`chart-picker ${rankingsOpen ? 'open' : ''} ${view === 'rankings' ? 'active' : ''}`} id="rankings">
          <button className="rankings-toggle" onClick={() => setRankingsOpen((isOpen) => !isOpen)} aria-expanded={rankingsOpen}>
            <span className="nav-item-label"><img className="nav-icon" src={rankingsIcon} alt="" /> Rankings</span>
            <span className="chevron" aria-hidden="true">⌄</span>
          </button>
          <div className="ranking-options">
            <a id="rankings-burned-area" className={view === 'rankings' && chartType === 'burned-area' ? 'active' : ''} href="#rankings-burned-area" onClick={() => { setChartType('burned-area'); setView('rankings'); }}>Burned area by land cover</a>
            <a className={view === 'rankings' && chartType === 'fire-count' ? 'active' : ''} href="#rankings-fire-count" onClick={() => { setChartType('fire-count'); setView('rankings'); }}>Firecount by cause</a>
          </div>
        </div>
        <a className="nav-link" href="#changes"><img className="nav-icon" src={changesIcon} alt="" /> Ranking Changes</a>
        <a className="nav-link" href="#analysis"><img className="nav-icon" src={interventionIcon} alt="" /> Intervention Analysis</a>
      </nav>
      {view === 'rankings' && (
        <div className="sidebar-legend">
          {coverages.map((coverage) => (
            <div className="legend-item" key={coverage.key}>
              <span className="legend-swatch" style={{ backgroundColor: coverage.color }} />
              {coverage.label}
            </div>
          ))}
        </div>
      )}
      <p className="sidebar-credit">DATA BY ICNF</p>
    </aside>
  );
}
