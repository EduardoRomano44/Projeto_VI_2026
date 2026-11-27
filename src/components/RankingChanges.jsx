import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ascending as compareAsc, descending as compareDesc } from 'd3';
import { aggregate, filterFires } from '../data/aggregate.js';
import { getLoadedData } from '../data/loadData.js';
import { useI18n } from '../i18n.jsx';
import { METRICS } from './map/mapShared.js';
import { CHANGE_COLORS, colorOf, compact, createSlopeChart, fmtPct, signOf } from './slopeChart.js';
import './map/map.css';
import './changes.css';

const LIST_SIZE = 8;

const CELL = 56;

function YearRange({ years, yearB, onChange, label }) {
  const ascending = useMemo(() => [...years].reverse(), [years]);
  const count = ascending.length;
  const committed = ascending.indexOf(yearB) - 1;
  const [pending, setPending] = useState(null);
  const pendingRef = useRef(null);
  const timer = useRef(null);
  const index = pending ?? committed;
  const [dragging, setDragging] = useState(false);
  const drag = useRef(null);
  const lastWheel = useRef(0);

  useEffect(() => () => clearTimeout(timer.current), []);
  const clamp = (i) => Math.min(count - 2, Math.max(0, i));
  const commit = (i) => {
    clearTimeout(timer.current);
    pendingRef.current = null;
    setPending(null);
    onChange(ascending[clamp(i) + 1]);
  };
  const stage = (i, delay) => {
    const target = clamp(i);
    pendingRef.current = target;
    setPending(target);
    clearTimeout(timer.current);
    if (delay !== undefined) timer.current = setTimeout(() => commit(target), delay);
  };
  const select = (i) => stage(i, 220);
  const onKeyDown = (event) => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') select(index - 1);
    else if (event.key === 'ArrowRight' || event.key === 'ArrowUp') select(index + 1);
    else if (event.key === 'Home') select(0);
    else if (event.key === 'End') select(count - 2);
    else return;
    event.preventDefault();
  };
  const onPointerDown = (event) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, start: index, moved: false };
    setDragging(true);
  };
  const onPointerMove = (event) => {
    const state = drag.current;
    if (!state) return;
    const dx = event.clientX - state.x;
    if (Math.abs(dx) > 4) state.moved = true;
    if (state.moved) stage(state.start - Math.round(dx / CELL));
  };
  const onPointerUp = (event) => {
    const state = drag.current;
    drag.current = null;
    setDragging(false);
    if (state?.moved) { if (pendingRef.current !== null) commit(pendingRef.current); return; }
    if (!state) return;
    const box = event.currentTarget.getBoundingClientRect();
    const offset = (event.clientX - (box.left + box.width / 2)) / CELL;
    commit(index + (offset >= 0 ? Math.floor(offset) : Math.floor(offset) + 1));
  };
  const onWheel = (event) => {
    const now = Date.now();
    if (now - lastWheel.current < 140) return;
    lastWheel.current = now;
    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    if (delta) select(index + Math.sign(delta));
  };

  return (
    <div
      className={`year-range ${dragging ? 'dragging' : ''}`}
      style={{ '--cell': `${CELL}px` }}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={ascending[1]}
      aria-valuemax={ascending[count - 1]}
      aria-valuenow={ascending[index + 1]}
      aria-valuetext={`${ascending[index]} → ${ascending[index + 1]}`}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => { drag.current = null; setDragging(false); if (pendingRef.current !== null) commit(pendingRef.current); }}
      onWheel={onWheel}
    >
      <span className="year-pill" aria-hidden="true"><svg width="12" height="8" viewBox="0 0 12 8"><path d="M1 4h9M7.2 1.2 10 4 7.2 6.8" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
      <div className="year-window">
        <div className="year-strip" style={{ transform: `translateX(calc(${-(index + 1)} * var(--cell)))` }}>
          {ascending.map((year, i) => {
            const distance = i < index ? index - i : i > index + 1 ? i - index - 1 : 0;
            return (
              <span key={year} className={`year-cell ${distance === 0 ? 'in' : ''}`} style={{ opacity: [1, 0.7, 0.4, 0.2][Math.min(distance, 3)] }}>{year}</span>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default function RankingChanges({ years, metric, setMetric }) {
  const { t } = useI18n();
  const { meta, fires } = getLoadedData();
  const config = METRICS[metric];

  const [yearB, setYearB] = useState(years[0]);
  const yearA = yearB - 1;
  const [mode, setMode] = useState('abs');
  const [hover, setHover] = useState(null);
  const [pinned, setPinned] = useState([]);
  const [openLists, setOpenLists] = useState({ down: true, up: true });

  const hostRef = useRef(null);
  const chartRef = useRef(null);

  const byDistrictA = useMemo(() => aggregate(filterFires(fires, { ano: yearA }), 'di'), [fires, yearA]);
  const byDistrictB = useMemo(() => aggregate(filterFires(fires, { ano: yearB }), 'di'), [fires, yearB]);

  const rows = useMemo(() => meta.distritos.map(({ code, name }) => {
    const a = config.pick(byDistrictA.get(code));
    const b = config.pick(byDistrictB.get(code));
    const delta = b - a;
    return { code, name, a, b, delta, pct: a > 0 ? delta / a : b > 0 ? Infinity : null };
  }), [meta, config, byDistrictA, byDistrictB]);

  const rankKey = mode === 'abs' ? 'delta' : 'pct';
  const increases = useMemo(
    () => rows.filter((row) => (row[rankKey] ?? 0) > 0).sort((x, y) => compareDesc(x[rankKey], y[rankKey]) || compareDesc(x.delta, y.delta)).slice(0, LIST_SIZE),
    [rows, rankKey],
  );
  const decreases = useMemo(
    () => rows.filter((row) => (row[rankKey] ?? 0) < 0).sort((x, y) => compareAsc(x[rankKey], y[rankKey]) || compareAsc(x.delta, y.delta)).slice(0, LIST_SIZE),
    [rows, rankKey],
  );

  const togglePin = useCallback((code) => setPinned((current) => (current.includes(code) ? current.filter((item) => item !== code) : [...current, code])), []);
  const clearPins = () => setPinned([]);

  const showDelta = (row) => (mode === 'abs'
    ? `${signOf(row.delta)}${config.fmt(Math.abs(row.delta))}`
    : fmtPct(row.pct, t('changes.new')));
  const showSecondary = (row) => (mode === 'abs' ? fmtPct(row.pct, t('changes.new')) : `${signOf(row.delta)}${config.fmt(Math.abs(row.delta))}`);

  useEffect(() => {
    chartRef.current = createSlopeChart(hostRef.current);
    return () => chartRef.current.destroy();
  }, []);

  const chartLabel = t('changes.aria');
  const newLabel = t('changes.new');
  useEffect(() => {
    chartRef.current.update({ rows, yearA, yearB, rankKey, hover, pinned, label: chartLabel, newLabel, onHover: setHover, onToggle: togglePin });
  }, [rows, yearA, yearB, rankKey, hover, pinned, chartLabel, newLabel, togglePin]);

  const renderList = (title, items, direction) => {
    const open = openLists[direction];
    const id = `changes-list-${direction}`;
    const toggle = () => setOpenLists((current) => ({ ...current, [direction]: !current[direction] }));
    const color = CHANGE_COLORS[direction];
    const pointsLeft = (direction === 'down') === open;
    return (
      <section className={`changes-list ${direction} ${open ? 'open' : 'closed'}`} aria-label={title}>
        <button className="side-toggle" onClick={toggle} aria-expanded={open} aria-controls={id} title={t(open ? 'changes.hideList' : 'changes.showList', { title })} style={{ color }}>
          <svg className="side-arrow" width="10" height="12" viewBox="0 0 10 12" aria-hidden="true" style={{ transform: pointsLeft ? 'scaleX(-1)' : undefined }}><path d="M3 1.5 7.5 6 3 10.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <span className="side-title">{title}</span>
          <span className="side-count">{items.length}</span>
        </button>
        <div className="changes-list-body" id={id} inert={!open}>
          {items.length === 0
            ? <p className="map-note">{t('changes.none')}</p>
            : (
              <ol className="rank-list" onMouseLeave={() => setHover(null)}>
                {items.map((row, index) => (
                  <li key={row.code}>
                    <button
                      className={pinned.includes(row.code) ? 'selected' : ''}
                      aria-pressed={pinned.includes(row.code)}
                      onClick={() => togglePin(row.code)}
                      onMouseEnter={() => setHover(row.code)}
                      onFocus={() => setHover(row.code)}
                      onBlur={() => setHover(null)}
                    >
                      <span className="rank-index">{index + 1}</span>
                      <span className="rank-name">{row.name}<small>{compact(row.a)} → {compact(row.b)}</small></span>
                      <span className="rank-value change-value" style={{ color }}>
                        {showDelta(row)}
                        <small>{showSecondary(row)}</small>
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            )}
        </div>
      </section>
    );
  };

  return (
    <main className="dashboard map-dashboard changes-dashboard" id="changes">
      <div className="chart-heading">
        <p className="section-kicker">{t('nav.changes')}</p>
        <h1>{t('changes.title')}</h1>
      </div>
      <div className="map-toolbar changes-toolbar">
        <div className="filter-bar">
          <div className="filter"><span>{t('changes.year')}</span>
            <YearRange years={years} yearB={yearB} onChange={setYearB} label={t('changes.year')} />
          </div>
        </div>
        <div className="changes-toggles">
          <div className="toggle-buttons" role="group" aria-label={t('changes.mode')}>
            {['abs', 'pct'].map((key) => (
              <button key={key} className={mode === key ? 'selected' : ''} onClick={() => setMode(key)}>{t(key === 'abs' ? 'changes.absolute' : 'changes.percent')}</button>
            ))}
          </div>
          <div className="toggle-buttons" role="group" aria-label={t('changes.metric')}>
            {Object.keys(METRICS).map((key) => (
              <button key={key} className={metric === key ? 'selected' : ''} onClick={() => setMetric(key)}>{t(`metric.${key}`)}</button>
            ))}
          </div>
        </div>
      </div>
      <div className={`changes-grid ${openLists.down ? '' : 'left-closed'} ${openLists.up ? '' : 'right-closed'}`}>
        {renderList(t('changes.topDecreases'), decreases, 'down')}
        <section className="map-stage changes-stage" aria-label={t('changes.aria')}>
          <div className="slope-host" ref={hostRef} />
          <div className="pin-bar">
            {pinned.length === 0
              ? <span className="map-note">{t('changes.pinHint')}</span>
              : (
                <>
                  <span className="pin-label">{t('changes.pinned')}</span>
                  {pinned.map((code) => {
                    const row = rows.find((item) => item.code === code);
                    return (
                      <button key={code} className="pin-chip" style={{ borderColor: colorOf(row.delta) }} onClick={() => togglePin(code)} aria-label={t('changes.unpin', { name: row.name })}>
                        {row.name} <span aria-hidden="true">×</span>
                      </button>
                    );
                  })}
                  <button className="pin-clear" onClick={clearPins}>{t('changes.clearPins')}</button>
                </>
              )}
          </div>
        </section>
        {renderList(t('changes.topIncreases'), increases, 'up')}
      </div>
    </main>
  );
}
