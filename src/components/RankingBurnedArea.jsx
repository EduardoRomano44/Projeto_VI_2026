import BarChart from './BarChart.jsx';
import ToggleChip from './ToggleChip.jsx';
import './map/map.css';
import { useI18n } from '../i18n.jsx';

export default function RankingBurnedArea({ chartType, rows, groupBy, setGroupBy, year, setYear, years, district, setDistrict, districts, onBarClick, priority, setPriority, series, sortDescending, setSortDescending, normalized, setNormalized, onlyPriority, setOnlyPriority, onViewMap }) {
  const { t } = useI18n();
  const title = t(chartType === 'burned-area' ? 'nav.burnedArea' : 'nav.fireCount');
  return (
    <main className="dashboard map-dashboard" id="rankings-burned-area">
      <div className="chart-heading">
        <h1>{title}</h1>
      </div>
      <section className="map-toolbar rank-toolbar" aria-label={t('rank.filters')}>
        <div className="filter-bar">
          <div className="filter"><span>{t('rank.groupBy')}</span>
            <div className="toggle-buttons" role="group" aria-label={t('rank.groupBy')}>
              <button className={groupBy === 'year' ? 'selected' : ''} onClick={() => setGroupBy('year')}>{t('rank.year')}</button>
              <button className={groupBy === 'district' ? 'selected' : ''} onClick={() => setGroupBy('district')}>{t('rank.district')}</button>
              <button className={groupBy === 'municipality' ? 'selected' : ''} onClick={() => setGroupBy('municipality')}>{t('rank.municipality')}</button>
            </div>
          </div>
          {groupBy !== 'year' && <label className="filter filter-fixed"><span>{t('rank.year')}</span>
            <select value={year} onChange={(event) => setYear(Number(event.target.value))}>
              {years.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>}
          {groupBy === 'municipality' && <label className="filter filter-fixed"><span>{t('rank.district')}</span>
            <select value={district} onChange={(event) => setDistrict(event.target.value)}>
              {districts.map((item) => <option key={item.code} value={item.code}>{item.name}</option>)}
            </select>
          </label>}
          <label className={`filter ${priority === 'total' ? 'filter-fixed' : ''}`}><span>{t('rank.priority')}</span>
            <select value={priority} onChange={(event) => setPriority(event.target.value)}>
              <option value="total">{t('rank.total')}</option>
              {series.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}
            </select>
          </label>
          <div className="filter"><span>{t('rank.order')}</span>
            <div className="toggle-buttons" role="group" aria-label={t('rank.order')}>
              <button className={sortDescending ? 'selected' : ''} onClick={() => setSortDescending(true)} aria-label={t('rank.sortDesc')}>↑</button>
              <button className={!sortDescending ? 'selected' : ''} onClick={() => setSortDescending(false)} aria-label={t('rank.sortAsc')}>↓</button>
            </div>
          </div>
          {groupBy === 'municipality' && <button type="button" className="analysis-view-fire" onClick={onViewMap}>{t('weekday.viewOnMap')} →</button>}
        </div>
        <div className="rank-toggles">
          <ToggleChip checked={onlyPriority} onChange={setOnlyPriority} disabled={priority === 'total'} label={t('rank.onlyPriority')} />
          <ToggleChip checked={normalized} onChange={setNormalized} label={t('rank.normalized')}>
            <span className="help-icon" tabIndex={0} role="img" aria-label={t('rank.normalizedHelp')} data-tooltip={t('rank.normalizedHelp')}>?</span>
          </ToggleChip>
        </div>
      </section>
      <section className="chart-card rank-chart" aria-labelledby="chart-title">
        <BarChart meta={<><span>{t(chartType === 'burned-area' ? 'rank.burnedAreaHa' : 'rank.fireCount')}</span><span>{t(normalized ? 'rank.percentage' : 'rank.absolute')}</span></>} data={rows} normalized={normalized} priority={priority} onlyPriority={onlyPriority} onBarClick={groupBy === 'municipality' ? undefined : onBarClick} title={title} series={series} unit={chartType === 'burned-area' ? 'ha' : t('unit.fires')} totalLabel={t('chart.total')} />
      </section>
    </main>
  );
}
