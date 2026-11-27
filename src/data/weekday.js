import { sum } from 'd3';
import { getLoadedData } from './loadData.js';

const UNKNOWN_CAUSE = 'Desconhecida';
const WEEKDAY_KEYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const lisbonParts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Lisbon', weekday: 'short' });

export const WEEKDAY_METRICS = {
  count: () => 1,
  area: (fire) => fire.area_ha ?? 0,
};

let calendarCache = null;

// Each fire with its weekday (0 = Monday) in Lisbon time.
export function getCalendarFires() {
  if (calendarCache) return calendarCache;
  calendarCache = getLoadedData().fires
    .filter((fire) => fire.inicio !== null && fire.inicio !== undefined)
    .map((fire) => {
      const parts = Object.fromEntries(lisbonParts.formatToParts(new Date(fire.inicio)).map(({ type, value }) => [type, value]));
      return { fire, weekday: WEEKDAY_KEYS.indexOf(parts.weekday) };
    });
  return calendarCache;
}

// How many Mondays, Tuesdays... each month has across the given years: counts[month][weekday].
function calendarDays(years) {
  const counts = Array.from({ length: 12 }, () => Array(7).fill(0));
  years.forEach((year) => {
    for (let date = new Date(Date.UTC(year, 0, 1)); date.getUTCFullYear() === year; date.setUTCDate(date.getUTCDate() + 1)) {
      counts[date.getUTCMonth()][(date.getUTCDay() + 6) % 7] += 1;
    }
  });
  return counts;
}

export function filterCalendar(items, { year = null, cause = null, district = null, minArea = null } = {}) {
  return items.filter(({ fire }) => (year === null || fire.ano === year)
    && (cause === null || (fire.causa_tipo ?? UNKNOWN_CAUSE) === cause)
    && (district === null || fire.di === district)
    && (minArea === null || (fire.area_ha ?? 0) > minArea));
}

// Index 100 = average day. A weekday's rate is its total divided by how many times that weekday occurs in the period.
// Weekdays without any fire have no index and are left out of the average.
function toIndex(totals, days) {
  const rates = totals.map((total, weekday) => (total > 0 && days[weekday] ? total / days[weekday] : null));
  const present = rates.filter((rate) => rate !== null);
  const mean = present.length ? sum(present) / present.length : 0;
  return totals.map((total, weekday) => ({ weekday, total, perDay: rates[weekday] ?? 0, index: mean && rates[weekday] !== null ? (rates[weekday] / mean) * 100 : null }));
}

export function weekdayIndex(items, metric, years) {
  const daysByMonth = calendarDays(years);
  const days = Array.from({ length: 7 }, (_, weekday) => sum(daysByMonth, (row) => row[weekday]));
  const totals = Array(7).fill(0);
  items.forEach((item) => { totals[item.weekday] += WEEKDAY_METRICS[metric](item.fire); });
  return toIndex(totals, days);
}
