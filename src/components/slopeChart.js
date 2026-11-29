import { format, max, scaleLinear, scaleOrdinal, scaleSqrt, select } from 'd3';

export const CHANGE_COLORS = { up: '#d4452b', down: '#2f6fb5', flat: '#9a9a8a' };

const MARGIN = { top: 40, bottom: 46, side: 150 };
const LABEL_GAP = 14;
const BADGE_GAP = 22;
const DURATION = 500;

const directionColor = scaleOrdinal().domain([-1, 0, 1]).range([CHANGE_COLORS.down, CHANGE_COLORS.flat, CHANGE_COLORS.up]);

export const compact = format('.3~s');
const withUnit = (text, unit) => (unit ? `${text} ${unit}` : text);
export const colorOf = (delta) => directionColor(Math.sign(delta));
export const signOf = (value) => (value > 0 ? '+' : value < 0 ? '-' : '');
export const fmtPct = (pct, newLabel = 'new') => {
  if (pct === null) return '-';
  if (pct === Infinity) return newLabel;
  return `${signOf(pct)}${Math.abs(pct * 100).toFixed(0)}%`;
};

function spread(items, gap, min, maxY) {
  const sorted = [...items].sort((a, b) => a.y - b.y).map((item) => ({ ...item }));
  sorted.forEach((item, i) => { item.y = Math.max(item.y, i ? sorted[i - 1].y + gap : min); });
  for (let i = sorted.length - 1; i >= 0; i -= 1) {
    const limit = i === sorted.length - 1 ? maxY : sorted[i + 1].y - gap;
    sorted[i].y = Math.min(sorted[i].y, limit);
  }
  return new Map(sorted.map((item) => [item.code, item.y]));
}

export function createSlopeChart(host) {
  const svg = select(host).append('svg').attr('class', 'slope-svg').attr('role', 'img');
  const axesLayer = svg.append('g').attr('class', 'slope-axes');
  const slopesLayer = svg.append('g').attr('class', 'slope-lines');
  const badgeLayer = svg.append('g').attr('class', 'slope-badges').attr('pointer-events', 'none');

  let state = null;
  let size = { width: 0, height: 0 };

  const hover = (code) => state.onHover(code);
  const toggle = (code) => state.onToggle(code);

  function buildSlope(enter) {
    const g = enter.append('g').attr('class', 'slope');
    g.append('line').attr('class', 'slope-line').attr('stroke-linecap', 'round');
    g.append('circle').attr('class', 'slope-dot-a');
    g.append('circle').attr('class', 'slope-dot-b');
    const hit = g.append('line').attr('class', 'slope-hit').attr('tabindex', 0).attr('role', 'button');
    hit.append('title');
    const label = g.append('g').attr('class', 'slope-label');
    const left = label.append('text').attr('class', 'slope-text-a').attr('text-anchor', 'end').attr('dy', '.32em');
    left.append('tspan').attr('class', 'slope-name');
    left.append('tspan').attr('class', 'slope-num').attr('dx', 4);
    const right = label.append('text').attr('class', 'slope-text-b').attr('text-anchor', 'start').attr('dy', '.32em');
    right.append('tspan').attr('class', 'slope-num');
    right.append('tspan').attr('class', 'slope-name').attr('dx', 4);

    [hit, label]
      .forEach((target) => target
        .on('mouseenter', (event, d) => hover(d.code))
        .on('mouseleave', () => hover(null))
        .on('click', (event, d) => toggle(d.code)));
    hit
      .on('focus', (event, d) => hover(d.code))
      .on('blur', () => hover(null))
      .on('keydown', (event, d) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        toggle(d.code);
      });
    return g;
  }

  function render(animate) {
    if (!state || !size.width || !size.height) return;
    const { rows, yearA, yearB, rankKey, hover: hovered, pinned, label } = state;
    const { width, height } = size;

    const side = Math.min(MARGIN.side, width * 0.32);
    const xA = side;
    const xB = width - side;
    const bottom = height - MARGIN.bottom;

    const y = scaleLinear().domain([0, max(rows, (row) => Math.max(row.a, row.b)) || 1]).range([bottom, MARGIN.top]);
    const finiteMagnitude = (d) => (Number.isFinite(d[rankKey]) ? Math.abs(d[rankKey]) : 0);
    const rankMax = max(rows, finiteMagnitude) || 1;
    const strokeWidth = scaleSqrt().domain([0, rankMax]).range([1.5, 5]);
    const strength = scaleSqrt().domain([0, rankMax]).range([0.3, 0.9]);

    const leftY = spread(rows.map((row) => ({ code: row.code, y: y(row.a) })), LABEL_GAP, MARGIN.top, bottom);
    const rightY = spread(rows.map((row) => ({ code: row.code, y: y(row.b) })), LABEL_GAP, MARGIN.top, bottom);

    const pinnedSet = new Set(pinned);
    const isActive = (d) => hovered === d.code || pinnedSet.has(d.code);
    const focusing = hovered !== null || pinned.length > 0;
    const isDim = (d) => focusing && !isActive(d);
    const magnitude = (d) => (d[rankKey] === Infinity ? rankMax : finiteMagnitude(d));

    svg.attr('width', width).attr('height', height).attr('aria-label', label);

    axesLayer.selectAll('g.slope-axis-group')
      .data([{ x: xA, year: yearA }, { x: xB, year: yearB }])
      .join((enter) => {
        const g = enter.append('g').attr('class', 'slope-axis-group');
        g.append('line').attr('class', 'slope-axis');
        g.append('text').attr('class', 'slope-year').attr('text-anchor', 'middle');
        return g;
      })
      .each(function axis(d) {
        const g = select(this);
        g.select('line').attr('x1', d.x).attr('x2', d.x).attr('y1', MARGIN.top - 8).attr('y2', bottom + 8);
        g.select('text').attr('x', d.x).attr('y', MARGIN.top - 18).text(d.year);
      });

    const place = (target) => {
      target.select('.slope-line').attr('x1', xA).attr('x2', xB).attr('y1', (d) => y(d.a)).attr('y2', (d) => y(d.b));
      target.select('.slope-dot-a').attr('cx', xA).attr('cy', (d) => y(d.a));
      target.select('.slope-dot-b').attr('cx', xB).attr('cy', (d) => y(d.b));
      target.select('.slope-hit').attr('x1', xA).attr('x2', xB).attr('y1', (d) => y(d.a)).attr('y2', (d) => y(d.b));
      target.select('.slope-text-a').attr('x', xA - 12).attr('y', (d) => leftY.get(d.code));
      target.select('.slope-text-b').attr('x', xB + 12).attr('y', (d) => rightY.get(d.code));
    };

    const slopes = slopesLayer.selectAll('g.slope').data(rows, (d) => d.code)
      .join((enter) => {
        const g = buildSlope(enter);
        place(g);
        return g;
      });

    if (animate) place(slopes.transition().duration(DURATION));
    else place(slopes.interrupt());

    slopes.classed('active', isActive).classed('dim', isDim);

    slopes.select('.slope-line')
      .attr('stroke', (d) => colorOf(d.delta))
      .attr('stroke-width', (d) => (isActive(d) ? Math.max(3.5, strokeWidth(magnitude(d))) : strokeWidth(magnitude(d))))
      .style('opacity', (d) => (isDim(d) ? 0.08 : isActive(d) ? 1 : strength(magnitude(d))));
    ['.slope-dot-a', '.slope-dot-b'].forEach((selector) => slopes.select(selector)
      .attr('fill', (d) => colorOf(d.delta))
      .attr('r', (d) => (isActive(d) ? 5 : 3))
      .style('opacity', (d) => (isDim(d) ? 0.08 : isActive(d) ? 1 : strength(magnitude(d)))));
    slopes.select('.slope-label')
      .style('display', side >= 100 ? null : 'none')
      .style('opacity', (d) => (isDim(d) ? 0.2 : 1))
      .style('font-weight', (d) => (isActive(d) ? 700 : 400));
    slopes.select('.slope-text-a .slope-name').text((d) => d.name);
    slopes.select('.slope-text-a .slope-num').text((d) => withUnit(compact(d.a), state.unit));
    slopes.select('.slope-text-b .slope-num').text((d) => withUnit(compact(d.b), state.unit));
    slopes.select('.slope-text-b .slope-name').text((d) => d.name);
    slopes.select('.slope-hit title').text((d) => `${d.name}: ${withUnit(compact(d.a), state.unit)} → ${withUnit(compact(d.b), state.unit)}`);
    slopes.select('.slope-hit').attr('aria-pressed', (d) => pinnedSet.has(d.code)).attr('aria-label', (d) => `${d.name}: ${withUnit(compact(d.a), state.unit)} → ${withUnit(compact(d.b), state.unit)}`);
    slopes.sort((p, q) => Number(isActive(p)) - Number(isActive(q)));

    const activeRows = rows.filter(isActive);
    const badgeY = spread(
      activeRows.map((row) => ({ code: row.code, y: (y(row.a) + y(row.b)) / 2 })),
      BADGE_GAP,
      MARGIN.top + 11,
      bottom - 11,
    );
    const badgeText = (d) => (rankKey === 'delta' ? withUnit(`${signOf(d.delta)}${compact(Math.abs(d.delta))}`, state.unit) : fmtPct(d.pct, state.newLabel));

    badgeLayer.selectAll('g.slope-badge').data(activeRows, (d) => d.code)
      .join((enter) => {
        const g = enter.append('g').attr('class', 'slope-badge');
        g.append('rect').attr('rx', 10).attr('y', -10).attr('height', 20).attr('fill', '#fffdf7').attr('stroke-width', 1.5);
        g.append('text').attr('text-anchor', 'middle').attr('dy', '.34em');
        return g;
      })
      .attr('transform', (d) => `translate(${(xA + xB) / 2},${badgeY.get(d.code)})`)
      .each(function badge(d) {
        const g = select(this);
        const text = g.select('text').attr('fill', colorOf(d.delta)).text(badgeText(d));
        const w = text.node().getComputedTextLength() + 18;
        g.select('rect').attr('x', -w / 2).attr('width', w).attr('stroke', colorOf(d.delta));
      });
  }

  const observer = new ResizeObserver(([entry]) => {
    size = { width: entry.contentRect.width, height: entry.contentRect.height };
    render(false);
  });
  observer.observe(host);

  return {
    update(next) {
      const animate = state !== null && (state.rows !== next.rows || state.rankKey !== next.rankKey);
      state = next;
      render(animate);
    },
    destroy() {
      observer.disconnect();
      svg.selectAll('*').interrupt();
      svg.remove();
    },
  };
}
