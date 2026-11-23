import { useEffect, useMemo, useRef } from 'react';
import { geoMercator, geoPath, scaleSequentialSqrt, select } from 'd3';
import { HEIGHT, WIDTH, fireTitle, fmtArea, fmtCount, palette } from './mapShared.js';

const MAX_ZOOM = 12;
const DISTRICT_HEIGHT_FRACTION = 0.58;
const DISTRICT_WIDTH_FRACTION = 0.9;
const SLIDE_UP = HEIGHT * 0.17;
const codeOf = (feature) => feature.properties.code;

function fitTransform(path, feature, slide) {
  const [[x0, y0], [x1, y1]] = path.bounds(feature);
  const k = Math.min(
    MAX_ZOOM,
    DISTRICT_WIDTH_FRACTION / ((x1 - x0) / WIDTH),
    DISTRICT_HEIGHT_FRACTION / ((y1 - y0) / HEIGHT),
  );
  return {
    k,
    tx: WIDTH / 2 - (k * (x0 + x1)) / 2,
    ty: HEIGHT / 2 - (k * (y0 + y1)) / 2 - (slide ? SLIDE_UP : 0),
  };
}

export default function MapView({
  geo, muniGeo, muniNames, fireCollection, fireRows, byDistrict, metric, color, max, names,
  selected, selectedFire, hoverFire, hoverDistrict, visibleIds, handlers, children,
}) {
  const stageRef = useRef(null);
  const svgRef = useRef(null);
  const tipRef = useRef(null);
  const handlersRef = useRef(handlers);
  const config = metric;

  useEffect(() => { handlersRef.current = handlers; });

  const path = useMemo(() => {
    if (!geo) return null;
    return geoPath(geoMercator().fitExtent([[8, 8], [WIDTH - 8, HEIGHT - 8]], geo));
  }, [geo]);

  const showTip = (event, title, lines) => {
    const tip = tipRef.current;
    const stage = stageRef.current;
    if (!tip || !stage) return;
    const box = stage.getBoundingClientRect();
    const heading = document.createElement('strong');
    heading.textContent = title;
    tip.replaceChildren(heading, ...lines.map((line) => {
      const row = document.createElement('div');
      row.textContent = line;
      return row;
    }));
    tip.style.display = 'block';
    const x = Math.min(event.clientX - box.left + 14, box.width - tip.offsetWidth - 4);
    tip.style.left = `${Math.max(4, x)}px`;
    tip.style.top = `${event.clientY - box.top + 14}px`;
  };
  const hideTip = () => { if (tipRef.current) tipRef.current.style.display = 'none'; };

  useEffect(() => {
    if (!geo || !path) return;
    const svg = select(svgRef.current);
    let viewport = svg.select('g.viewport');
    if (viewport.empty()) {
      viewport = svg.append('g').attr('class', 'viewport');
      viewport.append('g').attr('class', 'districts');
      viewport.append('g').attr('class', 'munis');
      viewport.append('g').attr('class', 'fires');
      viewport.append('g').attr('class', 'labels');
    }
    const valueOf = (feature) => config.pick(byDistrict.get(codeOf(feature)));
    viewport.select('.districts').selectAll('path').data(geo.features, codeOf).join('path')
      .classed('district', true)
      .attr('d', path)
      .attr('fill', (feature) => color(valueOf(feature)))
      .on('mouseenter', (event) => select(event.currentTarget).raise())
      .on('mousemove', (event, feature) => {
        const stats = byDistrict.get(codeOf(feature));
        showTip(event, names.get(codeOf(feature)) ?? codeOf(feature), [
          `Fires: ${fmtCount(stats?.n ?? 0)}`,
          `Burned area: ${fmtArea(stats?.area_ha ?? 0)} ha`,
        ]);
      })
      .on('mouseleave', hideTip)
      .on('click', (event, feature) => {
        if (handlersRef.current.selected) return;
        event.stopPropagation();
        hideTip();
        handlersRef.current.onSelectDistrict(codeOf(feature));
      });
    viewport.select('.labels').selectAll('text').data(geo.features, codeOf).join('text')
      .classed('district-label', true)
      .attr('transform', (feature) => `translate(${path.centroid(feature)})`)
      .attr('fill', (feature) => (valueOf(feature) / max > 0.55 ? '#fff' : '#2b2118'))
      .text((feature) => config.fmt(valueOf(feature)));
  }, [geo, path, color, byDistrict, config, max, names]);

  const slide = selectedFire !== null;
  useEffect(() => {
    if (!geo || !path) return;
    const viewport = select(svgRef.current).select('g.viewport');
    let transform = 'translate(0,0) scale(1)';
    if (selected) {
      const feature = geo.features.find((item) => codeOf(item) === selected);
      if (feature) {
        const { k, tx, ty } = fitTransform(path, feature, slide);
        transform = `translate(${tx},${ty}) scale(${k})`;
      }
    }
    viewport.transition().duration(650).attr('transform', transform);
    viewport.select('.districts').selectAll('path')
      .classed('selected', (feature) => codeOf(feature) === selected)
      .classed('dimmed', (feature) => selected !== null && codeOf(feature) !== selected);
  }, [geo, path, selected, slide]);

  useEffect(() => {
    if (!geo || !path) return;
    const layer = select(svgRef.current).select('g.munis');
    layer.selectAll('*').remove();
    if (!selected || !muniGeo) return;
    const district = geo.features.find((item) => codeOf(item) === selected);
    if (!district) return;
    const { k } = fitTransform(path, district, false);
    const features = muniGeo.features.filter((item) => String(codeOf(item)).startsWith(selected));
    layer.selectAll('path').data(features).join('path').classed('muni', true).attr('d', path);
    layer.selectAll('text').data(features).join('text')
      .classed('muni-label', true)
      .attr('transform', (feature) => `translate(${path.centroid(feature)})`)
      .attr('font-size', 11 / k)
      .text((feature) => muniNames.get(codeOf(feature)) ?? '');
  }, [geo, path, selected, muniGeo, muniNames]);

  useEffect(() => {
    if (!geo || !path) return;
    const layer = select(svgRef.current).select('g.fires');
    layer.selectAll('*').remove();
    if (!fireCollection) return;
    const items = fireCollection.features
      .map((feature) => ({ id: feature.properties.id, feature, row: fireRows.get(feature.properties.id) }))
      .filter((item) => item.row)
      .sort((a, b) => b.row.area_ha - a.row.area_ha);
    const maxArea = Math.max(1, ...items.map((item) => item.row.area_ha));
    const fireColor = scaleSequentialSqrt(palette).domain([0, maxArea]);
    layer.selectAll('path').data(items, (item) => item.id).join('path')
      .classed('fire', true)
      .attr('d', (item) => path(item.feature))
      .attr('fill', (item) => fireColor(item.row?.area_ha ?? 0))
      .on('mouseenter', (_, item) => handlersRef.current.onHoverFire(item.id))
      .on('mousemove', (event, item) => {
        if (!item.row) return;
        showTip(event, fireTitle(item.row), [
          `Burned area: ${fmtArea(item.row.area_ha)} ha`,
          `Cause: ${item.row.causa_tipo ?? 'Unknown'}`,
        ]);
      })
      .on('mouseleave', () => { hideTip(); handlersRef.current.onHoverFire(null); });
  }, [geo, path, fireCollection, fireRows]);

  useEffect(() => {
    const svg = select(svgRef.current);
    const fires = svg.selectAll('path.fire');
    fires
      .classed('selected', (item) => item.id === selectedFire)
      .classed('hover', (item) => item.id === hoverFire)
      .classed('faded', (item) => visibleIds !== null && !visibleIds.has(item.id));
    fires.filter((item) => item.id === selectedFire || item.id === hoverFire).raise();
    const districts = svg.selectAll('path.district');
    districts.classed('hover', (feature) => codeOf(feature) === hoverDistrict);
    districts.filter((feature) => codeOf(feature) === hoverDistrict).raise(); // draw its full border above the neighbours
  }, [selectedFire, hoverFire, visibleIds, hoverDistrict, fireCollection, fireRows, geo]);

  const handleSvgClick = (event) => {
    if (!selected) return;
    const ids = document.elementsFromPoint(event.clientX, event.clientY)
      .filter((element) => element.classList?.contains('fire'))
      .map((element) => select(element).datum().id);
    if (ids.length) handlers.onMapClick(ids);
    else handlers.onEmptyClick(Boolean(event.target.classList?.contains('selected')));
  };

  return (
    <div className="map-stage" ref={stageRef}>
      <svg
        ref={svgRef}
        className={`map-svg ${selected ? 'zoomed' : ''}`}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label="Map of wildfires by district"
        onClick={handleSvgClick}
      />
      <div className="map-tooltip" ref={tipRef} />
      {children}
    </div>
  );
}
