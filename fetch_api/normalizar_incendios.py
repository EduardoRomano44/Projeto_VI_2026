#!/usr/bin/env python3
"""Substitui valores null de concelho e causa nos GeoJSON de áreas ardidas.

Execução: python fetch_api/normalizar_incendios.py
Simulação: python fetch_api/normalizar_incendios.py --dry-run
"""

import argparse
import json
import os
from pathlib import Path
from tempfile import NamedTemporaryFile


def normalizar(documento):
    """Aplica as regras e devolve as contagens (concelhos, causas)."""
    concelhos = causas = 0
    for feature in documento['features']:
        props = feature.get('properties')
        if not isinstance(props, dict):
            continue
        if (
            props.get('PI_Distrit') is not None
            and 'PI_Conc' in props
            and props['PI_Conc'] is None
        ):
            props['PI_Conc'] = 'Desconhecido'
            concelhos += 1
        if 'Causa_Tipo' in props and props['Causa_Tipo'] is None:
            props['Causa_Tipo'] = 'Desconhecida'
            causas += 1
    return concelhos, causas


def guardar(caminho, documento):
    """Escreve um registo por linha e só depois substitui o original."""
    temporario = None
    try:
        with NamedTemporaryFile(
            mode='w', encoding='utf-8', newline='\n',
            dir=caminho.parent, prefix=caminho.name + '.', suffix='.tmp',
            delete=False,
        ) as ficheiro:
            temporario = Path(ficheiro.name)
            ficheiro.write('{\n')
            for indice, (chave, valor) in enumerate(documento.items()):
                ficheiro.write('  ' + json.dumps(chave, ensure_ascii=False) + ': ')
                if chave == 'features':
                    ficheiro.write('[\n')
                    for posicao, feature in enumerate(valor):
                        ficheiro.write('    ')
                        json.dump(feature, ficheiro, ensure_ascii=False, separators=(',', ':'))
                        ficheiro.write(',\n' if posicao < len(valor) - 1 else '\n')
                    ficheiro.write('  ]')
                else:
                    json.dump(valor, ficheiro, ensure_ascii=False, separators=(',', ':'))
                ficheiro.write(',\n' if indice < len(documento) - 1 else '\n')
            ficheiro.write('}\n')
        os.replace(temporario, caminho)
    finally:
        if temporario is not None and temporario.exists():
            temporario.unlink()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        '--dataset', type=Path,
        default=Path(__file__).resolve().parent / 'dataset_incendios',
        help='Pasta dos ficheiros areas_ardidas_*.geojson',
    )
    parser.add_argument('--dry-run', action='store_true', help='Mostrar contagens sem guardar')
    args = parser.parse_args()
    caminhos = sorted(args.dataset.glob('areas_ardidas_*.geojson'))
    if not caminhos:
        parser.error(f'Não foram encontrados ficheiros em {args.dataset}')

    total_concelhos = total_causas = 0
    for caminho in caminhos:
        with caminho.open(encoding='utf-8') as ficheiro:
            documento = json.load(ficheiro)
        if documento.get('type') != 'FeatureCollection' or not isinstance(documento.get('features'), list):
            parser.error(f'FeatureCollection inválida: {caminho}')
        concelhos, causas = normalizar(documento)
        if not args.dry_run and (concelhos or causas):
            guardar(caminho, documento)
        print(f'{caminho.name}: PI_Conc={concelhos}, Causa_Tipo={causas}')
        total_concelhos += concelhos
        total_causas += causas
        del documento

    estado = 'Simulação' if args.dry_run else 'Concluído'
    print(f'{estado}: PI_Conc={total_concelhos}, Causa_Tipo={total_causas}')


if __name__ == '__main__':
    main()
