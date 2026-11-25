import { useEffect, useRef, useState } from 'react';
import { axisBottom, axisLeft, format, pointer, scaleLinear, scaleSqrt, scaleSymlog, select } from 'd3';

const WIDTH = 900;
const HEIGHT = 540;
const MARGIN = { top: 20, right: 24, bottom: 56, left: 72 };
const INNER_W = WIDTH - MARGIN.left - MARGIN.right;
const INNER_H = HEIGHT - MARGIN.top - MARGIN.bottom;
const DURATION = 650;
const MIN_RADIUS = 3.5;
const MAX_RADIUS = 28;
const fmtTick = format(',d');
const LOG_TICKS = [0, 1, 10, 100, 1000, 10000, 100000];

function makeScale(log, max, range) {
  if (log) return scaleSymlog().constant(1).domain([0, max]).range(range);
  return scaleLinear().domain([0, max]).nice().range(range);
}

function fitTrend(points, log) {
  if (points.length < 2) return null;
  const forward = log ? Math.log1p : (value) => value;
  const inverse = log ? Math.expm1 : (value) => value;
  const xs = points.map((fire) => forward(fire.t1i_min));
  const ys = points.map((fire) => forward(fire.dur_min));
  const meanX = xs.reduce((total, value) => total + value, 0) / xs.length;
  const meanY = ys.reduce((total, value) => total + value, 0) / ys.length;
  let sxx = 0;
  let sxy = 0;
  xs.forEach((value, index) => {
    sxx += (value - meanX) ** 2;
    sxy += (value - meanX) * (ys[index] - meanY);
  });
  if (sxx === 0) return null;
  const slope = sxy / sxx;
  const intercept = meanY - slope * meanX;
  return [Math.min(...xs), Math.max(...xs)].map((value) => [inverse(value), inverse(intercept + slope * value)]);
}

const ticksFor = (scale, log) => (log ? LOG_TICKS.filter((value) => value <= scale.domain()[1]) : scale.ticks(6));

export default function ScatterPlot({ points, year, logScale, xMax, yMax, areaMax, colorOf, categoryOf, focusKey, selectedId, onPointClick, onBackgroundClick, xLabel, yLabel, ariaLabel, renderTooltip }) {
  const svgRef = useRef(null);
  const wrapRef = useRef(null);
  const firstRender = useRef(true);
  const [hover, setHover] = useState(null);
  const callbacks = useRef({});
  callbacks.current = { onPointClick, onBackgroundClick };

  useEffect(() => {
    const svg = select(svgRef.current);
    const root = svg.select('g.plot-root').empty()
      ? svg.append('g').attr('class', 'plot-root').attr('transform', `translate(${MARGIN.left},${MARGIN.top})`)
      : svg.select('g.plot-root');
    const layer = (name, tag = 'g') => {
      const key = name.split(' ').pop();
      const existing = root.select(`.${key}`);
      return existing.empty() ? root.append(tag).attr('class', name) : existing;
    };

    const background = layer('scatter-background', 'rect').attr('width', INNER_W).attr('height', INNER_H);
    const yearText = layer('scatter-year', 'text').attr('x', INNER_W / 2).attr('y', INNER_H / 2).attr('dy', '0.35em').attr('text-anchor', 'middle');
    const gridX = layer('grid scatter-grid-x').attr('transform', `translate(0,${INNER_H})`);
    const gridY = layer('grid scatter-grid-y');
    const axisX = layer('axis scatter-axis-x').attr('transform', `translate(0,${INNER_H})`);
    const axisY = layer('axis scatter-axis-y');
    const labelX = layer('scatter-label scatter-label-x', 'text').attr('x', INNER_W / 2).attr('y', INNER_H + 46).attr('text-anchor', 'middle');
    const labelY = layer('scatter-label scatter-label-y', 'text').attr('transform', `translate(${-56},${INNER_H / 2}) rotate(-90)`).attr('text-anchor', 'middle');
    const dots = layer('scatter-points');
    const trend = layer('scatter-trend', 'line').attr('clip-path', 'url(#scatter-clip)');
    if (svg.select('#scatter-clip').empty()) {
      svg.append('defs').append('clipPath').attr('id', 'scatter-clip').append('rect').attr('width', INNER_W).attr('height', INNER_H);
    }

    const transition = svg.transition().duration(firstRender.current ? 0 : DURATION);
    firstRender.current = false;

    const x = makeScale(logScale, xMax, [0, INNER_W]);
    const y = makeScale(logScale, yMax, [INNER_H, 0]);
    const r = scaleSqrt().domain([0, areaMax]).range([MIN_RADIUS, MAX_RADIUS]);
    const radius = (fire) => r(fire.area_ha ?? 0);
    const xTicks = ticksFor(x, logScale);
    const yTicks = ticksFor(y, logScale);

    gridX.transition(transition).call(axisBottom(x).tickValues(xTicks).tickSize(-INNER_H).tickFormat(''));
    gridY.transition(transition).call(axisLeft(y).tickValues(yTicks).tickSize(-INNER_W).tickFormat(''));
    axisX.transition(transition).call(axisBottom(x).tickValues(xTicks).tickSize(0).tickPadding(10).tickFormat(fmtTick));
    axisY.transition(transition).call(axisLeft(y).tickValues(yTicks).tickSize(0).tickPadding(10).tickFormat(fmtTick));
    labelX.text(xLabel);
    labelY.text(yLabel);

    if (yearText.text() !== String(year)) {
      yearText.interrupt().style('opacity', 0).text(year).transition().duration(DURATION).style('opacity', 1);
    }

    background.on('click', () => callbacks.current.onBackgroundClick());

    const isVisible = (fire) => focusKey === null || categoryOf(fire) === focusKey;
    const sorted = [...points].sort((a, b) => (b.area_ha ?? 0) - (a.area_ha ?? 0));

    dots.selectAll('circle')
      .data(sorted, (fire) => fire.id)
      .join(
        (enter) => enter.append('circle')
          .attr('cx', (fire) => x(fire.t1i_min))
          .attr('cy', (fire) => y(fire.dur_min))
          .attr('r', 0)
          .attr('fill', colorOf),
        (update) => update,
        (exit) => exit.style('pointer-events', 'none')
          .transition(transition).attr('r', 0).style('opacity', 0).remove(),
      )
      .style('pointer-events', (fire) => (isVisible(fire) ? null : 'none'))
      .on('mouseenter mousemove', (event, fire) => {
        const [px, py] = pointer(event, wrapRef.current);
        setHover({ fire, x: px, y: py });
      })
      .on('mouseleave', () => setHover(null))
      .on('click', (event, fire) => {
        event.stopPropagation();
        callbacks.current.onPointClick(fire);
      })
      .classed('selected', (fire) => fire.id === selectedId)
      .order()
      .transition(transition)
      .attr('cx', (fire) => x(fire.t1i_min))
      .attr('cy', (fire) => y(fire.dur_min))
      .attr('r', radius)
      .attr('fill', colorOf)
      .style('opacity', (fire) => {
        if (!isVisible(fire)) return 0;
        return fire.id === selectedId ? 1 : 0.75;
      });
    dots.selectAll('circle.selected').raise();

    const line = fitTrend(points.filter(isVisible), logScale);
    if (line) {
      const [[x1, y1], [x2, y2]] = line;
      if (trend.style('opacity') === '0' || trend.attr('x1') === null) {
        trend.attr('x1', x(x1)).attr('y1', y(y1)).attr('x2', x(x1)).attr('y2', y(y1));
      }
      trend.transition(transition).attr('x1', x(x1)).attr('y1', y(y1)).attr('x2', x(x2)).attr('y2', y(y2)).style('opacity', 1);
    } else {
      trend.transition(transition).style('opacity', 0);
    }
  }, [points, year, logScale, xMax, yMax, areaMax, colorOf, categoryOf, focusKey, selectedId, xLabel, yLabel]);

  useEffect(() => { setHover(null); }, [year, focusKey]);

  const flip = hover && hover.x > (wrapRef.current?.clientWidth ?? 0) / 2;

  return (
    <div className="scatter-wrap" ref={wrapRef}>
      <svg ref={svgRef} className="scatter-plot" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={ariaLabel} />
      {hover && (
        <div className="scatter-tooltip" style={{ left: hover.x, top: hover.y, transform: `translate(${flip ? 'calc(-100% - 14px)' : '14px'}, -50%)` }}>
          {renderTooltip(hover.fire)}
        </div>
      )}
    </div>
  );
}
