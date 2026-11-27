import { useEffect, useRef, useState } from 'react';
import { scaleBand, scaleLinear, select } from 'd3';
import useElementSize from '../useElementSize.js';

const DURATION = 400;

export const fmtIndexDiff = (index) => {
  if (index === null || index === undefined) return '-';
  const diff = Math.round(index - 100);
  return `${diff > 0 ? '+' : diff < 0 ? '−' : '±'}${Math.abs(diff)}%`;
};

// Half-range of the y axis around 100, rounded up to tens so small multiples can share it.
export const indexSpread = (values) => Math.max(10, Math.ceil(Math.max(0, ...values.filter((value) => value !== null).map((value) => Math.abs(value - 100))) / 10) * 10);

// Single child of `parent` with the given tag and class, created on first use (keeps layer order stable).
const layer = (parent, tag, className) => parent.selectAll(`:scope > ${tag}.${className}`).data([null]).join(tag).attr('class', className);

// With `fill`, the chart is drawn at the measured size of its container instead of width × height.
export default function IndexBars({ data, labels, color, spread, width: baseWidth = 760, height: baseHeight = 380, fill = false, compact = false, noDataLabel = '-', ariaLabel, renderTooltip, selected = null, onSelect }) {
  const wrapRef = useRef(null);
  const svgRef = useRef(null);
  const lastSize = useRef(null);
  const callbacks = useRef({});
  callbacks.current = { onSelect };
  const [hover, setHover] = useState(null);
  const measured = useElementSize(wrapRef, fill);
  const width = fill && measured.width ? measured.width : baseWidth;
  const height = fill && measured.height ? measured.height : baseHeight;

  useEffect(() => {
    const svg = select(svgRef.current);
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

    // Resizing (and the first draw) is immediate; only data changes animate.
    const resized = lastSize.current === null || lastSize.current.width !== width || lastSize.current.height !== height;
    lastSize.current = { width, height };
    const transition = svg.transition().duration(resized ? 0 : DURATION);

    const root = layer(svg, 'g', 'weekday-root').attr('transform', `translate(${margin.left},${margin.top})`);
    layer(root, 'rect', 'weekday-weekend').attr('x', weekendX).attr('y', 0).attr('width', innerW - weekendX).attr('height', innerH);
    const gridLayer = layer(root, 'g', 'weekday-grid-layer');
    const columnLayer = layer(root, 'g', 'weekday-column-layer');
    layer(root, 'line', 'weekday-baseline').attr('x1', 0).attr('x2', innerW).attr('y1', y(100)).attr('y2', y(100));

    const grid = gridLayer.selectAll('g.weekday-grid')
      .data(ticks, (tick) => tick)
      .join((enter) => {
        const g = enter.append('g').attr('class', 'weekday-grid');
        g.append('line');
        g.append('text').attr('x', -8).attr('dy', '0.32em').attr('text-anchor', 'end');
        return g;
      });
    grid.select('line').attr('x1', 0).attr('x2', innerW).attr('y1', (tick) => y(tick)).attr('y2', (tick) => y(tick));
    grid.select('text').attr('y', (tick) => y(tick)).text(fmtIndexDiff);

    const valueOf = (item) => item.index ?? 100;
    const top = (item) => Math.min(y(valueOf(item)), y(100));
    const barHeight = (item) => Math.abs(y(valueOf(item)) - y(100));
    const center = (item) => x(item.weekday) + x.bandwidth() / 2;

    const columns = columnLayer.selectAll('g.weekday-column')
      .data(data, (item) => item.weekday)
      .join((enter) => {
        const g = enter.append('g').attr('class', 'weekday-column');
        g.append('rect').attr('class', 'weekday-hit');
        g.append('rect').attr('class', 'weekday-bar').attr('rx', 2).attr('y', y(100)).attr('height', 0);
        g.append('text').attr('class', 'weekday-value').attr('text-anchor', 'middle').attr('y', y(100));
        g.append('text').attr('class', 'weekday-label').attr('text-anchor', 'middle');
        return g;
      })
      .classed('selected', (item) => item.weekday === selected)
      .on('mousemove', (event, item) => {
        const box = wrapRef.current.getBoundingClientRect();
        columnLayer.selectAll('g.weekday-column').classed('hovered', (column) => column.weekday === item.weekday);
        setHover({ item, x: event.clientX - box.left, y: event.clientY - box.top });
      })
      .on('mouseleave', () => {
        columnLayer.selectAll('g.weekday-column').classed('hovered', false);
        setHover(null);
      })
      .on('click', (event, item) => {
        if (item.index !== null) callbacks.current.onSelect?.(item.weekday);
      });

    columns.select('.weekday-hit').attr('x', (item) => x(item.weekday)).attr('y', 0).attr('width', x.bandwidth()).attr('height', innerH);
    columns.select('.weekday-bar')
      .attr('class', (item) => `weekday-bar ${valueOf(item) >= 100 ? 'above' : 'below'}`)
      .attr('fill', color)
      .attr('x', (item) => x(item.weekday))
      .attr('width', x.bandwidth())
      .transition(transition)
      .attr('y', top)
      .attr('height', barHeight);
    columns.select('.weekday-value')
      .attr('class', (item) => `weekday-value ${item.index === null ? 'empty' : ''}`)
      .attr('x', center)
      .attr('dy', (item) => (valueOf(item) >= 100 ? 0 : '0.8em'))
      .text((item) => (item.index === null ? noDataLabel : fmtIndexDiff(item.index)))
      .transition(transition)
      .attr('y', (item) => (valueOf(item) >= 100 ? top(item) - 4 : top(item) + barHeight(item) + 4));
    columns.select('.weekday-label').attr('x', center).attr('y', innerH + (compact ? 16 : 22)).text((item) => labels[item.weekday]);
  }, [data, labels, color, spread, width, height, compact, noDataLabel, selected]);

  const flip = hover && hover.x > (wrapRef.current?.clientWidth ?? 0) / 2;

  return (
    <div className={`weekday-chart ${fill ? 'fill' : ''}`} ref={wrapRef}>
      <svg ref={svgRef} className={`weekday-bars ${compact ? 'compact' : ''}`} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={ariaLabel} />
      {hover && renderTooltip && (
        <div className="scatter-tooltip weekday-tooltip" style={{ left: hover.x, top: hover.y, transform: `translate(${flip ? 'calc(-100% - 14px)' : '14px'}, -50%)` }}>
          {renderTooltip(hover.item)}
        </div>
      )}
    </div>
  );
}
