import { useEffect, useMemo, useRef, useState } from 'react';
import { format, max, scaleLinear, scaleSqrt } from 'd3';
import { aggregate, filterFires } from '../data/aggregate.js';
import { getLoadedData } from '../data/loadData.js';
import { useI18n } from '../i18n.jsx';
import { METRICS } from './map/mapShared.js';
import './map/map.css';
import './changes.css';

export const CHANGE_COLORS = { up: '#d4452b', down: '#2f6fb5', flat: '#9a9a8a' };

const LIST_SIZE = 8;
const MARGIN = { top: 40, bottom: 46, side: 150 };
const LABEL_GAP = 14;
const compact = format('.3~s');

const colorOf = (delta) => (delta > 0 ? CHANGE_COLORS.up : delta < 0 ? CHANGE_COLORS.down : CHANGE_COLORS.flat);
const signOf = (value) => (value > 0 ? '+' : value < 0 ? '-' : '');
const fmtPct = (pct) => (pct === null ? '-' : `${signOf(pct)}${Math.abs(pct * 100).toFixed(0)}%`);

function spread(items, gap, min, maxY) {
  const sorted = [...items].sort((a, b) => a.y - b.y).map((item) => ({ ...item }));
  sorted.forEach((item, i) => { item.y = Math.max(item.y, i ? sorted[i - 1].y + gap : min); });
  for (let i = sorted.length - 1; i >= 0; i -= 1) {
    const limit = i === sorted.length - 1 ? maxY : sorted[i + 1].y - gap;
    sorted[i].y = Math.min(sorted[i].y, limit);
  }
  return new Map(sorted.map((item) => [item.code, item.y]));
}

function useSize(ref) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize({ width, height });
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref]);
  return size;
}

const CELL = 56; // px width of one year slot in the picker

/** Year picker: the selected pair stays centred while the timeline slides beneath it (click, drag, wheel or arrow keys). */
function YearRange({ years, yearB, onChange, label }) {
  const ascending = useMemo(() => [...years].reverse(), [years]);
  const count = ascending.length;
  const committed = ascending.indexOf(yearB) - 1; // first year of the committed pair
  // While dragging/scrolling only this local position moves; the chart updates once it settles.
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

  const stageRef = useRef(null);
  const { width, height } = useSize(stageRef);

  const byDistrictA = useMemo(() => aggregate(filterFires(fires, { ano: yearA }), 'di'), [fires, yearA]);
  const byDistrictB = useMemo(() => aggregate(filterFires(fires, { ano: yearB }), 'di'), [fires, yearB]);

  const rows = useMemo(() => meta.distritos.map(({ code, name }) => {
    const a = config.pick(byDistrictA.get(code));
    const b = config.pick(byDistrictB.get(code));
    const delta = b - a;
    return { code, name, a, b, delta, pct: a > 0 ? delta / a : null };
  }), [meta, config, byDistrictA, byDistrictB]);

  const rankValue = (row) => (mode === 'abs' ? row.delta : row.pct);
  const increases = useMemo(
    () => rows.filter((row) => (rankValue(row) ?? 0) > 0).sort((x, y) => rankValue(y) - rankValue(x)).slice(0, LIST_SIZE),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rows, mode],
  );
  const decreases = useMemo(
    () => rows.filter((row) => (rankValue(row) ?? 0) < 0).sort((x, y) => rankValue(x) - rankValue(y)).slice(0, LIST_SIZE),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rows, mode],
  );

  const togglePin = (code) => setPinned((current) => (current.includes(code) ? current.filter((item) => item !== code) : [...current, code]));
  const clearPins = () => setPinned([]);

  const showDelta = (row) => (mode === 'abs'
    ? `${signOf(row.delta)}${config.fmt(Math.abs(row.delta))}`
    : fmtPct(row.pct));
  const showSecondary = (row) => (mode === 'abs' ? fmtPct(row.pct) : `${signOf(row.delta)}${config.fmt(Math.abs(row.delta))}`);

  // ---- chart geometry ----
  const innerHeight = height - MARGIN.top - MARGIN.bottom;
  const xA = MARGIN.side;
  const xB = width - MARGIN.side;
  const ready = width > 0 && height > 0 && xB - xA > 60;
  const top = max(rows, (row) => Math.max(row.a, row.b)) || 1;
  const y = scaleLinear().domain([0, top]).range([height - MARGIN.bottom, MARGIN.top]);
  const strength = scaleSqrt()
    .domain([0, max(rows, (row) => Math.abs(rankValue(row) ?? 0)) || 1])
    .range([0, 1]);
  const leftY = ready ? spread(rows.map((row) => ({ code: row.code, y: y(row.a) })), LABEL_GAP, MARGIN.top, height - MARGIN.bottom) : new Map();
  const rightY = ready ? spread(rows.map((row) => ({ code: row.code, y: y(row.b) })), LABEL_GAP, MARGIN.top, height - MARGIN.bottom) : new Map();

  const activeRows = rows.filter((row) => hover === row.code || pinned.includes(row.code));
  const badgeText = (row) => (mode === 'abs' ? `${signOf(row.delta)}${compact(Math.abs(row.delta))}` : fmtPct(row.pct));
  const badgeY = ready
    ? spread(activeRows.map((row) => ({ code: row.code, y: (y(row.a) + y(row.b)) / 2 })), 22, MARGIN.top + 11, height - MARGIN.bottom - 11)
    : new Map();
  const focusing = hover !== null || pinned.length > 0;
  const isActive = (code) => hover === code || pinned.includes(code);
  const drawOrder = [...rows].sort((p, q) => Number(isActive(p.code)) - Number(isActive(q.code)));

  const onLeave = () => setHover(null);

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
        <section className="map-stage changes-stage" ref={stageRef} aria-label={t('changes.aria')}>
          {ready && (
            <svg className="slope-svg" width={width} height={height} role="img" aria-label={t('changes.aria')}>
              {[[xA, yearA], [xB, yearB]].map(([x, year]) => (
                <g key={year + String(x)}>
                  <line className="slope-axis" x1={x} x2={x} y1={MARGIN.top - 8} y2={height - MARGIN.bottom + 8} />
                  <text className="slope-year" x={x} y={MARGIN.top - 18} textAnchor="middle">{year}</text>
                </g>
              ))}
              {drawOrder.map((row) => {
                const active = isActive(row.code);
                const dim = focusing && !active;
                const color = colorOf(row.delta);
                const power = strength(Math.abs(rankValue(row) ?? 0));
                const widthPx = active ? Math.max(3.5, 1.5 + power * 3.5) : 1.5 + power * 3.5;
                const opacity = dim ? 0.08 : active ? 1 : 0.3 + power * 0.6;
                const y1 = y(row.a);
                const y2 = y(row.b);
                return (
                  <g key={row.code} className={`slope ${active ? 'active' : ''} ${dim ? 'dim' : ''}`}>
                    <line x1={xA} y1={y1} x2={xB} y2={y2} stroke={color} strokeWidth={widthPx} strokeLinecap="round" opacity={opacity} />
                    <circle cx={xA} cy={y1} r={active ? 5 : 3} fill={color} opacity={opacity} />
                    <circle cx={xB} cy={y2} r={active ? 5 : 3} fill={color} opacity={opacity} />
                    <line className="slope-hit" x1={xA} y1={y1} x2={xB} y2={y2} onMouseEnter={() => setHover(row.code)} onMouseLeave={onLeave} onClick={() => togglePin(row.code)} />
                    <g className="slope-label" opacity={dim ? 0.2 : 1} fontWeight={active ? 700 : 400} onMouseEnter={() => setHover(row.code)} onMouseLeave={onLeave} onClick={() => togglePin(row.code)}>
                      <text x={xA - 12} y={leftY.get(row.code)} dy=".32em" textAnchor="end">{row.name} <tspan className="slope-num">{compact(row.a)}</tspan></text>
                      <text x={xB + 12} y={rightY.get(row.code)} dy=".32em" textAnchor="start">
                        <tspan className="slope-num">{compact(row.b)}</tspan> {row.name}
                      </text>
                    </g>
                  </g>
                );
              })}
              <g className="slope-badges" pointerEvents="none">
                {activeRows.map((row) => {
                  const text = badgeText(row);
                  const w = text.length * 7.5 + 16;
                  const cx = (xA + xB) / 2;
                  const cy = badgeY.get(row.code);
                  return (
                    <g key={row.code} transform={`translate(${cx}, ${cy})`}>
                      <rect x={-w / 2} y={-10} width={w} height={20} rx={10} fill="#fffdf7" stroke={colorOf(row.delta)} strokeWidth={1.5} />
                      <text textAnchor="middle" dy=".34em" fill={colorOf(row.delta)}>{text}</text>
                    </g>
                  );
                })}
              </g>
            </svg>
          )}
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
