import BarChart from './BarChart.jsx';
import { causes } from '../data/aggregate.js';

export default function RankingBurnedArea({ chartType, rows, groupBy, setGroupBy, year, setYear, years, district, setDistrict, districts, onBarClick, priority, setPriority, series, sortDescending, setSortDescending, normalized, setNormalized }) {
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
        {groupBy !== 'year' && <label><span>Year</span><select value={year} onChange={(event) => setYear(Number(event.target.value))}>{years.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>}
        {groupBy === 'municipality' && <label><span>District</span><select value={district} onChange={(event) => setDistrict(event.target.value)}>{districts.map((item) => <option key={item.code} value={item.code}>{item.name}</option>)}</select></label>}
        <label><span>Priority</span><select value={priority} onChange={(event) => setPriority(event.target.value)}><option value="total">Total</option>{series.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}</select></label>
        <div className="sort-control"><span>Order</span><div className="sort-buttons"><button className={sortDescending ? 'selected' : ''} onClick={() => setSortDescending(true)} aria-label="Ordenar de maior para menor">↑</button><button className={!sortDescending ? 'selected' : ''} onClick={() => setSortDescending(false)} aria-label="Ordenar de menor para maior">↓</button></div></div>
        {chartType === 'burned-area' && <label className="checkbox-control"><input type="checkbox" checked={normalized} onChange={(event) => setNormalized(event.target.checked)} /><span>Normalized</span><span className="help-icon" tabIndex={0} role="img" aria-label="Shows burned area as a percentage of the total area of each municipality, district or mainland Portugal." data-tooltip="Shows burned area as a percentage of the total area of each municipality, district or mainland Portugal." onClick={(event) => event.preventDefault()}>?</span></label>}
      </section>
      <section className="chart-card" aria-labelledby="chart-title">
        <div className="chart-meta"><span>{chartType === 'burned-area' ? 'Burned area (ha)' : 'Fire count'}</span><span>{normalized ? 'Percentage of total area' : 'Absolute values'}</span></div>
        <BarChart data={rows} normalized={normalized} priority={priority} onBarClick={groupBy === 'municipality' ? undefined : onBarClick} title={chartType === 'burned-area' ? 'Burned area by land cover' : 'Firecount by cause'} series={chartType === 'burned-area' ? undefined : causes} unit={chartType === 'burned-area' ? 'ha' : 'fires'} />
      </section>
    </main>
  );
}
