import { useEffect, useMemo, useRef, useState } from 'react';

const DELAY = 250;

export default function YearSlider({ year, years, onChange, ariaLabel }) {
  const trackRef = useRef(null);
  const timer = useRef(null);
  const pending = useRef(null);
  const [value, setValue] = useState(year);
  useEffect(() => { setValue(year); }, [year]);
  useEffect(() => () => clearTimeout(timer.current), []);
  const sorted = useMemo(() => [...years].sort((a, b) => a - b), [years]);
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  const percent = (value) => ((value - first) / (last - first || 1)) * 100;

  const commit = () => {
    clearTimeout(timer.current);
    if (pending.current !== null && pending.current !== year) onChange(pending.current);
    pending.current = null;
  };
  const select = (target, immediate = false) => {
    const next = Math.min(last, Math.max(first, target));
    if (next === value && !immediate) return;
    setValue(next);
    pending.current = next;
    clearTimeout(timer.current);
    if (immediate) commit();
    else timer.current = setTimeout(commit, DELAY);
  };
  const selectFromPointer = (event) => {
    const { left, width } = trackRef.current.getBoundingClientRect();
    select(Math.round(first + ((event.clientX - left) / width) * (last - first)));
  };
  const onKeyDown = (event) => {
    const steps = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 };
    if (event.key in steps) select(value + steps[event.key]);
    else if (event.key === 'Home') select(first);
    else if (event.key === 'End') select(last);
    else return;
    event.preventDefault();
  };

  return (
    <div className="year-slider">
      <div
        className="year-slider-track"
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label={ariaLabel}
        aria-valuemin={first}
        aria-valuemax={last}
        aria-valuenow={value}
        onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); selectFromPointer(event); }}
        onPointerMove={(event) => { if (event.buttons) selectFromPointer(event); }}
        onPointerUp={commit}
        onKeyDown={onKeyDown}
      >
        <span className="year-slider-line" />
        {sorted.map((item) => (
          <span key={item} className={`year-slider-tick ${item === first || item === last ? 'end' : ''}`} style={{ left: `${percent(item)}%` }} />
        ))}
        <svg className="year-slider-thumb" style={{ left: `${percent(value)}%` }} viewBox="0 0 20 14" aria-hidden="true">
          <path d="M2 12 L10 3 L18 12" />
        </svg>
      </div>
      <div className="year-slider-labels">
        {sorted.map((item) => (
          <button key={item} type="button" tabIndex={-1} className={item === value ? 'selected' : ''} style={{ left: `${percent(item)}%` }} onClick={() => select(item, true)}>{item}</button>
        ))}
      </div>
    </div>
  );
}
