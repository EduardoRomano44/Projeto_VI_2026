import { useEffect, useRef } from 'react';
import { axisBottom, axisLeft, max, scaleBand, scaleLinear, select } from 'd3';

const formatNumber = new Intl.NumberFormat('pt-PT');

export default function BarChart({ data, metric, label, unit }) {
  const plotRef = useRef(null);

  useEffect(() => {
    // React gere o SVG; D3 gere apenas os elementos dentro deste grupo.
    const plot = select(plotRef.current);
    const width = 820;
    const height = 300;
    const x = scaleBand()
      .domain(data.map((item) => item.year))
      .range([0, width])
      .padding(0.35);
    const y = scaleLinear()
      .domain([0, max(data, (item) => item[metric]) || 1])
      .nice()
      .range([height, 0]);

    plot.append('g').attr('class', 'grid')
      .call(axisLeft(y).ticks(5).tickSize(-width).tickFormat(''));
    plot.append('g').attr('class', 'axis')
      .call(axisLeft(y).ticks(5).tickSize(0).tickPadding(12)
        .tickFormat((value) => formatNumber.format(value)));
    plot.append('g').attr('class', 'axis')
      .attr('transform', `translate(0,${height})`)
      .call(axisBottom(x).tickSize(0).tickPadding(16));

    plot.append('g').selectAll('rect')
      .data(data, (item) => item.year)
      .join('rect')
      .attr('class', 'bar')
      .attr('x', (item) => x(item.year))
      .attr('y', (item) => y(item[metric]))
      .attr('width', x.bandwidth())
      .attr('height', (item) => height - y(item[metric]))
      .attr('rx', 4)
      .append('title')
      .text((item) => `${item.year}: ${formatNumber.format(item[metric])} ${unit}`);

    return () => { plot.selectAll('*').remove(); };
  }, [data, metric, unit]);

  return (
    <svg className="bar-chart" viewBox="0 0 920 370" role="img" aria-labelledby="chart-title chart-description">
      <title id="chart-title">{label} por ano — dados de demonstração</title>
      <desc id="chart-description">Gráfico de barras de 2020 a 2025. Os valores estão também disponíveis na tabela abaixo.</desc>
      <g ref={plotRef} transform="translate(75,20)" />
    </svg>
  );
}
