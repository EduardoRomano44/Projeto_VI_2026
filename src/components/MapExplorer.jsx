import { useEffect, useMemo, useState } from 'react';
import { scaleSequentialSqrt } from 'd3';
import { getLoadedData } from '../data/loadData.js';
import './map/map.css';
import MapView from './map/MapView.jsx';
import { DistrictList, FilterBar, FireCard, FireList, StatCards } from './map/MapPanels.jsx';
import { METRICS, NO_FILTERS, palette } from './map/mapShared.js';
import { useMapData, useMapGeometry } from './map/useMapData.js';
import { useI18n } from '../i18n.jsx';

export default function MapExplorer({ year, setYear, years, metric, setMetric, selected, setSelected }) {
  const { t } = useI18n();
  const { meta, fires } = getLoadedData();
  const config = METRICS[metric];
  const metricLabel = t(`metric.${metric}`);

  const [selectedFire, setSelectedFire] = useState(null);
  const [pointIds, setPointIds] = useState(null);
  const [hoverFire, setHoverFire] = useState(null);
  const [hoverDistrict, setHoverDistrict] = useState(null);
  const [filters, setFilters] = useState(NO_FILTERS); 

  const { names, muniNames, causes, byDistrict, districtFires, summary, fireRows, districtRows, max, color } = useMapData({ meta, fires, year, config, selected, filters });
  const { geo, muniGeo, geoError, fireStatus, fireCollection } = useMapGeometry(year, selected);

  const visibleIds = useMemo(() => (pointIds ? new Set(pointIds) : null), [pointIds]);
  const listFires = visibleIds ? districtFires.filter((fire) => visibleIds.has(fire.id)) : districtFires;
  const selectedFireRow = selectedFire === null ? null : fireRows.get(selectedFire) ?? null;

  const legendColor = useMemo(() => {
    if (!selected) return color;
    const maxArea = Math.max(1, ...districtFires.map((fire) => fire.area_ha ?? 0));
    return scaleSequentialSqrt(palette).domain([0, maxArea]);
  }, [selected, color, districtFires]);
  const legendMax = legendColor.domain()[1];
  const legendStops = Array.from({ length: 11 }, (_, index) => legendColor((index / 10) * legendMax)).join(',');

  const resetFire = () => {
    setSelectedFire(null);
    setPointIds(null);
    setHoverFire(null);
  };
  const selectDistrict = (code) => {
    setSelected(code);
    setHoverDistrict(null);
    resetFire();
  };
  const changeYear = (value) => {
    setYear(value);
    resetFire();
  };
  const changeFilters = (next) => {
    setFilters(next);
    resetFire();
  };
  
  const goBack = () => {
    if (selectedFire !== null) setSelectedFire(null);
    else if (pointIds) setPointIds(null);
    else if (selected) selectDistrict(null);
  };

  useEffect(() => {
    const onKey = (event) => { if (event.key === 'Escape') goBack(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const handlers = {
    selected,
    onSelectDistrict: selectDistrict,
    onHoverFire: setHoverFire,
    onMapClick: (ids) => {
      if (ids.length === 1) {
        setSelectedFire(ids[0]);
        setPointIds(null);
      } else {
        setPointIds(ids);
        setSelectedFire(null);
      }
    },
    onEmptyClick: (insideDistrict) => {
      if (selectedFire !== null || pointIds) resetFire();
      else if (!insideDistrict) selectDistrict(null);
    },
  };

  const scopeLabel = selected ? names.get(selected) : `Portugal · ${year}`;

  return (
    <main className="dashboard map-dashboard" id="map">
      <div className="chart-heading">
        <p className="section-kicker">{t('nav.map')}</p>
        <h1>{t('map.title')}</h1>
      </div>
      <div className="map-grid">
        <section className="map-left" aria-label={t('map.summary')}>
          <StatCards year={year} setYear={changeYear} years={years} summary={summary} scopeLabel={scopeLabel} />
          <div className="map-list-head">
            {selected && <button className="map-back" onClick={goBack}>← {t(selectedFire !== null || pointIds ? 'map.back' : 'map.allDistricts')}</button>}
            <h2>{selected ? t('map.districtFires', { name: names.get(selected) }) : t('map.districtsBy', { metric: metricLabel.toLowerCase() })}</h2>
            {pointIds && <span className="map-note">{t('map.overlapping', { n: listFires.length })}</span>}
          </div>
          {selected
            ? <FireList fires={listFires} selectedFire={selectedFire} onSelect={(id) => setSelectedFire(id === selectedFire ? null : id)} onHover={setHoverFire} />
            : <DistrictList rows={districtRows} metric={config} onSelect={selectDistrict} onHover={setHoverDistrict} />}
        </section>
        <section className="map-right" aria-label={t('map.map')}>
          <div className="map-toolbar">
            <FilterBar filters={filters} onChange={changeFilters} causes={causes} />
            {!selected && (
              <div className="toggle-buttons">
                {Object.keys(METRICS).map((key) => (
                  <button key={key} className={metric === key ? 'selected' : ''} onClick={() => setMetric(key)}>{t(`metric.${key}`)}</button>
                ))}
              </div>
            )}
          </div>
          {geoError && <p>{t('map.loadError')}</p>}
          {!geo && !geoError && <p>{t('map.loading')}</p>}
          {geo && (
            <MapView
              geo={geo}
              muniGeo={muniGeo}
              muniNames={muniNames}
              fireCollection={fireCollection}
              fireRows={fireRows}
              byDistrict={byDistrict}
              metric={config}
              color={color}
              max={max}
              names={names}
              selected={selected}
              selectedFire={selectedFire}
              hoverFire={hoverFire}
              hoverDistrict={hoverDistrict}
              visibleIds={visibleIds}
              handlers={handlers}
            >
              <div className={`map-legend ${selected ? '' : 'vertical'}`}>
                <span>{selected ? t('map.fireSize') : metricLabel}</span>
                <div className="legend-body">
                  <div className="legend-bar" style={{ background: `linear-gradient(to ${selected ? 'right' : 'top'}, ${legendStops})` }} />
                  <div className="legend-scale"><span>{selected ? '0' : config.fmt(max)}</span><span>{selected ? legendMax.toFixed(1) : '0'}</span></div>
                </div>
              </div>
              {selected && fireStatus === 'loading' && <p className="map-status">{t('map.loadingFires')}</p>}
              {selected && fireStatus === 'error' && <p className="map-status">{t('map.firesError')}</p>}
              {selectedFireRow && (
                <FireCard
                  fire={selectedFireRow}
                  districtName={names.get(selected)}
                  municipalityName={muniNames.get(selectedFireRow.dico)}
                  onClose={() => setSelectedFire(null)}
                />
              )}
            </MapView>
          )}
        </section>
      </div>
    </main>
  );
}
