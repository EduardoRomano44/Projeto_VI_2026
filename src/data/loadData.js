const dataUrl = (path) => `${import.meta.env.BASE_URL}data/${path}`;

let cache = null;
let dataPromise = null;
const geometryCache = new Map();

async function fetchJson(path) {
  const response = await fetch(dataUrl(path));
  if (!response.ok) throw new Error(`Failed to load ${path}: ${response.status}`);
  return response.json();
}

function columnarToObjects({ columns, rows }) {
  const length = rows[columns[0]]?.length ?? 0;
  return Array.from({ length }, (_, index) => Object.fromEntries(columns.map((column) => [column, rows[column][index]])));
}

export function loadData() {
  if (!dataPromise) {
    dataPromise = Promise.all([fetchJson('meta.json'), fetchJson('fires.json')])
      .then(([meta, fires]) => {
        cache = { meta, fires: columnarToObjects(fires) };
        return cache;
      })
      .catch((error) => {
        dataPromise = null;
        throw error;
      });
  }
  return dataPromise;
}

export function getLoadedData() {
  return cache;
}

export function loadFireGeometry(ano, di) {
  const key = `${ano}/${di}`;
  if (!geometryCache.has(key)) {
    const promise = fetchJson(`geo/fires/${key}.json`).catch((error) => {
      geometryCache.delete(key);
      throw error;
    });
    geometryCache.set(key, promise);
  }
  return geometryCache.get(key);
}

let districtGeometryPromise = null;

let municipalityGeometryPromise = null;

export function loadDistrictGeometry() {
  if (!districtGeometryPromise) {
    districtGeometryPromise = fetchJson('geo/distritos.json').catch((error) => {
      districtGeometryPromise = null;
      throw error;
    });
  }
  return districtGeometryPromise;
}

export function loadMunicipalityGeometry() {
  if (!municipalityGeometryPromise) {
    municipalityGeometryPromise = fetchJson('geo/concelhos.json').catch((error) => {
      municipalityGeometryPromise = null;
      throw error;
    });
  }
  return municipalityGeometryPromise;
}
