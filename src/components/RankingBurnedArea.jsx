import BarChart from './BarChart.jsx';
import { useI18n } from '../i18n.jsx';

export default function RankingBurnedArea({ chartType, rows, groupBy, setGroupBy, year, setYear, years, district, setDistrict, districts, onBarClick, priority, setPriority, series, sortDescending, setSortDescending, normalized, setNormalized, onlyPriority, setOnlyPriority }) {
  const { t } = useI18n();
  const title = t(chartType === 'burned-area' ? 'nav.burnedArea' : 'nav.fireCount');
  return (
    <main className="dashboard" id="rankings-burned-area">
      <div className="chart-heading">
        <p className="section-kicker">{t('nav.rankings')}</p>
        <h1>{title}</h1>
      </div>
      <section className="controls" aria-label={t('rank.filters')}>
        <div className="button-control">
          <span>{t('rank.groupBy')}</span>
          <div className="toggle-buttons">
            <button className={groupBy === 'year' ? 'selected' : ''} onClick={() => setGroupBy('year')}>{t('rank.year')}</button>
            <button className={groupBy === 'district' ? 'selected' : ''} onClick={() => setGroupBy('district')}>{t('rank.district')}</button>
            <button className={groupBy === 'municipality' ? 'selected' : ''} onClick={() => setGroupBy('municipality')}>{t('rank.municipality')}</button>
          </div>
        </div>
        {groupBy !== 'year' && <label>
          <span>{t('rank.year')}</span>
          <select value={year} onChange={(event) => setYear(Number(event.target.value))}>
            {years.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>}
        {groupBy === 'municipality' && <label>
          <span>{t('rank.district')}</span>
          <select value={district} onChange={(event) => setDistrict(event.target.value)}>
            {districts.map((item) => <option key={item.code} value={item.code}>{item.name}</option>)}
          </select>
        </label>}
        <label>
          <span>{t('rank.priority')}</span>
          <select value={priority} onChange={(event) => setPriority(event.target.value)}>
            <option value="total">{t('rank.total')}</option>
            {series.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}
          </select>
        </label>
        <div className="sort-control">
          <span>{t('rank.order')}</span>
          <div className="sort-buttons">
            <button className={sortDescending ? 'selected' : ''} onClick={() => setSortDescending(true)} aria-label={t('rank.sortDesc')}>↑</button>
            <button className={!sortDescending ? 'selected' : ''} onClick={() => setSortDescending(false)} aria-label={t('rank.sortAsc')}>↓</button>
          </div>
        </div>
        <label className="checkbox-control">
          <input type="checkbox" checked={onlyPriority} disabled={priority === 'total'} onChange={(event) => setOnlyPriority(event.target.checked)} />
          <span>{t('rank.onlyPriority')}</span>
        </label>
        <label className="checkbox-control">
          <input type="checkbox" checked={normalized} onChange={(event) => setNormalized(event.target.checked)} />
          <span>{t('rank.normalized')}</span>
          <span className="help-icon" tabIndex={0} role="img" aria-label={t('rank.normalizedHelp')} data-tooltip={t('rank.normalizedHelp')} onClick={(event) => event.preventDefault()}>?</span>
        </label>
      </section>
      <section className="chart-card" aria-labelledby="chart-title">
        <div className="chart-meta"><span>{t(chartType === 'burned-area' ? 'rank.burnedAreaHa' : 'rank.fireCount')}</span><span>{t(normalized ? 'rank.percentage' : 'rank.absolute')}</span></div>
        <BarChart data={rows} normalized={normalized} priority={priority} onlyPriority={onlyPriority} onBarClick={groupBy === 'municipality' ? undefined : onBarClick} title={title} series={series} unit={chartType === 'burned-area' ? 'ha' : t('unit.fires')} totalLabel={t('chart.total')} />
      </section>
    </main>
  );
}
