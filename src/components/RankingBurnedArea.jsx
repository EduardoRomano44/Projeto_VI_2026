import BarChart from './BarChart.jsx';
import { causes } from '../data/aggregate.js';

export default function RankingBurnedArea({ chartType, rows, groupBy, setGroupBy, year, setYear, years, district, setDistrict, districts, onBarClick, priority, setPriority, series, sortDescending, setSortDescending, normalized, setNormalized, onlyPriority, setOnlyPriority }) {
  return (
    <main className="dashboard" id="rankings-burned-area">
      <div className="chart-heading">
        <p className="section-kicker">Rankings</p>
        <h1>{chartType === 'burned-area' ? 'Burned area by land cover' : 'Firecount by cause'}</h1>
      </div>
      <section className="controls" aria-label="Filtros do gráfico">
        <div className="button-control">
          <span>Group by</span>
          <div className="toggle-buttons">
            <button className={groupBy === 'year' ? 'selected' : ''} onClick={() => setGroupBy('year')}>Year</button>
            <button className={groupBy === 'district' ? 'selected' : ''} onClick={() => setGroupBy('district')}>District</button>
            <button className={groupBy === 'municipality' ? 'selected' : ''} onClick={() => setGroupBy('municipality')}>Municipality</button>
          </div>
        </div>
        {groupBy !== 'year' && <label>
          <span>Year</span>
          <select value={year} onChange={(event) => setYear(Number(event.target.value))}>
            {years.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>}
        {groupBy === 'municipality' && <label>
          <span>District</span>
          <select value={district} onChange={(event) => setDistrict(event.target.value)}>
            {districts.map((item) => <option key={item.code} value={item.code}>{item.name}</option>)}
          </select>
        </label>}
        <label>
          <span>Priority</span>
          <select value={priority} onChange={(event) => setPriority(event.target.value)}>
            <option value="total">Total</option>
            {series.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}
          </select>
        </label>
        <div className="sort-control">
          <span>Order</span>
          <div className="sort-buttons">
            <button className={sortDescending ? 'selected' : ''} onClick={() => setSortDescending(true)} aria-label="Ordenar de maior para menor">↑</button>
            <button className={!sortDescending ? 'selected' : ''} onClick={() => setSortDescending(false)} aria-label="Ordenar de menor para maior">↓</button>
          </div>
        </div>
        <label className="checkbox-control">
          <input type="checkbox" checked={onlyPriority} disabled={priority === 'total'} onChange={(event) => setOnlyPriority(event.target.checked)} />
          <span>Only priority</span>
        </label>
        <label className="checkbox-control">
          <input type="checkbox" checked={normalized} onChange={(event) => setNormalized(event.target.checked)} />
          <span>Normalized</span>
          <span className="help-icon" tabIndex={0} role="img" aria-label="Shows each bar as 100%, with each segment as its percentage of the bar total." data-tooltip="Shows each bar as 100%, with each segment as its percentage of the bar total." onClick={(event) => event.preventDefault()}>?</span>
        </label>
      </section>
      <section className="chart-card" aria-labelledby="chart-title">
        <div className="chart-meta"><span>{chartType === 'burned-area' ? 'Burned area (ha)' : 'Fire count'}</span><span>{normalized ? 'Percentage of total' : 'Absolute values'}</span></div>
        <BarChart data={rows} normalized={normalized} priority={priority} onlyPriority={onlyPriority} onBarClick={groupBy === 'municipality' ? undefined : onBarClick} title={chartType === 'burned-area' ? 'Burned area by land cover' : 'Firecount by cause'} series={chartType === 'burned-area' ? undefined : causes} unit={chartType === 'burned-area' ? 'ha' : 'fires'} />
      </section>
    </main>
  );
}
