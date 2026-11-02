import { useState } from 'react';
import BarChart from './components/BarChart.jsx';
import { exampleData, metrics } from './data/example.js';

const formatNumber = new Intl.NumberFormat('pt-PT');

export default function App() {
  const [metric, setMetric] = useState('area');
  const { label, unit } = metrics[metric];

  return (
    <div className="app">
      <header className="site-header">
        <a className="brand" href="#inicio"><span className="brand-mark" aria-hidden="true">VI</span> Território em foco</a>
        <span className="project-label">Visualização de Informação | 2026</span>
      </header>

      <main id="inicio">
        <section className="intro" aria-labelledby="page-title">
          <p className="eyebrow">Incêndios em Portugal</p>
          <h1 id="page-title">Explorar os dados.<br />Compreender o território.</h1>
          <p className="intro-description">Um ponto de partida para visualizar a evolução dos incêndios e das áreas ardidas em Portugal.</p>
        </section>

        <section className="chart-panel" aria-labelledby="section-title">
          <div className="panel-header">
            <div>
              <p className="eyebrow">Uma primeira perspetiva</p>
              <h2 id="section-title">Evolução anual</h2>
            </div>
            <label className="metric-control">
              Indicador
              <select value={metric} onChange={(event) => setMetric(event.target.value)}>
                {Object.entries(metrics).map(([key, item]) => <option key={key} value={key}>{item.label}</option>)}
              </select>
            </label>
          </div>
          <p className="demo-notice">Dados de demonstração | Valores fictícios para o protótipo inicial.</p>
          <p className="chart-unit">{label} ({unit})</p>
          <BarChart data={exampleData} metric={metric} label={label} unit={unit} />
          <details className="data-details">
            <summary>Consultar valores em tabela</summary>
            <table>
              <caption>{label} por ano - dados fictícios</caption>
              <thead><tr><th scope="col">Ano</th><th scope="col">{label} ({unit})</th></tr></thead>
              <tbody>{exampleData.map((item) => <tr key={item.year}><th scope="row">{item.year}</th><td>{formatNumber.format(item[metric])}</td></tr>)}</tbody>
            </table>
          </details>
        </section>
      </main>

      <footer>Projeto VI 2026 <span>Eduardo Romano - Samuel Vinhas</span></footer>
    </div>
  );
}
