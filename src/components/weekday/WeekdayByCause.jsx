import { useEffect, useMemo, useState } from 'react';
import IndexBars, { fmtIndexDiff, indexSpread } from './IndexBars.jsx';
import WeekdayFilters, { fmtMetric, fmtMetricPerDay } from './WeekdayFilters.jsx';
import { causes } from '../../data/aggregate.js';
import { filterCalendar, getCalendarFires, weekdayIndex } from '../../data/weekday.js';
import { fmtCount } from '../map/mapShared.js';
import { useI18n } from '../../i18n.jsx';
import '../map/map.css';

const LARGE_FIRE_HA = 100;
const SMALL_SAMPLE = 300;
const ALL = { key: 'all', tipo: null, color: '#6d725f' };

export default function WeekdayByCause({ years, filters, setFilters, onViewMap }) {
  const { t } = useI18n();
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    const onKey = (event) => { if (event.key === 'Escape') setSelected(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const toggleBar = (cause, weekday) => setSelected((current) => (current?.cause === cause && current.weekday === weekday ? null : { cause, weekday }));

  const panels = useMemo(() => {
    const base = filterCalendar(getCalendarFires(), {
      year: filters.year,
      district: filters.district,
      minArea: filters.metric === 'count' && filters.largeOnly ? LARGE_FIRE_HA : null,
    });
    const periodYears = filters.year === null ? years : [filters.year];
    return [ALL, ...causes].map((cause) => {
      const items = cause.tipo === null ? base : filterCalendar(base, { cause: cause.tipo });
      return { cause, n: items.length, data: weekdayIndex(items, filters.metric, periodYears) };
    });
  }, [filters, years]);

  const labels = t('weekdays');
  const longNames = t('weekdaysLong');

  const tooltipFor = (title) => (item) => (
    <>
      <strong className="scatter-tooltip-title">{longNames[item.weekday]}</strong>
      <span className="scatter-tooltip-place">{title}</span>
      <dl>
        <div><dt>{t(`weekday.metric.${filters.metric}`)}</dt><dd>{fmtMetric(filters.metric, item.total)}</dd></div>
        <div><dt>{t('weekday.perDay')}</dt><dd>{fmtMetricPerDay(filters.metric, item.perDay)}</dd></div>
        <div><dt>{t('weekday.vsAverage')}</dt><dd>{item.index === null ? t('weekday.noData') : fmtIndexDiff(item.index)}</dd></div>
      </dl>
    </>
  );

  return (
    <main className="dashboard analysis-dashboard weekday-dashboard" id="weekday">
      <div className="chart-heading">
        <p className="section-kicker">{t('nav.weekday')}</p>
        <h1>{t('weekday.causes.title')}</h1>
      </div>
      <div className="analysis-top">
        <WeekdayFilters years={years} filters={filters} setFilters={setFilters} />
      </div>
      <section className="weekday-results">
        {selected && (
          <button type="button" className="analysis-view-fire" onClick={() => onViewMap({ year: filters.year, district: filters.district, cause: [ALL, ...causes].find((cause) => cause.key === selected.cause).tipo })}>{t('weekday.viewOnMap')} →</button>
        )}
        <div className="weekday-multiples">
          {panels.map(({ cause, n, data }) => {
            const title = cause.tipo === null ? t('weekday.allCauses') : t(`series.${cause.key}`);
            return (
              <article key={cause.key} className="weekday-panel">
                <header>
                  <span className="legend-swatch" style={{ backgroundColor: cause.color }} />
                  <strong>{title}</strong>
                  <em>{t('weekday.fires', { n: fmtCount(n) })}</em>
                </header>
                <IndexBars data={data} labels={labels} color={cause.color} spread={indexSpread(data.map((item) => item.index))} width={360} height={210} compact noDataLabel="—" ariaLabel={title} renderTooltip={tooltipFor(title)} selected={selected?.cause === cause.key ? selected.weekday : null} onSelect={(weekday) => toggleBar(cause.key, weekday)} />
                {n < SMALL_SAMPLE && <p className="weekday-warning">{t('weekday.smallSample')}</p>}
              </article>
            );
          })}
        </div>
      </section>
    </main>
  );
}
