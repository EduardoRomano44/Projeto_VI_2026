import { useEffect, useRef } from 'react';
import { COVERS, MONTHS, fireTitle, fmtArea, fmtCount, fmtDate, fmtMinutes } from './mapShared.js';

const orDash = (value) => (value === null || value === undefined || value === '' ? '-' : value);
const areaOrDash = (value) => (value === null || value === undefined ? '-' : `${fmtArea(value)} ha`);

export function StatCards({ year, setYear, years, summary, scopeLabel }) {
  const average = summary.n ? summary.area_ha / summary.n : 0;
  return (
    <div className="stat-grid">
      <label className="stat-card year-card">
        <span>Year</span>
        <select value={year} onChange={(event) => setYear(Number(event.target.value))}>
          {years.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
      </label>
      <div className="stat-card"><span>Total wildfires</span><strong>{fmtCount(summary.n)}</strong><em>{scopeLabel}</em></div>
      <div className="stat-card"><span>Total burned area</span><strong>{fmtArea(summary.area_ha)} <small>ha</small></strong><em>{scopeLabel}</em></div>
      <div className="stat-card"><span>Avg. per fire</span><strong>{fmtArea(average)} <small>ha</small></strong><em>Burned area / fire</em></div>
    </div>
  );
}

export function FilterBar({ filters, onChange, causes }) {
  const set = (key) => (event) => onChange({ ...filters, [key]: event.target.value });
  return (
    <div className="filter-bar">
      <label className="filter"><span>Cause</span>
        <select value={filters.cause} onChange={set('cause')}>
          <option value="">All causes</option>
          {causes.map((cause) => <option key={cause} value={cause}>{cause}</option>)}
        </select>
      </label>
      <label className="filter"><span>Month</span>
        <select value={filters.month} onChange={set('month')}>
          <option value="">All months</option>
          {MONTHS.map((month, index) => <option key={month} value={index + 1}>{month}</option>)}
        </select>
      </label>
      <label className="filter"><span>Land cover</span>
        <select value={filters.cover} onChange={set('cover')}>
          <option value="">All covers</option>
          {COVERS.map((cover) => <option key={cover.key} value={cover.key}>{cover.label}</option>)}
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
            <span className="rank-value">{metric.fmt(row.value)}</span>
          </button>
        </li>
      ))}
    </ol>
  );
}

export function FireList({ fires, selectedFire, onSelect, onHover }) {
  const selectedRef = useRef(null);
  useEffect(() => {
    selectedRef.current?.scrollIntoView({ block: 'nearest' });
  }, [selectedFire]);
  if (!fires.length) return <p className="map-note">No fires to show.</p>;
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
            <span className="rank-name">{fireTitle(fire)}<small>{fire.causa_tipo ?? 'Unknown cause'}</small></span>
            <span className="rank-value">{fmtArea(fire.area_ha)} ha</span>
          </button>
        </li>
      ))}
    </ol>
  );
}

export function FireCard({ fire, districtName, municipalityName, onClose }) {
  const month = fire.mes ? MONTHS[fire.mes - 1] : '-';
  return (
    <section className="fire-card" aria-label="Fire details">
      <div className="fire-card-head">
        <div>
          <h3>{fireTitle(fire)}</h3>
          <p>{[fire.freguesia, municipalityName, districtName].filter(Boolean).join(' · ')}{fire.loc_inferida ? ' (location inferred)' : ''}</p>
        </div>
        <button onClick={onClose} aria-label="Close fire details">×</button>
      </div>
      <dl>
        <div><dt>Burned area</dt><dd>{areaOrDash(fire.area_ha_total ?? fire.area_ha)}</dd></div>
        <div><dt>Start</dt><dd>{fmtDate(fire.inicio)} ({month})</dd></div>
        <div><dt>Cause</dt><dd>{orDash(fire.causa_tipo)}{fire.causa_cod ? ` (${fire.causa_cod})` : ''}</dd></div>
        <div><dt>First intervention</dt><dd>{fmtMinutes(fire.t1i_min)}</dd></div>
        <div><dt>Duration</dt><dd>{fmtMinutes(fire.dur_min)}</dd></div>
        <div><dt>SGIF id</dt><dd>{orDash(fire.sgif)}</dd></div>
        <div><dt>Forest</dt><dd>{areaOrDash(fire.pov)}</dd></div>
        <div><dt>Shrubland</dt><dd>{areaOrDash(fire.mato)}</dd></div>
        <div><dt>Agricultural</dt><dd>{areaOrDash(fire.agri)}</dd></div>
      </dl>
    </section>
  );
}
