import { format } from 'd3';
import { getLoadedData } from '../../data/loadData.js';
import { fmtArea, fmtCount } from '../map/mapShared.js';
import { useI18n } from '../../i18n.jsx';

const METRICS = ['count', 'area'];
const fmtRate = format(',.2f');

export const fmtMetric = (metric, value) => (metric === 'area' ? `${fmtArea(value)} ha` : fmtCount(value));
export const fmtMetricPerDay = (metric, value) => (metric === 'area' ? `${fmtArea(value)} ha` : fmtRate(value));

export default function WeekdayFilters({ years, filters, setFilters }) {
  const { t } = useI18n();
  const { meta } = getLoadedData();
  const update = (key, value) => setFilters((current) => ({ ...current, [key]: value }));

  return (
    <div className="analysis-controls">
      <div className="button-control">
        <span>{t('weekday.metric')}</span>
        <div className="toggle-buttons">
          {METRICS.map((metric) => (
            <button key={metric} className={filters.metric === metric ? 'selected' : ''} onClick={() => update('metric', metric)}>{t(`weekday.metric.${metric}`)}</button>
          ))}
        </div>
      </div>
      <label>
        <span>{t('stat.year')}</span>
        <select value={filters.year ?? ''} onChange={(event) => update('year', event.target.value ? Number(event.target.value) : null)}>
          <option value="">{t('weekday.allYears')}</option>
          {[...years].sort((a, b) => a - b).map((year) => <option key={year} value={year}>{year}</option>)}
        </select>
      </label>
      <label>
        <span>{t('analysis.district')}</span>
        <select value={filters.district ?? ''} onChange={(event) => update('district', event.target.value || null)}>
          <option value="">{t('map.allDistricts')}</option>
          {meta.distritos.map((item) => <option key={item.code} value={item.code}>{item.name}</option>)}
        </select>
      </label>
      {filters.metric === 'count' && (
        <label className="checkbox-control">
          <input type="checkbox" checked={filters.largeOnly} onChange={(event) => update('largeOnly', event.target.checked)} />
          <span>{t('weekday.largeOnly')}</span>
        </label>
      )}
    </div>
  );
}
