import { useEffect, useMemo, useState } from 'react';
import { rollup, scaleSequentialSqrt } from 'd3';
import { aggregate, filterFires } from '../../data/aggregate.js';
import { loadDistrictGeometry, loadFireGeometry, loadMunicipalityGeometry } from '../../data/loadData.js';
import { NO_FILTERS, applyFilters, palette } from './mapShared.js';

export function useMapData({ meta, fires, year, config, selected, filters = NO_FILTERS }) {
  const names = useMemo(() => new Map(meta.distritos.map((item) => [item.code, item.name])), [meta]);
  const muniNames = useMemo(() => new Map(meta.concelhos.map((item) => [item.code, item.name])), [meta]);
  const causes = useMemo(
    () => [...rollup(fires, (group) => group.length, (fire) => fire.causa_tipo ?? 'Desconhecida')]
      .sort((a, b) => b[1] - a[1])
      .map(([cause]) => cause),
    [fires],
  );
  const yearFires = useMemo(
    () => filterFires(fires, { ano: year }).map((fire) => applyFilters(fire, filters)).filter(Boolean),
    [fires, year, filters],
  );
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
  return { names, muniNames, causes, byDistrict, districtFires, summary, fireRows, districtRows, max, color };
}

function currentFireStatus(selected, fireState, key) {
  if (!selected) return 'idle';
  return fireState.key === key ? fireState.status : 'loading';
}

export function useMapGeometry(year, selected) {
  const [geo, setGeo] = useState(null);
  const [muniGeo, setMuniGeo] = useState(null);
  const [geoError, setGeoError] = useState(false);
  const [fireState, setFireState] = useState({ key: null, data: null, status: 'idle' });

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

  const key = `${year}/${selected}`;
  return {
    geo,
    muniGeo,
    geoError,
    fireStatus: currentFireStatus(selected, fireState, key),
    fireCollection: selected && fireState.key === key ? fireState.data : null,
  };
}
