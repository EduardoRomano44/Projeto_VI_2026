import { format, interpolateYlOrRd } from 'd3';
import { causes, getCauseDescription } from '../../data/aggregate.js';

export const WIDTH = 600;
export const HEIGHT = 780;

export const fmtCount = format(',d');
export const fmtArea = format(',.2f');

export const withUnit = (text, unit) => (unit ? `${text} ${unit}` : text);

export const palette = (t) => interpolateYlOrRd(0.08 + 0.92 * t);

export const METRICS = {
  count: { pick: (stats) => stats?.n ?? 0, fmt: fmtCount, unit: '' },
  area: { pick: (stats) => stats?.area_ha ?? 0, fmt: fmtArea, unit: 'ha' },
};

export const COVERS = [
  { key: 'pov', labelKey: 'series.forest' },
  { key: 'mato', labelKey: 'series.shrubland' },
  { key: 'agri', labelKey: 'series.agricultural' },
];

export function causeLabel(tipo, t) {
  const cause = causes.find((item) => item.tipo === tipo);
  return cause ? t(`series.${cause.key}`) : tipo;
}

export function causeDescription(code, t) {
  const desc = code ? getCauseDescription(code) : null;
  return desc ? t('causeDesc')[desc] ?? desc : null;
}

export const NO_FILTERS = { cause: '', month: '', cover: '' };
export const hasFilters = (filters) => Boolean(filters.cause || filters.month || filters.cover);

export function applyFilters(fire, { cause, month, cover }) {
  if (cause && (fire.causa_tipo ?? 'Desconhecida') !== cause) return null;
  if (month && fire.mes !== Number(month)) return null;
  if (!cover) return fire;
  const hectares = fire[cover];
  if (!hectares) return null; 
  return { ...fire, area_ha: hectares, area_ha_total: fire.area_ha };
}

export const fireTitle = (row, t) => row.local || row.freguesia || t('fire.title', { id: row.id });

export function fmtMinutes(minutes) {
  if (minutes === null || minutes === undefined) return '-';
  if (minutes < 60) return `${Math.round(minutes)} min`;
  return `${Math.floor(minutes / 60)} h ${Math.round(minutes % 60)} min`;
}

export function fmtDate(epochMs, locale) {
  if (epochMs === null || epochMs === undefined) return '-';
  return new Date(epochMs).toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Lisbon' });
}
