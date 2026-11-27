import { useRef, useState } from 'react';
import { scaleBand, scaleLinear } from 'd3';
import useElementSize from '../useElementSize.js';

export const fmtIndexDiff = (index) => {
  if (index === null || index === undefined) return '-';
  const diff = Math.round(index - 100);
  return `${diff > 0 ? '+' : diff < 0 ? '−' : '±'}${Math.abs(diff)}%`;
};

// Half-range of the y axis around 100, rounded up to tens so small multiples can share it.
export const indexSpread = (values) => Math.max(10, Math.ceil(Math.max(0, ...values.filter((value) => value !== null).map((value) => Math.abs(value - 100))) / 10) * 10);

// With `fill`, the chart is drawn at the measured size of its container instead of width × height.
export default function IndexBars({ data, labels, color, spread, width: baseWidth = 760, height: baseHeight = 380, fill = false, compact = false, noDataLabel = '-', ariaLabel, renderTooltip, selected = null, onSelect }) {
  const wrapRef = useRef(null);
  const [hover, setHover] = useState(null);
  const measured = useElementSize(wrapRef, fill);
  const width = fill && measured.width ? measured.width : baseWidth;
  const height = fill && measured.height ? measured.height : baseHeight;
  const margin = compact ? { top: 12, right: 6, bottom: 26, left: 36 } : { top: 24, right: 16, bottom: 36, left: 52 };
  const innerW = width - margin.left - margin.right;
  const innerH = height - margin.top - margin.bottom;
  const x = scaleBand().domain(data.map((item) => item.weekday)).range([0, innerW]).padding(compact ? 0.2 : 0.28);
  // Leave room above and below the axis range so value labels never collide with the weekday labels.
  const labelRoom = compact ? 16 : 22;
  const yMin = Math.max(0, 100 - spread);
  const y = scaleLinear().domain([yMin, 100 + spread]).range([innerH - labelRoom, labelRoom]);
  const steps = compact ? 2 : 4;
  const ticks = Array.from({ length: steps * 2 + 1 }, (_, index) => 100 - spread + (index * spread) / steps).filter((tick) => tick >= yMin);
  const weekendX = x(5) - (x.step() * x.padding()) / 2;

  const move = (event, item) => {
    const box = wrapRef.current.getBoundingClientRect();
    setHover({ item, x: event.clientX - box.left, y: event.clientY - box.top });
  };
  const flip = hover && hover.x > (wrapRef.current?.clientWidth ?? 0) / 2;

  return (
    <div className={`weekday-chart ${fill ? 'fill' : ''}`} ref={wrapRef}>
      <svg className={`weekday-bars ${compact ? 'compact' : ''}`} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={ariaLabel}>
        <g transform={`translate(${margin.left},${margin.top})`}>
          <rect className="weekday-weekend" x={weekendX} width={innerW - weekendX} y={0} height={innerH} />
          {ticks.map((tick) => (
            <g key={tick} className="weekday-grid">
              <line x1={0} x2={innerW} y1={y(tick)} y2={y(tick)} />
              <text x={-8} y={y(tick)} dy="0.32em" textAnchor="end">{fmtIndexDiff(tick)}</text>
            </g>
          ))}
          {data.map((item) => {
            const value = item.index ?? 100;
            const top = Math.min(y(value), y(100));
            const barHeight = Math.abs(y(value) - y(100));
            const center = x(item.weekday) + x.bandwidth() / 2;
            const valueLabel = item.index === null ? noDataLabel : fmtIndexDiff(item.index);
            return (
              <g key={item.weekday} className={`weekday-column ${hover?.item.weekday === item.weekday ? 'hovered' : ''} ${selected === item.weekday ? 'selected' : ''}`} onClick={() => item.index !== null && onSelect?.(item.weekday)} onMouseMove={(event) => move(event, item)} onMouseLeave={() => setHover(null)}>
                <rect className="weekday-hit" x={x(item.weekday)} y={0} width={x.bandwidth()} height={innerH} />
                <rect className={`weekday-bar ${value >= 100 ? 'above' : 'below'}`} x={x(item.weekday)} y={top} width={x.bandwidth()} height={barHeight} fill={color} rx={2} />
                <text className={`weekday-value ${item.index === null ? 'empty' : ''}`} x={center} y={value >= 100 ? top - 4 : top + barHeight + 4} dy={value >= 100 ? 0 : '0.8em'} textAnchor="middle">{valueLabel}</text>
                <text className="weekday-label" x={center} y={innerH + (compact ? 16 : 22)} textAnchor="middle">{labels[item.weekday]}</text>
              </g>
            );
          })}
          <line className="weekday-baseline" x1={0} x2={innerW} y1={y(100)} y2={y(100)} />
        </g>
      </svg>
      {hover && renderTooltip && (
        <div className="scatter-tooltip weekday-tooltip" style={{ left: hover.x, top: hover.y, transform: `translate(${flip ? 'calc(-100% - 14px)' : '14px'}, -50%)` }}>
          {renderTooltip(hover.item)}
        </div>
      )}
    </div>
  );
}
