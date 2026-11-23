#!/usr/bin/env python3
"""Gera os ficheiros estáticos da app (public/data) a partir dos GeoJSON do ICNF e da CAOP.

Execução: python fetch_api/preparar_dados_app.py
"""

import argparse
import json
import logging
import math
import os
from datetime import datetime, timezone
from pathlib import Path
from tempfile import NamedTemporaryFile
from zoneinfo import ZoneInfo

import geopandas as gpd
import pandas as pd
import pyogrio
import shapely
from shapely import make_valid
from shapely.geometry import mapping

RAIZ = Path(__file__).resolve().parent.parent
CRS_CALCULO = 'EPSG:3763'
CRS_SAIDA = 'EPSG:4326'
FUSO = ZoneInfo('Europe/Lisbon')
MAX_MIN = 86400  # 60 dias
TOL_DISTRITOS = 200
TOL_CONCELHOS = 50
TOL_INCENDIOS = 10
CASAS_GEO = 5

COLUNAS = [
    'id', 'sgif', 'ano', 'di', 'dico', 'dicofre', 'freguesia', 'local', 'loc_inferida',
    'area_ha', 'area_sgif_ha', 'pov', 'mato', 'agri', 'causa_tipo', 'causa_cod',
    'inicio', 'mes', 't1i_min', 'dur_min',
]

log = logging.getLogger('preparar_dados_app')


def escrever_json(caminho, dados):
    """Escrita atómica: ficheiro temporário + os.replace."""
    caminho.parent.mkdir(parents=True, exist_ok=True)
    temporario = None
    try:
        with NamedTemporaryFile(
            mode='w', encoding='utf-8', newline='\n',
            dir=caminho.parent, prefix=caminho.name + '.', suffix='.tmp',
            delete=False,
        ) as ficheiro:
            temporario = Path(ficheiro.name)
            json.dump(dados, ficheiro, ensure_ascii=False, separators=(',', ':'), allow_nan=False)
        os.replace(temporario, caminho)
    finally:
        if temporario is not None and temporario.exists():
            temporario.unlink()


def ler_camada(caop, camada, colunas):
    camadas = {nome for nome, _ in pyogrio.list_layers(caop)}
    if camada not in camadas:
        raise SystemExit(f'Camada "{camada}" não existe em {caop}. Disponíveis: {sorted(camadas)}')
    gdf = gpd.read_file(caop, layer=camada)
    em_falta = [c for c in colunas if c not in gdf.columns]
    if em_falta:
        raise SystemExit(f'Colunas {em_falta} em falta na camada "{camada}" ({list(gdf.columns)})')
    if gdf.crs is None:
        raise SystemExit(f'Camada "{camada}" sem CRS definido')
    return gdf[colunas + ['geometry']].to_crs(CRS_CALCULO)


def texto(valor):
    if valor is None or (isinstance(valor, float) and math.isnan(valor)):
        return None
    valor = str(valor).strip()
    return valor or None


def numero(valor, casas=2):
    if valor is None or pd.isna(valor):
        return None
    return round(float(valor), casas)


def inteiro(valor):
    if valor is None or pd.isna(valor):
        return None
    return int(valor)


def codigo_dicofre(valor):
    valor = texto(valor)
    if valor is None:
        return None
    if valor.endswith('.0'):
        valor = valor[:-2]
    if not valor.isdigit() or len(valor) > 6:
        return None
    return valor.zfill(6)


def minutos(fim, inicio):
    if fim is None or inicio is None:
        return None
    valor = (fim - inicio) / 60000
    if valor < 0 or valor > MAX_MIN:
        return None
    return round(valor, 2)


def arredondar(coords):
    if isinstance(coords, (list, tuple)) and coords and isinstance(coords[0], (int, float)):
        return [round(c, CASAS_GEO) for c in coords]
    return [arredondar(c) for c in coords]


def geometria_json(geom):
    g = mapping(shapely.orient_polygons(geom, exterior_cw=True))
    return {'type': g['type'], 'coordinates': arredondar(g['coordinates'])}


def so_poligonos(geom):
    """make_valid pode devolver GeometryCollection; ficar só com as partes poligonais."""
    if geom is None or geom.is_empty:
        return geom
    if geom.geom_type in ('Polygon', 'MultiPolygon'):
        return geom
    if geom.geom_type == 'GeometryCollection':
        partes = [g for g in geom.geoms if g.geom_type in ('Polygon', 'MultiPolygon')]
        if partes:
            return gpd.GeoSeries(partes).union_all()
    return None


def simplificar(gdf, tolerancia):
    """Simplifica em EPSG:3763 e devolve geometrias em EPSG:4326 (original se a simplificação anular)."""
    simples = gdf.geometry.simplify(tolerancia, preserve_topology=True)
    vazias = simples.is_empty | simples.isna()
    simples[vazias] = gdf.geometry[vazias]
    return gpd.GeoSeries(simples, crs=gdf.crs).to_crs(CRS_SAIDA)


def feature_collection(geometrias, codigos, chave):
    features = []
    for geom, codigo in zip(geometrias, codigos):
        if geom is None or geom.is_empty:
            continue
        features.append({'type': 'Feature', 'properties': {chave: codigo}, 'geometry': geometria_json(geom)})
    return {'type': 'FeatureCollection', 'features': features}


def localizar(gdf, concelhos):
    """Preenche di/dico/loc_inferida; usa DICOFRE quando existe, senão CAOP."""
    dicofre = gdf['PI_DICOFRE'].map(codigo_dicofre)
    gdf['dicofre'] = dicofre
    gdf['dico'] = dicofre.str[:4]
    gdf['loc_inferida'] = dicofre.isna()

    sem = gdf.index[gdf['loc_inferida']]
    if len(sem):
        pontos = gpd.GeoDataFrame(geometry=gdf.loc[sem].geometry.representative_point(), crs=gdf.crs)
        juntos = gpd.sjoin(pontos, concelhos[['dtmn', 'geometry']], how='left', predicate='within')
        juntos = juntos[~juntos.index.duplicated()]
        falta = juntos.index[juntos['dtmn'].isna()]
        if len(falta):
            perto = gpd.sjoin_nearest(pontos.loc[falta], concelhos[['dtmn', 'geometry']], how='left')
            perto = perto[~perto.index.duplicated()]
            juntos.loc[falta, 'dtmn'] = perto['dtmn']
        gdf.loc[sem, 'dico'] = juntos['dtmn']
    gdf['di'] = gdf['dico'].str[:2]


def processar_ano(caminho, concelhos, codigos_concelho, saida_geo):
    gdf = gpd.read_file(caminho)
    if gdf.crs is None:
        gdf = gdf.set_crs(CRS_SAIDA)
    ano = int(gdf['Ano'].dropna().iloc[0]) if gdf['Ano'].notna().any() else int(caminho.stem.split('_')[-1])
    gdf['geometry'] = gdf.geometry.map(lambda g: so_poligonos(make_valid(g)) if g is not None else None)
    gdf = gdf.to_crs(CRS_CALCULO)

    localizar(gdf, concelhos)
    desconhecidos = sorted(set(gdf['dico'].dropna()) - codigos_concelho)
    if desconhecidos:
        log.warning('%d: códigos de concelho fora da CAOP: %s', ano, desconhecidos)

    registos = []
    causas = {}
    for linha in gdf.itertuples(index=False):
        inicio = inteiro(linha.DH_Inicio)
        primeira = inteiro(linha.DH_1Interv)
        fim = inteiro(linha.DH_Fim)
        causa_cod = texto(linha.Causa_Cod)
        causa_tipo = texto(linha.Causa_Tipo) or 'Desconhecida'
        if causa_cod is not None and causa_cod not in causas:
            causas[causa_cod] = {'tipo': causa_tipo, 'desc': texto(linha.Causa_Desc)}
        registos.append({
            'id': inteiro(linha.OBJECTID),
            'sgif': texto(linha.Cod_SGIF),
            'ano': inteiro(linha.Ano) or ano,
            'di': texto(linha.di),
            'dico': texto(linha.dico),
            'dicofre': texto(linha.dicofre),
            'freguesia': texto(linha.PI_Freg),
            'local': texto(linha.PI_Local),
            'loc_inferida': bool(linha.loc_inferida),
            'area_ha': numero(linha.AreaHaPoly),
            'area_sgif_ha': numero(linha.AreaHaSGIF),
            'pov': numero(linha.AreaHaPov),
            'mato': numero(linha.AreaHaMato),
            'agri': numero(linha.AreaHaAgri),
            'causa_tipo': causa_tipo,
            'causa_cod': causa_cod,
            'inicio': inicio,
            'mes': datetime.fromtimestamp(inicio / 1000, FUSO).month if inicio is not None else None,
            't1i_min': minutos(primeira, inicio),
            'dur_min': minutos(fim, inicio),
        })

    # Geometrias por distrito
    validas = gdf[gdf.geometry.notna() & ~gdf.geometry.is_empty]
    geo_4326 = simplificar(validas, TOL_INCENDIOS)
    for di, grupo in validas.groupby('di'):
        fc = feature_collection(geo_4326.loc[grupo.index], grupo['OBJECTID'].astype(int), 'id')
        escrever_json(saida_geo / str(ano) / f'{di}.json', fc)

    return ano, registos, causas


def main():
    logging.basicConfig(level=logging.INFO, format='%(levelname)s %(message)s')
    base = Path(__file__).resolve().parent
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--dataset', type=Path, default=base / 'dataset_incendios',
                        help='Pasta dos ficheiros areas_ardidas_*.geojson')
    parser.add_argument('--caop', type=Path, default=base / 'caop' / 'Continente_CAOP2025.gpkg',
                        help='GeoPackage da CAOP (Continente)')
    parser.add_argument('--output', type=Path, default=RAIZ / 'public' / 'data',
                        help='Pasta de saída')
    args = parser.parse_args()

    caminhos = sorted(args.dataset.glob('areas_ardidas_*.geojson'))
    if not caminhos:
        parser.error(f'Não foram encontrados ficheiros em {args.dataset}')
    if not args.caop.exists():
        parser.error(f'CAOP não encontrada: {args.caop}')

    distritos = ler_camada(args.caop, 'cont_distritos', ['dt', 'distrito', 'area_ha'])
    concelhos = ler_camada(args.caop, 'cont_municipios', ['dtmn', 'municipio', 'distrito_ilha', 'area_ha'])
    distritos['dt'] = distritos['dt'].astype(str).str.zfill(2)
    concelhos['dtmn'] = concelhos['dtmn'].astype(str).str.zfill(4)
    codigos_concelho = set(concelhos['dtmn'])

    saida = args.output
    escrever_json(saida / 'geo' / 'distritos.json',
                  feature_collection(simplificar(distritos, TOL_DISTRITOS), distritos['dt'], 'code'))
    escrever_json(saida / 'geo' / 'concelhos.json',
                  feature_collection(simplificar(concelhos, TOL_CONCELHOS), concelhos['dtmn'], 'code'))

    todos = []
    causas = {}
    anos = []
    for caminho in caminhos:
        log.info('A processar %s', caminho.name)
        ano, registos, causas_ano = processar_ano(caminho, concelhos, codigos_concelho, saida / 'geo' / 'fires')
        anos.append(ano)
        todos.extend(registos)
        for cod, info in causas_ano.items():
            causas.setdefault(cod, info)

    escrever_json(saida / 'fires.json', {
        'columns': COLUNAS,
        'rows': {col: [r[col] for r in todos] for col in COLUNAS},
    })
    escrever_json(saida / 'meta.json', {
        'anos': sorted(anos),
        'area_continente_ha': numero(distritos['area_ha'].sum()),
        'distritos': [
            {'code': c, 'name': n, 'area_ha': numero(a)}
            for c, n, a in sorted(zip(distritos['dt'], distritos['distrito'], distritos['area_ha']))
        ],
        'concelhos': [
            {'code': c, 'name': n, 'di': c[:2], 'area_ha': numero(a)}
            for c, n, a in sorted(zip(concelhos['dtmn'], concelhos['municipio'], concelhos['area_ha']))
        ],
        'causas_tipo': sorted({r['causa_tipo'] for r in todos}),
        'causas': dict(sorted(causas.items())),
        'gerado_em': datetime.now(timezone.utc).isoformat(timespec='seconds'),
    })

    print(f'{"Ano":>5} {"Incêndios":>10} {"Área (ha)":>14} {"Inferidos":>10} {"Sem dico":>9}')
    for ano in sorted(anos):
        do_ano = [r for r in todos if r['ano'] == ano]
        area = sum(r['area_ha'] for r in do_ano if r['area_ha'] is not None)
        inferidos = sum(r['loc_inferida'] for r in do_ano)
        sem_dico = sum(r['dico'] is None for r in do_ano)
        print(f'{ano:>5} {len(do_ano):>10} {area:>14.2f} {inferidos:>10} {sem_dico:>9}')

    print('\nFicheiros:')
    for caminho in [saida / 'fires.json', saida / 'meta.json', saida / 'geo' / 'distritos.json',
                    saida / 'geo' / 'concelhos.json']:
        print(f'  {caminho.relative_to(saida)}: {caminho.stat().st_size / 1e6:.2f} MB')
    fogos = sorted((saida / 'geo' / 'fires').glob('*/*.json'), key=lambda p: p.stat().st_size, reverse=True)
    total = sum(p.stat().st_size for p in fogos)
    print(f'  geo/fires: {len(fogos)} ficheiros, {total / 1e6:.2f} MB no total')
    for p in fogos[:5]:
        print(f'    {p.relative_to(saida)}: {p.stat().st_size / 1e6:.2f} MB')


if __name__ == '__main__':
    main()
