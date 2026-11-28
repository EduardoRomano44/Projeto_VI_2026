import { useEffect, useMemo, useState } from 'react';
import githubLogo from './assets/github-logo.png';
import MapExplorer from './components/MapExplorer.jsx';
import InterventionAnalysis, { getCategories } from './components/InterventionAnalysis.jsx';
import RankingBurnedArea from './components/RankingBurnedArea.jsx';
import RankingChanges from './components/RankingChanges.jsx';
import { CHANGE_COLORS } from './components/slopeChart.js';
import Docs from './components/Docs.jsx';
import Home from './components/Home.jsx';
import LanguageToggle from './components/LanguageToggle.jsx';
import Sidebar from './components/Sidebar.jsx';
import WeekdayByCause from './components/weekday/WeekdayByCause.jsx';
import { causes, coverages, getDistricts, getRankingRows, years } from './data/aggregate.js';
import { loadData } from './data/loadData.js';
import { NO_FILTERS } from './components/map/mapShared.js';
import { useI18n } from './i18n.jsx';

const VIEWS = ['home', 'map', 'rankings', 'changes', 'analysis', 'weekday', 'docs'];

const viewFromHash = () => {
  const name = window.location.hash.slice(1).split('-')[0];
  return VIEWS.includes(name) ? name : null;
};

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
  const [view, setView] = useState(() => viewFromHash() ?? 'home');
  const [mapMetric, setMapMetric] = useState('count');
  const [selectedDistrict, setSelectedDistrict] = useState(null);
  const [analysisColorBy, setAnalysisColorBy] = useState('cause');
  // Pinned causes and districts filter the scatterplot together and survive year / colour-by changes.
  const [analysisPins, setAnalysisPins] = useState({ cause: [], district: [] });
  const [mapFire, setMapFire] = useState(null);
  const [mapFilters, setMapFilters] = useState(NO_FILTERS);
  const [weekdayFilters, setWeekdayFilters] = useState({ metric: 'count', year: null, district: null, largeOnly: false });

  useEffect(() => {
    const onHashChange = () => {
      const next = viewFromHash();
      if (next) setView(next);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    const isInitialHome = view === 'home' && !window.location.hash;
    if (!isInitialHome && viewFromHash() !== view) window.location.hash = view;
  }, [view]);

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
  const changesLegend = useMemo(() => [
    { key: 'up', color: CHANGE_COLORS.up, label: t('changes.increase') },
    { key: 'down', color: CHANGE_COLORS.down, label: t('changes.decrease') },
  ], [t]);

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
    setMapFilters(NO_FILTERS);
    setView('map');
    window.scrollTo(0, 0);
  };

  const viewSelectionOnMap = ({ year: nextYear, district: nextDistrict, cause }) => {
    if (nextYear !== null) setYear(nextYear);
    setSelectedDistrict(nextDistrict);
    setMapFire(null);
    setMapFilters({ ...NO_FILTERS, cause: cause ?? '' });
    setView('map');
    window.scrollTo(0, 0);
  };

  // Year, district and metric of a view; a null year or district means "all".
  const readFilters = (source) => {
    if (source === 'map') return { metric: mapMetric, year, district: selectedDistrict };
    if (source === 'rankings') {
      return {
        metric: chartType === 'burned-area' ? 'area' : 'count',
        year: groupBy === 'year' ? null : year,
        district: groupBy === 'municipality' ? district : null,
      };
    }
    if (source === 'analysis') return { year, district: analysisPins.district.length === 1 ? analysisPins.district[0] : null };
    return weekdayFilters;
  };

  const applyViewFilters = (target, filters) => {
    if (target === 'weekday') {
      setWeekdayFilters((current) => ({ ...current, metric: filters.metric ?? current.metric, year: filters.year, district: filters.district }));
      return;
    }
    if (filters.year !== null) setYear(filters.year);
    if (target === 'map') {
      if (filters.metric) setMapMetric(filters.metric);
      if (filters.district !== selectedDistrict || (filters.year !== null && filters.year !== year)) setMapFire(null);
      setSelectedDistrict(filters.district);
    }
    // The ranking chart type is not carried over: it is chosen in the sidebar link.
    if (target === 'rankings') {
      if (filters.year === null) setGroupBy('year');
      else if (filters.district === null) setGroupBy('district');
      else {
        setDistrict(filters.district);
        setGroupBy('municipality');
      }
    }
    if (target === 'analysis') setAnalysisPins((current) => ({ ...current, district: filters.district ? [filters.district] : [] }));
  };

  // Changing view carries over the filters of the view being left.
  const openView = (next) => {
    // The changes view has no year/district filters to carry over.
    const carriesFilters = ![next, view].some((name) => name === 'changes' || name === 'home' || name === 'docs');
    if (next !== view && carriesFilters) applyViewFilters(next, readFilters(view));
    setView(next);
    window.scrollTo(0, 0);
  };

  const toggleAnalysisPin = (key) => setAnalysisPins((current) => {
    const list = current[analysisColorBy];
    return { ...current, [analysisColorBy]: list.includes(key) ? list.filter((item) => item !== key) : [...list, key] };
  });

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

  const isHome = view === 'home' || view === 'docs';

  return (
    <>
    <div className="desktop-only" role="alert">
      <img src={`${import.meta.env.BASE_URL}logo.png`} alt="" />
      <h1>{t('app.desktopOnly')}</h1>
      <p>{t('app.desktopOnlyHint')}</p>
    </div>
    <div className="app-shell">
      <header className="topbar">
        <a className="topbar-brand" href="#home" title={t('nav.home')} onClick={(event) => { event.preventDefault(); openView('home'); }}><img src={`${import.meta.env.BASE_URL}logo.png`} alt="Portuguese Wildfire Stats" /><span>Portuguese<br /><strong>Wildfire Stats</strong></span></a>
        <div className="topbar-links"><LanguageToggle /><a href="#docs" onClick={(event) => { event.preventDefault(); openView('docs'); }}>Docs</a><a href="https://github.com/EduardoRomano44/Projeto_VI_2026" aria-label="GitHub"><img src={githubLogo} alt="" /></a></div>
      </header>
      <div className="workspace">
        <Sidebar view={view} setView={openView} chartType={chartType} rankingsOpen={rankingsOpen} setChartType={changeChartType} setRankingsOpen={setRankingsOpen} legend={view === 'analysis' ? analysisCategories : view === 'changes' ? changesLegend : activeSeries} legendPinned={analysisPins[analysisColorBy]} onLegendClick={toggleAnalysisPin} compactLegend={view === 'analysis' && analysisColorBy === 'district'} />
        <div className="main-content" id="inicio">
          {view === 'home' && <Home onOpen={openView} />}
          {view === 'docs' && <Docs onOpen={openView} />}
          {!isHome && status === 'loading' && <p>{t('app.loading')}</p>}
          {!isHome && status === 'error' && <p>{t('app.error')}</p>}
          {status === 'ready' && view === 'map' && <MapExplorer year={year} setYear={setYear} years={years} metric={mapMetric} setMetric={setMapMetric} selected={selectedDistrict} setSelected={setSelectedDistrict} selectedFire={mapFire} setSelectedFire={setMapFire} filters={mapFilters} setFilters={setMapFilters} />}
          {status === 'ready' && view === 'changes' && <RankingChanges years={years} metric={mapMetric} setMetric={setMapMetric} />}
          {status === 'ready' && view === 'rankings' && <RankingBurnedArea chartType={chartType} rows={rows} groupBy={groupBy} setGroupBy={setGroupBy} year={year} setYear={setYear} years={years} district={district} setDistrict={setDistrict} districts={getDistricts()} onBarClick={handleBarClick} priority={priority} setPriority={setPriority} series={activeSeries} sortDescending={sortDescending} setSortDescending={setSortDescending} normalized={normalized} setNormalized={setNormalized} onlyPriority={onlyPriority} setOnlyPriority={setOnlyPriority} onViewMap={() => viewSelectionOnMap({ year, district, cause: null })} />}
          {status === 'ready' && view === 'analysis' && <InterventionAnalysis year={year} setYear={setYear} years={years} colorBy={analysisColorBy} setColorBy={setAnalysisColorBy} pins={analysisPins} setPins={setAnalysisPins} categories={analysisCategories} onViewFire={viewFireOnMap} />}
          {status === 'ready' && view === 'weekday' && <WeekdayByCause years={years} filters={weekdayFilters} setFilters={setWeekdayFilters} onViewMap={viewSelectionOnMap} />}
        </div>
      </div>
    </div>
    </>
  );
}
