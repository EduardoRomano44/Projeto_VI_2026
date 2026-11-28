import { useEffect, useRef, useState } from 'react';
import { axisBottom, axisLeft, axisTop, max, scaleBand, scaleLinear, select } from 'd3';
import useElementSize from './useElementSize.js';

const formatNumber = new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 2 });
const MARGIN = { top: 20, right: 12, bottom: 40 };
const LABEL_GAP = 16;
// `meta` is rendered above the plot, aligned with its left edge.
export default function BarChart({ meta, data, normalized, priority, title, onBarClick, series, unit = 'ha', onlyPriority = false, totalLabel = 'TOTAL' }) {
  const plotRef = useRef(null);
  const wrapRef = useRef(null);
  const firstRender = useRef(true);
  const lastSize = useRef(null);
  const size = useElementSize(wrapRef);
  const [left, setLeft] = useState(0);
  const onBarClickRef = useRef(onBarClick);
  onBarClickRef.current = onBarClick;

  useEffect(() => {
    if (!size.width || !size.height) return undefined;
    const plot = select(plotRef.current);
    // Left margin fits the longest row label (measured with the axis font).
    const probe = plot.append('g').attr('class', 'axis');
    const labelWidth = max(data, (item) => probe.append('text').text(item.label).node().getComputedTextLength()) || 0;
    probe.remove();
    const left = Math.ceil(labelWidth) + LABEL_GAP;
    setLeft(left);
    plot.attr('transform', `translate(${left},${MARGIN.top})`);
    const width = size.width - left - MARGIN.right;
    const height = size.height - MARGIN.top - MARGIN.bottom;
    // Resizing redraws immediately; only data changes animate.
    const resized = lastSize.current !== null && (lastSize.current.width !== size.width || lastSize.current.height !== size.height);
    lastSize.current = size;
    const transition = plot.transition().duration(firstRender.current || resized ? 0 : 650);
    const orderedSeries = priority === 'total'
      ? series
      : [series.find((item) => item.key === priority), ...(onlyPriority ? [] : series.filter((item) => item.key !== priority))];
    const chartData = data.map((item) => {
      const total = series.reduce((sum, itemSeries) => sum + item[itemSeries.key], 0);
      return {
        ...item,
        values: orderedSeries.map((itemSeries) => normalized ? (total ? (item[itemSeries.key] / total) * 100 : 0) : item[itemSeries.key]),
      };
    });
    const x = scaleLinear().domain([0, max(chartData, (item) => item.values.reduce((sum, value) => sum + value, 0)) || 1]).nice().range([0, width]);
    const y = scaleBand().domain(chartData.map((item) => item.label)).range([0, height]).padding(0.32);

    const grid = plot.select('.grid').empty() ? plot.append('g').attr('class', 'grid') : plot.select('.grid');
    const xAxis = plot.select('.x-axis').empty() ? plot.append('g').attr('class', 'axis x-axis') : plot.select('.x-axis');
    const topAxis = plot.select('.x-axis-top').empty() ? plot.append('g').attr('class', 'axis x-axis-top') : plot.select('.x-axis-top');
    const yAxis = plot.select('.y-axis').empty() ? plot.append('g').attr('class', 'axis y-axis') : plot.select('.y-axis');
    grid.attr('transform', `translate(0,${height})`).transition(transition).call(axisBottom(x).ticks(5).tickSize(-height).tickFormat(''));
    xAxis.attr('transform', `translate(0,${height})`).transition(transition).call(axisBottom(x).ticks(5).tickSize(0).tickPadding(12).tickFormat((value) => normalized ? `${formatNumber.format(value)}%` : formatNumber.format(value)));
    topAxis.transition(transition).call(axisTop(x).ticks(5).tickSize(0).tickPadding(12).tickFormat((value) => normalized ? `${formatNumber.format(value)}%` : formatNumber.format(value)));
    yAxis.transition(transition).call(axisLeft(y).tickSize(0).tickPadding(12));

    const barLayer = plot.select('.bar-layer').empty() ? plot.append('g').attr('class', 'bar-layer') : plot.select('.bar-layer');
    const bars = barLayer.selectAll('.bar-row').data(chartData, (item) => item.label);
    bars.exit().transition(transition).style('opacity', 0).remove();
    const enteringBars = bars.enter().append('g').attr('class', 'bar-row').style('opacity', 0);
    const updatedBars = enteringBars.merge(bars);
    updatedBars.transition(transition).style('opacity', 1).attr('transform', (item) => `translate(0,${y(item.label)})`);

    let tooltip = plot.select('.chart-tooltip');
    if (tooltip.empty()) {
      tooltip = plot.append('g').attr('class', 'chart-tooltip').style('display', 'none');
      tooltip.append('rect').attr('class', 'tooltip-background').attr('width', 300).attr('height', 196).attr('rx', 4);
      tooltip.append('text').attr('class', 'tooltip-title').attr('x', 18).attr('y', 30);
      tooltip.append('g').attr('class', 'tooltip-details');
      tooltip.append('line').attr('class', 'tooltip-divider').attr('x1', 18).attr('x2', 282).attr('y1', 150).attr('y2', 150);
      tooltip.append('text').attr('class', 'tooltip-total').attr('x', 18).attr('y', 180);
    }
    const tooltipDetails = tooltip.select('.tooltip-details');
    const tooltipOffset = (series.length - 3) * 29;
    const tooltipHeight = 196 + tooltipOffset;
    tooltip.select('.tooltip-background').attr('height', tooltipHeight);
    tooltip.select('.tooltip-divider').attr('y1', 150 + tooltipOffset).attr('y2', 150 + tooltipOffset);
    tooltip.select('.tooltip-total').attr('y', 180 + tooltipOffset);
    const showTooltip = (event, item, segment) => {
      const total = series.reduce((sum, itemSeries) => sum + item[itemSeries.key], 0);
      const tooltipY = Math.min(Math.max(0, y(item.label) - 74), height - tooltipHeight);
      // Next to the hovered rectangle: right of it, or left if it doesn't fit.
      const start = segment ? x(segment.start) : 0;
      const end = segment ? x(segment.end) : x(item.values.reduce((sum, value) => sum + value, 0));
      const tooltipX = end + 312 <= width ? end + 12 : Math.max(0, start - 312);
      plot.selectAll('.bar-row').classed('hovered', (row) => row.label === item.label);
      tooltip.raise().attr('transform', `translate(${tooltipX},${tooltipY})`).style('display', null);
      tooltip.select('.tooltip-title').text(item.label);
      tooltipDetails.selectAll('*').remove();
      series.forEach((entry, index) => {
        const value = item[entry.key];
        const row = tooltipDetails.append('g').attr('transform', `translate(18,${59 + index * 29})`);
        row.append('rect').attr('width', 15).attr('height', 15).attr('fill', entry.color);
        row.append('text').attr('class', 'tooltip-label').attr('x', 26).attr('y', 13).text(entry.label);
        row.append('text').attr('class', 'tooltip-value').attr('x', 264).attr('y', 13).attr('text-anchor', 'end')
          .text(`${formatNumber.format(value)} ${unit} (${(total ? (value / total) * 100 : 0).toFixed(1)}%)`);
      });
      tooltip.select('.tooltip-total').text(`${totalLabel}   ${formatNumber.format(total)} ${unit}`);
    };
    const hideTooltip = () => {
      plot.selectAll('.bar-row').classed('hovered', false);
      tooltip.style('display', 'none');
    };
    const rowByLabel = new Map(chartData.map((item) => [item.label, item]));
    const clickRow = (item) => {
      if (!onBarClickRef.current) return;
      hideTooltip();
      onBarClickRef.current(item);
    };
    // Row labels behave like their bar: same tooltip and same click.
    yAxis.selectAll('.tick text')
      .style('cursor', onBarClick ? 'pointer' : null)
      .on('mouseenter', (event, label) => showTooltip(event, rowByLabel.get(label)))
      .on('mouseleave', hideTooltip)
      .on('click', (event, label) => clickRow(rowByLabel.get(label)));
    const segments = updatedBars.selectAll('.bar-segment').data((item) => orderedSeries.map((itemSeries, seriesIndex) => ({
      item,
      itemSeries,
      start: item.values.slice(0, seriesIndex).reduce((sum, value) => sum + value, 0),
      end: item.values.slice(0, seriesIndex + 1).reduce((sum, value) => sum + value, 0),
    })), (segment) => segment.itemSeries.key);
    segments.exit().transition(transition).attr('width', 0).remove();
    const enteringSegments = segments.enter().append('rect').attr('class', 'bar-segment').attr('y', 0).attr('width', 0).attr('rx', 2);
    enteringSegments.merge(segments)
      .attr('fill', (segment) => segment.itemSeries.color)
      .attr('height', y.bandwidth())
      .on('mouseenter', (event, segment) => showTooltip(event, segment.item, segment))
      .on('mouseleave', hideTooltip)
      .on('click', (event, segment) => clickRow(segment.item))
      .style('cursor', onBarClick ? 'pointer' : null)
      .transition(transition)
      .attr('x', (segment) => x(segment.start))
      .attr('width', (segment) => x(segment.end) - x(segment.start));

    firstRender.current = false;
    return () => { plot.selectAll('*').interrupt(); };
  }, [data, normalized, priority, series, unit, onlyPriority, totalLabel, size]);

  return (
    <>
      {meta && <div className="chart-meta" style={{ marginLeft: left }}>{meta}</div>}
      <div className="bar-chart-wrap" ref={wrapRef}>
        <svg className="bar-chart" width={size.width} height={size.height} role="img" aria-label={title}>
        <desc id="chart-description">{title}</desc>
        <g ref={plotRef} />
        </svg>
      </div>
    </>
  );
}
