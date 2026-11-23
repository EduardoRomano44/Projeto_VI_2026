import { useEffect, useMemo, useState } from 'react';
import { scaleSequentialSqrt } from 'd3';
import { aggregate, filterFires } from '../data/aggregate.js';
import { getLoadedData, loadDistrictGeometry, loadFireGeometry, loadMunicipalityGeometry } from '../data/loadData.js';
import './map/map.css';
import MapView from './map/MapView.jsx';
import { DistrictList, FireCard, FireList, StatCards } from './map/MapPanels.jsx';
import { METRICS, palette } from './map/mapShared.js';

export default function MapExplorer({ year, setYear, years, metric, setMetric, selected, setSelected }) {
  const { meta, fires } = getLoadedData();
  const config = METRICS[metric];

  const [geo, setGeo] = useState(null);
  const [muniGeo, setMuniGeo] = useState(null);
  const [geoError, setGeoError] = useState(false);
  const [fireState, setFireState] = useState({ key: null, data: null, status: 'idle' });
  const [selectedFire, setSelectedFire] = useState(null); // fire id shown in the card
  const [pointIds, setPointIds] = useState(null); // fire ids under the last overlap click
  const [hoverFire, setHoverFire] = useState(null);
  const [hoverDistrict, setHoverDistrict] = useState(null);

  // ---- derived data ----
  const names = useMemo(() => new Map(meta.distritos.map((item) => [item.code, item.name])), [meta]);
  const muniNames = useMemo(() => new Map(meta.concelhos.map((item) => [item.code, item.name])), [meta]);
  const yearFires = useMemo(() => filterFires(fires, { ano: year }), [fires, year]);
  const byDistrict = useMemo(() => aggregate(yearFires, 'di'), [yearFires]);
  const districtFires = useMemo(
    () => (selected ? filterFires(yearFires, { di: selected }).sort((a, b) => b.area_ha - a.area_ha) : []),
    [yearFires, selected],
  );
  const summary = useMemo(() => aggregate(selected ? districtFires : yearFires), [yearFires, districtFires, selected]);
  const fireRows = useMemo(() => new Map(districtFires.map((fire) => [fire.id, fire])), [districtFires]);

  const districtRows = useMemo(
    () => meta.distritos
      .map(({ code, name }) => ({ code, name, value: config.pick(byDistrict.get(code)) }))
      .sort((a, b) => b.value - a.value),
    [meta, byDistrict, config],
  );
  const max = Math.max(1, ...districtRows.map((row) => row.value));
  const color = useMemo(() => scaleSequentialSqrt(palette).domain([0, max]), [max]);

  const visibleIds = useMemo(() => (pointIds ? new Set(pointIds) : null), [pointIds]);
  const listFires = visibleIds ? districtFires.filter((fire) => visibleIds.has(fire.id)) : districtFires;
  const selectedFireRow = selectedFire === null ? null : fireRows.get(selectedFire) ?? null;

  const fireKey = `${year}/${selected}`;
  const fireStatus = selected ? (fireState.key === fireKey ? fireState.status : 'loading') : 'idle';
  const fireCollection = selected && fireState.key === fireKey ? fireState.data : null;

  const legendColor = useMemo(() => {
    if (!selected) return color;
    const maxArea = Math.max(1, ...districtFires.map((fire) => fire.area_ha ?? 0));
    return scaleSequentialSqrt(palette).domain([0, maxArea]);
  }, [selected, color, districtFires]);
  const legendMax = legendColor.domain()[1];
  const legendStops = Array.from({ length: 11 }, (_, index) => legendColor((index / 10) * legendMax)).join(',');

  // ---- loading ----
  useEffect(() => {
    let active = true;
    loadDistrictGeometry().then((data) => active && setGeo(data)).catch((error) => {
      console.error(error);
      if (active) setGeoError(true);
    });
    loadMunicipalityGeometry().then((data) => active && setMuniGeo(data)).catch(console.error);
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!selected) return undefined;
    let active = true;
    const key = `${year}/${selected}`;
    loadFireGeometry(year, selected)
      .then((data) => active && setFireState({ key, data, status: 'ready' }))
      .catch((error) => {
        console.error(error);
        if (active) setFireState({ key, data: null, status: 'error' });
      });
    return () => { active = false; };
  }, [selected, year]);

  // ---- actions ----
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
  // One level back: fire card -> overlap filter -> national view.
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
        <p className="section-kicker">Map Explorer</p>
        <h1>Wildfires by district</h1>
      </div>
      <div className="map-grid">
        <section className="map-left" aria-label="Summary and ranking">
          <StatCards year={year} setYear={changeYear} years={years} summary={summary} scopeLabel={scopeLabel} />
          <div className="map-list-head">
            {selected && <button className="map-back" onClick={goBack}>← {selectedFire !== null || pointIds ? 'Back' : 'All districts'}</button>}
            <h2>{selected ? `${names.get(selected)} fires` : `Districts by ${config.label.toLowerCase()}`}</h2>
            {pointIds && <span className="map-note">{listFires.length} overlapping</span>}
          </div>
          {selected
            ? <FireList fires={listFires} selectedFire={selectedFire} onSelect={(id) => setSelectedFire(id === selectedFire ? null : id)} onHover={setHoverFire} />
            : <DistrictList rows={districtRows} metric={config} max={max} onSelect={selectDistrict} onHover={setHoverDistrict} />}
        </section>
        <section className="map-right" aria-label="Map">
          <div className="map-toolbar">
            {!selected && (
              <div className="toggle-buttons">
                {Object.entries(METRICS).map(([key, item]) => (
                  <button key={key} className={metric === key ? 'selected' : ''} onClick={() => setMetric(key)}>{item.label}</button>
                ))}
              </div>
            )}
          </div>
          {geoError && <p>Could not load the map.</p>}
          {!geo && !geoError && <p>Loading map…</p>}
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
                <span>{selected ? 'Fire size (ha)' : config.label}</span>
                <div className="legend-body">
                  <div className="legend-bar" style={{ background: `linear-gradient(to ${selected ? 'right' : 'top'}, ${legendStops})` }} />
                  <div className="legend-scale"><span>{selected ? '0' : config.fmt(max)}</span><span>{selected ? legendMax.toFixed(1) : '0'}</span></div>
                </div>
              </div>
              {selected && fireStatus === 'loading' && <p className="map-status">Loading fires…</p>}
              {selected && fireStatus === 'error' && <p className="map-status">Could not load fire polygons.</p>}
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
