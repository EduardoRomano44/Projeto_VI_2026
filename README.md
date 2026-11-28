# Portuguese Wildfire Stats

Projeto para a disciplina Visualização de Informação, na [Universidade de Aveiro](https://www.ua.pt).

### Autores
- [Eduardo Romano](https://github.com/EduardoRomano44) - 118736
- [Samuel Vinhas](https://github.com/samuelvinhas) - 119405

### Objetivo
Aplicação web interativa para explorar os incêndios rurais em Portugal continental entre 2014 e 2025. Permite responder a perguntas como:
- **Onde ardeu?** Mapa por distrito, concelho e perímetro de cada incêndio.
- **Quanto ardeu?** Rankings de área ardida e número de incêndios, por tipo de cobertura ou causa.
- **O que mudou?** Distritos que subiram ou desceram de um ano para o outro.
- **Quão rápida foi a resposta?** Tempo até à 1.ª intervenção vs. duração do incêndio.
- **Quando começam?** Incêndios por dia da semana e por causa.

### Main actor
**Responsável Municipal de Proteção Civil**: precisa de conhecer o histórico de incêndios do seu concelho e distrito, comparar com outras zonas e perceber padrões (causas, épocas, tempos de resposta) para apoiar a prevenção e o planeamento.

### Dataset
- **Áreas ardidas** do [ICNF](https://www.icnf.pt) (Instituto da Conservação da Natureza e das Florestas), obtidas através do serviço público de mapas do ICNF. Cada registo é um incêndio com área ardida, cobertura afetada (povoamento, mato, agrícola), causa, datas e localização.
- **Limites administrativos** da [CAOP 2025](https://www.dgterritorio.gov.pt/cartografia/cartografia-tematica/caop) (Direção-Geral do Território), para distritos e concelhos.

### Tratamento do Dataset
Feito com scripts Python na pasta [fetch_api/](fetch_api/):
1. **Download** ([download_incendios_icnf.py](fetch_api/download_incendios_icnf.py)): descarrega as áreas ardidas do ICNF e separa-as por ano.
2. **Normalização** ([normalizar_incendios.py](fetch_api/normalizar_incendios.py)): substitui concelhos e causas em falta por "Desconhecido".
3. **Preparação para a app** ([preparar_dados_app.py](fetch_api/preparar_dados_app.py)):
   - corrige geometrias inválidas e simplifica os polígonos para o mapa ficar leve;
   - quando falta o concelho, deduz-o pela localização do incêndio no mapa da CAOP;
   - calcula o tempo até à 1.ª intervenção e a duração de cada incêndio;
   - gera ficheiros JSON estáticos em `public/data/` (lista de incêndios, metadados e polígonos por ano e distrito).

Os dados ficam no próprio site, sem servidor. Mais detalhes em [docs/dataset.md](docs/dataset.md).

### Bibliotecas utilizadas
- **Aplicação:** [React](https://react.dev), [D3.js](https://d3js.org) e [Vite](https://vite.dev).
- **Tratamento de dados (Python):** [GeoPandas](https://geopandas.org), [Shapely](https://shapely.readthedocs.io), [pyproj](https://pyproj4.github.io/pyproj), [pyogrio](https://pyogrio.readthedocs.io) e [Requests](https://requests.readthedocs.io).

---

## English

Project for the Information Visualization course at the [University of Aveiro](https://www.ua.pt).

### Authors
- [Eduardo Romano](https://github.com/EduardoRomano44) - 118736
- [Samuel Vinhas](https://github.com/samuelvinhas) - 119405

### Goal
An interactive web app to explore wildfires in mainland Portugal from 2014 to 2025. It helps answer questions such as:
- **Where did it burn?** Map by district, municipality and individual fire perimeter.
- **How much burned?** Rankings of burned area and number of fires, by land cover or cause.
- **What changed?** Districts that rose or fell from one year to the next.
- **How fast was the response?** Time to first intervention vs. fire duration.
- **When do fires start?** Fires by day of the week and by cause.

### Main actor
**Municipal Civil Protection Officer**: needs to know the fire history of their municipality and district, compare it with other areas and understand patterns (causes, seasons, response times) to support prevention and planning.

### Dataset
- **Burned areas** from [ICNF](https://www.icnf.pt) (Portuguese Institute for Nature Conservation and Forests), retrieved from ICNF's public map service. Each record is a fire with its burned area, affected land cover (forest, shrubland, farmland), cause, dates and location.
- **Administrative boundaries** from [CAOP 2025](https://www.dgterritorio.gov.pt/cartografia/cartografia-tematica/caop) (Directorate-General for Territory), for districts and municipalities.

### Dataset processing
Done with Python scripts in the [fetch_api/](fetch_api/) folder:
1. **Download** ([download_incendios_icnf.py](fetch_api/download_incendios_icnf.py)): downloads ICNF burned areas and splits them by year.
2. **Normalization** ([normalizar_incendios.py](fetch_api/normalizar_incendios.py)): replaces missing municipalities and causes with "Unknown".
3. **App preparation** ([preparar_dados_app.py](fetch_api/preparar_dados_app.py)):
   - fixes invalid geometries and simplifies polygons so the map stays light;
   - when the municipality is missing, infers it from the fire's location on the CAOP map;
   - computes the time to first intervention and the duration of each fire;
   - generates static JSON files in `public/data/` (fire list, metadata and polygons by year and district).

The data is shipped with the website, with no server. More details (in Portuguese) in [docs/dataset.md](docs/dataset.md).

### Libraries used
- **App:** [React](https://react.dev), [D3.js](https://d3js.org) and [Vite](https://vite.dev).
- **Data processing (Python):** [GeoPandas](https://geopandas.org), [Shapely](https://shapely.readthedocs.io), [pyproj](https://pyproj4.github.io/pyproj), [pyogrio](https://pyogrio.readthedocs.io) and [Requests](https://requests.readthedocs.io).
