import { useEffect, useMemo, useState } from 'react';
import githubLogo from './assets/github-logo.png';
import MapExplorer from './components/MapExplorer.jsx';
import InterventionAnalysis, { getCategories } from './components/InterventionAnalysis.jsx';
import RankingBurnedArea from './components/RankingBurnedArea.jsx';
import LanguageToggle from './components/LanguageToggle.jsx';
import Sidebar from './components/Sidebar.jsx';
import { causes, coverages, getDistricts, getRankingRows, years } from './data/aggregate.js';
import { loadData } from './data/loadData.js';
import { useI18n } from './i18n.jsx';

export default function App() {
  const { t } = useI18n();
  const [chartType, setChartType] = useState('burned-area');
  const [rankingsOpen, setRankingsOpen] = useState(true);
  const [groupBy, setGroupBy] = useState('district');
  const [year, setYear] = useState(2025);
  const [district, setDistrict] = useState('01');
  const [priority, setPriority] = useState('total');
  const [sortDescending, setSortDescending] = useState(true);
  const [normalized, setNormalized] = useState(false);
  const [onlyPriority, setOnlyPriority] = useState(false);
  const [status, setStatus] = useState('loading');
  const [view, setView] = useState('map');
  const [mapMetric, setMapMetric] = useState('count');
  const [selectedDistrict, setSelectedDistrict] = useState(null);
  const [analysisColorBy, setAnalysisColorBy] = useState('cause');
  const [analysisFocus, setAnalysisFocus] = useState(null);
  const [mapFire, setMapFire] = useState(null);

  useEffect(() => {
    let active = true;
    loadData()
      .then(() => active && setStatus('ready'))
      .catch((error) => {
        console.error(error);
        if (active) setStatus('error');
      });
    return () => { active = false; };
  }, []);

  const activeSeries = useMemo(
    () => (chartType === 'burned-area' ? coverages : causes).map((item) => ({ ...item, label: t(`series.${item.key}`) })),
    [chartType, t],
  );

  const analysisCategories = useMemo(
    () => (status === 'ready' ? getCategories(analysisColorBy, t) : []),
    [analysisColorBy, status, t],
  );

  const rows = useMemo(() => {
    if (status !== 'ready') return [];
    const source = getRankingRows(groupBy, year, district);
    const getPriorityValue = (item) => {
      const total = activeSeries.reduce((sum, itemSeries) => sum + item[itemSeries.key], 0);
      if (priority === 'total') return total;
      if (!normalized) return item[priority];
      return total ? item[priority] / total : 0;
    };
    const sorted = [...source].sort((a, b) => getPriorityValue(b) - getPriorityValue(a));
    return sortDescending ? sorted : sorted.reverse();
  }, [activeSeries, district, groupBy, normalized, priority, sortDescending, status, year]);

  const viewFireOnMap = (fire) => {
    setYear(fire.ano);
    setSelectedDistrict(fire.di);
    setMapFire(fire.id);
    setView('map');
    window.scrollTo(0, 0);
  };

  const changeChartType = (type) => {
    setChartType(type);
    setPriority('total');
  };

  const handleBarClick = (row) => {
    if (groupBy === 'year') {
      setYear(row.key);
      setGroupBy('district');
    } else if (groupBy === 'district') {
      setDistrict(row.key);
      setGroupBy('municipality');
    }
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="topbar-brand" href="#inicio"><img src="/logo.png" alt="Portuguese Wildfire Stats" /><span>Portuguese<br /><strong>Wildfire Stats</strong></span></a>
        <div className="topbar-links"><LanguageToggle /><a href="#docs">Docs</a><a href="https://github.com/EduardoRomano44/Projeto_VI_2026" aria-label="GitHub"><img src={githubLogo} alt="" /></a></div>
      </header>
      <div className="workspace">
        <Sidebar view={view} setView={setView} chartType={chartType} rankingsOpen={rankingsOpen} setChartType={changeChartType} setRankingsOpen={setRankingsOpen} legend={view === 'analysis' ? analysisCategories : activeSeries} legendFocus={analysisFocus} onLegendClick={(key) => setAnalysisFocus((current) => (current === key ? null : key))} compactLegend={view === 'analysis' && analysisColorBy === 'district'} />
        <div className="main-content" id="inicio">
          {status === 'loading' && <p>{t('app.loading')}</p>}
          {status === 'error' && <p>{t('app.error')}</p>}
          {status === 'ready' && view === 'map' && <MapExplorer year={year} setYear={setYear} years={years} metric={mapMetric} setMetric={setMapMetric} selected={selectedDistrict} setSelected={setSelectedDistrict} selectedFire={mapFire} setSelectedFire={setMapFire} />}
          {status === 'ready' && view === 'rankings' && <RankingBurnedArea chartType={chartType} rows={rows} groupBy={groupBy} setGroupBy={setGroupBy} year={year} setYear={setYear} years={years} district={district} setDistrict={setDistrict} districts={getDistricts()} onBarClick={handleBarClick} priority={priority} setPriority={setPriority} series={activeSeries} sortDescending={sortDescending} setSortDescending={setSortDescending} normalized={normalized} setNormalized={setNormalized} onlyPriority={onlyPriority} setOnlyPriority={setOnlyPriority} />}
          {status === 'ready' && view === 'analysis' && <InterventionAnalysis year={year} setYear={setYear} years={years} colorBy={analysisColorBy} setColorBy={setAnalysisColorBy} focusKey={analysisFocus} setFocusKey={setAnalysisFocus} categories={analysisCategories} onViewFire={viewFireOnMap} />}
        </div>
      </div>
    </div>
  );
}
