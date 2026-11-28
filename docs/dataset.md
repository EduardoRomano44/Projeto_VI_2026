# Dataset de incêndios

Os dados (incêndios do ICNF de 2014 a 2025) estão em ficheiros estáticos em `public/data/`. A app carrega-os no browser; não há backend.

## 1. Carregar os dados

```js
import { loadData } from '../data/loadData.js';

const { meta, fires } = await loadData(); // só faz o pedido uma vez
```

- `fires`: array com um objeto por incêndio.
- `meta`: listas de anos, distritos, concelhos e causas.

Num componente React, chama `loadData()` dentro de um `useEffect` (ver `src/App.jsx`).

## 2. Campos de cada incêndio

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

## 3. Regenerar os dados

Só é preciso se os dados de origem mudarem. É necessário ter o dataset do ICNF em `fetch_api/dataset_incendios/` e a CAOP em `fetch_api/caop/Continente_CAOP2025.gpkg`.

```bash
fetch_api/venv/Scripts/python fetch_api/preparar_dados_app.py
```
