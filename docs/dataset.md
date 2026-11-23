# Dataset de incêndios — como usar

Os dados (incêndios do ICNF de 2014 a 2025) estão em ficheiros estáticos em `public/data/`. A app carrega-os no browser; não há backend.

## 1. Carregar os dados

```js
import { loadData } from '../data/loadData.js';

const { meta, fires } = await loadData(); // só faz o pedido uma vez
```

- `fires`: array com um objeto por incêndio.
- `meta`: listas de anos, distritos, concelhos e causas.

Num componente React, chama `loadData()` dentro de um `useEffect` (ver `src/App.jsx`).

## 2. Filtrar e agregar

```js
import { aggregate, filterFires } from '../data/aggregate.js';

const coimbra2017 = filterFires(fires, { ano: 2017, di: '06' });

aggregate(coimbra2017);          // um resumo
aggregate(coimbra2017, 'dico');  // Map: concelho → resumo
aggregate(fires, 'mes');         // Map: mês → resumo
```

`filterFires` aceita `ano`, `di`, `dico` e `causa_tipo`; os critérios que não passares são ignorados.

Cada resumo tem:

```js
{
  n,                   // nº de incêndios
  area_ha,             // área total (ha)
  pov, mato, agri,     // área por cobertura (ha)
  sem_classif,         // área sem cobertura classificada
  por_causa,           // { Negligente: 989, ... }
  t1i: { mediana, n }, // minutos até à 1.ª intervenção
  dur: { mediana, n }, // duração em minutos
}
```

Para os nomes, usa `meta`:

```js
const nome = meta.distritos.find((d) => d.code === '06').name; // "Coimbra"
```

## 3. Campos de cada incêndio

| Campo | Significado |
| --- | --- |
| `id` | Identificador do incêndio |
| `ano`, `mes` | Ano e mês de início |
| `di`, `dico` | Código do distrito (2 dígitos) e do concelho (4 dígitos) |
| `area_ha` | Área total ardida (ha) |
| `pov`, `mato`, `agri` | Área de povoamento, mato e agrícola (ha) |
| `causa_tipo` | Negligente, Intencional, Natural, Reacendimento ou Desconhecida |
| `causa_cod` | Código da causa (descrição em `meta.causas`) |
| `t1i_min`, `dur_min` | Minutos até à 1.ª intervenção e duração |
| `inicio` | Data de início (epoch ms) |
| `loc_inferida` | `true` se o distrito/concelho foi deduzido pelo mapa |

Há mais campos (`sgif`, `dicofre`, `freguesia`, `local`, `area_sgif_ha`), mas raramente são precisos.

## 4. Mapas

```js
import { loadFireGeometry } from '../data/loadData.js';

const poligonos = await loadFireGeometry(2017, '06'); // GeoJSON
```

Cada `feature.properties.id` corresponde ao `id` de um incêndio em `fires`. Os limites administrativos estão em `public/data/geo/distritos.json` e `public/data/geo/concelhos.json` (propriedade `code`).

## 5. Cuidados

- `null` quer dizer "sem dado" e nunca deve ser tratado como 0.
- `pov + mato + agri` não soma `area_ha`. O total oficial é `area_ha`.
- Um único incêndio pode dominar um ano. Por exemplo, Monchique (2018) é 99% da área ardida em Faro nesse ano.

## 6. Regenerar os dados

Só é preciso se os dados de origem mudarem. É necessário ter o dataset do ICNF em `fetch_api/dataset_incendios/` e a CAOP em `fetch_api/caop/Continente_CAOP2025.gpkg`.

```bash
fetch_api/venv/Scripts/python fetch_api/preparar_dados_app.py
```
