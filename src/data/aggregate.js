import { median, rollup, sum } from 'd3';
import { getLoadedData } from './loadData.js';

export const coverages = [
  { key: 'forest', label: 'Forest Stands', color: '#74bb42' },
  { key: 'shrubland', label: 'Shrubland', color: '#f5aa3c' },
  { key: 'agricultural', label: 'Agricultural', color: '#a590d4' },
];

export const causes = [
  { key: 'negligent', tipo: 'Negligente', label: 'Negligent', color: '#f2c94c' },
  { key: 'intentional', tipo: 'Intencional', label: 'Intentional', color: '#c62828' },
  { key: 'rekindling', tipo: 'Reacendimento', label: 'Rekindling', color: '#8d4e2a' },
  { key: 'natural', tipo: 'Natural', label: 'Natural', color: '#2f80ed' },
  { key: 'unknown', tipo: 'Desconhecida', label: 'Unknown', color: '#9e9e9e' },
];

export const years = Array.from({ length: 12 }, (_, index) => 2025 - index);

const UNKNOWN = 'Desconhecido';
const isNumber = (value) => value !== null && value !== undefined;

export function filterFires(fires, { ano, di, dico, causa_tipo } = {}) {
  return fires.filter((fire) => (ano === undefined || fire.ano === ano)
    && (di === undefined || fire.di === di)
    && (dico === undefined || fire.dico === dico)
    && (causa_tipo === undefined || fire.causa_tipo === causa_tipo));
}

function summarize(fires) {
  const t1i = fires.map((fire) => fire.t1i_min).filter(isNumber);
  const dur = fires.map((fire) => fire.dur_min).filter(isNumber);
  const unclassified = fires.filter((fire) => !isNumber(fire.pov) && !isNumber(fire.mato) && !isNumber(fire.agri));
  return {
    n: fires.length,
    area_ha: sum(fires, (fire) => fire.area_ha),
    pov: sum(fires, (fire) => fire.pov),
    mato: sum(fires, (fire) => fire.mato),
    agri: sum(fires, (fire) => fire.agri),
    sem_classif: sum(unclassified, (fire) => fire.area_ha),
    por_causa: Object.fromEntries(rollup(fires, (group) => group.length, (fire) => fire.causa_tipo)),
    t1i: { mediana: median(t1i) ?? null, n: t1i.length },
    dur: { mediana: median(dur) ?? null, n: dur.length },
  };
}

export function aggregate(fires, key) {
  if (!key) return summarize(fires);
  const keyOf = typeof key === 'function' ? key : (fire) => fire[key] ?? UNKNOWN;
  return rollup(fires, summarize, keyOf);
}

const toRankingRow = (key, label, area, stats) => ({
  key,
  label,
  area,
  forest: stats?.pov ?? 0,
  shrubland: stats?.mato ?? 0,
  agricultural: stats?.agri ?? 0,
  ...Object.fromEntries(causes.map((cause) => [cause.key, stats?.por_causa?.[cause.tipo] ?? 0])),
});

export function getDistricts() {
  return getLoadedData()?.meta.distritos ?? [];
}

export function getRankingRows(groupBy, year, district) {
  const data = getLoadedData();
  if (!data) return [];
  const { meta, fires } = data;
  if (groupBy === 'district') {
    const byDistrict = aggregate(filterFires(fires, { ano: year }), 'di');
    return meta.distritos.map(({ code, name, area_ha }) => toRankingRow(code, name, area_ha, byDistrict.get(code)));
  }
  if (groupBy === 'municipality') {
    const byMunicipality = aggregate(filterFires(fires, { ano: year, di: district }), 'dico');
    return meta.concelhos
      .filter((concelho) => concelho.di === district)
      .map(({ code, name, area_ha }) => toRankingRow(code, name, area_ha, byMunicipality.get(code)));
  }
  const byYear = aggregate(fires, 'ano');
  return meta.anos.map((ano) => toRankingRow(ano, String(ano), meta.area_continente_ha, byYear.get(ano)));
}

export const getCauseDescription = (code) => getLoadedData()?.meta.causas?.[code]?.desc ?? null;
