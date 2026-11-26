import { useCallback, useEffect, useMemo, useState } from 'react';
import { max, schemeDark2, schemeTableau10 } from 'd3';
import ScatterPlot from './ScatterPlot.jsx';
import YearSlider from './YearSlider.jsx';
import { aggregate, causes, coverages, filterFires } from '../data/aggregate.js';
import { getLoadedData } from '../data/loadData.js';
import { causeLabel, fireTitle, fmtArea, fmtCount, fmtDate, fmtMinutes } from './map/mapShared.js';
import { useI18n } from '../i18n.jsx';
import './map/map.css';

const UNKNOWN_CAUSE = 'Desconhecida';
const DISTRICT_COLORS = [...schemeTableau10, ...schemeDark2];
const MIN_AREA_HA = 5;
const hasTimes = (fire) => fire.t1i_min !== null && fire.t1i_min !== undefined && fire.dur_min !== null && fire.dur_min !== undefined && (fire.area_ha ?? 0) >= MIN_AREA_HA;
const COVER_FIELDS = { forest: 'pov', shrubland: 'mato', agricultural: 'agri' };
const areaOrDash = (value) => (value === null || value === undefined ? '-' : `${fmtArea(value)} ha`);

export function getCategories(colorBy, t) {
  if (colorBy === 'cause') return causes.map((cause) => ({ key: cause.tipo, label: t(`series.${cause.key}`), color: cause.color }));
  const districts = getLoadedData()?.meta.distritos ?? [];
  return districts.map((district, index) => ({ key: district.code, label: district.name, color: DISTRICT_COLORS[index % DISTRICT_COLORS.length] }));
}

export const categoryKey = (colorBy, fire) => (colorBy === 'cause' ? fire.causa_tipo ?? UNKNOWN_CAUSE : fire.di);

export default function InterventionAnalysis({ year, setYear, years, colorBy, setColorBy, focusKey, setFocusKey, districtFilter, setDistrictFilter, categories, onViewFire }) {
  const { t, locale } = useI18n();
  const { meta, fires } = getLoadedData();
  const [logScale, setLogScale] = useState(true);
  const [selectedId, setSelectedId] = useState(null);
  const selectedDistrict = colorBy === 'district' ? focusKey : districtFilter;

  const names = useMemo(() => new Map(meta.distritos.map((item) => [item.code, item.name])), [meta]);
  const muniNames = useMemo(() => new Map(meta.concelhos.map((item) => [item.code, item.name])), [meta]);

  const domains = useMemo(() => {
    const valid = fires.filter(hasTimes);
    return {
      xMax: max(valid, (fire) => fire.t1i_min) || 1,
      yMax: max(valid, (fire) => fire.dur_min) || 1,
      areaMax: max(valid, (fire) => fire.area_ha) || 1,
    };
  }, [fires]);

  const yearFires = useMemo(() => filterFires(fires, { ano: year }), [fires, year]);
  const points = useMemo(
    () => yearFires.filter((fire) => hasTimes(fire) && (colorBy === 'district' || districtFilter === null || fire.di === districtFilter)),
    [yearFires, colorBy, districtFilter],
  );

  const categoryOf = useCallback((fire) => categoryKey(colorBy, fire), [colorBy]);
  const colors = useMemo(() => new Map(categories.map((item) => [item.key, item.color])), [categories]);
  const colorOf = useCallback((fire) => colors.get(categoryKey(colorBy, fire)) ?? '#9e9e9e', [colors, colorBy]);

  const visible = useMemo(() => (focusKey === null ? points : points.filter((fire) => categoryOf(fire) === focusKey)), [points, focusKey, categoryOf]);
  const summary = useMemo(() => aggregate(visible), [visible]);
  const selectedFire = focusKey === null ? null : visible.find((fire) => fire.id === selectedId) ?? null;

  useEffect(() => {
    if (selectedId !== null && !selectedFire) setSelectedId(null);
  }, [selectedId, selectedFire]);
  const focusLabel = categories.find((item) => item.key === focusKey)?.label;
  const scopeName = [focusLabel, colorBy === 'cause' ? names.get(districtFilter) : null].filter(Boolean).join(' · ') || 'Portugal';
  const scopeLabel = `${scopeName} · ${year}`;

  const changeYear = (value) => {
    setYear(value);
    if (colorBy === 'cause') setFocusKey(null);
  };
  const changeColorBy = (value) => {
    if (value === colorBy) return;
    if (value === 'district') {
      setFocusKey(districtFilter);
    } else {
      setDistrictFilter(focusKey);
      setFocusKey(null);
    }
    setColorBy(value);
  };
  const changeDistrict = (code) => {
    if (colorBy === 'district') setFocusKey(code);
    else setDistrictFilter(code);
  };
  const clearSelection = () => {
    setSelectedId(null);
    setFocusKey(null);
  };
  const clickPoint = (fire) => {
    if (fire.id === selectedId) {
      clearSelection();
      return;
    }
    setSelectedId(fire.id);
    setFocusKey(categoryOf(fire));
  };

  useEffect(() => {
    const onKey = (event) => {
      if (event.key !== 'Escape') return;
      setSelectedId(null);
      setFocusKey(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setFocusKey]);

  const renderTooltip = (fire) => {
    const cause = fire.causa_tipo ?? UNKNOWN_CAUSE;
    const causeColor = causes.find((item) => item.tipo === cause)?.color;
    return (
      <>
        <strong className="scatter-tooltip-title">{fireTitle(fire, t)}</strong>
        <span className="scatter-tooltip-place">{[fire.freguesia, muniNames.get(fire.dico), names.get(fire.di)].filter(Boolean).join(' · ')}</span>
        <dl>
          <div><dt>{t('fire.start')}</dt><dd>{fmtDate(fire.inicio, locale)}</dd></div>
          <div><dt><span className="scatter-tooltip-swatch" style={{ backgroundColor: causeColor }} />{t('fire.cause')}</dt><dd>{causeLabel(cause, t)}</dd></div>
          <div><dt>{t('fire.firstIntervention')}</dt><dd>{fmtMinutes(fire.t1i_min)}</dd></div>
          <div><dt>{t('fire.duration')}</dt><dd>{fmtMinutes(fire.dur_min)}</dd></div>
        </dl>
        <hr />
        <dl>
          {coverages.map((cover) => {
            const value = fire[COVER_FIELDS[cover.key]];
            const share = value !== null && value !== undefined && fire.area_ha ? ` (${((value / fire.area_ha) * 100).toFixed(1)}%)` : '';
            return (
              <div key={cover.key}>
                <dt><span className="scatter-tooltip-swatch" style={{ backgroundColor: cover.color }} />{t(`series.${cover.key}`)}</dt>
                <dd>{areaOrDash(value)}{share}</dd>
              </div>
            );
          })}
        </dl>
        <hr />
        <div className="scatter-tooltip-total"><span>{t('chart.total')}</span><span>{areaOrDash(fire.area_ha)}</span></div>
      </>
    );
  };

  return (
    <main className="dashboard analysis-dashboard" id="analysis">
      <div className="chart-heading">
        <p className="section-kicker">{t('nav.analysis')}</p>
        <h1>{t('analysis.title')}</h1>
      </div>
      <div className="analysis-top">
        <div className="analysis-controls">
          <div className="button-control">
            <span>{t('analysis.colorBy')}</span>
            <div className="toggle-buttons">
              <button className={colorBy === 'cause' ? 'selected' : ''} onClick={() => changeColorBy('cause')}>{t('analysis.cause')}</button>
              <button className={colorBy === 'district' ? 'selected' : ''} onClick={() => changeColorBy('district')}>{t('analysis.district')}</button>
            </div>
          </div>
          <label>
            <span>{t('analysis.district')}</span>
            <select value={selectedDistrict ?? ''} onChange={(event) => changeDistrict(event.target.value || null)}>
              <option value="">{t('map.allDistricts')}</option>
              {meta.distritos.map((item) => <option key={item.code} value={item.code}>{item.name}</option>)}
            </select>
          </label>
          <label className="checkbox-control">
            <input type="checkbox" checked={logScale} onChange={(event) => setLogScale(event.target.checked)} />
            <span>{t('analysis.logScale')}</span>
          </label>
        </div>
        <div className="stat-grid analysis-stats">
          <div className="stat-card"><span>{t('stat.totalFires')}</span><strong>{fmtCount(summary.n)}</strong><em>{scopeLabel}</em></div>
          <div className="stat-card"><span>{t('analysis.medianDuration')}</span><strong>{fmtMinutes(summary.dur.mediana)}</strong><em>{scopeLabel}</em></div>
          <div className="stat-card"><span>{t('analysis.medianIntervention')}</span><strong>{fmtMinutes(summary.t1i.mediana)}</strong><em>{scopeLabel}</em></div>
        </div>
      </div>
      <section className="chart-card analysis-chart" aria-label={t('analysis.chart')}>
        <ScatterPlot
          points={points}
          year={year}
          logScale={logScale}
          xMax={domains.xMax}
          yMax={domains.yMax}
          areaMax={domains.areaMax}
          colorOf={colorOf}
          categoryOf={categoryOf}
          focusKey={focusKey}
          selectedId={selectedFire?.id ?? null}
          onPointClick={clickPoint}
          onBackgroundClick={clearSelection}
          xLabel={t(logScale ? 'analysis.xAxisLog' : 'analysis.xAxis')}
          yLabel={t(logScale ? 'analysis.yAxisLog' : 'analysis.yAxis')}
          ariaLabel={t('analysis.chart')}
          renderTooltip={renderTooltip}
        />
        {selectedFire && <button type="button" className="analysis-view-fire" onClick={() => onViewFire(selectedFire)}>{t('analysis.viewFire')} →</button>}
      </section>
      <YearSlider year={year} years={years} onChange={changeYear} ariaLabel={t('stat.year')} />
    </main>
  );
}
