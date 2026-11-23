import { format, interpolateYlOrRd } from 'd3';

export const WIDTH = 600;
export const HEIGHT = 780;

export const fmtCount = format(',d');
export const fmtArea = format(',.2f');

export const palette = (t) => interpolateYlOrRd(0.08 + 0.92 * t);

export const METRICS = {
  count: { label: 'Fire Count', pick: (stats) => stats?.n ?? 0, fmt: fmtCount },
  area: { label: 'Burned Area', pick: (stats) => stats?.area_ha ?? 0, fmt: fmtArea },
};

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const COVERS = [
  { key: 'pov', label: 'Forest' },
  { key: 'mato', label: 'Shrubland' },
  { key: 'agri', label: 'Agricultural' },
];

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

export const fireTitle =(row) => row.local || row.freguesia || `Fire ${row.id}`;

export function fmtMinutes(minutes) {
  if (minutes === null || minutes === undefined) return '-';
  if (minutes < 60) return `${Math.round(minutes)} min`;
  return `${Math.floor(minutes / 60)} h ${Math.round(minutes % 60)} min`;
}

export function fmtDate(epochMs) {
  if (epochMs === null || epochMs === undefined) return '-';
  return new Date(epochMs).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Lisbon' });
}
