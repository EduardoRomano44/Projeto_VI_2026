#!/usr/bin/env python3
"""Descarrega áreas ardidas ICNF e separa as camadas multi-ano pelo atributo Ano.

Instalação: pip install requests pyproj
Execução: python download_incendios_icnf.py --start 2000 --end 2026
O resumo é calculado por ano REAL do polígono. Não representa estatísticas oficiais consolidadas.
"""
import argparse
import csv
import json
import logging
import os
import re
import time
from collections import defaultdict
from pathlib import Path

import requests

SERVICE = 'https://sigservices.icnf.pt/server/rest/services/BDG/areas_ardidas/FeatureServer'
LOG = logging.getLogger('icnf')


def request_json(session, url, params=None, attempts=5):
    for n in range(attempts):
        try:
            response = session.get(url, params=params, timeout=(20, 120))
            response.raise_for_status()
            result = response.json()
            if isinstance(result, dict) and 'error' in result:
                raise RuntimeError(str(result['error']))
            return result
        except (requests.RequestException, ValueError, RuntimeError) as exc:
            if n == attempts - 1:
                raise RuntimeError(f'{url}: {exc}') from exc
            delay = min(2 ** n, 20)
            LOG.warning('Pedido falhou (%s); repetir em %ds', exc, delay)
            time.sleep(delay)


def replace_with_retry(source, target, attempts=12):
    for n in range(attempts):
        try:
            os.replace(source, target)
            return
        except PermissionError:
            if n == attempts - 1:
                raise
            time.sleep(min(0.5 * (n + 1), 4))


def field_name(fields, options):
    names = {f['name'].lower(): f['name'] for f in fields}
    return next((names[x.lower()] for x in options if x.lower() in names), None)


def get_year(props, year_field):
    raw = props.get(year_field) if year_field else None
    try:
        year = int(float(raw))
        return year if 1900 <= year <= 2100 else None
    except (ValueError, TypeError):
        return None


def years_from_name(name):
    nums = [int(x) for x in re.findall(r'(?<!\d)(?:19\d{2}|20\d{2})(?!\d)', name)]
    if len(nums) >= 2 and nums[0] <= nums[1] and nums[1] - nums[0] <= 100:
        return set(range(nums[0], nums[1] + 1))
    return set(nums)


def area_from_geometry(feature, transformer):
    """Área projetada EPSG:3763 (ha); requer pyproj. Polígonos e multipolígonos."""
    geom = feature.get('geometry') or {}
    if geom.get('type') == 'Polygon':
        polygons = [geom.get('coordinates', [])]
    elif geom.get('type') == 'MultiPolygon':
        polygons = geom.get('coordinates', [])
    else:
        return None
    total = 0.0
    for polygon in polygons:
        for idx, ring in enumerate(polygon):
            if len(ring) < 4:
                continue
            coords = [transformer.transform(float(p[0]), float(p[1])) for p in ring]
            twice = sum(x1*y2 - x2*y1 for (x1,y1),(x2,y2) in zip(coords, coords[1:] + coords[:1]))
            total += (1 if idx == 0 else -1) * abs(twice) / 2
    return max(total, 0.0) / 10000


def read_geojson(path):
    with path.open('r', encoding='utf-8') as f:
        obj = json.load(f)
    if obj.get('type') != 'FeatureCollection' or not isinstance(obj.get('features'), list):
        raise ValueError(f'GeoJSON inválido: {path}')
    return obj['features']


def download_layer(session, service, layer, output, chunk_size, refresh):
    lid = layer['id']

    cache_dir = output / 'cache'
    cache_dir.mkdir(parents=True, exist_ok=True)
    cache = cache_dir / f'_cache_layer_{lid}.geojson'
    if cache.exists() and not refresh:
        LOG.info('Camada %s: reutilizar cache', lid)
        return read_geojson(cache)
    url = f'{service}/{lid}'
    ids_obj = request_json(session, url + '/query', {'f':'json', 'where':'1=1', 'returnIdsOnly':'true'})
    ids = sorted(ids_obj.get('objectIds') or [])
    LOG.info('Camada %s (%s): %d registos', lid, layer['name'], len(ids))
    temp = cache.with_suffix('.geojson.part')
    # O ficheiro é fechado ANTES de ser renomeado, incluindo em Windows.
    try:
        with temp.open('w', encoding='utf-8') as f:
            f.write('{"type":"FeatureCollection","features":[')
            first = True
            for pos in range(0, len(ids), chunk_size):
                batch = ids[pos:pos + chunk_size]
                result = request_json(session, url + '/query', {
                    'f':'geojson', 'objectIds':','.join(map(str,batch)),
                    'outFields':'*', 'returnGeometry':'true', 'outSR':'4326'
                })
                features = result.get('features')
                if result.get('type') != 'FeatureCollection' or not isinstance(features, list):
                    raise RuntimeError(f'Camada {lid}: resposta GeoJSON inválida')
                if len(features) != len(batch):
                    raise RuntimeError(f'Camada {lid}: pedidos {len(batch)}, recebidos {len(features)}')
                for feature in features:
                    feature.setdefault('properties', {})['icnf_layer_id'] = lid
                    if not first:
                        f.write(',')
                    json.dump(feature, f, ensure_ascii=False, separators=(',', ':'))
                    first = False
                LOG.info('  camada %s: %d/%d', lid, min(pos+len(batch),len(ids)),len(ids))
            f.write(']}\n')
        replace_with_retry(temp, cache)
    except Exception:
        LOG.error('Falha no download da camada %s; temporário: %s', lid, temp)
        raise
    return read_geojson(cache)


def write_geojson(path, features):
    tmp = path.with_suffix('.geojson.part')

    with tmp.open('w', encoding='utf-8') as f:
        f.write('{\n')
        f.write('  "type": "FeatureCollection",\n')
        f.write('  "features": [\n')

        for i, feature in enumerate(features):
            f.write('    ')
            json.dump(
                feature,
                f,
                ensure_ascii=False,
                separators=(',', ':')
            )

            if i < len(features) - 1:
                f.write(',')

            f.write('\n')

        f.write('  ]\n')
        f.write('}\n')

    replace_with_retry(tmp, path)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--start', type=int, default=2000)
    p.add_argument('--end', type=int, default=2025)
    p.add_argument('--service', default=SERVICE)
    p.add_argument('--output', default='dataset_incendios')
    p.add_argument('--chunk-size', type=int, default=100)
    p.add_argument('--refresh', action='store_true', help='Voltar a descarregar caches')
    args = p.parse_args()
    if args.start > args.end or not 1 <= args.chunk_size <= 500:
        p.error('Intervalo inválido ou chunk-size fora de 1..500')
    logging.basicConfig(level=logging.INFO, format='%(levelname)s: %(message)s')
    output = Path(args.output)
    output.mkdir(parents=True, exist_ok=True)
    try:
        from pyproj import Transformer
        transformer = Transformer.from_crs('EPSG:4326', 'EPSG:3763', always_xy=True)
    except ImportError:
        transformer = None
        LOG.warning('pyproj não instalado: não será possível calcular áreas em falta')

    by_year = defaultdict(list)
    origins = defaultdict(set)
    with requests.Session() as session:
        session.headers.update({'User-Agent':'ICNF-Academic-Downloader/2.0'})
        service = args.service.rstrip('/')
        metadata = request_json(session, service, {'f':'json'})
        layers = metadata.get('layers', [])
        for layer in layers:
            named_years = years_from_name(layer.get('name',''))
            if not named_years.intersection(range(args.start,args.end+1)):
                continue
            try:
                layer_meta = request_json(session, f"{service}/{layer['id']}", {'f':'json'})
                fields = layer_meta.get('fields', [])
                year_field = field_name(fields, ['Ano','ANO','ano_icnf','Year'])
                area_field = field_name(fields, ['AreaHaPoly','AREA_HA','AreaHa','area_ha'])
                features = download_layer(session, service, layer, output, args.chunk_size, args.refresh)
                for feature in features:
                    props = feature.setdefault('properties', {})
                    year = get_year(props, year_field)
                    # Só inferir pelo nome quando a camada refere exatamente um ano.
                    if year is None and len(named_years) == 1:
                        year = next(iter(named_years))
                    if year is None:
                        LOG.warning('Polígono sem ano numa camada multi-ano: %s', layer['id'])
                        continue
                    if not args.start <= year <= args.end:
                        continue
                    props['ano_icnf'] = year
                    props['icnf_layer_id'] = layer['id']
                    raw = props.get(area_field) if area_field else None
                    try:
                        area = float(raw) if raw is not None and str(raw).strip() else None
                        if area is not None and (not 0 <= area < float('inf')):
                            area = None
                    except (ValueError, TypeError):
                        area = None
                    if area is None and transformer and feature.get('geometry'):
                        area = area_from_geometry(feature, transformer)
                        props['area_calculada_ha'] = round(area, 6) if area is not None else None
                    props['area_utilizada_ha'] = round(area, 6) if area is not None else None
                    by_year[year].append(feature)
                    origins[year].add((layer['id'],layer['name']))
            except Exception as exc:
                LOG.error('Falhou camada %s (%s): %s', layer['id'],layer['name'],exc)

    rows = []
    for year in range(args.start,args.end+1):
        features = by_year.get(year, [])
        if not features:
            LOG.warning('%s: sem dados disponíveis',year)
            continue
        target = output / f'areas_ardidas_{year}.geojson'
        write_geojson(target, features)
        areas = [f['properties'].get('area_utilizada_ha') for f in features]
        valid = [v for v in areas if v is not None]
        rows.append({'ano':year,'n_poligonos':len(features),
                     'soma_area_ha':round(sum(valid),3) if valid else '',
                     'n_areas_sem_valor':len(features)-len(valid),
                     'camadas_origem':'; '.join(f'{lid}: {name}' for lid,name in sorted(origins[year])),
                     'ficheiro':target.name})
        LOG.info('Ano %s: %s polígonos, %s ha',year,len(features),rows[-1]['soma_area_ha'])
    if not rows:
        raise SystemExit('Nenhum ano obtido. Confirma o acesso ao serviço.')
    with (output/'resumo_areas_ardidas.csv').open('w',encoding='utf-8-sig',newline='') as f:
        writer = csv.DictWriter(f,fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)
    LOG.info('Concluído. Resumo: %s',output/'resumo_areas_ardidas.csv')
    LOG.info('Nota: totais são somas dos polígonos, não áreas dissolvidas nem valores oficiais consolidados.')

if __name__ == '__main__':
    main()
