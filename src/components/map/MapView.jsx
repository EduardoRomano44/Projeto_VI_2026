import { useEffect, useMemo, useRef } from 'react';
import { geoMercator, geoPath, scaleSequentialSqrt, select, zoom, zoomIdentity, zoomTransform } from 'd3';
import { useI18n } from '../../i18n.jsx';
import { HEIGHT, WIDTH, causeLabel, fireTitle, fmtArea, palette, withUnit } from './mapShared.js';

const MAX_ZOOM = 12;
const MAX_USER_ZOOM = 30;
const MAX_FIRE_ZOOM = 60;
const FIRE_WIDTH_FRACTION = 0.5;
const FIRE_HEIGHT_FRACTION = 0.35;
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
  const { t } = useI18n();
  const stageRef = useRef(null);
  const svgRef = useRef(null);
  const tipRef = useRef(null);
  const handlersRef = useRef(handlers);
  const zoomRef = useRef(null); 
  const slidRef = useRef(false);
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
        if (handlersRef.current.selected) return; // zoomed into a district: only fire tooltips
        showTip(event, names.get(codeOf(feature)) ?? codeOf(feature), []);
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
      .text((feature) => withUnit(config.fmt(valueOf(feature)), config.unit));
  }, [geo, path, color, byDistrict, config, max, names, t]);

  useEffect(() => {
    if (!geo) return undefined;
    const svg = select(svgRef.current);
    const viewport = svg.select('g.viewport');
    const behavior = zoom()
      .filter((event) => Boolean(handlersRef.current.selected) && event.type !== 'dblclick' && !event.button)
      .on('zoom', (event) => {
        viewport.attr('transform', event.transform.toString());
        viewport.selectAll('.muni-label').attr('font-size', 11 / event.transform.k);
      });
    zoomRef.current = behavior;
    svg.call(behavior);
    return () => { svg.on('.zoom', null); };
  }, [geo]);

  const fitTarget = (withSlide) => {
    const feature = geo.features.find((item) => codeOf(item) === selected);
    const { k, tx, ty } = fitTransform(path, feature, withSlide);
    return zoomIdentity.translate(tx, ty).scale(k);
  };

  useEffect(() => {
    if (!geo || !path || !zoomRef.current) return;
    const svg = select(svgRef.current);
    const behavior = zoomRef.current;
    let target = zoomIdentity;
    const withSlide = Boolean(selected) && selectedFire !== null;
    if (selected) {
      target = fitTarget(withSlide);
      behavior
        .scaleExtent([target.k, target.k * MAX_USER_ZOOM])
        .translateExtent([[-WIDTH, -HEIGHT], [2 * WIDTH, 2 * HEIGHT]]);
    } else {
      behavior.scaleExtent([1, 1]).translateExtent([[-Infinity, -Infinity], [Infinity, Infinity]]);
    }
    slidRef.current = withSlide;
    svg.transition().duration(650).call(behavior.transform, target);
    svg.selectAll('path.district')
      .classed('selected', (feature) => codeOf(feature) === selected)
      .classed('dimmed', (feature) => selected !== null && codeOf(feature) !== selected);
  }, [geo, path, selected]);

  const slide = selectedFire !== null;
  useEffect(() => {
    if (!geo || !path || !zoomRef.current || !selected) return;
    const svg = select(svgRef.current);
    const behavior = zoomRef.current;
    if (selectedFire === null) {
      if (!slidRef.current) return;
      slidRef.current = false;
      svg.transition().duration(500).call(behavior.transform, fitTarget(false));
      return;
    }
    const fireFeature = fireCollection?.features.find((item) => item.properties.id === selectedFire);
    if (!fireFeature) return;
    const [[x0, y0], [x1, y1]] = path.bounds(fireFeature);
    const districtK = fitTransform(path, geo.features.find((item) => codeOf(item) === selected), false).k;
    const k = Math.min(
      MAX_FIRE_ZOOM,
      Math.max(districtK, Math.min(FIRE_WIDTH_FRACTION * WIDTH / Math.max(x1 - x0, 1e-6), FIRE_HEIGHT_FRACTION * HEIGHT / Math.max(y1 - y0, 1e-6))),
    );
    const target = zoomIdentity.translate(WIDTH / 2 - (k * (x0 + x1)) / 2, HEIGHT / 2 - (k * (y0 + y1)) / 2 - SLIDE_UP).scale(k);
    behavior.scaleExtent([districtK, Math.max(districtK * MAX_USER_ZOOM, k * 4)]);
    slidRef.current = true;
    svg.transition().duration(650).call(behavior.transform, target);
  }, [selectedFire, fireCollection, geo, path, selected]);

  const zoomBy = (factor) => select(svgRef.current).transition().duration(250).call(zoomRef.current.scaleBy, factor);
  const resetZoom = () => select(svgRef.current).transition().duration(500).call(zoomRef.current.transform, fitTarget(slide));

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
        showTip(event, fireTitle(item.row, t), [
          t('map.tipArea', { v: fmtArea(item.row.area_ha) }),
          t('map.tipCause', { v: item.row.causa_tipo ? causeLabel(item.row.causa_tipo, t) : t('series.unknown') }),
        ]);
      })
      .on('mouseleave', () => { hideTip(); handlersRef.current.onHoverFire(null); });
  }, [geo, path, fireCollection, fireRows, t]);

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
        aria-label={t('map.aria')}
        onClick={handleSvgClick}
      />
      <div className="map-tooltip" ref={tipRef} />
      {selected && (
        <div className="map-zoom">
          <button onClick={() => zoomBy(1.8)} aria-label={t('map.zoomIn')}>+</button>
          <button onClick={() => zoomBy(1 / 1.8)} aria-label={t('map.zoomOut')}>−</button>
          <button onClick={resetZoom} aria-label={t('map.zoomReset')}>⤢</button>
        </div>
      )}
      {children}
    </div>
  );
}
