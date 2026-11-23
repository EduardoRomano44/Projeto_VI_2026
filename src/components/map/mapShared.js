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

export const fireTitle = (row) => row.local || row.freguesia || `Fire ${row.id}`;

export function fmtMinutes(minutes) {
  if (minutes === null || minutes === undefined) return '-';
  if (minutes < 60) return `${Math.round(minutes)} min`;
  return `${Math.floor(minutes / 60)} h ${Math.round(minutes % 60)} min`;
}

export function fmtDate(epochMs) {
  if (epochMs === null || epochMs === undefined) return '-';
  return new Date(epochMs).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Lisbon' });
}
