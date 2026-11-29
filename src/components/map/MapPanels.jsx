import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../../i18n.jsx';
import { COVERS, causeDescription, causeLabel, fireTitle, fmtArea, fmtCount, fmtDate, fmtMinutes, withUnit } from './mapShared.js';

const orDash = (value) => (value === null || value === undefined || value === '' ? '-' : value);
const areaOrDash = (value) => (value === null || value === undefined ? '-' : `${fmtArea(value)} ha`);

export function StatCards({ year, setYear, years, summary, scopeLabel }) {
  const { t } = useI18n();
  const average = summary.n ? summary.area_ha / summary.n : 0;
  return (
    <div className="stat-grid">
      <label className="stat-card year-card">
        <span>{t('stat.year')}</span>
        <select value={year} onChange={(event) => setYear(Number(event.target.value))}>
          {years.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
      </label>
      <div className="stat-card"><span>{t('stat.totalFires')}</span><strong>{fmtCount(summary.n)}</strong><em>{scopeLabel}</em></div>
      <div className="stat-card"><span>{t('stat.totalArea')}</span><strong>{fmtArea(summary.area_ha)} <small>ha</small></strong><em>{scopeLabel}</em></div>
      <div className="stat-card"><span>{t('stat.avg')}</span><strong>{fmtArea(average)} <small>ha</small></strong><em>{t('stat.avgNote')}</em></div>
    </div>
  );
}

export function FilterBar({ filters, onChange, causes }) {
  const { t } = useI18n();
  const set = (key) => (event) => onChange({ ...filters, [key]: event.target.value });
  return (
    <div className="filter-bar">
      <label className="filter"><span>{t('filter.cause')}</span>
        <select value={filters.cause} onChange={set('cause')}>
          <option value="">{t('filter.allCauses')}</option>
          {causes.map((cause) => <option key={cause} value={cause}>{causeLabel(cause, t)}</option>)}
        </select>
      </label>
      <label className="filter"><span>{t('filter.month')}</span>
        <select value={filters.month} onChange={set('month')}>
          <option value="">{t('filter.allMonths')}</option>
          {t('months').map((month, index) => <option key={month} value={index + 1}>{month}</option>)}
        </select>
      </label>
      <label className="filter"><span>{t('filter.cover')}</span>
        <select value={filters.cover} onChange={set('cover')}>
          <option value="">{t('filter.allCovers')}</option>
          {COVERS.map((cover) => <option key={cover.key} value={cover.key}>{t(cover.labelKey)}</option>)}
        </select>
      </label>
    </div>
  );
}

export function DistrictList({ rows, metric, onSelect, onHover }) {
  return (
    <ol className="rank-list" onMouseLeave={() => onHover(null)}>
      {rows.map((row, index) => (
        <li key={row.code}>
          <button onClick={() => onSelect(row.code)} onMouseEnter={() => onHover(row.code)} onFocus={() => onHover(row.code)} onBlur={() => onHover(null)}>
            <span className="rank-index">{index + 1}</span>
            <span className="rank-name">{row.name}</span>
            <span className="rank-value">{withUnit(metric.fmt(row.value), metric.unit)}</span>
          </button>
        </li>
      ))}
    </ol>
  );
}

export function FireList({ fires, selectedFire, onSelect, onHover }) {
  const { t } = useI18n();
  const selectedRef = useRef(null);
  useEffect(() => {
    selectedRef.current?.scrollIntoView({ block: 'nearest' });
  }, [selectedFire]);
  if (!fires.length) return <p className="map-note">{t('fire.none')}</p>;
  return (
    <ol className="rank-list fire-list" onMouseLeave={() => onHover(null)}>
      {fires.map((fire) => (
        <li key={fire.id}>
          <button
            ref={fire.id === selectedFire ? selectedRef : undefined}
            className={fire.id === selectedFire ? 'selected' : ''}
            onClick={() => onSelect(fire.id)}
            onMouseEnter={() => onHover(fire.id)}
            onFocus={() => onHover(fire.id)}
            onBlur={() => onHover(null)}
          >
            <span className="rank-name">{fireTitle(fire, t)}<small>{fire.causa_tipo ? causeLabel(fire.causa_tipo, t) : t('fire.unknownCause')}</small></span>
            <span className="rank-value">{fmtArea(fire.area_ha)} ha</span>
          </button>
        </li>
      ))}
    </ol>
  );
}

function CauseDescription({ label, text }) {
  const valueRef = useRef(null);
  const [truncated, setTruncated] = useState(false);
  const measure = () => setTruncated(Boolean(valueRef.current) && valueRef.current.scrollWidth > valueRef.current.clientWidth);
  useEffect(measure, [text]);
  return (
    <div
      className={`fire-card-desc ${truncated ? 'cause-hint' : ''}`}
      data-hint={truncated ? text : undefined}
      tabIndex={truncated ? 0 : undefined}
      onMouseEnter={measure}
    >
      <dt>{label}</dt>
      <dd ref={valueRef}>{text}</dd>
    </div>
  );
}

export function FireCard({ fire, districtName, municipalityName, onClose }) {
  const { t, locale } = useI18n();
  return (
    <section className="fire-card" aria-label={t('fire.details')}>
      <div className="fire-card-head">
        <div>
          <h3>{fireTitle(fire, t)}</h3>
          <p>{[fire.freguesia, municipalityName, districtName].filter(Boolean).join(' · ')}{fire.loc_inferida ? t('fire.inferred') : ''}</p>
        </div>
        <button onClick={onClose} aria-label={t('fire.close')}>×</button>
      </div>
      <dl>
        <div><dt>{t('fire.area')}</dt><dd>{areaOrDash(fire.area_ha_total ?? fire.area_ha)}</dd></div>
        <div><dt>{t('fire.start')}</dt><dd>{fmtDate(fire.inicio, locale)}</dd></div>
        <div><dt>{t('fire.cause')}</dt><dd>{fire.causa_tipo ? causeLabel(fire.causa_tipo, t) : '-'}</dd></div>
        <div><dt>{t('fire.firstIntervention')}</dt><dd>{fmtMinutes(fire.t1i_min)}</dd></div>
        <div><dt>{t('fire.duration')}</dt><dd>{fmtMinutes(fire.dur_min)}</dd></div>
        <CauseDescription label={t('fire.causeDescription')} text={orDash(causeDescription(fire.causa_cod, t))} />
        <div><dt>{t('series.forest')}</dt><dd>{areaOrDash(fire.pov)}</dd></div>
        <div><dt>{t('series.shrubland')}</dt><dd>{areaOrDash(fire.mato)}</dd></div>
        <div><dt>{t('series.agricultural')}</dt><dd>{areaOrDash(fire.agri)}</dd></div>
      </dl>
    </section>
  );
}
