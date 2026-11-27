import { useCallback, useEffect, useMemo, useState } from 'react';
import { max, schemeDark2, schemeTableau10 } from 'd3';
import ScatterPlot from './ScatterPlot.jsx';
import YearRange from './YearRange.jsx';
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

export default function InterventionAnalysis({ year, setYear, years, colorBy, setColorBy, pins, setPins, categories, onViewFire }) {
  const { t, locale } = useI18n();
  const { meta, fires } = getLoadedData();
  const [selectedId, setSelectedId] = useState(null);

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
  // Pinned causes and pinned districts both filter, whichever colouring is active.
  const points = useMemo(
    () => yearFires.filter((fire) => hasTimes(fire)
      && (pins.district.length === 0 || pins.district.includes(categoryKey('district', fire)))
      && (pins.cause.length === 0 || pins.cause.includes(categoryKey('cause', fire)))),
    [yearFires, pins],
  );

  const categoryOf = useCallback((fire) => categoryKey(colorBy, fire), [colorBy]);
  const colors = useMemo(() => new Map(categories.map((item) => [item.key, item.color])), [categories]);
  const colorOf = useCallback((fire) => colors.get(categoryKey(colorBy, fire)) ?? '#9e9e9e', [colors, colorBy]);

  const summary = useMemo(() => aggregate(points), [points]);
  const selectedFire = points.find((fire) => fire.id === selectedId) ?? null;

  useEffect(() => {
    if (selectedId !== null && !selectedFire) setSelectedId(null);
  }, [selectedId, selectedFire]);
  const pinCategories = useMemo(() => ({ cause: getCategories('cause', t), district: getCategories('district', t) }), [t]);
  const pinned = ['district', 'cause'].flatMap((kind) => pins[kind].map((key) => ({ kind, ...pinCategories[kind].find((item) => item.key === key) })));
  const scopeOf = (kind, countKey) => {
    const list = pinned.filter((item) => item.kind === kind);
    if (list.length === 0) return null;
    return list.length === 1 ? list[0].label : t(countKey, { n: list.length });
  };
  const scopeName = [scopeOf('district', 'analysis.nDistricts'), scopeOf('cause', 'analysis.nCauses')].filter(Boolean).join(' · ') || 'Portugal';
  const scopeLabel = `${scopeName} · ${year}`;

  const unpin = (kind, key) => setPins((current) => ({ ...current, [kind]: current[kind].filter((item) => item !== key) }));
  const clearSelection = () => setSelectedId(null);
  const clickPoint = (fire) => setSelectedId(fire.id === selectedId ? null : fire.id);

  useEffect(() => {
    const onKey = (event) => { if (event.key === 'Escape') setSelectedId(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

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
    <main className="dashboard map-dashboard analysis-dashboard" id="analysis">
      <div className="chart-heading">
        <h1>{t('analysis.title')}</h1>
      </div>
      <div className="analysis-top">
        <div className="analysis-controls">
          <div className="filter">
            <span>{t('analysis.colorBy')}</span>
            <div className="toggle-buttons" role="group" aria-label={t('analysis.colorBy')}>
              <button className={colorBy === 'cause' ? 'selected' : ''} onClick={() => setColorBy('cause')}>{t('analysis.cause')}</button>
              <button className={colorBy === 'district' ? 'selected' : ''} onClick={() => setColorBy('district')}>{t('analysis.district')}</button>
            </div>
          </div>
        </div>
        <div className="filter analysis-year"><span>{t('stat.year')}</span>
          <YearRange years={years} value={year} onChange={setYear} label={t('stat.year')} span={1} />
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
          xMax={domains.xMax}
          yMax={domains.yMax}
          areaMax={domains.areaMax}
          colorOf={colorOf}
          categoryOf={categoryOf}
          focusKey={null}
          selectedId={selectedFire?.id ?? null}
          onPointClick={clickPoint}
          onBackgroundClick={clearSelection}
          xLabel={t('analysis.xAxis')}
          yLabel={t('analysis.yAxis')}
          ariaLabel={t('analysis.chart')}
          renderTooltip={renderTooltip}
        />
        {selectedFire && <button type="button" className="analysis-view-fire" onClick={() => onViewFire(selectedFire)}>{t('analysis.viewFire')} →</button>}
        <div className="pin-bar">
          {pinned.length === 0
            ? <span className="map-note">{t('analysis.pinHint')}</span>
            : (
              <>
                <span className="pin-label">{t('changes.pinned')}</span>
                {pinned.map((item) => (
                  <button key={`${item.kind}-${item.key}`} className="pin-chip" style={{ borderColor: item.color }} onClick={() => unpin(item.kind, item.key)} aria-label={t('changes.unpin', { name: item.label })}>
                    {item.label} <span aria-hidden="true">×</span>
                  </button>
                ))}
                <button className="pin-clear" onClick={() => setPins({ cause: [], district: [] })}>{t('changes.clearPins')}</button>
              </>
            )}
        </div>
      </section>
    </main>
  );
}
